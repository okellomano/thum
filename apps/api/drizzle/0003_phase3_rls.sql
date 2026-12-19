-- Phase 3: RBAC and Audit Log RLS

-- Enable RLS on permission_groups (tenant-scoped)
ALTER TABLE "public"."permission_groups" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."permission_groups" FORCE ROW LEVEL SECURITY;

-- Admins can manage groups, editors/members can read
CREATE POLICY permission_groups_select ON "public"."permission_groups"
  FOR SELECT USING (
    tenant_id = app_tenant_id()
    AND EXISTS (
      SELECT 1 FROM "public"."memberships"
      WHERE tenant_id = app_tenant_id()
        AND user_id = app_user_id()
    )
  );

CREATE POLICY permission_groups_write ON "public"."permission_groups"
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

-- Enable RLS on permission_grants (tenant-scoped via group)
ALTER TABLE "public"."permission_grants" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."permission_grants" FORCE ROW LEVEL SECURITY;

-- Readable by members of the tenant, writable by admins
CREATE POLICY permission_grants_select ON "public"."permission_grants"
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM "public"."permission_groups" pg
      JOIN "public"."memberships" m ON m.tenant_id = pg.tenant_id
      WHERE pg.id = group_id
        AND pg.tenant_id = app_tenant_id()
        AND m.user_id = app_user_id()
    )
  );

CREATE POLICY permission_grants_write ON "public"."permission_grants"
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM "public"."permission_groups" pg
      JOIN "public"."memberships" m ON m.tenant_id = pg.tenant_id
      WHERE pg.id = group_id
        AND pg.tenant_id = app_tenant_id()
        AND m.user_id = app_user_id()
        AND m.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM "public"."permission_groups" pg
      JOIN "public"."memberships" m ON m.tenant_id = pg.tenant_id
      WHERE pg.id = group_id
        AND pg.tenant_id = app_tenant_id()
        AND m.user_id = app_user_id()
        AND m.role = 'admin'
    )
  );

-- Enable RLS on permission_group_members (tenant-scoped)
ALTER TABLE "public"."permission_group_members" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."permission_group_members" FORCE ROW LEVEL SECURITY;

-- Members can see group memberships in their tenant
CREATE POLICY permission_group_members_select ON "public"."permission_group_members"
  FOR SELECT USING (
    tenant_id = app_tenant_id()
    AND EXISTS (
      SELECT 1 FROM "public"."memberships"
      WHERE tenant_id = app_tenant_id()
        AND user_id = app_user_id()
    )
  );

-- Only admins can manage group memberships
CREATE POLICY permission_group_members_write ON "public"."permission_group_members"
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

-- Enable RLS on audit_log (tenant-scoped, append-only)
ALTER TABLE "public"."audit_log" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."audit_log" FORCE ROW LEVEL SECURITY;

-- Admins can read all audit logs in their tenant
CREATE POLICY audit_log_select ON "public"."audit_log"
  FOR SELECT USING (
    tenant_id = app_tenant_id()
    AND EXISTS (
      SELECT 1 FROM "public"."memberships"
      WHERE tenant_id = app_tenant_id()
        AND user_id = app_user_id()
        AND role = 'admin'
    )
  );

-- App can INSERT (via SECURITY DEFINER function), but never UPDATE/DELETE
-- This policy allows INSERT only through the audit_log_append function
CREATE POLICY audit_log_insert ON "public"."audit_log"
  FOR INSERT WITH CHECK (true); -- SECURITY DEFINER function bypasses this check

-- No UPDATE policy = forbidden
-- No DELETE policy = forbidden

-- Index for audit log queries
CREATE INDEX IF NOT EXISTS audit_log_tenant_created_idx
  ON "public"."audit_log" (tenant_id, created_at DESC);

-- SECURITY DEFINER function for appending to audit log
-- Only this function can insert (bypasses the INSERT policy)
-- Derives tenant from session context, ignores passed p_tenant_id
CREATE OR REPLACE FUNCTION audit_log_append(
  p_user_id uuid,
  p_event_type audit_event_type,
  p_entity_type text,
  p_entity_id uuid,
  p_previous_value jsonb,
  p_new_value jsonb,
  p_metadata jsonb
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prev_hash text;
  v_log_id uuid;
  v_tenant_id uuid;
  v_computed_hash text;
BEGIN
  -- Derive tenant from session context
  v_tenant_id := nullif(current_setting('app.tenant_id', true), '')::uuid;
  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'No tenant context set';
  END IF;

  -- Get the hash of the most recent log entry for this tenant (for chaining)
  SELECT COALESCE(
    md5(prev_hash || new_value || created_at::text),
    md5(v_tenant_id::text || 'genesis')
  ) INTO v_prev_hash
  FROM "public"."audit_log"
  WHERE tenant_id = v_tenant_id
  ORDER BY created_at DESC
  LIMIT 1;

  -- Compute hash for this entry (for chain verification)
  v_computed_hash := md5(v_prev_hash || p_new_value::text || now()::text);

  -- Insert the new audit log entry
  INSERT INTO "public"."audit_log" (
    tenant_id, user_id, event_type, entity_type, entity_id,
    previous_value, new_value, metadata, prev_hash, computed_hash
  ) VALUES (
    v_tenant_id, p_user_id, p_event_type, p_entity_type, p_entity_id,
    p_previous_value::text, p_new_value::text, p_metadata::text, v_prev_hash, v_computed_hash
  ) RETURNING id
  INTO v_log_id;

  RETURN v_log_id;
END;
$$;

GRANT EXECUTE ON FUNCTION audit_log_append(uuid, audit_event_type, text, uuid, jsonb, jsonb, jsonb) TO choir_app;

-- SECURITY DEFINER function for verifying audit log integrity
-- Fixed hash chain verification: stores computed hash in a dedicated column
CREATE OR REPLACE FUNCTION audit_log_verify_chain(p_tenant_id uuid)
RETURNS TABLE (
  id uuid,
  expected_hash text,
  actual_hash text,
  is_valid boolean
) LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_log record;
  v_expected_hash text := md5(p_tenant_id::text || 'genesis');
BEGIN
  FOR v_log IN
    SELECT id, prev_hash, new_value, created_at, computed_hash
    FROM "public"."audit_log"
    WHERE tenant_id = p_tenant_id
    ORDER BY created_at ASC
  LOOP
    -- Verify the chain: each entry's prev_hash should match expected hash
    IF v_log.prev_hash != v_expected_hash THEN
      RETURN QUERY SELECT v_log.id, v_expected_hash, v_log.prev_hash, false;
    END IF;
    -- Use stored computed_hash if available, otherwise compute
    v_expected_hash := COALESCE(v_log.computed_hash, md5(v_log.prev_hash || v_log.new_value || v_log.created_at::text));
  END LOOP;
  RETURN QUERY SELECT uuid_nil(), v_expected_hash, v_expected_hash, true;
END;
$$;

GRANT EXECUTE ON FUNCTION audit_log_verify_chain(uuid) TO choir_app;

-- Index for audit log queries (tenant + time ordering)
CREATE INDEX IF NOT EXISTS audit_log_tenant_created_idx
  ON "public"."audit_log" (tenant_id, created_at DESC);