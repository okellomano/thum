import {
  pgTable,
  pgEnum,
  uuid,
  text,
  timestamp,
  unique,
  boolean,
  pgSchema,
  integer,
  jsonb,
} from "drizzle-orm/pg-core";

export const memberRole = pgEnum("member_role", [
  "admin",
  "editor",
  "member",
  "guest",
]);

// One row per choir. This IS the isolation boundary.
export const tenants = pgTable("tenants", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  parish: text("parish"),
  liturgicalTradition: text("liturgical_tradition").notNull().default("roman"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// A person. Global: one account can belong to many choirs.
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  displayName: text("display_name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// The link between a person and a choir, carrying their role there.
export const memberships = pgTable(
  "memberships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: memberRole("role").notNull().default("member"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [unique("memberships_tenant_user_uq").on(t.tenantId, t.userId)],
);

// Credentials table - separate from users, NOT subject to RLS
// Allows login lookup without tenant context
export const credentials = pgTable("credentials", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// Invites - tenant-scoped, with RLS
export const invites = pgTable(
  "invites",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    role: memberRole("role").notNull().default("member"),
    email: text("email"), // optional: restrict to specific email
    maxUses: integer("max_uses").notNull().default(1),
    uses: integer("uses").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [unique("invites_tenant_token_uq").on(t.tenantId, t.tokenHash)],
);

// Phase 3: RBAC - Permission Areas
export const permissionArea = pgEnum("permission_area", [
  "song_library",
  "mass_planner",
  "member_directory",
  "communications",
  "financials",
]);

export const permissionAction = pgEnum("permission_action", [
  "create",
  "read",
  "update",
  "delete",
  "approve",
  "manage_roles",
]);

// Permission groups defined per tenant
export const permissionGroups = pgTable(
  "permission_groups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [unique("permission_groups_tenant_name_uq").on(t.tenantId, t.name)],
);

// Grants: which area/action combinations a group has
export const permissionGrants = pgTable(
  "permission_grants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => permissionGroups.id, { onDelete: "cascade" }),
    area: permissionArea("area").notNull(),
    action: permissionAction("action").notNull(),
  },
  (t) => [unique("permission_grants_group_area_action_uq").on(t.groupId, t.area, t.action)],
);

// Group membership: which users belong to which permission group (per tenant)
export const permissionGroupMembers = pgTable(
  "permission_group_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => permissionGroups.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
  },
  (t) => [unique("permission_group_members_group_user_tenant_uq").on(t.groupId, t.userId, t.tenantId)],
);

// Phase 3: Immutable Audit Log
export const auditEventType = pgEnum("audit_event_type", [
  "role_change",
  "song_add",
  "song_delete",
  "plan_edit",
  "plan_approval",
  "invite_use",
  "member_add",
  "member_remove",
  "permission_grant",
  "permission_revoke",
  "group_create",
  "group_delete",
  "tenant_create",
  "tenant_update",
  "user_create",
  "user_update",
]);

export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    eventType: auditEventType("event_type").notNull(),
    entityType: text("entity_type").notNull(), // e.g., "song", "plan", "membership"
    entityId: uuid("entity_id"), // optional reference to the affected entity
    previousValue: text("previous_value"), // JSON string of previous state
    newValue: text("new_value"), // JSON string of new state
    metadata: text("metadata"), // JSON string for additional context
    prevHash: text("prev_hash"), // Hash of previous log entry (hash chaining)
    computedHash: text("computed_hash"), // Hash of this entry for chain verification
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    // Index for efficient querying by tenant and time
    // Note: actual index creation will be in migration
  ],
);

// Phase 4: Song Library

export const songStatus = pgEnum("song_status", [
  "draft",
  "pending",
  "approved",
  "rejected",
  "archived",
]);

export const voicePart = pgEnum("voice_part", [
  "soprano",
  "alto",
  "tenor",
  "bass",
  "other",
]);

export const fileType = pgEnum("file_type", [
  "pdf",
  "musicxml",
  "audio",
  "image",
  "other",
]);

