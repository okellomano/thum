import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq, and, inArray, desc, ilike, or, sql } from "drizzle-orm";
import {
  songs,
  songScores,
  songTracks,
  songLyrics,
  songTags,
  songTagLinks,
  songSlotMappings,
  songApprovals,
  songMelodyFingerprint,
  songLyricsEmbedding,
  globalSongs,
  globalSongScores,
  globalSongTracks,
  memberships,
  memberRole,
  auditEventType,
} from "../db/schema";
import {
  CreateSongInput,
  UpdateSongInput,
  SubmitForApprovalInput,
  ApproveSongInput,
  CreateTagInput,
  UpdateTagInput,
  PresignedUploadInput,
  ImportGlobalSongInput,
} from "./schema";
import { withTenant } from "../db/tenant";
import { randomUUID } from "crypto";
import { appendAuditLog } from "../rbac/service";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);

export async function createSong(
  tenantId: string,
  userId: string,
  input: CreateSongInput
) {
  return withTenant(tenantId, userId, async (tx) => {
    const songId = randomUUID();

    const [song] = await tx
      .insert(songs)
      .values({
        id: songId,
        tenantId,
        title: input.title,
        composer: input.composer,
        arranger: input.arranger,
        lyricist: input.lyricist,
        keySignature: input.keySignature,
        timeSignature: input.timeSignature,
        tempo: input.tempo,
        language: input.language,
        copyright: input.copyright,
        ccliNumber: input.ccliNumber,
        publisher: input.publisher,
        yearPublished: input.yearPublished,
        description: input.description,
        status: "draft",
        submittedBy: userId,
      })
      .returning();

    // Create tag links
    if (input.tags && input.tags.length > 0) {
      await tx.insert(songTagLinks).values(
        input.tags.map((tagId) => ({
          tenantId,
          songId,
          tagId,
        }))
      );
    }

    // Create slot mappings
    if (input.slotMappings && input.slotMappings.length > 0) {
      await tx.insert(songSlotMappings).values(
        input.slotMappings.map((m) => ({
          tenantId,
          songId,
          slot: m.slot,
          season: m.season,
          feastDay: m.feastDay,
          isDefault: m.isDefault,
        }))
      );
    }

    // Audit log
    await appendAuditLog(tenantId, userId, "song_add", "song", songId, null, {
      title: song.title,
      composer: song.composer,
      status: song.status,
    }, { source: "manual" });

    return song;
  });
}

export async function getSong(tenantId: string, userId: string, songId: string) {
  return withTenant(tenantId, userId, async (tx) => {
    const [song] = await tx
      .select()
      .from(songs)
      .where(and(eq(songs.id, songId), eq(songs.tenantId, tenantId)))
      .limit(1);

    if (!song) {
      throw new Error("Song not found");
    }

    // Get related data
    const [scores, tracks, lyrics, tags, slotMappings] = await Promise.all([
      tx.select().from(songScores).where(eq(songScores.songId, songId)),
      tx.select().from(songTracks).where(eq(songTracks.songId, songId)),
      tx.select().from(songLyrics).where(eq(songLyrics.songId, songId)).limit(1),
      tx
        .select({ tagId: songTagLinks.tagId, tagName: songTags.name, tagColor: songTags.color })
        .from(songTagLinks)
        .innerJoin(songTags, eq(songTags.id, songTagLinks.tagId))
        .where(eq(songTagLinks.songId, songId)),
      tx.select().from(songSlotMappings).where(eq(songSlotMappings.songId, songId)),
    ]);

    return { song, scores, tracks, lyrics: lyrics[0] || null, tags, slotMappings };
  });
}

