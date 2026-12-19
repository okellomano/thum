-- Phase 7: Live Rehearsal RLS

-- Enable RLS on rehearsals (tenant-scoped)
ALTER TABLE "public"."rehearsals" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."rehearsals" FORCE ROW LEVEL SECURITY;

-- rehearsals: members can read scheduled/live/ended, editors/admins can manage
CREATE POLICY rehearsals_select ON "public"."rehearsals"
  FOR SELECT USING (
    tenant_id = app_tenant_id()
    AND (
      status IN ('live', 'ended', 'scheduled')
      OR EXISTS (
        SELECT 1 FROM "public"."memberships"
        WHERE tenant_id = app_tenant_id()
          AND user_id = app_user_id()
          AND role IN ('admin', 'editor')
      )
      OR created_by = app_user_id()
    )
  );

CREATE POLICY rehearsals_write ON "public"."rehearsals"
  FOR ALL USING (
    tenant_id = app_tenant_id()
    AND EXISTS (
      SELECT 1 FROM "public"."memberships"
      WHERE tenant_id = app_tenant_id()
        AND user_id = app_user_id()
        AND role IN ('admin', 'editor')
    )
  )
  WITH CHECK (
    tenant_id = app_tenant_id()
    AND EXISTS (
      SELECT 1 FROM "public"."memberships"
      WHERE tenant_id = app_tenant_id()
        AND user_id = app_user_id()
        AND role IN ('admin', 'editor')
    )
  );

-- Enable RLS on rehearsal_participants
ALTER TABLE "public"."rehearsal_participants" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."rehearsal_participants" FORCE ROW LEVEL SECURITY;

CREATE POLICY rehearsal_participants_select ON "public"."rehearsal_participants"
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM "public"."rehearsals" r
      WHERE r.id = rehearsal_id
        AND r.tenant_id = app_tenant_id()
        AND EXISTS (
          SELECT 1 FROM "public"."memberships"
          WHERE tenant_id = app_tenant_id()
            AND user_id = app_user_id()
        )
    )
  );

CREATE POLICY rehearsal_participants_write ON "public"."rehearsal_participants"
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM "public"."rehearsals" r
      WHERE r.id = rehearsal_id
        AND r.tenant_id = app_tenant_id()
        AND EXISTS (
          SELECT 1 FROM "public"."memberships"
          WHERE tenant_id = app_tenant_id()
            AND user_id = app_user_id()
            AND role IN ('admin', 'editor')
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM "public"."rehearsals" r
      WHERE r.id = rehearsal_id
        AND r.tenant_id = app_tenant_id()
        AND EXISTS (
          SELECT 1 FROM "public"."memberships"
          WHERE tenant_id = app_tenant_id()
            AND user_id = app_user_id()
            AND role IN ('admin', 'editor')
        )
    )
  );

-- Enable RLS on rehearsal_annotations
ALTER TABLE "public"."rehearsal_annotations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."rehearsal_annotations" FORCE ROW LEVEL SECURITY;

CREATE POLICY rehearsal_annotations_select ON "public"."rehearsal_annotations"
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM "public"."rehearsals" r
      WHERE r.id = rehearsal_id
        AND r.tenant_id = app_tenant_id()
        AND EXISTS (
          SELECT 1 FROM "public"."memberships"
          WHERE tenant_id = app_tenant_id()
            AND user_id = app_user_id()
        )
    )
  );

CREATE POLICY rehearsal_annotations_write ON "public"."rehearsal_annotations"
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM "public"."rehearsals" r
      WHERE r.id = rehearsal_id
        AND r.tenant_id = app_tenant_id()
        AND EXISTS (
          SELECT 1 FROM "public"."memberships"
          WHERE tenant_id = app_tenant_id()
            AND user_id = app_user_id()
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM "public"."rehearsals" r
      WHERE r.id = rehearsal_id
        AND r.tenant_id = app_tenant_id()
        AND EXISTS (
          SELECT 1 FROM "public"."memberships"
          WHERE tenant_id = app_tenant_id()
            AND user_id = app_user_id()
        )
    )
  );

-- Enable RLS on rehearsal_sync_state
ALTER TABLE "public"."rehearsal_sync_state" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."rehearsal_sync_state" FORCE ROW LEVEL SECURITY;

CREATE POLICY rehearsal_sync_state_select ON "public"."rehearsal_sync_state"
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM "public"."rehearsals" r
      WHERE r.id = rehearsal_id
        AND r.tenant_id = app_tenant_id()
        AND EXISTS (
          SELECT 1 FROM "public"."memberships"
          WHERE tenant_id = app_tenant_id()
            AND user_id = app_user_id()
        )
    )
  );

CREATE POLICY rehearsal_sync_state_write ON "public"."rehearsal_sync_state"
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM "public"."rehearsals" r
      WHERE r.id = rehearsal_id
        AND r.tenant_id = app_tenant_id()
        AND EXISTS (
          SELECT 1 FROM "public"."memberships"
          WHERE tenant_id = app_tenant_id()
            AND user_id = app_user_id()
            AND role IN ('admin', 'editor')
        )
    )
    OR EXISTS (
      SELECT 1 FROM "public"."rehearsal_participants" rp
      WHERE rp.rehearsal_id = rehearsal_id
        AND rp.user_id = app_user_id()
        AND rp.role = 'conductor'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM "public"."rehearsals" r
      WHERE r.id = rehearsal_id
        AND r.tenant_id = app_tenant_id()
        AND EXISTS (
          SELECT 1 FROM "public"."memberships"
          WHERE tenant_id = app_tenant_id()
            AND user_id = app_user_id()
            AND role IN ('admin', 'editor')
        )
    )
    OR EXISTS (
      SELECT 1 FROM "public"."rehearsal_participants" rp
      WHERE rp.rehearsal_id = rehearsal_id
        AND rp.user_id = app_user_id()
        AND rp.role = 'conductor'
    )
  );

-- Indexes for rehearsal queries
CREATE INDEX IF NOT EXISTS rehearsals_tenant_status_idx ON "public"."rehearsals" (tenant_id, status);
CREATE INDEX IF NOT EXISTS rehearsal_participants_rehearsal_idx ON "public"."rehearsal_participants" (rehearsal_id);
CREATE INDEX IF NOT EXISTS rehearsal_annotations_rehearsal_page_idx ON "public"."rehearsal_annotations" (rehearsal_id, score_id, page_number);
CREATE INDEX IF NOT EXISTS rehearsal_sync_state_rehearsal_idx ON "public"."rehearsal_sync_state" (rehearsal_id);