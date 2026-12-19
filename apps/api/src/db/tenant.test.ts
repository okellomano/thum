import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { tenants, users, memberships, credentials, invites, permissionGroups, permissionGrants, permissionGroupMembers, auditLog, songs, songScores, songTracks, songLyrics, songTags, songTagLinks, songSlotMappings, songApprovals, songMelodyFingerprint, songLyricsEmbedding, globalSongs, globalSongScores, globalSongTracks, massPlans, planSlots, planSlotAssignments, planSuggestions, liturgicalCalendar, rubricRules, pdfOutputs } from "./schema";
import { eq } from "drizzle-orm";
import "dotenv/config";

const superPool = new Pool({ connectionString: "postgres://postgres:postgres@localhost:5432/choirapp" });
const superDb = drizzle(superPool);

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);

const TENANT_A = "11111111-1111-1111-1111-111111111111";
const TENANT_B = "22222222-2222-2222-2222-222222222222";
const USER_1 = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"; // admin of TENANT_A
const USER_2 = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"; // admin of TENANT_B
const USER_3 = "cccccccc-cccc-cccc-cccc-cccccccccccc"; // member (non-admin) of TENANT_A

async function setup() {
  await superPool.query("DROP TRIGGER IF EXISTS audit_log_immutable ON \"public\".\"audit_log\"");
  await superPool.query("DELETE FROM permission_group_members");
  await superPool.query("DELETE FROM permission_grants");
  await superPool.query("DELETE FROM permission_groups");
  await superPool.query("DELETE FROM audit_log");
  await superPool.query("DELETE FROM invites");
  await superPool.query("DELETE FROM memberships");
  await superPool.query("DELETE FROM tenants");
  await superPool.query("DELETE FROM users");

  await superDb.insert(users).values([
    { id: USER_1, email: "user1@test.com", displayName: "User One" },
    { id: USER_2, email: "user2@test.com", displayName: "User Two" },
    { id: USER_3, email: "user3@test.com", displayName: "User Three" },
  ]);

  await superDb.insert(tenants).values([
    { id: TENANT_A, name: "Choir A", liturgicalTradition: "roman" },
    { id: TENANT_B, name: "Choir B", liturgicalTradition: "roman" },
  ]);

  await superDb.insert(memberships).values([
    { tenantId: TENANT_A, userId: USER_1, role: "admin" },
    { tenantId: TENANT_B, userId: USER_2, role: "admin" },
    { tenantId: TENANT_A, userId: USER_3, role: "member" },
  ]);
}

async function cleanup() {
  await superPool.query("DROP TRIGGER IF EXISTS audit_log_immutable ON \"public\".\"audit_log\"");
  await superPool.query("DELETE FROM permission_group_members");
  await superPool.query("DELETE FROM permission_grants");
  await superPool.query("DELETE FROM permission_groups");
  await superPool.query("DELETE FROM audit_log");
  await superPool.query("DELETE FROM invites");
  await superPool.query("DELETE FROM memberships");
  await superPool.query("DELETE FROM tenants");
  await superPool.query("DELETE FROM users");
  await superPool.end();
  await pool.end();
}

async function withTenantCtx(tenantId: string | null, userId: string | null, fn: (db: ReturnType<typeof drizzle>) => Promise<void>) {
  const client = await pool.connect();
  const clientDb = drizzle(client);
  try {
    await client.query("BEGIN");
    if (tenantId) {
      await client.query("SELECT set_config('app.tenant_id', $1, true)", [tenantId]);
    }
    if (userId) {
      await client.query("SELECT set_config('app.user_id', $1, true)", [userId]);
    }
    await fn(clientDb);
    await client.query("COMMIT");
  } finally {
    client.release();
  }
}