export async function listSongs(
  tenantId: string,
  userId: string,
  options: {
    status?: string;
    search?: string;
    tagIds?: string[];
    slot?: string;
    season?: string;
    limit?: number;
    offset?: number;
  } = {}
) {
  return withTenant(tenantId, userId, async (tx) => {
    const conditions = [eq(songs.tenantId, tenantId)];

    if (options.status) {
      conditions.push(eq(songs.status, options.status as any));
    }

    if (options.search) {
      conditions.push(
        or(
          ilike(songs.title, `%${options.search}%`),
          ilike(songs.composer, `%${options.search}%`),
          ilike(songs.arranger, `%${options.search}%`)
        )!
      );
    }

    if (options.tagIds && options.tagIds.length > 0) {
      const songIdsWithTags = await tx
        .select({ songId: songTagLinks.songId })
        .from(songTagLinks)
        .where(
          and(
            eq(songTagLinks.tenantId, tenantId),
            inArray(songTagLinks.tagId, options.tagIds)
          )
        );
      if (songIdsWithTags.length > 0) {
        conditions.push(inArray(songs.id, songIdsWithTags.map((s) => s.songId)));
      } else {
        // No songs match the tags
        return [];
      }
    }

    if (options.slot || options.season) {
      const slotConditions = [eq(songSlotMappings.tenantId, tenantId)];
      if (options.slot) {
        slotConditions.push(eq(songSlotMappings.slot, options.slot as any));
      }
      if (options.season) {
        slotConditions.push(eq(songSlotMappings.season, options.season));
      }
      const songIdsWithSlots = await tx
        .select({ songId: songSlotMappings.songId })
        .from(songSlotMappings)
        .where(and(...slotConditions));
      if (songIdsWithSlots.length > 0) {
        conditions.push(inArray(songs.id, songIdsWithSlots.map((s) => s.songId)));
      } else {
        return [];
      }
    }

    const query = tx
      .select()
      .from(songs)
      .where(and(...conditions))
      .orderBy(desc(songs.updatedAt))
      .limit(options.limit ?? 50)
      .offset(options.offset ?? 0);

    return query;
  });
}

export async function updateSong(
  tenantId: string,
  userId: string,
  songId: string,
  input: UpdateSongInput
) {
  return withTenant(tenantId, userId, async (tx) => {
    const [existing] = await tx
      .select()
      .from(songs)
      .where(and(eq(songs.id, songId), eq(songs.tenantId, tenantId)))
      .limit(1);

    if (!existing) {
      throw new Error("Song not found");
    }

    const updateData: any = { ...input, updatedAt: new Date() };

    // Don't allow status changes through this endpoint
    delete updateData.status;

    const [updated] = await tx
      .update(songs)
      .set(updateData)
      .where(and(eq(songs.id, songId), eq(songs.tenantId, tenantId)))
      .returning();

    // Update tags if provided
    if (input.tags !== undefined) {
      await tx.delete(songTagLinks).where(
        and(eq(songTagLinks.songId, songId), eq(songTagLinks.tenantId, tenantId))
      );
      if (input.tags.length > 0) {
        await tx.insert(songTagLinks).values(
          input.tags.map((tagId) => ({
            tenantId,
            songId,
            tagId,
          }))
        );
      }
    }

    // Update slot mappings if provided
    if (input.slotMappings !== undefined) {
      await tx.delete(songSlotMappings).where(
        and(eq(songSlotMappings.songId, songId), eq(songSlotMappings.tenantId, tenantId))
      );
      if (input.slotMappings.length > 0) {
        await tx.insert(songSlotMappings).values(
          input.slotMappings.map((m) => ({
            tenantId,
            songId,
            slot: m.slot,
            season: m.season,
            feastDay: m.feastDay,
            isDefault: m.isDefault,
          }))
        );
      }
    }

    // Audit log
    await appendAuditLog(tenantId, userId, "song_update", "song", songId, existing, updated, null);

    return updated;
  });
}

