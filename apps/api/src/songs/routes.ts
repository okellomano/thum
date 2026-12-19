import { FastifyInstance } from "fastify";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";
import {
  createSongSchema,
  updateSongSchema,
  submitForApprovalSchema,
  approveSongSchema,
  createTagSchema,
  updateTagSchema,
  presignedUploadSchema,
  importGlobalSongSchema,
  songStatusEnum,
  voicePartEnum,
  fileTypeEnum,
  liturgicalSlotEnum,
} from "./schema";
import {
  createSong,
  getSong,
  listSongs,
  updateSong,
  submitForApproval,
  approveSong,
  deleteSong,
  createTag,
  listTags,
  updateTag,
  deleteTag,
  getPresignedUploadUrl,
  completeUpload,
  searchGlobalSongs,
  importGlobalSong,
} from "./service";

const songResponseSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  title: z.string(),
  composer: z.string().nullable(),
  arranger: z.string().nullable(),
  lyricist: z.string().nullable(),
  keySignature: z.string().nullable(),
  timeSignature: z.string().nullable(),
  tempo: z.string().nullable(),
  language: z.string().nullable(),
  copyright: z.string().nullable(),
  ccliNumber: z.string().nullable(),
  publisher: z.string().nullable(),
  yearPublished: z.number().nullable(),
  description: z.string().nullable(),
  status: z.enum(songStatusEnum),
  submittedBy: z.string().uuid(),
  approvedBy: z.string().uuid().nullable(),
  approvedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const songScoreResponseSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  songId: z.string().uuid(),
  fileType: z.enum(fileTypeEnum),
  storageKey: z.string(),
  fileName: z.string(),
  fileSize: z.number(),
  mimeType: z.string(),
  checksum: z.string().nullable(),
  pageCount: z.number().nullable(),
  isPrimary: z.boolean(),
  uploadedBy: z.string().uuid(),
  createdAt: z.string(),
});

const songTrackResponseSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  songId: z.string().uuid(),
  voicePart: z.enum(voicePartEnum),
  storageKey: z.string(),
  fileName: z.string(),
  fileSize: z.number(),
  mimeType: z.string(),
  checksum: z.string().nullable(),
  duration: z.number().nullable(),
  sampleRate: z.number().nullable(),
  bitRate: z.number().nullable(),
  uploadedBy: z.string().uuid(),
  createdAt: z.string(),
});

const songLyricsResponseSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  songId: z.string().uuid(),
  fullText: z.string(),
  verses: z.any().nullable(),
  language: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const songTagResponseSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  name: z.string(),
  color: z.string().nullable(),
  createdAt: z.string(),
});

const songSlotMappingResponseSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  songId: z.string().uuid(),
  slot: z.enum(liturgicalSlotEnum),
  season: z.string().nullable(),
  feastDay: z.string().nullable(),
  isDefault: z.boolean(),
  createdAt: z.string(),
});

const songDetailResponseSchema = z.object({
  song: songResponseSchema,
  scores: z.array(songScoreResponseSchema),
  tracks: z.array(songTrackResponseSchema),
  lyrics: songLyricsResponseSchema.nullable(),
  tags: z.array(z.object({
    tagId: z.string().uuid(),
    tagName: z.string(),
    tagColor: z.string().nullable(),
  })),
  slotMappings: z.array(songSlotMappingResponseSchema),
});

const songListQuerySchema = z.object({
  status: z.string().optional(),
  search: z.string().optional(),
  tagIds: z.string().optional(), // comma-separated UUIDs
  slot: z.string().optional(),
  season: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).default(50),
  offset: z.coerce.number().int().nonnegative().default(0),
});

const presignedUploadResponseSchema = z.object({
  presignedUrl: z.string(),
  storageKey: z.string(),
  headers: z.record(z.string()),
});

const completeUploadResponseSchema = z.union([songScoreResponseSchema, songTrackResponseSchema]);

const globalSongResponseSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  composer: z.string().nullable(),
  arranger: z.string().nullable(),
  lyricist: z.string().nullable(),
  keySignature: z.string().nullable(),
  timeSignature: z.string().nullable(),
  tempo: z.string().nullable(),
  language: z.string().nullable(),
  copyright: z.string().nullable(),
  ccliNumber: z.string().nullable(),
  publisher: z.string().nullable(),
  yearPublished: z.number().nullable(),
  description: z.string().nullable(),
  liturgicalSlots: z.any().nullable(),
  tags: z.any().nullable(),
  source: z.string().nullable(),
  sourceUrl: z.string().nullable(),
  isPublicDomain: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export async function songRoutes(app: FastifyInstance) {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  // Create song
  typedApp.post(
    "/songs",
    {
      preHandler: [app.authenticate, app.requireTenant, app.requirePermission("editor", "admin")],
      schema: {
        body: zodToJsonSchema(createSongSchema, { target: "openApi3" }),
        response: {
          201: zodToJsonSchema(songResponseSchema, { target: "openApi3" }),
        },
      },
    },
    async (request, reply) => {
      const user = request.user as { userId: string; email: string };
      const song = await createSong(request.tenantId!, user.userId, request.body);
      return reply.code(201).send(song);
    }
  );

  // List songs
  typedApp.get(
    "/songs",
    {
      preHandler: [app.authenticate, app.requireTenant],
      schema: {
        querystring: zodToJsonSchema(songListQuerySchema, { target: "openApi3" }),
        response: {
          200: zodToJsonSchema(z.array(songResponseSchema), { target: "openApi3" }),
        },
      },
    },
    async (request) => {
      const user = request.user as { userId: string; email: string };
      const { tagIds, ...options } = request.query as any;
      const parsedTagIds = tagIds ? tagIds.split(",") : undefined;
      return listSongs(request.tenantId!, user.userId, { ...options, tagIds: parsedTagIds });
    }
  );

  // Get song detail
  typedApp.get(
    "/songs/:songId",
    {
      preHandler: [app.authenticate, app.requireTenant],
      schema: {
        params: zodToJsonSchema(z.object({ songId: z.string().uuid() }), { target: "openApi3" }),
        response: {
          200: zodToJsonSchema(songDetailResponseSchema, { target: "openApi3" }),
        },
      },
    },
    async (request) => {
      const user = request.user as { userId: string; email: string };
      return getSong(request.tenantId!, user.userId, request.params.songId);
    }
  );

  // Update song
  typedApp.patch(
    "/songs/:songId",
    {
      preHandler: [app.authenticate, app.requireTenant, app.requirePermission("editor", "admin")],
      schema: {
        params: zodToJsonSchema(z.object({ songId: z.string().uuid() }), { target: "openApi3" }),
        body: zodToJsonSchema(updateSongSchema, { target: "openApi3" }),
        response: {
          200: zodToJsonSchema(songResponseSchema, { target: "openApi3" }),
        },
      },
    },
    async (request, reply) => {
      const user = request.user as { userId: string; email: string };
      const song = await updateSong(request.tenantId!, user.userId, request.params.songId, request.body);
      return reply.send(song);
    }
  );

  // Submit for approval
  typedApp.post(
    "/songs/:songId/submit",
    {
      preHandler: [app.authenticate, app.requireTenant, app.requirePermission("editor", "admin")],
      schema: {
        params: zodToJsonSchema(z.object({ songId: z.string().uuid() }), { target: "openApi3" }),
        response: {
          200: zodToJsonSchema(songResponseSchema, { target: "openApi3" }),
        },
      },
    },
    async (request, reply) => {
      const user = request.user as { userId: string; email: string };
      const song = await submitForApproval(request.tenantId!, user.userId, { songId: request.params.songId });
      return reply.send(song);
    }
  );

  // Approve/reject song
  typedApp.post(
    "/songs/:songId/approve",
    {
      preHandler: [app.authenticate, app.requireTenant, app.requirePermission("admin")],
      schema: {
        params: zodToJsonSchema(z.object({ songId: z.string().uuid() }), { target: "openApi3" }),
        body: zodToJsonSchema(approveSongSchema, { target: "openApi3" }),
        response: {
          200: zodToJsonSchema(songResponseSchema, { target: "openApi3" }),
        },
      },
    },
    async (request, reply) => {
      const user = request.user as { userId: string; email: string };
      const song = await approveSong(request.tenantId!, user.userId, {
        songId: request.params.songId,
        action: request.body.action,
        comment: request.body.comment,
      });
      return reply.send(song);
    }
  );

  // Delete song
  typedApp.delete(
    "/songs/:songId",
    {
      preHandler: [app.authenticate, app.requireTenant, app.requirePermission("editor", "admin")],
      schema: {
        params: zodToJsonSchema(z.object({ songId: z.string().uuid() }), { target: "openApi3" }),
        response: {
          200: zodToJsonSchema(z.object({ success: z.boolean() }), { target: "openApi3" }),
        },
      },
    },
    async (request) => {
      const user = request.user as { userId: string; email: string };
      return deleteSong(request.tenantId!, user.userId, request.params.songId);
    }
  );

  // Tags
  typedApp.post(
    "/songs/tags",
    {
      preHandler: [app.authenticate, app.requireTenant, app.requirePermission("editor", "admin")],
      schema: {
        body: zodToJsonSchema(createTagSchema, { target: "openApi3" }),
        response: {
          201: zodToJsonSchema(songTagResponseSchema, { target: "openApi3" }),
        },
      },
    },
    async (request, reply) => {
      const user = request.user as { userId: string; email: string };
      const tag = await createTag(request.tenantId!, user.userId, request.body);
      return reply.code(201).send(tag);
    }
  );

  typedApp.get(
    "/songs/tags",
    {
      preHandler: [app.authenticate, app.requireTenant],
      schema: {
        response: {
          200: zodToJsonSchema(z.array(songTagResponseSchema), { target: "openApi3" }),
        },
      },
    },
    async (request) => {
      const user = request.user as { userId: string; email: string };
      return listTags(request.tenantId!, user.userId);
    }
  );

  typedApp.patch(
    "/songs/tags/:tagId",
    {
      preHandler: [app.authenticate, app.requireTenant, app.requirePermission("editor", "admin")],
      schema: {
        params: zodToJsonSchema(z.object({ tagId: z.string().uuid() }), { target: "openApi3" }),
        body: zodToJsonSchema(updateTagSchema, { target: "openApi3" }),
        response: {
          200: zodToJsonSchema(songTagResponseSchema, { target: "openApi3" }),
        },
      },
    },
    async (request, reply) => {
      const user = request.user as { userId: string; email: string };
      const tag = await updateTag(request.tenantId!, user.userId, request.params.tagId, request.body);
      return reply.send(tag);
    }
  );

  typedApp.delete(
    "/songs/tags/:tagId",
    {
      preHandler: [app.authenticate, app.requireTenant, app.requirePermission("editor", "admin")],
      schema: {
        params: zodToJsonSchema(z.object({ tagId: z.string().uuid() }), { target: "openApi3" }),
        response: {
          200: zodToJsonSchema(z.object({ success: z.boolean() }), { target: "openApi3" }),
        },
      },
    },
    async (request) => {
      const user = request.user as { userId: string; email: string };
      return deleteTag(request.tenantId!, user.userId, request.params.tagId);
    }
  );

  // Presigned upload URL
  typedApp.post(
    "/songs/upload/presigned",
    {
      preHandler: [app.authenticate, app.requireTenant, app.requirePermission("editor", "admin")],
      schema: {
        body: zodToJsonSchema(presignedUploadSchema, { target: "openApi3" }),
        response: {
          200: zodToJsonSchema(presignedUploadResponseSchema, { target: "openApi3" }),
        },
      },
    },
    async (request, reply) => {
      const user = request.user as { userId: string; email: string };
      const result = await getPresignedUploadUrl(request.tenantId!, user.userId, request.body);
      return reply.send(result);
    }
  );

  // Complete upload
  typedApp.post(
    "/songs/upload/complete",
    {
      preHandler: [app.authenticate, app.requireTenant, app.requirePermission("editor", "admin")],
      schema: {
        body: zodToJsonSchema(
          z.object({
            storageKey: z.string(),
            fileName: z.string(),
            fileSize: z.number().int().positive(),
            mimeType: z.string(),
            checksum: z.string(),
            fileType: z.enum(fileTypeEnum),
            songId: z.string().uuid().optional(),
            voicePart: z.enum(voicePartEnum).optional(),
            isPrimary: z.boolean().default(false).optional(),
          }),
          { target: "openApi3" }
        ),
        response: {
          200: zodToJsonSchema(completeUploadResponseSchema, { target: "openApi3" }),
        },
      },
    },
    async (request, reply) => {
      const user = request.user as { userId: string; email: string };
      const result = await completeUpload(request.tenantId!, user.userId, request.body);
      return reply.send(result);
    }
  );

  // Global catalogue search
  typedApp.get(
    "/songs/global/search",
    {
      preHandler: [app.authenticate],
      schema: {
        querystring: zodToJsonSchema(
          z.object({
            q: z.string().min(1),
            limit: z.coerce.number().int().positive().max(50).default(20),
          }),
          { target: "openApi3" }
        ),
        response: {
          200: zodToJsonSchema(z.array(globalSongResponseSchema), { target: "openApi3" }),
        },
      },
    },
    async (request) => {
      const { q, limit = 20 } = request.query as { q: string; limit?: number };
      return searchGlobalSongs(q, limit);
    }
  );

  // Import from global catalogue
  typedApp.post(
    "/songs/global/import",
    {
      preHandler: [app.authenticate, app.requireTenant, app.requirePermission("editor", "admin")],
      schema: {
        body: zodToJsonSchema(importGlobalSongSchema, { target: "openApi3" }),
        response: {
          201: zodToJsonSchema(songResponseSchema, { target: "openApi3" }),
        },
      },
    },
    async (request, reply) => {
      const user = request.user as { userId: string; email: string };
      const song = await importGlobalSong(request.tenantId!, user.userId, request.body);
      return reply.code(201).send(song);
    }
  );
}