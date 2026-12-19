import { FastifyInstance } from "fastify";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";
import {
  signUpSchema,
  signInSchema,
  createTenantSchema,
  createInviteSchema,
  acceptInviteSchema,
} from "./schema";
import {
  signUp,
  signIn,
  createTenant,
  listMemberships,
  createInvite,
  acceptInvite,
  JWT_SECRET,
  JWT_EXPIRY,
  REFRESH_EXPIRY,
  TokenPayload,
} from "./service";

const userResponseSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  displayName: z.string(),
  createdAt: z.string(),
});

const tokenResponseSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  user: userResponseSchema,
});

const membershipResponseSchema = z.object({
  tenantId: z.string().uuid(),
  role: z.enum(["admin", "editor", "member", "guest"]),
  tenantName: z.string(),
  liturgicalTradition: z.string(),
});

const inviteResponseSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  role: z.enum(["admin", "editor", "member", "guest"]),
  email: z.string().email().nullable(),
  maxUses: z.number(),
  expiresAt: z.string(),
  createdAt: z.string(),
});

const inviteCreateResponseSchema = z.object({
  invite: inviteResponseSchema,
  token: z.string(),
});

const acceptInviteResponseSchema = z.object({
  tenantId: z.string().uuid(),
  role: z.enum(["admin", "editor", "member", "guest"]),
});

const tenantResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  parish: z.string().nullable(),
  liturgicalTradition: z.string(),
  createdAt: z.string(),
});

export async function authRoutes(app: FastifyInstance) {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  // Sign up - creates user + credential
  typedApp.post(
    "/auth/signup",
    {
      schema: {
        body: zodToJsonSchema(signUpSchema, { target: "openApi3" }),
        response: {
          201: zodToJsonSchema(userResponseSchema, { target: "openApi3" }),
        },
      },
    },
    async (request, reply) => {
      const user = await signUp(request.body);
      return reply.code(201).send(user);
    }
  );

  // Sign in - returns access + refresh tokens
  typedApp.post(
    "/auth/signin",
    {
      schema: {
        body: zodToJsonSchema(signInSchema, { target: "openApi3" }),
        response: {
          200: zodToJsonSchema(tokenResponseSchema, { target: "openApi3" }),
        },
      },
    },
    async (request, reply) => {
      const user = await signIn(request.body);

      const accessToken = app.jwt.sign(
        { userId: user.id, email: user.email },
        { expiresIn: JWT_EXPIRY }
      );

      const refreshToken = app.jwt.sign(
        { userId: user.id, type: "refresh" },
        { expiresIn: REFRESH_EXPIRY }
      );

      return reply.send({ accessToken, refreshToken, user });
    }
  );

  // Get current user's memberships (no tenant context needed)
  typedApp.get(
    "/auth/memberships",
    {
      preHandler: [app.authenticate],
      schema: {
        response: {
          200: zodToJsonSchema(z.array(membershipResponseSchema), { target: "openApi3" }),
        },
      },
    },
    async (request) => {
      const user = request.user as TokenPayload;
      return listMemberships(user.userId);
    }
  );

  // Create a new tenant (after signup, user becomes admin)
  typedApp.post(
    "/auth/tenant",
    {
      preHandler: [app.authenticate],
      schema: {
        body: zodToJsonSchema(createTenantSchema, { target: "openApi3" }),
        response: {
          201: zodToJsonSchema(tenantResponseSchema, { target: "openApi3" }),
        },
      },
    },
    async (request, reply) => {
      const user = request.user as TokenPayload;
      const tenant = await createTenant(user.userId, request.body);
      return reply.code(201).send(tenant);
    }
  );

  // Create an invite (admin only, requires tenant context)
  typedApp.post(
    "/auth/invite",
    {
      preHandler: [app.authenticate, app.requireTenant, app.requirePermission("admin")],
      schema: {
        body: zodToJsonSchema(createInviteSchema, { target: "openApi3" }),
        response: {
          201: zodToJsonSchema(inviteCreateResponseSchema, { target: "openApi3" }),
        },
      },
    },
    async (request, reply) => {
      const user = request.user as TokenPayload;
      const { invite, token } = await createInvite(user.userId, request.body);
      return reply.code(201).send({ invite, token });
    }
  );

  // Accept an invite (requires authentication)
  typedApp.post(
    "/auth/invite/accept",
    {
      preHandler: [app.authenticate],
      schema: {
        body: zodToJsonSchema(acceptInviteSchema, { target: "openApi3" }),
        response: {
          200: zodToJsonSchema(acceptInviteResponseSchema, { target: "openApi3" }),
        },
      },
    },
    async (request) => {
      const user = request.user as TokenPayload;
      return acceptInvite(request.body, user.userId);
    }
  );
}