export async function submitForApproval(
  tenantId: string,
  userId: string,
  input: SubmitForApprovalInput
) {
  return withTenant(tenantId, userId, async (tx) => {
    const [song] = await tx
      .select()
      .from(songs)
      .where(and(eq(songs.id, input.songId), eq(songs.tenantId, tenantId)))
      .limit(1);

    if (!song) {
      throw new Error("Song not found");
    }

    if (song.status !== "draft") {
      throw new Error("Only draft songs can be submitted for approval");
    }

    const [updated] = await tx
      .update(songs)
      .set({ status: "pending", updatedAt: new Date() })
      .where(eq(songs.id, input.songId))
      .returning();

    // Audit log
    await appendAuditLog(tenantId, userId, "song_add", "song", input.songId, { status: "draft" }, { status: "pending" }, { action: "submit_for_approval" });

    return updated;
  });
}

export async function approveSong(
  tenantId: string,
  userId: string,
  input: ApproveSongInput
) {
  return withTenant(tenantId, userId, async (tx) => {
    const [song] = await tx
      .select()
      .from(songs)
      .where(and(eq(songs.id, input.songId), eq(songs.tenantId, tenantId)))
      .limit(1);

    if (!song) {
      throw new Error("Song not found");
    }

    if (song.status !== "pending") {
      throw new Error("Only pending songs can be approved/rejected");
    }

    const newStatus = input.action === "approve" ? "approved" : input.action === "reject" ? "rejected" : "draft";
    const now = new Date();

    const [updated] = await tx
      .update(songs)
      .set({
        status: newStatus,
        approvedBy: input.action === "approve" ? userId : null,
        approvedAt: input.action === "approve" ? now : null,
        updatedAt: now,
      })
      .where(eq(songs.id, input.songId))
      .returning();

    // Record approval history
    await tx.insert(songApprovals).values({
      tenantId,
      songId: input.songId,
      reviewerId: userId,
      action: input.action,
      comment: input.comment,
    });

    // Audit log
    await appendAuditLog(tenantId, userId, "song_approval", "song", input.songId, { status: "pending" }, { status: newStatus }, { action: input.action, comment: input.comment });

    return updated;
  });
}

export async function deleteSong(tenantId: string, userId: string, songId: string) {
  return withTenant(tenantId, userId, async (tx) => {
    const [song] = await tx
      .select()
      .from(songs)
      .where(and(eq(songs.id, songId), eq(songs.tenantId, tenantId)))
      .limit(1);

    if (!song) {
      throw new Error("Song not found");
    }

    if (song.status === "approved") {
      throw new Error("Cannot delete approved songs, archive instead");
    }

    await tx.delete(songs).where(and(eq(songs.id, songId), eq(songs.tenantId, tenantId)));

    // Audit log
    await appendAuditLog(tenantId, userId, "song_delete", "song", songId, song, null, null);

    return { success: true };
  });
}

// Tag management
export async function createTag(tenantId: string, userId: string, input: CreateTagInput) {
  return withTenant(tenantId, userId, async (tx) => {
    const [tag] = await tx
      .insert(songTags)
      .values({ tenantId, name: input.name, color: input.color })
      .returning();
    return tag;
  });
}

export async function listTags(tenantId: string, userId: string) {
  return withTenant(tenantId, userId, async (tx) => {
    return tx.select().from(songTags).where(eq(songTags.tenantId, tenantId));
  });
}

export async function updateTag(tenantId: string, userId: string, tagId: string, input: UpdateTagInput) {
  return withTenant(tenantId, userId, async (tx) => {
    const [tag] = await tx
      .update(songTags)
      .set({ ...input, updatedAt: new Date() })
      .where(and(eq(songTags.id, tagId), eq(songTags.tenantId, tenantId)))
      .returning();
    return tag;
  });
}

export async function deleteTag(tenantId: string, userId: string, tagId: string) {
  return withTenant(tenantId, userId, async (tx) => {
    await tx.delete(songTags).where(and(eq(songTags.id, tagId), eq(songTags.tenantId, tenantId)));
    return { success: true };
  });
}

