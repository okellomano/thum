-- Phase 4: Song Library RLS

-- Enable RLS on songs (tenant-scoped)
ALTER TABLE "public"."songs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."songs" FORCE ROW LEVEL SECURITY;

-- songs: editors/admins can manage, members can read approved songs
CREATE POLICY songs_select ON "public"."songs"
  FOR SELECT USING (
    tenant_id = app_tenant_id()
    AND (
      status = 'approved'
      OR EXISTS (
        SELECT 1 FROM "public"."memberships"
        WHERE tenant_id = app_tenant_id()
          AND user_id = app_user_id()
          AND role IN ('admin', 'editor')
      )
      OR submitted_by = app_user_id()
    )
  );

CREATE POLICY songs_write ON "public"."songs"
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

-- Enable RLS on song_scores
ALTER TABLE "public"."song_scores" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."song_scores" FORCE ROW LEVEL SECURITY;

CREATE POLICY song_scores_select ON "public"."song_scores"
  FOR SELECT USING (
    tenant_id = app_tenant_id()
    AND EXISTS (
      SELECT 1 FROM "public"."memberships"
      WHERE tenant_id = app_tenant_id()
        AND user_id = app_user_id()
    )
  );

CREATE POLICY song_scores_write ON "public"."song_scores"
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

-- Enable RLS on song_tracks
ALTER TABLE "public"."song_tracks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."song_tracks" FORCE ROW LEVEL SECURITY;

CREATE POLICY song_tracks_select ON "public"."song_tracks"
  FOR SELECT USING (
    tenant_id = app_tenant_id()
    AND EXISTS (
      SELECT 1 FROM "public"."memberships"
      WHERE tenant_id = app_tenant_id()
        AND user_id = app_user_id()
    )
  );

CREATE POLICY song_tracks_write ON "public"."song_tracks"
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

-- Enable RLS on song_lyrics
ALTER TABLE "public"."song_lyrics" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."song_lyrics" FORCE ROW LEVEL SECURITY;

CREATE POLICY song_lyrics_select ON "public"."song_lyrics"
  FOR SELECT USING (
    tenant_id = app_tenant_id()
    AND EXISTS (
      SELECT 1 FROM "public"."memberships"
      WHERE tenant_id = app_tenant_id()
        AND user_id = app_user_id()
    )
  );

CREATE POLICY song_lyrics_write ON "public"."song_lyrics"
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

-- Enable RLS on song_tags
ALTER TABLE "public"."song_tags" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."song_tags" FORCE ROW LEVEL SECURITY;

CREATE POLICY song_tags_select ON "public"."song_tags"
  FOR SELECT USING (
    tenant_id = app_tenant_id()
    AND EXISTS (
      SELECT 1 FROM "public"."memberships"
      WHERE tenant_id = app_tenant_id()
        AND user_id = app_user_id()
    )
  );

CREATE POLICY song_tags_write ON "public"."song_tags"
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

-- Enable RLS on song_tag_links
ALTER TABLE "public"."song_tag_links" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."song_tag_links" FORCE ROW LEVEL SECURITY;

CREATE POLICY song_tag_links_select ON "public"."song_tag_links"
  FOR SELECT USING (
    tenant_id = app_tenant_id()
    AND EXISTS (
      SELECT 1 FROM "public"."memberships"
      WHERE tenant_id = app_tenant_id()
        AND user_id = app_user_id()
    )
  );

CREATE POLICY song_tag_links_write ON "public"."song_tag_links"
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

-- Enable RLS on song_slot_mappings
ALTER TABLE "public"."song_slot_mappings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."song_slot_mappings" FORCE ROW LEVEL SECURITY;

CREATE POLICY song_slot_mappings_select ON "public"."song_slot_mappings"
  FOR SELECT USING (
    tenant_id = app_tenant_id()
    AND EXISTS (
      SELECT 1 FROM "public"."memberships"
      WHERE tenant_id = app_tenant_id()
        AND user_id = app_user_id()
    )
  );

