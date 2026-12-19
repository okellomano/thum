CREATE TYPE "public"."participant_role" AS ENUM('conductor', 'singer', 'accompanist');--> statement-breakpoint
CREATE TYPE "public"."rehearsal_status" AS ENUM('scheduled', 'live', 'paused', 'ended');--> statement-breakpoint
CREATE TABLE "rehearsal_annotations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"rehearsal_id" uuid NOT NULL,
	"score_id" uuid NOT NULL,
	"page_number" integer NOT NULL,
	"user_id" uuid NOT NULL,
	"strokes" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rehearsal_participants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"rehearsal_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" "participant_role" DEFAULT 'singer' NOT NULL,
	"joined_at" timestamp with time zone,
	"left_at" timestamp with time zone,
	CONSTRAINT "rehearsal_participants_rehearsal_user_uq" UNIQUE("rehearsal_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "rehearsal_sync_state" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"rehearsal_id" uuid NOT NULL,
	"conductor_id" uuid,
	"current_score_id" uuid,
	"current_page" integer DEFAULT 1,
	"tempo" integer DEFAULT 100,
	"is_playing" boolean DEFAULT false,
	"loop_start" integer,
	"loop_end" integer,
	"last_update" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rehearsal_sync_state_rehearsal_id_unique" UNIQUE("rehearsal_id")
);
--> statement-breakpoint
CREATE TABLE "rehearsals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"scheduled_at" timestamp with time zone NOT NULL,
	"duration_minutes" integer DEFAULT 90,
	"plan_id" uuid,
	"status" "rehearsal_status" DEFAULT 'scheduled' NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "rehearsal_annotations" ADD CONSTRAINT "rehearsal_annotations_rehearsal_id_rehearsals_id_fk" FOREIGN KEY ("rehearsal_id") REFERENCES "public"."rehearsals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rehearsal_annotations" ADD CONSTRAINT "rehearsal_annotations_score_id_song_scores_id_fk" FOREIGN KEY ("score_id") REFERENCES "public"."song_scores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rehearsal_annotations" ADD CONSTRAINT "rehearsal_annotations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rehearsal_participants" ADD CONSTRAINT "rehearsal_participants_rehearsal_id_rehearsals_id_fk" FOREIGN KEY ("rehearsal_id") REFERENCES "public"."rehearsals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rehearsal_participants" ADD CONSTRAINT "rehearsal_participants_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rehearsal_sync_state" ADD CONSTRAINT "rehearsal_sync_state_rehearsal_id_rehearsals_id_fk" FOREIGN KEY ("rehearsal_id") REFERENCES "public"."rehearsals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rehearsal_sync_state" ADD CONSTRAINT "rehearsal_sync_state_conductor_id_users_id_fk" FOREIGN KEY ("conductor_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rehearsal_sync_state" ADD CONSTRAINT "rehearsal_sync_state_current_score_id_song_scores_id_fk" FOREIGN KEY ("current_score_id") REFERENCES "public"."song_scores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rehearsals" ADD CONSTRAINT "rehearsals_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rehearsals" ADD CONSTRAINT "rehearsals_plan_id_mass_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."mass_plans"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rehearsals" ADD CONSTRAINT "rehearsals_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;