// Presigned URL for uploads
export async function getPresignedUploadUrl(
  tenantId: string,
  userId: string,
  input: PresignedUploadInput
) {
  return withTenant(tenantId, userId, async (tx) => {
    // Verify user has permission
    const membership = await tx
      .select()
      .from(memberships)
      .where(
        and(
          eq(memberships.tenantId, tenantId),
          eq(memberships.userId, userId),
          or(
            eq(memberships.role, "admin"),
            eq(memberships.role, "editor")
          )
        )
      )
      .limit(1);

    if (membership.length === 0) {
      throw new Error("Not authorized to upload files");
    }

    // Validate song exists if provided
    if (input.songId) {
      const [song] = await tx
        .select()
        .from(songs)
        .where(and(eq(songs.id, input.songId), eq(songs.tenantId, tenantId)))
        .limit(1);

      if (!song) {
        throw new Error("Song not found");
      }
    }

    // Generate storage key
    const fileExt = input.fileName.split(".").pop()?.toLowerCase() || "";
    const storageKey = input.songId
      ? `tenants/${tenantId}/songs/${input.songId}/${input.fileType}/${randomUUID()}.${fileExt}`
      : `tenants/${tenantId}/temp/${randomUUID()}.${fileExt}`;

    // In production, this would generate a presigned S3/R2/RustFS URL
    // For now, return the storage key that the client should upload to
    const presignedUrl = `${process.env.STORAGE_ENDPOINT || "http://localhost:9000"}/${process.env.STORAGE_BUCKET || "choir-files"}/${storageKey}`;

    return {
      presignedUrl,
      storageKey,
      headers: {
        "Content-Type": input.mimeType,
        "x-amz-meta-tenant-id": tenantId,
        "x-amz-meta-uploaded-by": userId,
      },
    };
  });
}

// Complete upload - called after client uploads file
export async function completeUpload(
  tenantId: string,
  userId: string,
  input: {
    storageKey: string;
    fileName: string;
    fileSize: number;
    mimeType: string;
    checksum: string;
    fileType: string;
    songId?: string;
    voicePart?: string;
    isPrimary?: boolean;
  }
) {
  return withTenant(tenantId, userId, async (tx) => {
    if (input.fileType === "pdf" || input.fileType === "musicxml") {
      if (!input.songId) throw new Error("songId required for scores");
      const [score] = await tx
        .insert(songScores)
        .values({
          tenantId,
          songId: input.songId!,
          fileType: input.fileType as any,
          storageKey: input.storageKey,
          fileName: input.fileName,
          fileSize: input.fileSize,
          mimeType: input.mimeType,
          checksum: input.checksum,
          isPrimary: input.isPrimary ?? false,
          uploadedBy: userId,
        })
        .returning();
      return score;
    } else if (input.fileType === "audio") {
      if (!input.songId) throw new Error("songId required for tracks");
      if (!input.voicePart) throw new Error("voicePart required for audio tracks");
      const [track] = await tx
        .insert(songTracks)
        .values({
          tenantId,
          songId: input.songId,
          voicePart: input.voicePart as any,
          storageKey: input.storageKey,
          fileName: input.fileName,
          fileSize: input.fileSize,
          mimeType: input.mimeType,
          checksum: input.checksum,
          uploadedBy: userId,
        })
        .returning();
      return track;
    } else {
      throw new Error("Unsupported file type");
    }
  });
}

// Global catalogue
export async function searchGlobalSongs(query: string, limit: number = 20) {
  return db
    .select()
    .from(globalSongs)
    .where(
      or(
        ilike(globalSongs.title, `%${query}%`),
        ilike(globalSongs.composer, `%${query}%`),
        ilike(globalSongs.arranger, `%${query}%`)
      )!
    )
    .limit(limit);
}

