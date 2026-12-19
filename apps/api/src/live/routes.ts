import { FastifyInstance } from "fastify";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";
import { WebSocket } from "ws";
import { and, eq } from "drizzle-orm";
import {
  createRehearsalSchema,
  updateRehearsalSchema,
  joinRehearsalSchema,
  pageChangeSchema,
  annotationSchema,
  syncStateSchema,
  rehearsalStatusEnum,
  participantRoleEnum,
} from "./schema";
import {
  createRehearsal,
  getRehearsal,
  listRehearsals,
  updateRehearsal,
  deleteRehearsal,
  handleWebSocket,
} from "./service";
import { memberships, rehearsals } from "../db/schema";

const rehearsalResponseSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  title: z.string(),
  description: z.string().nullable(),
  scheduledAt: z.string(),
  durationMinutes: z.number(),
  planId: z.string().uuid().nullable(),
  status: z.enum(rehearsalStatusEnum),
  createdBy: z.string().uuid(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const rehearsalListSchema = z.array(rehearsalResponseSchema);

const syncStateResponseSchema = z.object({
  conductorId: z.string().uuid().nullable(),
  currentScoreId: z.string().uuid().nullable(),
  currentPage: z.number(),
  tempo: z.number(),
  isPlaying: z.boolean(),
  loopStart: z.number().nullable(),
  loopEnd: z.number().nullable(),
  lastUpdate: z.number(),
});

const participantSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(participantRoleEnum),
  currentPage: z.number(),
  scoreId: z.string().uuid().nullable(),
  isSynced: z.boolean(),
});

