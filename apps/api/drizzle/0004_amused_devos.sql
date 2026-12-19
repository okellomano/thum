CREATE TYPE "public"."file_type" AS ENUM('pdf', 'musicxml', 'audio', 'image', 'other');--> statement-breakpoint
CREATE TYPE "public"."liturgical_slot" AS ENUM('entrance', 'kyrie', 'gloria', 'responsorial_psalm', 'gospel_acclamation', 'credo', 'offertory', 'sanctus', 'memorial_acclamation', 'agnus_dei', 'communion', 'recessional', 'other');--> statement-breakpoint
CREATE TYPE "public"."song_status" AS ENUM('draft', 'pending', 'approved', 'rejected', 'archived');--> statement-breakpoint
CREATE TYPE "public"."voice_part" AS ENUM('soprano', 'alto', 'tenor', 'bass', 'other');--> statement-breakpoint
CREATE TABLE "global_song_scores" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"global_song_id" uuid NOT NULL,
	"file_type" "file_type" NOT NULL,
	"storage_key" text NOT NULL,
	"file_name" text NOT NULL,
	"file_size" integer NOT NULL,
	"mime_type" text NOT NULL,
	"checksum" text,
	"page_count" integer,
	"is_primary" boolean DEFAULT false,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "global_song_tracks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"global_song_id" uuid NOT NULL,
	"voice_part" "voice_part" NOT NULL,
	"storage_key" text NOT NULL,
	"file_name" text NOT NULL,
	"file_size" integer NOT NULL,
	"mime_type" text NOT NULL,
	"checksum" text,
	"duration" integer,
	"sample_rate" integer,
	"bit_rate" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "global_songs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"composer" text,
	"arranger" text,
	"lyricist" text,
	"key_signature" text,
	"time_signature" text,
	"tempo" text,
	"language" text,
	"copyright" text,
	"ccli_number" text,
	"publisher" text,
	"year_published" integer,
	"description" text,
	"liturgical_slots" jsonb,
	"tags" jsonb,
	"source" text,
	"source_url" text,
	"is_public_domain" boolean DEFAULT false,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "global_songs_title_uq" UNIQUE("title")
);
--> statement-breakpoint
CREATE TABLE "song_approvals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"song_id" uuid NOT NULL,
	"reviewer_id" uuid NOT NULL,
	"action" text NOT NULL,
	"comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "song_lyrics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"song_id" uuid NOT NULL,
	"full_text" text NOT NULL,
	"verses" jsonb,
	"language" text DEFAULT 'en',
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "song_lyrics_song_id_unique" UNIQUE("song_id")
);
--> statement-breakpoint
CREATE TABLE "song_lyrics_embedding" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"song_id" uuid NOT NULL,
	"embedding" jsonb,
	"model" text NOT NULL,
	"generated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "song_lyrics_embedding_song_id_unique" UNIQUE("song_id")
);
--> statement-breakpoint
CREATE TABLE "song_melody_fingerprint" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"song_id" uuid NOT NULL,
	"contour_embedding" jsonb,
	"interval_ngrams" jsonb,
	"key_normalized" boolean DEFAULT true,
	"tempo_normalized" boolean DEFAULT true,
	"generated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "song_melody_fingerprint_song_id_unique" UNIQUE("song_id")
);
--> statement-breakpoint
CREATE TABLE "song_scores" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"song_id" uuid NOT NULL,
	"file_type" "file_type" NOT NULL,
	"storage_key" text NOT NULL,
	"file_name" text NOT NULL,
	"file_size" integer NOT NULL,
	"mime_type" text NOT NULL,
	"checksum" text,
	"page_count" integer,
	"is_primary" boolean DEFAULT false,
	"uploaded_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "song_scores_song_primary_uq" UNIQUE("song_id","is_primary")
);
--> statement-breakpoint
CREATE TABLE "song_slot_mappings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"song_id" uuid NOT NULL,
	"slot" "liturgical_slot" NOT NULL,
	"season" text,
	"feast_day" text,
	"is_default" boolean DEFAULT false,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "song_slot_mappings_song_slot_season_uq" UNIQUE("song_id","slot","season")
);
--> statement-breakpoint
CREATE TABLE "song_tag_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"song_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL,
	CONSTRAINT "song_tag_links_song_tag_uq" UNIQUE("song_id","tag_id")
);
--> statement-breakpoint
CREATE TABLE "song_tags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"color" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "song_tags_tenant_name_uq" UNIQUE("tenant_id","name")
);
--> statement-breakpoint
CREATE TABLE "song_tracks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"song_id" uuid NOT NULL,
	"voice_part" "voice_part" NOT NULL,
	"storage_key" text NOT NULL,
	"file_name" text NOT NULL,
	"file_size" integer NOT NULL,
	"mime_type" text NOT NULL,
	"checksum" text,
	"duration" integer,
	"sample_rate" integer,
	"bit_rate" integer,
	"uploaded_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "song_tracks_song_voice_part_uq" UNIQUE("song_id","voice_part")
);
--> statement-breakpoint
CREATE TABLE "songs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"title" text NOT NULL,
	"composer" text,
	"arranger" text,
	"lyricist" text,
	"key_signature" text,
	"time_signature" text,
	"tempo" text,
	"language" text,
	"copyright" text,
	"ccli_number" text,
	"publisher" text,
	"year_published" integer,
	"description" text,
	"status" "song_status" DEFAULT 'draft' NOT NULL,
	"submitted_by" uuid NOT NULL,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "songs_tenant_title_uq" UNIQUE("tenant_id","title")
);
--> statement-breakpoint
ALTER TABLE "global_song_scores" ADD CONSTRAINT "global_song_scores_global_song_id_global_songs_id_fk" FOREIGN KEY ("global_song_id") REFERENCES "public"."global_songs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "global_song_tracks" ADD CONSTRAINT "global_song_tracks_global_song_id_global_songs_id_fk" FOREIGN KEY ("global_song_id") REFERENCES "public"."global_songs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "song_approvals" ADD CONSTRAINT "song_approvals_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "song_approvals" ADD CONSTRAINT "song_approvals_song_id_songs_id_fk" FOREIGN KEY ("song_id") REFERENCES "public"."songs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "song_approvals" ADD CONSTRAINT "song_approvals_reviewer_id_users_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "song_lyrics" ADD CONSTRAINT "song_lyrics_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "song_lyrics" ADD CONSTRAINT "song_lyrics_song_id_songs_id_fk" FOREIGN KEY ("song_id") REFERENCES "public"."songs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "song_lyrics_embedding" ADD CONSTRAINT "song_lyrics_embedding_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "song_lyrics_embedding" ADD CONSTRAINT "song_lyrics_embedding_song_id_songs_id_fk" FOREIGN KEY ("song_id") REFERENCES "public"."songs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "song_melody_fingerprint" ADD CONSTRAINT "song_melody_fingerprint_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "song_melody_fingerprint" ADD CONSTRAINT "song_melody_fingerprint_song_id_songs_id_fk" FOREIGN KEY ("song_id") REFERENCES "public"."songs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "song_scores" ADD CONSTRAINT "song_scores_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "song_scores" ADD CONSTRAINT "song_scores_song_id_songs_id_fk" FOREIGN KEY ("song_id") REFERENCES "public"."songs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "song_scores" ADD CONSTRAINT "song_scores_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "song_slot_mappings" ADD CONSTRAINT "song_slot_mappings_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "song_slot_mappings" ADD CONSTRAINT "song_slot_mappings_song_id_songs_id_fk" FOREIGN KEY ("song_id") REFERENCES "public"."songs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "song_tag_links" ADD CONSTRAINT "song_tag_links_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "song_tag_links" ADD CONSTRAINT "song_tag_links_song_id_songs_id_fk" FOREIGN KEY ("song_id") REFERENCES "public"."songs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "song_tag_links" ADD CONSTRAINT "song_tag_links_tag_id_song_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."song_tags"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "song_tags" ADD CONSTRAINT "song_tags_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "song_tracks" ADD CONSTRAINT "song_tracks_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "song_tracks" ADD CONSTRAINT "song_tracks_song_id_songs_id_fk" FOREIGN KEY ("song_id") REFERENCES "public"."songs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "song_tracks" ADD CONSTRAINT "song_tracks_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "songs" ADD CONSTRAINT "songs_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "songs" ADD CONSTRAINT "songs_submitted_by_users_id_fk" FOREIGN KEY ("submitted_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "songs" ADD CONSTRAINT "songs_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;