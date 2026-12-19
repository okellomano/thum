-- Phase 6: Mass Planner RLS

-- Enable RLS on mass_plans (tenant-scoped)
ALTER TABLE "public"."mass_plans" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."mass_plans" FORCE ROW LEVEL SECURITY;

-- mass_plans: members can read approved/locked/distributed plans, editors/admins can manage all
CREATE POLICY mass_plans_select ON "public"."mass_plans"
  FOR SELECT USING (
    tenant_id = app_tenant_id()
    AND (
      status IN ('approved', 'locked', 'distributed')
      OR EXISTS (
        SELECT 1 FROM "public"."memberships"
        WHERE tenant_id = app_tenant_id()
          AND user_id = app_user_id()
          AND role IN ('admin', 'editor')
      )
      OR created_by = app_user_id()
    )
  );

CREATE POLICY mass_plans_write ON "public"."mass_plans"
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

-- Enable RLS on plan_slots (tenant-scoped via plan)
ALTER TABLE "public"."plan_slots" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."plan_slots" FORCE ROW LEVEL SECURITY;

CREATE POLICY plan_slots_select ON "public"."plan_slots"
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM "public"."mass_plans" mp
      WHERE mp.id = plan_id
        AND mp.tenant_id = app_tenant_id()
        AND (
          mp.status IN ('approved', 'locked', 'distributed')
          OR EXISTS (
            SELECT 1 FROM "public"."memberships"
            WHERE tenant_id = app_tenant_id()
              AND user_id = app_user_id()
              AND role IN ('admin', 'editor')
          )
          OR mp.created_by = app_user_id()
        )
    )
  );

CREATE POLICY plan_slots_write ON "public"."plan_slots"
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM "public"."mass_plans" mp
      WHERE mp.id = plan_id
        AND mp.tenant_id = app_tenant_id()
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
      SELECT 1 FROM "public"."mass_plans" mp
      WHERE mp.id = plan_id
        AND mp.tenant_id = app_tenant_id()
        AND EXISTS (
          SELECT 1 FROM "public"."memberships"
          WHERE tenant_id = app_tenant_id()
            AND user_id = app_user_id()
            AND role IN ('admin', 'editor')
        )
    )
  );

-- Enable RLS on plan_slot_assignments
ALTER TABLE "public"."plan_slot_assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."plan_slot_assignments" FORCE ROW LEVEL SECURITY;

CREATE POLICY plan_slot_assignments_select ON "public"."plan_slot_assignments"
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM "public"."mass_plans" mp
      WHERE mp.id = plan_id
        AND mp.tenant_id = app_tenant_id()
        AND (
          mp.status IN ('approved', 'locked', 'distributed')
          OR EXISTS (
            SELECT 1 FROM "public"."memberships"
            WHERE tenant_id = app_tenant_id()
              AND user_id = app_user_id()
              AND role IN ('admin', 'editor')
          )
          OR mp.created_by = app_user_id()
        )
    )
  );

CREATE POLICY plan_slot_assignments_write ON "public"."plan_slot_assignments"
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM "public"."mass_plans" mp
      WHERE mp.id = plan_id
        AND mp.tenant_id = app_tenant_id()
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
      SELECT 1 FROM "public"."mass_plans" mp
      WHERE mp.id = plan_id
        AND mp.tenant_id = app_tenant_id()
        AND EXISTS (
          SELECT 1 FROM "public"."memberships"
          WHERE tenant_id = app_tenant_id()
            AND user_id = app_user_id()
            AND role IN ('admin', 'editor')
        )
    )
  );

-- Enable RLS on plan_suggestions
ALTER TABLE "public"."plan_suggestions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."plan_suggestions" FORCE ROW LEVEL SECURITY;

-- Members can read approved/rejected suggestions for their plans, suggesters can see their own
CREATE POLICY plan_suggestions_select ON "public"."plan_suggestions"
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM "public"."mass_plans" mp
      WHERE mp.id = plan_id
        AND mp.tenant_id = app_tenant_id()
        AND (
          status IN ('approved', 'rejected')
          OR suggested_by = app_user_id()
          OR EXISTS (
            SELECT 1 FROM "public"."memberships"
            WHERE tenant_id = app_tenant_id()
              AND user_id = app_user_id()
              AND role IN ('admin', 'editor')
          )
        )
    )
  );

-- Members can create suggestions, editors/admins can manage all
CREATE POLICY plan_suggestions_insert ON "public"."plan_suggestions"
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM "public"."mass_plans" mp
      WHERE mp.id = plan_id
        AND mp.tenant_id = app_tenant_id()
        AND mp.status IN ('draft', 'pending_suggestions')
        AND EXISTS (
          SELECT 1 FROM "public"."memberships"
          WHERE tenant_id = app_tenant_id()
            AND user_id = app_user_id()
        )
    )
  );