export async function liveRoutes(app: FastifyInstance) {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  // Create rehearsal
  typedApp.post(
    "/rehearsals",
    {
      preHandler: [app.authenticate, app.requireTenant, app.requirePermission("editor", "admin")],
      schema: {
        body: zodToJsonSchema(createRehearsalSchema, { target: "openApi3" }),
        response: {
          201: zodToJsonSchema(rehearsalResponseSchema, { target: "openApi3" }),
        },
      },
    },
    async (request, reply) => {
      const user = request.user as { userId: string; email: string };
      const rehearsal = await createRehearsal(request.tenantId!, user.userId, request.body);
      return reply.code(201).send(rehearsal);
    }
  );

  // List rehearsals
  typedApp.get(
    "/rehearsals",
    {
      preHandler: [app.authenticate, app.requireTenant],
      schema: {
        response: {
          200: zodToJsonSchema(rehearsalListSchema, { target: "openApi3" }),
        },
      },
    },
    async (request) => {
      const user = request.user as { userId: string; email: string };
      return listRehearsals(request.tenantId!, user.userId);
    }
  );

  // Get rehearsal
  typedApp.get(
    "/rehearsals/:rehearsalId",
    {
      preHandler: [app.authenticate, app.requireTenant],
      schema: {
        params: zodToJsonSchema(z.object({ rehearsalId: z.string().uuid() }), { target: "openApi3" }),
        response: {
          200: zodToJsonSchema(rehearsalResponseSchema, { target: "openApi3" }),
        },
      },
    },
    async (request) => {
      const user = request.user as { userId: string; email: string };
      return getRehearsal(request.tenantId!, user.userId, request.params.rehearsalId);
    }
  );

  // Update rehearsal
  typedApp.patch(
    "/rehearsals/:rehearsalId",
    {
      preHandler: [app.authenticate, app.requireTenant, app.requirePermission("editor", "admin")],
      schema: {
        params: zodToJsonSchema(z.object({ rehearsalId: z.string().uuid() }), { target: "openApi3" }),
        body: zodToJsonSchema(updateRehearsalSchema, { target: "openApi3" }),
        response: {
          200: zodToJsonSchema(rehearsalResponseSchema, { target: "openApi3" }),
        },
      },
    },
    async (request, reply) => {
      const user = request.user as { userId: string; email: string };
      const rehearsal = await updateRehearsal(request.tenantId!, user.userId, request.params.rehearsalId, request.body);
      return reply.send(rehearsal);
    }
  );

  // Delete rehearsal
  typedApp.delete(
    "/rehearsals/:rehearsalId",
    {
      preHandler: [app.authenticate, app.requireTenant, app.requirePermission("admin")],
      schema: {
        params: zodToJsonSchema(z.object({ rehearsalId: z.string().uuid() }), { target: "openApi3" }),
        response: {
          200: zodToJsonSchema(z.object({ success: z.boolean() }), { target: "openApi3" }),
        },
      },
    },
    async (request) => {
      const user = request.user as { userId: string; email: string };
      return deleteRehearsal(request.tenantId!, user.userId, request.params.rehearsalId);
    }
  );

  // WebSocket endpoint for live rehearsal
  typedApp.get(
    "/rehearsals/:rehearsalId/ws",
    { websocket: true },
    async (connection, request) => {
      const ws = connection.socket;
      const rehearsalId = request.params.rehearsalId;

      // Authenticate via query param token
      const token = request.query.token as string;
      if (!token) {
        ws.close(4001, "Authentication required");
        return;
      }

      try {
        const decoded = app.jwt.verify(token);
        const userId = decoded.userId as string;
        const role = (request.query.role as string) || "singer";

        // Verify rehearsal exists and belongs to tenant
        const rehearsal = await request.pg
          .select()
          .from(rehearsals)
          .where(and(eq(rehearsals.id, rehearsalId), eq(rehearsals.tenantId, request.tenantId!)))
          .limit(1);

        if (rehearsal.length === 0) {
          ws.close(4004, "Rehearsal not found in this tenant");
          return;
        }

        // Verify user is member of tenant
        const user = await request.pg
          .select()
          .from(memberships)
          .where(and(eq(memberships.userId, userId), eq(memberships.tenantId, request.tenantId!)))
          .limit(1);

        if (user.length === 0) {
          ws.close(4003, "Not a member of this tenant");
          return;
        }

        // Handle WebSocket connection
        const { handleWebSocket } = await import("./service");
        handleWebSocket(ws, rehearsalId, userId, role);
      } catch (err) {
        ws.close(4001, "Invalid token");
      }
    }
  );

  // REST endpoints for sync state (fallback for non-WS clients)
  typedApp.get(
    "/rehearsals/:rehearsalId/sync",
    {
      preHandler: [app.authenticate, app.requireTenant],
      schema: {
        params: zodToJsonSchema(z.object({ rehearsalId: z.string().uuid() }), { target: "openApi3" }),
        response: {
          200: zodToJsonSchema(syncStateResponseSchema, { target: "openApi3" }),
        },
      },
    },
    async (request) => {
      const { rehearsalSyncState } = await import("../db/schema");
      const { eq, and } = await import("drizzle-orm");
      const state = await request.pg
        .select()
        .from(rehearsalSyncState)
        .where(and(eq(rehearsalSyncState.rehearsalId, request.params.rehearsalId)))
        .limit(1);
      return state[0] || {};
    }
  );

  // Annotations
  typedApp.get(
    "/rehearsals/:rehearsalId/annotations",
    {
      preHandler: [app.authenticate, app.requireTenant],
      schema: {
        params: zodToJsonSchema(z.object({ rehearsalId: z.string().uuid() }), { target: "openApi3" }),
        querystring: zodToJsonSchema(
          z.object({
            scoreId: z.string().uuid(),
            pageNumber: z.number().int().positive(),
          }),
          { target: "openApi3" }
        ),
        response: {
          200: zodToJsonSchema(z.array(z.any()), { target: "openApi3" }),
        },
      },
    },
    async (request) => {
      const { rehearsalAnnotations } = await import("../db/schema");
      const { eq, and } = await import("drizzle-orm");
      const annotations = await request.pg
        .select()
        .from(rehearsalAnnotations)
        .where(
          and(
            eq(rehearsalAnnotations.rehearsalId, request.params.rehearsalId),
            eq(rehearsalAnnotations.scoreId, (request.query as any).scoreId),
            eq(rehearsalAnnotations.pageNumber, (request.query as any).pageNumber)
          )
        );
      return annotations;
    }
  );

  typedApp.post(
    "/rehearsals/:rehearsalId/annotations",
    {
      preHandler: [app.authenticate, app.requireTenant],
      schema: {
        params: zodToJsonSchema(z.object({ rehearsalId: z.string().uuid() }), { target: "openApi3" }),
        body: zodToJsonSchema(annotationSchema, { target: "openApi3" }),
        response: {
          201: zodToJsonSchema(z.object({ id: z.string().uuid() }), { target: "openApi3" }),
        },
      },
    },
    async (request, reply) => {
      const user = request.user as { userId: string; email: string };
      const { rehearsalAnnotations } = await import("../db/schema");
      const { randomUUID } = await import("crypto");

      const annotationId = crypto.randomUUID();
      await request.pg.insert(rehearsalAnnotations).values({
        id: annotationId,
        rehearsalId: request.params.rehearsalId,
        ...request.body,
        authorId: user.userId,
      });

      return reply.code(201).send({ id: annotationId });
    }
  );
}