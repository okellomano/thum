import Fastify from "fastify";
import fastifyCors from "@fastify/cors";
import fastifyJwt from "@fastify/jwt";
import fastifyCookie from "@fastify/cookie";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { and, eq } from "drizzle-orm";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import { authRoutes } from "./auth/routes";
import { rbacRoutes } from "./rbac/routes";
import { songRoutes } from "./songs/routes";
import { liveRoutes } from "./live/routes";
import { JWT_SECRET, TokenPayload } from "./auth/service";
import { users, credentials, tenants, memberships, invites } from "./db/schema";
import { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";
import { withUserOnly } from "./db/tenant";

const pgPool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pgPool);

// Make db available on app
declare module "fastify" {
  interface FastifyInstance {
    pg: typeof db;
  }
  interface FastifyRequest {
    user?: TokenPayload;
    tenantId?: string;
    membership?: { tenantId: string; userId: string; role: string };
  }
}

const app = Fastify({ logger: true }).withTypeProvider<ZodTypeProvider>();

// Expose db on app
app.decorate("pg", db);

// Register plugins
await app.register(fastifyCors, {
  origin: true,
  credentials: true,
});

await app.register(fastifyCookie);

await app.register(fastifyJwt, {
  secret: JWT_SECRET,
  cookie: {
    cookieName: "refreshToken",
    signed: false,
  },
  sign: {
    expiresIn: "15m",
  },
});

// Authenticate hook - verifies access token
app.decorate("authenticate", async function (request, reply) {
  try {
    await request.jwtVerify();
  } catch (err) {
    return reply.code(401).send({ error: "Unauthorized" });
  }
});

// Require tenant context - validates X-Tenant-ID header against user's memberships
app.decorate("requireTenant", async function (request, reply) {
  const tenantId = request.headers["x-tenant-id"];
  if (!tenantId || typeof tenantId !== "string") {
    return reply.code(400).send({ error: "X-Tenant-ID header required" });
  }

  const user = request.user as TokenPayload;
  const userMemberships = await withUserOnly(user.userId, async (tx) => {
    return tx
      .select()
      .from(memberships)
      .where(and(eq(memberships.tenantId, tenantId), eq(memberships.userId, user.userId)))
      .limit(1);
  });

  if (userMemberships.length === 0) {
    return reply.code(403).send({ error: "Not a member of this tenant" });
  }

  request.tenantId = tenantId;
  request.membership = userMemberships[0];
});

// Require permission - checks role in current tenant
app.decorate("requirePermission", function (...allowedRoles: string[]) {
  return async function (request, reply) {
    const tenantId = request.tenantId;
    if (!tenantId) {
      return reply.code(400).send({ error: "Tenant context required" });
    }

    const membership = request.membership;
    if (!membership || !allowedRoles.includes(membership.role)) {
      return reply.code(403).send({ error: "Insufficient permissions" });
    }

    request.membership = membership;
  };
});

// Health check
app.get("/health", async () => ({ ok: true }));

// Register auth routes
await app.register(authRoutes, { prefix: "/api" });

// Register RBAC routes
await app.register(rbacRoutes, { prefix: "/api" });

// Register Song routes
await app.register(songRoutes, { prefix: "/api" });

// Register Live Rehearsal routes
await app.register(liveRoutes, { prefix: "/api" });

// Example protected route with tenant context
app.get(
  "/api/tenant/info",
  {
    preHandler: [app.authenticate, app.requireTenant],
    schema: {
      response: {
        200: zodToJsonSchema(z.object({ tenantId: z.string().uuid() }), { target: "openApi3" }),
      },
    },
  },
  async (request) => {
    return { tenantId: request.tenantId };
  }
);

app.listen({ port: 3000, host: "0.0.0.0" });