CREATE POLICY plan_suggestions_update ON "public"."plan_suggestions"
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM "public"."mass_plans" mp
      WHERE mp.id = plan_id
        AND mp.tenant_id = app_tenant_id()
        AND (
          plan_suggestions.suggested_by = app_user_id()
          OR EXISTS (
            SELECT 1 FROM "public"."memberships"
            WHERE tenant_id = app_tenant_id()
              AND user_id = app_user_id()
              AND role IN ('admin', 'editor')
          )
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM "public"."mass_plans" mp
      WHERE mp.id = plan_id
        AND mp.tenant_id = app_tenant_id()
        AND (
          plan_suggestions.suggested_by = app_user_id()
          OR EXISTS (
            SELECT 1 FROM "public"."memberships"
            WHERE tenant_id = app_tenant_id()
              AND user_id = app_user_id()
              AND role IN ('admin', 'editor')
          )
        )
    )
  );

-- Enable RLS on liturgical_calendar
ALTER TABLE "public"."liturgical_calendar" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."liturgical_calendar" FORCE ROW LEVEL SECURITY;

-- Calendar is readable by all tenant members
CREATE POLICY liturgical_calendar_select ON "public"."liturgical_calendar"
  FOR SELECT USING (
    tenant_id = app_tenant_id()
    AND EXISTS (
      SELECT 1 FROM "public"."memberships"
      WHERE tenant_id = app_tenant_id()
        AND user_id = app_user_id()
    )
  );

-- Only admins/editors can write calendar (usually populated by background job)
CREATE POLICY liturgical_calendar_write ON "public"."liturgical_calendar"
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

-- Enable RLS on rubric_rules
ALTER TABLE "public"."rubric_rules" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."rubric_rules" FORCE ROW LEVEL SECURITY;

CREATE POLICY rubric_rules_select ON "public"."rubric_rules"
  FOR SELECT USING (
    tenant_id = app_tenant_id()
    AND EXISTS (
      SELECT 1 FROM "public"."memberships"
      WHERE tenant_id = app_tenant_id()
        AND user_id = app_user_id()
    )
  );

CREATE POLICY rubric_rules_write ON "public"."rubric_rules"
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

-- Enable RLS on pdf_outputs
ALTER TABLE "public"."pdf_outputs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."pdf_outputs" FORCE ROW LEVEL SECURITY;

CREATE POLICY pdf_outputs_select ON "public"."pdf_outputs"
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM "public"."mass_plans" mp
      WHERE mp.id = plan_id
        AND mp.tenant_id = app_tenant_id()
        AND (
          mp.status IN ('approved', 'locked', 'distributed')
          OR EXISTS (
            SELECT 1 FROM "public"."memberships"
            WHERE tenant_id = app_tenant_id()
              AND user_id = app_user_id()
              AND role IN ('admin', 'editor')
          )
          OR mp.created_by = app_user_id()
        )
    )
  );

CREATE POLICY pdf_outputs_write ON "public"."pdf_outputs"
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM "public"."mass_plans" mp
      WHERE mp.id = plan_id
        AND mp.tenant_id = app_tenant_id()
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
      SELECT 1 FROM "public"."mass_plans" mp
      WHERE mp.id = plan_id
        AND mp.tenant_id = app_tenant_id()
        AND EXISTS (
          SELECT 1 FROM "public"."memberships"
          WHERE tenant_id = app_tenant_id()
            AND user_id = app_user_id()
            AND role IN ('admin', 'editor')
        )
    )
  );

-- Indexes for planner queries
CREATE INDEX IF NOT EXISTS mass_plans_tenant_date_idx ON "public"."mass_plans" (tenant_id, date);
CREATE INDEX IF NOT EXISTS mass_plans_tenant_status_idx ON "public"."mass_plans" (tenant_id, status);
CREATE INDEX IF NOT EXISTS plan_slots_plan_idx ON "public"."plan_slots" (plan_id);
CREATE INDEX IF NOT EXISTS plan_slot_assignments_plan_idx ON "public"."plan_slot_assignments" (plan_id);
CREATE INDEX IF NOT EXISTS plan_suggestions_plan_idx ON "public"."plan_suggestions" (plan_id);
CREATE INDEX IF NOT EXISTS liturgical_calendar_tenant_date_idx ON "public"."liturgical_calendar" (tenant_id, date);
CREATE INDEX IF NOT EXISTS rubric_rules_tenant_active_idx ON "public"."rubric_rules" (tenant_id, is_active);
CREATE INDEX IF NOT EXISTS pdf_outputs_plan_idx ON "public"."pdf_outputs" (plan_id);