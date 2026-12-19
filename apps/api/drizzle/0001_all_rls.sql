-- Context readers: return NULL when a variable is unset or empty (fail closed).
CREATE FUNCTION app_tenant_id() RETURNS uuid
  LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('app.tenant_id', true), '')::uuid $$;

CREATE FUNCTION app_user_id() RETURNS uuid
  LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;

-- Turn RLS on, and force it even for the table owner.
ALTER TABLE tenants     ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants     FORCE  ROW LEVEL SECURITY;
ALTER TABLE users       ENABLE ROW LEVEL SECURITY;
ALTER TABLE users       FORCE  ROW LEVEL SECURITY;
ALTER TABLE memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE memberships FORCE  ROW LEVEL SECURITY;

-- memberships: see your own memberships OR everything in the active tenant;
-- change only rows belonging to the active tenant.
CREATE POLICY memberships_select ON memberships FOR SELECT
  USING (tenant_id = app_tenant_id() OR user_id = app_user_id());
CREATE POLICY memberships_write ON memberships FOR ALL
  USING (tenant_id = app_tenant_id())
  WITH CHECK (tenant_id = app_tenant_id());

-- tenants: see the active tenant and any tenant you belong to; change only the active one.
CREATE POLICY tenants_select ON tenants FOR SELECT
  USING (
    id = app_tenant_id()
    OR id IN (SELECT tenant_id FROM memberships WHERE user_id = app_user_id())
  );
CREATE POLICY tenants_write ON tenants FOR ALL
  USING (id = app_tenant_id())
  WITH CHECK (id = app_tenant_id());

-- users: see yourself and the members of the active tenant; change only yourself.
CREATE POLICY users_select ON users FOR SELECT
  USING (
    id = app_user_id()
    OR id IN (SELECT user_id FROM memberships WHERE tenant_id = app_tenant_id())
  );
CREATE POLICY users_write ON users FOR ALL
  USING (id = app_user_id())
  WITH CHECK (id = app_user_id());

-- credentials table has NO RLS - used for login without tenant context

-- Enable RLS on invites (tenant-scoped)
ALTER TABLE "public"."invites" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."invites" FORCE  ROW LEVEL SECURITY;

-- invites: admins/editors of the tenant can manage invites
CREATE POLICY invites_select ON "public"."invites"
  FOR SELECT USING (
    tenant_id = app_tenant_id()
    AND EXISTS (
      SELECT 1 FROM "public"."memberships"
      WHERE tenant_id = app_tenant_id()
        AND user_id = app_user_id()
        AND role IN ('admin', 'editor')
    )
  );

CREATE POLICY invites_write ON "public"."invites"
  FOR ALL USING (
    tenant_id = app_tenant_id()
    AND EXISTS (
      SELECT 1 FROM "public"."memberships"
      WHERE tenant_id = app_tenant_id()
        AND user_id = app_user_id()
        AND role = 'admin'
    )
  )
  WITH CHECK (
    tenant_id = app_tenant_id()
    AND EXISTS (
      SELECT 1 FROM "public"."memberships"
      WHERE tenant_id = app_tenant_id()
        AND user_id = app_user_id()
        AND role = 'admin'
    )
  );

-- SECURITY DEFINER function for invite lookup by token (used during acceptance)
CREATE OR REPLACE FUNCTION find_invite_by_token(token_hash text)
RETURNS TABLE (
  id uuid,
  tenant_id uuid,
  role member_role,
  email text,
  max_uses integer,
  uses integer,
  expires_at timestamptz,
  revoked_at timestamptz
) LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id, tenant_id, role, email, max_uses, uses, expires_at, revoked_at
  FROM "public"."invites"
  WHERE token_hash = $1;
$$;

GRANT EXECUTE ON FUNCTION find_invite_by_token(text) TO choir_app;

-- SECURITY DEFINER function for credential lookup by email (used during login)
CREATE OR REPLACE FUNCTION find_credential_by_email(email_text text)
RETURNS TABLE (
  user_id uuid,
  password_hash text
) LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.user_id, c.password_hash
  FROM "public"."credentials" c
  JOIN "public"."users" u ON u.id = c.user_id
  WHERE u.email = $1;
