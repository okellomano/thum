CREATE TYPE "public"."liturgical_season" AS ENUM('advent', 'christmas', 'ordinary_time_before_lent', 'lent', 'holy_week', 'easter_triduum', 'easter', 'ordinary_time_after_pentecost');--> statement-breakpoint
CREATE TYPE "public"."plan_slot" AS ENUM('entrance', 'kyrie', 'gloria', 'responsorial_psalm', 'gospel_acclamation', 'credo', 'offertory', 'sanctus', 'memorial_acclamation', 'agnus_dei', 'communion', 'recessional');--> statement-breakpoint
CREATE TYPE "public"."plan_status" AS ENUM('draft', 'pending_suggestions', 'approved', 'locked', 'distributed');--> statement-breakpoint
CREATE TYPE "public"."rubric_severity" AS ENUM('error', 'warning', 'info');--> statement-breakpoint
CREATE TYPE "public"."suggestion_status" AS ENUM('pending', 'approved', 'rejected', 'withdrawn');--> statement-breakpoint
CREATE TABLE "liturgical_calendar" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"date" text NOT NULL,
	"season" "liturgical_season" NOT NULL,
	"feast_day" text,
	"feast_rank" text,
	"color" text NOT NULL,
	"readings" jsonb,
	"antiphons" jsonb,
	"rubric_notes" text,
	"is_holy_day_of_obligation" boolean DEFAULT false,
	"gloria_required" boolean DEFAULT true,
	"creed_required" boolean DEFAULT true,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "liturgical_calendar_tenant_date_uq" UNIQUE("tenant_id","date")
);
--> statement-breakpoint
CREATE TABLE "mass_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"date" text NOT NULL,
	"liturgical_season" "liturgical_season",
	"feast_day" text,
	"feast_rank" text,
	"color" text,
	"status" "plan_status" DEFAULT 'draft' NOT NULL,
	"title" text,
	"notes" text,
	"created_by" uuid NOT NULL,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"locked_at" timestamp with time zone,
	"distributed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mass_plans_tenant_date_uq" UNIQUE("tenant_id","date")
);
--> statement-breakpoint
CREATE TABLE "pdf_outputs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"plan_id" uuid NOT NULL,
	"type" text NOT NULL,
	"storage_key" text NOT NULL,
	"file_name" text NOT NULL,
	"file_size" integer NOT NULL,
	"mime_type" text NOT NULL,
	"checksum" text,
	"page_count" integer,
	"generated_by" uuid NOT NULL,
	"options" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plan_slot_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plan_id" uuid NOT NULL,
	"slot_id" uuid NOT NULL,
	"song_id" uuid NOT NULL,
	"assigned_by" uuid NOT NULL,
	"assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
	"notes" text,
	CONSTRAINT "plan_slot_assignments_slot_uq" UNIQUE("slot_id")
);
--> statement-breakpoint
CREATE TABLE "plan_slots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plan_id" uuid NOT NULL,
	"slot" "plan_slot" NOT NULL,
	"slot_order" integer NOT NULL,
	"is_required" boolean DEFAULT false,
	"rubric_notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plan_slots_plan_slot_uq" UNIQUE("plan_id","slot")
);
--> statement-breakpoint
CREATE TABLE "plan_suggestions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plan_id" uuid NOT NULL,
	"slot_id" uuid NOT NULL,
	"song_id" uuid NOT NULL,
	"suggested_by" uuid NOT NULL,
	"status" "suggestion_status" DEFAULT 'pending' NOT NULL,
	"reason" text,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"review_comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plan_suggestions_plan_song_uq" UNIQUE("plan_id","song_id")
);
--> statement-breakpoint
CREATE TABLE "rubric_rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"severity" "rubric_severity" DEFAULT 'warning' NOT NULL,
	"condition" jsonb NOT NULL,
	"action" jsonb NOT NULL,
	"traditions" text[] DEFAULT '{"roman"}',
	"is_active" boolean DEFAULT true,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "liturgical_calendar" ADD CONSTRAINT "liturgical_calendar_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mass_plans" ADD CONSTRAINT "mass_plans_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mass_plans" ADD CONSTRAINT "mass_plans_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mass_plans" ADD CONSTRAINT "mass_plans_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pdf_outputs" ADD CONSTRAINT "pdf_outputs_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pdf_outputs" ADD CONSTRAINT "pdf_outputs_plan_id_mass_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."mass_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pdf_outputs" ADD CONSTRAINT "pdf_outputs_generated_by_users_id_fk" FOREIGN KEY ("generated_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_slot_assignments" ADD CONSTRAINT "plan_slot_assignments_plan_id_mass_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."mass_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_slot_assignments" ADD CONSTRAINT "plan_slot_assignments_slot_id_plan_slots_id_fk" FOREIGN KEY ("slot_id") REFERENCES "public"."plan_slots"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_slot_assignments" ADD CONSTRAINT "plan_slot_assignments_song_id_songs_id_fk" FOREIGN KEY ("song_id") REFERENCES "public"."songs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_slot_assignments" ADD CONSTRAINT "plan_slot_assignments_assigned_by_users_id_fk" FOREIGN KEY ("assigned_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_slots" ADD CONSTRAINT "plan_slots_plan_id_mass_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."mass_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_suggestions" ADD CONSTRAINT "plan_suggestions_plan_id_mass_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."mass_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_suggestions" ADD CONSTRAINT "plan_suggestions_slot_id_plan_slots_id_fk" FOREIGN KEY ("slot_id") REFERENCES "public"."plan_slots"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_suggestions" ADD CONSTRAINT "plan_suggestions_song_id_songs_id_fk" FOREIGN KEY ("song_id") REFERENCES "public"."songs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_suggestions" ADD CONSTRAINT "plan_suggestions_suggested_by_users_id_fk" FOREIGN KEY ("suggested_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_suggestions" ADD CONSTRAINT "plan_suggestions_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rubric_rules" ADD CONSTRAINT "rubric_rules_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;