// Songs - core metadata, tenant-scoped
export const songs = pgTable(
  "songs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    composer: text("composer"),
    arranger: text("arranger"),
    lyricist: text("lyricist"),
    keySignature: text("key_signature"),
    timeSignature: text("time_signature"),
    tempo: text("tempo"),
    language: text("language"),
    copyright: text("copyright"),
    ccliNumber: text("ccli_number"),
    publisher: text("publisher"),
    yearPublished: integer("year_published"),
    description: text("description"),
    status: songStatus("status").notNull().default("draft"),
    submittedBy: uuid("submitted_by")
      .notNull()
      .references(() => users.id),
    approvedBy: uuid("approved_by").references(() => users.id),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [unique("songs_tenant_title_uq").on(t.tenantId, t.title)],
);

// Song Scores - PDF/MusicXML files
export const songScores = pgTable(
  "song_scores",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    songId: uuid("song_id")
      .notNull()
      .references(() => songs.id, { onDelete: "cascade" }),
    fileType: fileType("file_type").notNull(),
    storageKey: text("storage_key").notNull(), // e.g., tenants/{tenantId}/songs/{songId}/score.pdf
    fileName: text("file_name").notNull(),
    fileSize: integer("file_size").notNull(),
    mimeType: text("mime_type").notNull(),
    checksum: text("checksum"), // SHA-256 for integrity
    pageCount: integer("page_count"),
    isPrimary: boolean("is_primary").default(false), // main score vs alternate
    uploadedBy: uuid("uploaded_by")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    // Ensure only one primary score per song
    unique("song_scores_song_primary_uq").on(t.songId, t.isPrimary),
  ],
);

// Song Tracks - voice part audio files
export const songTracks = pgTable(
  "song_tracks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    songId: uuid("song_id")
      .notNull()
      .references(() => songs.id, { onDelete: "cascade" }),
    voicePart: voicePart("voice_part").notNull(),
    storageKey: text("storage_key").notNull(), // e.g., tenants/{tenantId}/songs/{songId}/soprano.mp3
    fileName: text("file_name").notNull(),
    fileSize: integer("file_size").notNull(),
    mimeType: text("mime_type").notNull(),
    checksum: text("checksum"),
    duration: integer("duration"), // seconds
    sampleRate: integer("sample_rate"),
    bitRate: integer("bit_rate"),
    uploadedBy: uuid("uploaded_by")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    unique("song_tracks_song_voice_part_uq").on(t.songId, t.voicePart),
  ],
);

// Song Lyrics - full text with metadata
export const songLyrics = pgTable(
  "song_lyrics",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    songId: uuid("song_id")
      .notNull()
      .unique()
      .references(() => songs.id, { onDelete: "cascade" }),
    fullText: text("full_text").notNull(),
    verses: jsonb("verses"), // structured: [{number: 1, text: "..."}, {number: "refrain", text: "..."}]
    language: text("language").default("en"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
);

// Song Tags - flexible tagging system
export const songTags = pgTable(
  "song_tags",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    color: text("color"), // hex color for UI
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [unique("song_tags_tenant_name_uq").on(t.tenantId, t.name)],
);

// Song <-> Tag many-to-many
export const songTagLinks = pgTable(
  "song_tag_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    songId: uuid("song_id")
      .notNull()
      .references(() => songs.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => songTags.id, { onDelete: "cascade" }),
  },
  (t) => [unique("song_tag_links_song_tag_uq").on(t.songId, t.tagId)],
);

// Liturgical Slot mappings (for Mass planner integration)
export const liturgicalSlot = pgEnum("liturgical_slot", [
  "entrance",
  "kyrie",
  "gloria",
  "responsorial_psalm",
  "gospel_acclamation",
  "credo",
  "offertory",
  "sanctus",
  "memorial_acclamation",
  "agnus_dei",
  "communion",
  "recessional",
  "other",
]);

export const songSlotMappings = pgTable(
  "song_slot_mappings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    songId: uuid("song_id")
      .notNull()
      .references(() => songs.id, { onDelete: "cascade" }),
    slot: liturgicalSlot("slot").notNull(),
    season: text("season"), // e.g., "advent", "christmas", "lent", "easter", "ordinary"
    feastDay: text("feast_day"), // optional specific feast
    isDefault: boolean("is_default").default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [unique("song_slot_mappings_song_slot_season_uq").on(t.songId, t.slot, t.season)],
);