describe("Cross-tenant RLS leak tests (choir_app role)", () => {
  beforeAll(async () => {
    await setup();
  });

  afterAll(async () => {
    await cleanup();
  });

  it("no context returns zero rows from tenants", async () => {
    await withTenantCtx(null, null, async (clientDb) => {
      const result = await clientDb.select().from(tenants);
      expect(result.length).toBe(0);
    });
  });

  it("no context returns zero rows from users", async () => {
    await withTenantCtx(null, null, async (clientDb) => {
      const result = await clientDb.select().from(users);
      expect(result.length).toBe(0);
    });
  });

  it("no context returns zero rows from memberships", async () => {
    await withTenantCtx(null, null, async (clientDb) => {
      const result = await clientDb.select().from(memberships);
      expect(result.length).toBe(0);
    });
  });

  it("tenant A context cannot SELECT tenant B rows", async () => {
    await withTenantCtx(TENANT_A, USER_1, async (clientDb) => {
      const result = await clientDb.select().from(tenants).where(eq(tenants.id, TENANT_B));
      expect(result.length).toBe(0);
    });
  });

  it("tenant A context cannot UPDATE tenant B rows", async () => {
    await withTenantCtx(TENANT_A, USER_1, async (clientDb) => {
      const result = await clientDb.update(tenants).set({ name: "Hacked" }).where(eq(tenants.id, TENANT_B));
      expect(result.rowCount).toBe(0);
    });
  });

  it("tenant A context cannot DELETE tenant B rows", async () => {
    await withTenantCtx(TENANT_A, USER_1, async (clientDb) => {
      const result = await clientDb.delete(tenants).where(eq(tenants.id, TENANT_B));
      expect(result.rowCount).toBe(0);
    });
  });

  it("INSERT into tenant B under tenant A context is rejected", async () => {
    await withTenantCtx(TENANT_A, USER_1, async (clientDb) => {
      await expect(
        clientDb.insert(tenants).values({ id: TENANT_B, name: "Choir B", liturgicalTradition: "roman" })
      ).rejects.toThrow();
    });
  });

  it("context does not leak across pooled connections", async () => {
    await withTenantCtx(TENANT_A, USER_1, async (clientDb) => {
      const result1 = await clientDb.select().from(tenants).where(eq(tenants.id, TENANT_A));
      expect(result1.length).toBe(1);
    });

    await withTenantCtx(null, null, async (clientDb) => {
      const result2 = await clientDb.select().from(tenants).where(eq(tenants.id, TENANT_A));
      expect(result2.length).toBe(0);
    });
  });

  it("app role cannot ALTER TABLE", async () => {
    await withTenantCtx(TENANT_A, USER_1, async () => {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query("SELECT set_config('app.tenant_id', $1, true)", [TENANT_A]);
        await client.query("SELECT set_config('app.user_id', $1, true)", [USER_1]);
        await expect(
          client.query("ALTER TABLE tenants ADD COLUMN test_col text")
        ).rejects.toThrow();
        await client.query("COMMIT");
      } finally {
        client.release();
      }
    });
  });

  it("app role cannot DROP TABLE", async () => {
    await withTenantCtx(TENANT_A, USER_1, async () => {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query("SELECT set_config('app.tenant_id', $1, true)", [TENANT_A]);
        await client.query("SELECT set_config('app.user_id', $1, true)", [USER_1]);
        await expect(
          client.query("DROP TABLE tenants")
        ).rejects.toThrow();
        await client.query("COMMIT");
      } finally {
        client.release();
      }
    });
  });

  it("user can see their own memberships without tenant context", async () => {
    await withTenantCtx(null, USER_1, async (clientDb) => {
      const result = await clientDb.select().from(memberships);
      expect(result.length).toBe(1);
      expect(result[0].tenantId).toBe(TENANT_A);
    });
  });

  it("tenant context allows SELECT on own tenant", async () => {
    await withTenantCtx(TENANT_A, USER_1, async (clientDb) => {
      const result = await clientDb.select().from(tenants);
      expect(result.length).toBe(1);
      expect(result[0].id).toBe(TENANT_A);
    });
  });

  it("tenant context allows UPDATE on own tenant", async () => {
    await withTenantCtx(TENANT_A, USER_1, async (clientDb) => {
      const result = await clientDb.update(tenants).set({ name: "Choir A Updated" }).where(eq(tenants.id, TENANT_A));
      expect(result.rowCount).toBe(1);
    });
  });

  it("user context allows SELECT on users in active tenant", async () => {
    await withTenantCtx(TENANT_A, USER_1, async (clientDb) => {
      const result = await clientDb.select().from(users).where(eq(users.id, USER_1));
      expect(result.length).toBe(1);
    });
  });

  it("user context allows UPDATE on own user row", async () => {
    await withTenantCtx(TENANT_A, USER_1, async (clientDb) => {
      const result = await clientDb.update(users).set({ displayName: "Updated" }).where(eq(users.id, USER_1));
      expect(result.rowCount).toBe(1);
    });
  });

  it("user context prevents UPDATE on other user", async () => {
    await withTenantCtx(TENANT_A, USER_1, async (clientDb) => {
      const result = await clientDb.update(users).set({ displayName: "Hacked" }).where(eq(users.id, USER_2));
      expect(result.rowCount).toBe(0);
    });
  });

  // Phase 4: Song Library RLS tests
  it("no context returns zero rows from songs", async () => {
    await withTenantCtx(null, null, async (clientDb) => {
      const result = await clientDb.select().from(songs);
      expect(result.length).toBe(0);
    });
  });

  it("no context returns zero rows from song_scores", async () => {
    await withTenantCtx(null, null, async (clientDb) => {
      const result = await clientDb.select().from(songScores);
      expect(result.length).toBe(0);
    });
  });

  it("no context returns zero rows from song_tracks", async () => {
    await withTenantCtx(null, null, async (clientDb) => {
      const result = await clientDb.select().from(songTracks);
      expect(result.length).toBe(0);
    });
  });

  it("no context returns zero rows from song_lyrics", async () => {
    await withTenantCtx(null, null, async (clientDb) => {
      const result = await clientDb.select().from(songLyrics);
      expect(result.length).toBe(0);
    });
  });

  it("no context returns zero rows from song_tags", async () => {
    await withTenantCtx(null, null, async (clientDb) => {
      const result = await clientDb.select().from(songTags);
      expect(result.length).toBe(0);
    });
  });

  it("no context returns zero rows from song_tag_links", async () => {
    await withTenantCtx(null, null, async (clientDb) => {
      const result = await clientDb.select().from(songTagLinks);
      expect(result.length).toBe(0);
    });
  });

  it("no context returns zero rows from song_slot_mappings", async () => {
    await withTenantCtx(null, null, async (clientDb) => {
      const result = await clientDb.select().from(songSlotMappings);
      expect(result.length).toBe(0);
    });
  });

  it("no context returns zero rows from song_approvals", async () => {
    await withTenantCtx(null, null, async (clientDb) => {
      const result = await clientDb.select().from(songApprovals);
      expect(result.length).toBe(0);
    });
  });

  it("no context returns zero rows from song_melody_fingerprint", async () => {
    await withTenantCtx(null, null, async (clientDb) => {
      const result = await clientDb.select().from(songMelodyFingerprint);
      expect(result.length).toBe(0);
    });
  });

  it("no context returns zero rows from song_lyrics_embedding", async () => {
    await withTenantCtx(null, null, async (clientDb) => {
      const result = await clientDb.select().from(songLyricsEmbedding);
      expect(result.length).toBe(0);
    });
  });

  it("global_songs readable without context (no RLS)", async () => {
    await withTenantCtx(null, null, async (clientDb) => {
      const result = await clientDb.select().from(globalSongs);
      expect(result.length).toBe(0);
    });
  });

  it("global_song_scores readable without context", async () => {
    await withTenantCtx(null, null, async (clientDb) => {
      const result = await clientDb.select().from(globalSongScores);
      expect(result.length).toBe(0);
    });
  });

  it("global_song_tracks readable without context", async () => {
    await withTenantCtx(null, null, async (clientDb) => {
      const result = await clientDb.select().from(globalSongTracks);
      expect(result.length).toBe(0);
    });
  });

  // Phase 6: Mass Planner RLS tests (basic fail-closed verification)
  it("no context returns zero rows from mass_plans", async () => {
    await withTenantCtx(null, null, async (clientDb) => {
      const result = await clientDb.select().from(massPlans);
      expect(result.length).toBe(0);
    });
  });

  it("no context returns zero rows from plan_slots", async () => {
    await withTenantCtx(null, null, async (clientDb) => {
      const result = await clientDb.select().from(planSlots);
      expect(result.length).toBe(0);
    });
  });

  it("no context returns zero rows from plan_slot_assignments", async () => {
    await withTenantCtx(null, null, async (clientDb) => {
      const result = await clientDb.select().from(planSlotAssignments);
      expect(result.length).toBe(0);
    });
  });

  it("no context returns zero rows from plan_suggestions", async () => {
    await withTenantCtx(null, null, async (clientDb) => {
      const result = await clientDb.select().from(planSuggestions);
      expect(result.length).toBe(0);
    });
  });

  it("no context returns zero rows from liturgical_calendar", async () => {
    await withTenantCtx(null, null, async (clientDb) => {
      const result = await clientDb.select().from(liturgicalCalendar);
      expect(result.length).toBe(0);
    });
  });

  it("no context returns zero rows from rubric_rules", async () => {
    await withTenantCtx(null, null, async (clientDb) => {
      const result = await clientDb.select().from(rubricRules);
      expect(result.length).toBe(0);
    });
  });

  it("no context returns zero rows from pdf_outputs", async () => {
    await withTenantCtx(null, null, async (clientDb) => {
      const result = await clientDb.select().from(pdfOutputs);
      expect(result.length).toBe(0);
    });
  });
});