$$;

GRANT EXECUTE ON FUNCTION find_credential_by_email(text) TO choir_app;

-- SECURITY DEFINER function for bootstrap: insert user + credential in one transaction
-- Derives user_id from session context
CREATE OR REPLACE FUNCTION bootstrap_user_and_credential(
  p_email text,
  p_display_name text,
  p_password_hash text
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := gen_random_uuid();
  v_user_id_session uuid;
BEGIN
  -- Derive user_id from session context if available
  v_user_id_session := nullif(current_setting('app.user_id', true), '')::uuid;
  IF v_user_id_session IS NOT NULL THEN
    v_user_id := v_user_id_session;
  END IF;

  INSERT INTO "public"."users" (id, email, display_name)
  VALUES (v_user_id, p_email, p_display_name);

  INSERT INTO "public"."credentials" (user_id, password_hash)
  VALUES (v_user_id, p_password_hash);

  RETURN v_user_id;
END;
$$;

GRANT EXECUTE ON FUNCTION bootstrap_user_and_credential(text, text, text) TO choir_app;

-- SECURITY DEFINER function for bootstrap: insert tenant + admin membership
-- Derives admin_user_id from session context
CREATE OR REPLACE FUNCTION bootstrap_tenant_and_admin(
  p_name text,
  p_liturgical_tradition text
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id uuid := gen_random_uuid();
  v_admin_user_id uuid;
BEGIN
  -- Derive admin user_id from session context
  v_admin_user_id := nullif(current_setting('app.user_id', true), '')::uuid;
  IF v_admin_user_id IS NULL THEN
    RAISE EXCEPTION 'No user context set';
  END IF;

  INSERT INTO "public"."tenants" (id, name, liturgical_tradition)
  VALUES (v_tenant_id, p_name, p_liturgical_tradition);

  INSERT INTO "public"."memberships" (tenant_id, user_id, role)
  VALUES (v_tenant_id, v_admin_user_id, 'admin');

  RETURN v_tenant_id;
END;
$$;

GRANT EXECUTE ON FUNCTION bootstrap_tenant_and_admin(text, text) TO choir_app;

-- SECURITY DEFINER function for accepting an invite
CREATE OR REPLACE FUNCTION accept_invite(
  p_token_hash text,
  p_user_id uuid
) RETURNS TABLE (
  tenant_id uuid,
  role member_role
) LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invite record;
  v_tenant_id uuid;
  v_role member_role;
BEGIN
  -- Find and validate the invite
  SELECT id, tenant_id, role, max_uses, uses, expires_at, revoked_at
  INTO v_invite
  FROM "public"."invites"
  WHERE token_hash = p_token_hash;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invite not found';
  END IF;

  IF v_invite.expires_at <= now() THEN
    RAISE EXCEPTION 'Invite expired';
  END IF;

  IF v_invite.revoked_at IS NOT NULL AND v_invite.revoked_at <= now() THEN
    RAISE EXCEPTION 'Invite revoked';
  END IF;

  IF v_invite.uses >= v_invite.max_uses THEN
    RAISE EXCEPTION 'Invite uses exceeded';
  END IF;

  IF EXISTS (
    SELECT 1 FROM "public"."memberships"
    WHERE tenant_id = v_invite.tenant_id AND user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'User already a member of this tenant';
  END IF;

  -- Increment uses
  UPDATE "public"."invites"
  SET uses = uses + 1
  WHERE id = v_invite.id;

  -- Create membership
  INSERT INTO "public"."memberships" (tenant_id, user_id, role)
  VALUES (v_invite.tenant_id, p_user_id, v_invite.role)
  RETURNING tenant_id, role INTO v_tenant_id, v_role;

  RETURN QUERY SELECT v_tenant_id, v_role;
END;
$$;

GRANT EXECUTE ON FUNCTION accept_invite(text, uuid) TO choir_app;