// Song Approval Workflow - tracks approval history
export const songApprovals = pgTable(
  "song_approvals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    songId: uuid("song_id")
      .notNull()
      .references(() => songs.id, { onDelete: "cascade" }),
    reviewerId: uuid("reviewer_id")
      .notNull()
      .references(() => users.id),
    action: text("action").notNull(), // "approve", "reject", "request_changes"
    comment: text("comment"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
);

// Melody Fingerprint - for AI melody search (Phase 8)
export const songMelodyFingerprint = pgTable(
  "song_melody_fingerprint",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    songId: uuid("song_id")
      .notNull()
      .unique()
      .references(() => songs.id, { onDelete: "cascade" }),
    contourEmbedding: jsonb("contour_embedding"), // pitch contour vector
    intervalNGrams: jsonb("interval_ngrams"), // n-gram hash for fast matching
    keyNormalized: boolean("key_normalized").default(true),
    tempoNormalized: boolean("tempo_normalized").default(true),
    generatedAt: timestamp("generated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
);

// Lyrics Embedding - for AI lyrics search (Phase 8)
export const songLyricsEmbedding = pgTable(
  "song_lyrics_embedding",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    songId: uuid("song_id")
      .notNull()
      .unique()
      .references(() => songs.id, { onDelete: "cascade" }),
    embedding: jsonb("embedding"), // SBERT vector
    model: text("model").notNull(), // e.g., "sentence-transformers/all-MiniLM-L6-v2"
    generatedAt: timestamp("generated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
);

// Global Reference Catalogue (read-only, shared across tenants)
export const globalSongs = pgTable(
  "global_songs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    composer: text("composer"),
    arranger: text("arranger"),
    lyricist: text("lyricist"),
    keySignature: text("key_signature"),
    timeSignature: text("time_signature"),
    tempo: text("tempo"),
    language: text("language"),
    copyright: text("copyright"),
    ccliNumber: text("ccli_number"),
    publisher: text("publisher"),
    yearPublished: integer("year_published"),
    description: text("description"),
    liturgicalSlots: jsonb("liturgical_slots"), // [{slot, season}]
    tags: jsonb("tags"),
    source: text("source"), // e.g., "hymnary.org", "ccli", "public_domain"
    sourceUrl: text("source_url"),
    isPublicDomain: boolean("is_public_domain").default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [unique("global_songs_title_uq").on(t.title)],
);

// Global Song Scores
export const globalSongScores = pgTable(
  "global_song_scores",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    globalSongId: uuid("global_song_id")
      .notNull()
      .references(() => globalSongs.id, { onDelete: "cascade" }),
    fileType: fileType("file_type").notNull(),
    storageKey: text("storage_key").notNull(),
    fileName: text("file_name").notNull(),
    fileSize: integer("file_size").notNull(),
    mimeType: text("mime_type").notNull(),
    checksum: text("checksum"),
    pageCount: integer("page_count"),
    isPrimary: boolean("is_primary").default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
);

// Global Song Tracks
export const globalSongTracks = pgTable(
  "global_song_tracks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    globalSongId: uuid("global_song_id")
      .notNull()
      .references(() => globalSongs.id, { onDelete: "cascade" }),
    voicePart: voicePart("voice_part").notNull(),
    storageKey: text("storage_key").notNull(),
    fileName: text("file_name").notNull(),
    fileSize: integer("file_size").notNull(),
    mimeType: text("mime_type").notNull(),
    checksum: text("checksum"),
    duration: integer("duration"),
    sampleRate: integer("sample_rate"),
    bitRate: integer("bit_rate"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
);

// Phase 6: Mass Planner

export const planStatus = pgEnum("plan_status", [
  "draft",
  "pending_suggestions",
  "approved",
  "locked",
  "distributed",
]);

export const planSlot = pgEnum("plan_slot", [
  "entrance",
  "kyrie",
  "gloria",
  "responsorial_psalm",
  "gospel_acclamation",
  "credo",
  "offertory",
  "sanctus",
  "memorial_acclamation",
  "agnus_dei",
  "communion",
  "recessional",
]);

export const suggestionStatus = pgEnum("suggestion_status", [
  "pending",
  "approved",
  "rejected",
  "withdrawn",
]);

export const liturgicalSeason = pgEnum("liturgical_season", [
  "advent",
  "christmas",
  "ordinary_time_before_lent",
  "lent",
  "holy_week",
  "easter_triduum",
  "easter",
  "ordinary_time_after_pentecost",
]);

export const rubricSeverity = pgEnum("rubric_severity", [
  "error",     // hard constraint, cannot be violated
  "warning",   // soft constraint, should be followed
  "info",      // informational
]);

// Mass Plans - one per Sunday/feast day
export const massPlans = pgTable(
  "mass_plans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    date: text("date").notNull(), // ISO date string YYYY-MM-DD
    liturgicalSeason: liturgicalSeason("liturgical_season"),
    feastDay: text("feast_day"), // e.g., "Christmas", "Assumption"
    feastRank: text("feast_rank"), // solemnity, feast, memorial, optional_memorial
    color: text("color"), // liturgical color: white, red, green, violet, rose, black
    status: planStatus("status").notNull().default("draft"),
    title: text("title"), // optional custom title
    notes: text("notes"), // director's notes
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    approvedBy: uuid("approved_by").references(() => users.id),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    distributedAt: timestamp("distributed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    unique("mass_plans_tenant_date_uq").on(t.tenantId, t.date),
    // Index for querying by date range
  ],
);

// Plan Slots - fixed liturgical structure per plan
export const planSlots = pgTable(
  "plan_slots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => massPlans.id, { onDelete: "cascade" }),
    slot: planSlot("slot").notNull(),
    slotOrder: integer("slot_order").notNull(), // fixed order in liturgy
    isRequired: boolean("is_required").default(false), // some slots optional per rubrics
    rubricNotes: text("rubric_notes"), // e.g., "Gloria omitted during Advent/Lent"
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [unique("plan_slots_plan_slot_uq").on(t.planId, t.slot)],
);

// Plan Slot Assignments - song assigned to a slot
export const planSlotAssignments = pgTable(
  "plan_slot_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => massPlans.id, { onDelete: "cascade" }),
    slotId: uuid("slot_id")
      .notNull()
      .references(() => planSlots.id, { onDelete: "cascade" }),
    songId: uuid("song_id")
      .notNull()
      .references(() => songs.id, { onDelete: "cascade" }),
    assignedBy: uuid("assigned_by")
      .notNull()
      .references(() => users.id),
    assignedAt: timestamp("assigned_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    notes: text("notes"), // e.g., "use verse 1 only", "transpose to G"
  },
  (t) => [unique("plan_slot_assignments_slot_uq").on(t.slotId)],
);

// Suggestions - collaborative workflow for members to propose songs
export const planSuggestions = pgTable(
  "plan_suggestions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => massPlans.id, { onDelete: "cascade" }),
    slotId: uuid("slot_id")
      .notNull()
      .references(() => planSlots.id, { onDelete: "cascade" }),
    songId: uuid("song_id")
      .notNull()
      .references(() => songs.id, { onDelete: "cascade" }),
    suggestedBy: uuid("suggested_by")
      .notNull()
      .references(() => users.id),
    status: suggestionStatus("status").notNull().default("pending"),
    reason: text("reason"), // why this song fits
    reviewedBy: uuid("reviewed_by").references(() => users.id),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewComment: text("review_comment"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [unique("plan_suggestions_plan_song_uq").on(t.planId, t.songId)],
);

// Liturgical Calendar Cache - precomputed from romcal for fast queries
export const liturgicalCalendar = pgTable(
  "liturgical_calendar",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    date: text("date").notNull(), // ISO date string YYYY-MM-DD
    season: liturgicalSeason("season").notNull(),
    feastDay: text("feast_day"),
    feastRank: text("feast_rank"), // solemnity, feast, memorial, optional_memorial
    color: text("color").notNull(), // white, red, green, violet, rose, black
    readings: jsonb("readings"), // {first, psalm, second, gospel}
    antiphons: jsonb("antiphons"), // {entrance, communion, offertory}
    rubricNotes: text("rubric_notes"), // special rubrics for this day
    // Computed fields for planner UI
    isHolyDayOfObligation: boolean("is_holy_day_of_obligation").default(false),
    gloriaRequired: boolean("gloria_required").default(true),
    creedRequired: boolean("creed_required").default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    unique("liturgical_calendar_tenant_date_uq").on(t.tenantId, t.date),
  ],
);

// Rubric Rules - data-driven liturgical constraints
export const rubricRules = pgTable(
  "rubric_rules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description").notNull(),
    severity: rubricSeverity("severity").notNull().default("warning"),
    // Conditions when rule applies (JSON logic)
    condition: jsonb("condition").notNull(), // e.g., {season: "lent", slot: "gloria"}
    // Action to take when condition matches
    action: jsonb("action").notNull(), // e.g., {type: "forbid_slot", slot: "gloria"}
    // Applies to which traditions
    traditions: text("traditions").array().default(["roman"]),
    isActive: boolean("is_active").default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
);

// PDF Outputs - track generated PDFs
export const pdfOutputs = pgTable(
  "pdf_outputs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    planId: uuid("plan_id")
      .notNull()
      .references(() => massPlans.id, { onDelete: "cascade" }),
    type: text("type").notNull(), // "lead_sheet", "full_score", "organist", "cantor", "choir"
    storageKey: text("storage_key").notNull(),
    fileName: text("file_name").notNull(),
    fileSize: integer("file_size").notNull(),
    mimeType: text("mime_type").notNull(),
    checksum: text("checksum"),
    pageCount: integer("page_count"),
    generatedBy: uuid("generated_by")
      .notNull()
      .references(() => users.id),
    options: jsonb("options"), // {includeAnnotations, pageSize, fontSize, etc.}
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
);

// Phase 7: Live Rehearsal

export const rehearsalStatus = pgEnum("rehearsal_status", [
  "scheduled",
  "live",
  "paused",
  "ended",
]);

export const participantRole = pgEnum("participant_role", [
  "conductor",
  "singer",
  "accompanist",
]);

// Rehearsals - scheduled live sessions
export const rehearsals = pgTable(
  "rehearsals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
    durationMinutes: integer("duration_minutes").default(90),
    planId: uuid("plan_id").references(() => massPlans.id),
    status: rehearsalStatus("status").notNull().default("scheduled"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
);

// Rehearsal Participants - who is in the rehearsal
export const rehearsalParticipants = pgTable(
  "rehearsal_participants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    rehearsalId: uuid("rehearsal_id")
      .notNull()
      .references(() => rehearsals.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: participantRole("role").notNull().default("singer"),
    joinedAt: timestamp("joined_at", { withTimezone: true }),
    leftAt: timestamp("left_at", { withTimezone: true }),
  },
  (t) => [unique("rehearsal_participants_rehearsal_user_uq").on(t.rehearsalId, t.userId)],
);

// Rehearsal Annotations - vector stroke data shared in real-time
export const rehearsalAnnotations = pgTable(
  "rehearsal_annotations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    rehearsalId: uuid("rehearsal_id")
      .notNull()
      .references(() => rehearsals.id, { onDelete: "cascade" }),
    scoreId: uuid("score_id")
      .notNull()
      .references(() => songScores.id),
    pageNumber: integer("page_number").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    // Vector stroke data as JSON
    strokes: jsonb("strokes").notNull(), // [{type, points: [{x,y,pressure,time}], color, width, tool}]
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
);

// Rehearsal Sync State - current page, tempo, playback state
export const rehearsalSyncState = pgTable(
  "rehearsal_sync_state",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    rehearsalId: uuid("rehearsal_id")
      .notNull()
      .unique()
      .references(() => rehearsals.id, { onDelete: "cascade" }),
    conductorId: uuid("conductor_id").references(() => users.id),
    currentScoreId: uuid("current_score_id").references(() => songScores.id),
    currentPage: integer("current_page").default(1),
    tempo: integer("tempo").default(100),
    isPlaying: boolean("is_playing").default(false),
    loopStart: integer("loop_start"),
    loopEnd: integer("loop_end"),
    lastUpdate: timestamp("last_update", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
);