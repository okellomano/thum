/**
 * Local SQLite schema for offline-first song library
 * Mirrors the server schema but optimized for local queries
 */

export const LOCAL_TABLES = {
  SONGS: 'songs',
  SCORES: 'song_scores',
  TRACKS: 'song_tracks',
  LYRICS: 'song_lyrics',
  TAGS: 'song_tags',
  TAG_LINKS: 'song_tag_links',
  SLOT_MAPPINGS: 'song_slot_mappings',
  ANNOTATIONS: 'annotations',
  PRACTICE_LISTS: 'practice_lists',
  PRACTICE_ITEMS: 'practice_items',
  SYNC_METADATA: 'sync_metadata',
} as const;

export const CREATE_TABLES_SQL = `
-- Songs table
CREATE TABLE IF NOT EXISTS ${LOCAL_TABLES.SONGS} (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  title TEXT NOT NULL,
  composer TEXT,
  arranger TEXT,
  lyricist TEXT,
  key_signature TEXT,
  time_signature TEXT,
  tempo TEXT,
  language TEXT,
  copyright TEXT,
  ccli_number TEXT,
  publisher TEXT,
  year_published INTEGER,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  submitted_by TEXT,
  approved_by TEXT,
  approved_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  -- Sync metadata
  server_updated_at TEXT,
  local_dirty INTEGER DEFAULT 0,
  deleted INTEGER DEFAULT 0
);

-- Scores table
CREATE TABLE IF NOT EXISTS ${LOCAL_TABLES.SCORES} (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  song_id TEXT NOT NULL,
  file_type TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  mime_type TEXT NOT NULL,
  checksum TEXT,
  page_count INTEGER,
  is_primary INTEGER DEFAULT 0,
  uploaded_by TEXT,
  created_at TEXT NOT NULL,
  -- Local file path for offline access
  local_path TEXT,
  downloaded_at TEXT,
  download_progress REAL DEFAULT 0,
  -- Sync metadata
  server_updated_at TEXT,
  local_dirty INTEGER DEFAULT 0,
  deleted INTEGER DEFAULT 0,
  FOREIGN KEY (song_id) REFERENCES ${LOCAL_TABLES.SONGS}(id)
);

-- Tracks table
CREATE TABLE IF NOT EXISTS ${LOCAL_TABLES.TRACKS} (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  song_id TEXT NOT NULL,
  voice_part TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  mime_type TEXT NOT NULL,
  checksum TEXT,
  duration INTEGER,
  sample_rate INTEGER,
  bit_rate INTEGER,
  uploaded_by TEXT,
  created_at TEXT NOT NULL,
  -- Local file path for offline access
  local_path TEXT,
  downloaded_at TEXT,
  download_progress REAL DEFAULT 0,
  -- Sync metadata
  server_updated_at TEXT,
  local_dirty INTEGER DEFAULT 0,
  deleted INTEGER DEFAULT 0,
  FOREIGN KEY (song_id) REFERENCES ${LOCAL_TABLES.SONGS}(id)
);

-- Lyrics table
CREATE TABLE IF NOT EXISTS ${LOCAL_TABLES.LYRICS} (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  song_id TEXT NOT NULL UNIQUE,
  full_text TEXT NOT NULL,
  verses TEXT, -- JSON
  language TEXT DEFAULT 'en',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  -- Sync metadata
  server_updated_at TEXT,
  local_dirty INTEGER DEFAULT 0,
  deleted INTEGER DEFAULT 0,
  FOREIGN KEY (song_id) REFERENCES ${LOCAL_TABLES.SONGS}(id)
);

-- Tags table
CREATE TABLE IF NOT EXISTS ${LOCAL_TABLES.TAGS} (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  name TEXT NOT NULL,
  color TEXT,
  created_at TEXT NOT NULL,
  -- Sync metadata
  server_updated_at TEXT,
  local_dirty INTEGER DEFAULT 0,
  deleted INTEGER DEFAULT 0
);

-- Tag links table
CREATE TABLE IF NOT EXISTS ${LOCAL_TABLES.TAG_LINKS} (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  song_id TEXT NOT NULL,
  tag_id TEXT NOT NULL,
  -- Sync metadata
  server_updated_at TEXT,
  local_dirty INTEGER DEFAULT 0,
  deleted INTEGER DEFAULT 0,
  FOREIGN KEY (song_id) REFERENCES ${LOCAL_TABLES.SONGS}(id),
  FOREIGN KEY (tag_id) REFERENCES ${LOCAL_TABLES.TAGS}(id),
  UNIQUE(song_id, tag_id)
);

-- Slot mappings table
CREATE TABLE IF NOT EXISTS ${LOCAL_TABLES.SLOT_MAPPINGS} (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  song_id TEXT NOT NULL,
  slot TEXT NOT NULL,
  season TEXT,
  feast_day TEXT,
  is_default INTEGER DEFAULT 0,
  created_at TEXT NOT NULL,
  -- Sync metadata
  server_updated_at TEXT,
  local_dirty INTEGER DEFAULT 0,
  deleted INTEGER DEFAULT 0,
  FOREIGN KEY (song_id) REFERENCES ${LOCAL_TABLES.SONGS}(id)
);

-- Annotations table (vector stroke JSON)
CREATE TABLE IF NOT EXISTS ${LOCAL_TABLES.ANNOTATIONS} (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  song_id TEXT NOT NULL,
  score_id TEXT NOT NULL,
  page_number INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  -- Vector stroke data as JSON: [{type: 'pen', points: [{x,y,pressure,time}], color, width}]
  strokes TEXT NOT NULL, -- JSON array of strokes
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  -- Sync metadata
  server_id TEXT, -- null if created locally
  server_updated_at TEXT,
  local_dirty INTEGER DEFAULT 0,
  deleted INTEGER DEFAULT 0,
  FOREIGN KEY (song_id) REFERENCES ${LOCAL_TABLES.SONGS}(id),
  FOREIGN KEY (score_id) REFERENCES scores(id)
);

-- Practice lists
CREATE TABLE IF NOT EXISTS ${LOCAL_TABLES.PRACTICE_LISTS} (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  color TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  -- Sync metadata
  server_id TEXT,
  server_updated_at TEXT,
  local_dirty INTEGER DEFAULT 0,
  deleted INTEGER DEFAULT 0
);

-- Practice items (songs in a practice list)
CREATE TABLE IF NOT EXISTS ${LOCAL_TABLES.PRACTICE_ITEMS} (
  id TEXT PRIMARY KEY,
  practice_list_id TEXT NOT NULL,
  song_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  personal_notes TEXT,
  progress INTEGER DEFAULT 0, -- 0-100
  last_practiced_at TEXT,
  created_at TEXT NOT NULL,
  -- Sync metadata
  server_id TEXT,
  server_updated_at TEXT,
  local_dirty INTEGER DEFAULT 0,
  deleted INTEGER DEFAULT 0,
  FOREIGN KEY (practice_list_id) REFERENCES ${LOCAL_TABLES.PRACTICE_LISTS}(id),
  FOREIGN KEY (song_id) REFERENCES ${LOCAL_TABLES.SONGS}(id)
);

-- Sync metadata table (tracks last sync time per entity type)
CREATE TABLE IF NOT EXISTS ${LOCAL_TABLES.SYNC_METADATA} (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_songs_tenant_status ON ${LOCAL_TABLES.SONGS}(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_songs_tenant_title ON ${LOCAL_TABLES.SONGS}(tenant_id, title);
CREATE INDEX IF NOT EXISTS idx_scores_song ON ${LOCAL_TABLES.SCORES}(song_id);
CREATE INDEX IF NOT EXISTS idx_tracks_song ON ${LOCAL_TABLES.TRACKS}(song_id);
CREATE INDEX IF NOT EXISTS idx_lyrics_song ON ${LOCAL_TABLES.LYRICS}(song_id);
CREATE INDEX IF NOT EXISTS idx_tag_links_song ON ${LOCAL_TABLES.TAG_LINKS}(song_id);
CREATE INDEX IF NOT EXISTS idx_slot_mappings_song ON ${LOCAL_TABLES.SLOT_MAPPINGS}(song_id);
CREATE INDEX IF NOT EXISTS idx_annotations_song_page ON ${LOCAL_TABLES.ANNOTATIONS}(song_id, page_number);
CREATE INDEX IF NOT EXISTS idx_practice_items_list ON ${LOCAL_TABLES.PRACTICE_ITEMS}(practice_list_id);
CREATE INDEX IF NOT EXISTS idx_practice_items_song ON ${LOCAL_TABLES.PRACTICE_ITEMS}(song_id);
`;

export const DROP_TABLES_SQL = `
DROP TABLE IF EXISTS ${LOCAL_TABLES.PRACTICE_ITEMS};
DROP TABLE IF EXISTS ${LOCAL_TABLES.PRACTICE_LISTS};
DROP TABLE IF EXISTS ${LOCAL_TABLES.ANNOTATIONS};
DROP TABLE IF EXISTS ${LOCAL_TABLES.SLOT_MAPPINGS};
DROP TABLE IF EXISTS ${LOCAL_TABLES.TAG_LINKS};
DROP TABLE IF EXISTS ${LOCAL_TABLES.TAGS};
DROP TABLE IF EXISTS ${LOCAL_TABLES.LYRICS};
DROP TABLE IF EXISTS ${LOCAL_TABLES.TRACKS};
DROP TABLE IF EXISTS ${LOCAL_TABLES.SCORES};
DROP TABLE IF EXISTS ${LOCAL_TABLES.SONGS};
DROP TABLE IF EXISTS ${LOCAL_TABLES.SYNC_METADATA};
`;