CREATE POLICY song_slot_mappings_write ON "public"."song_slot_mappings"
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

-- Enable RLS on song_approvals
ALTER TABLE "public"."song_approvals" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."song_approvals" FORCE ROW LEVEL SECURITY;

CREATE POLICY song_approvals_select ON "public"."song_approvals"
  FOR SELECT USING (
    tenant_id = app_tenant_id()
    AND EXISTS (
      SELECT 1 FROM "public"."memberships"
      WHERE tenant_id = app_tenant_id()
        AND user_id = app_user_id()
        AND role IN ('admin', 'editor')
    )
  );

CREATE POLICY song_approvals_write ON "public"."song_approvals"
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

-- Enable RLS on song_melody_fingerprint
ALTER TABLE "public"."song_melody_fingerprint" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."song_melody_fingerprint" FORCE ROW LEVEL SECURITY;

CREATE POLICY song_melody_fingerprint_select ON "public"."song_melody_fingerprint"
  FOR SELECT USING (
    tenant_id = app_tenant_id()
    AND EXISTS (
      SELECT 1 FROM "public"."memberships"
      WHERE tenant_id = app_tenant_id()
        AND user_id = app_user_id()
        AND role IN ('admin', 'editor')
    )
  );

CREATE POLICY song_melody_fingerprint_write ON "public"."song_melody_fingerprint"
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

-- Enable RLS on song_lyrics_embedding
ALTER TABLE "public"."song_lyrics_embedding" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."song_lyrics_embedding" FORCE ROW LEVEL SECURITY;

CREATE POLICY song_lyrics_embedding_select ON "public"."song_lyrics_embedding"
  FOR SELECT USING (
    tenant_id = app_tenant_id()
    AND EXISTS (
      SELECT 1 FROM "public"."memberships"
      WHERE tenant_id = app_tenant_id()
        AND user_id = app_user_id()
        AND role IN ('admin', 'editor')
    )
  );

CREATE POLICY song_lyrics_embedding_write ON "public"."song_lyrics_embedding"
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

-- global_songs: NO RLS (read-only reference catalogue)
-- Tenants import from this into their private library

-- Enable RLS on global_song_scores
ALTER TABLE "public"."global_song_scores" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."global_song_scores" FORCE ROW LEVEL SECURITY;

CREATE POLICY global_song_scores_select ON "public"."global_song_scores"
  FOR SELECT USING (true);

-- Enable RLS on global_song_tracks
ALTER TABLE "public"."global_song_tracks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."global_song_tracks" FORCE ROW LEVEL SECURITY;

CREATE POLICY global_song_tracks_select ON "public"."global_song_tracks"
  FOR SELECT USING (true);

-- Indexes for song queries
CREATE INDEX IF NOT EXISTS songs_tenant_status_idx ON "public"."songs" (tenant_id, status);
CREATE INDEX IF NOT EXISTS songs_tenant_submitted_idx ON "public"."songs" (tenant_id, submitted_by);
CREATE INDEX IF NOT EXISTS song_scores_song_idx ON "public"."song_scores" (song_id);
CREATE INDEX IF NOT EXISTS song_tracks_song_idx ON "public"."song_tracks" (song_id);
CREATE INDEX IF NOT EXISTS song_lyrics_song_idx ON "public"."song_lyrics" (song_id);
CREATE INDEX IF NOT EXISTS song_tag_links_song_idx ON "public"."song_tag_links" (song_id);
CREATE INDEX IF NOT EXISTS song_slot_mappings_song_idx ON "public"."song_slot_mappings" (song_id);
CREATE INDEX IF NOT EXISTS song_approvals_song_idx ON "public"."song_approvals" (song_id);
CREATE INDEX IF NOT EXISTS global_songs_search_idx ON "public"."global_songs" USING GIN (to_tsvector('english', title || ' ' || COALESCE(composer, '') || ' ' || COALESCE(arranger, '')));