export async function importGlobalSong(
  tenantId: string,
  userId: string,
  input: ImportGlobalSongInput
) {
  return withTenant(tenantId, userId, async (tx) => {
    const [globalSong] = await tx
      .select()
      .from(globalSongs)
      .where(eq(globalSongs.id, input.globalSongId))
      .limit(1);

    if (!globalSong) {
      throw new Error("Global song not found");
    }

    const songId = randomUUID();
    const [song] = await tx
      .insert(songs)
      .values({
        id: songId,
        tenantId,
        title: input.overrideFields?.title ?? globalSong.title,
        composer: input.overrideFields?.composer ?? globalSong.composer,
        arranger: input.overrideFields?.arranger ?? globalSong.arranger,
        lyricist: globalSong.lyricist,
        keySignature: input.overrideFields?.keySignature ?? globalSong.keySignature,
        timeSignature: globalSong.timeSignature,
        tempo: globalSong.tempo,
        language: globalSong.language,
        copyright: input.overrideFields?.copyright ?? globalSong.copyright,
        ccliNumber: globalSong.ccliNumber,
        publisher: globalSong.publisher,
        yearPublished: globalSong.yearPublished,
        description: globalSong.description,
        status: "approved", // imported from global catalogue is pre-approved
        submittedBy: userId,
        approvedBy: userId,
        approvedAt: new Date(),
      })
      .returning();

    // Copy scores
    const globalScores = await tx
      .select()
      .from(globalSongScores)
      .where(eq(globalSongScores.globalSongId, input.globalSongId));

    if (globalScores.length > 0) {
      await tx.insert(songScores).values(
        globalScores.map((gs) => ({
          tenantId,
          songId,
          fileType: gs.fileType,
          storageKey: gs.storageKey.replace("global/", `tenants/${tenantId}/songs/${songId}/`),
          fileName: gs.fileName,
          fileSize: gs.fileSize,
          mimeType: gs.mimeType,
          checksum: gs.checksum,
          pageCount: gs.pageCount,
          isPrimary: gs.isPrimary,
          uploadedBy: userId,
        }))
      );
    }

    // Copy tracks
    const globalTracks = await tx
      .select()
      .from(globalSongTracks)
      .where(eq(globalSongTracks.globalSongId, input.globalSongId));

    if (globalTracks.length > 0) {
      await tx.insert(songTracks).values(
        globalTracks.map((gt) => ({
          tenantId,
          songId,
          voicePart: gt.voicePart,
          storageKey: gt.storageKey.replace("global/", `tenants/${tenantId}/songs/${songId}/`),
          fileName: gt.fileName,
          fileSize: gt.fileSize,
          mimeType: gt.mimeType,
          checksum: gt.checksum,
          duration: gt.duration,
          sampleRate: gt.sampleRate,
          bitRate: gt.bitRate,
          uploadedBy: userId,
        }))
      );
    }

    // Copy slot mappings
    if (globalSong.liturgicalSlots) {
      const slots = globalSong.liturgicalSlots as Array<{slot: string; season?: string}>;
      await tx.insert(songSlotMappings).values(
        slots.map((s) => ({
          tenantId,
          songId,
          slot: s.slot as any,
          season: s.season,
          isDefault: true,
        }))
      );
    }

    // Copy tags
    if (globalSong.tags) {
      const tagNames = globalSong.tags as string[];
      for (const tagName of tagNames) {
        let [tag] = await tx
          .select()
          .from(songTags)
          .where(and(eq(songTags.tenantId, tenantId), eq(songTags.name, tagName)))
          .limit(1);

        if (!tag) {
          [tag] = await tx
            .insert(songTags)
            .values({ tenantId, name: tagName })
            .returning();
        }

        await tx.insert(songTagLinks).values({
          tenantId,
          songId,
          tagId: tag.id,
        });
      }
    }

    // Audit log
    await appendAuditLog(tenantId, userId, "song_add", "song", songId, null, {
      title: song.title,
      source: "global_catalogue",
      globalSongId: input.globalSongId,
    }, { action: "import_global" });

    return song;
  });
}