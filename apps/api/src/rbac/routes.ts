import { FastifyInstance } from "fastify";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";
import {
  createPermissionGroupSchema,
  updatePermissionGroupSchema,
  assignGroupMemberSchema,
  grantPermissionSchema,
  checkPermissionSchema,
  PermissionAreaValues,
  PermissionActionValues,
} from "./schema";

const PermissionArea = PermissionAreaValues;
const PermissionAction = PermissionActionValues;
import {
  createPermissionGroup,
  listPermissionGroups,
  getPermissionGroup,
  updatePermissionGroup,
  deletePermissionGroup,
  grantPermission,
  revokePermission,
  assignGroupMember,
  removeGroupMember,
  getUserEffectivePermissions,
  checkPermission,
  appendAuditLog,
  getAuditLog,
  verifyAuditLogChain,
} from "./service";

const permissionGroupResponseSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  name: z.string(),
  description: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const permissionGrantResponseSchema = z.object({
  groupId: z.string().uuid(),
  area: z.enum(PermissionArea),
  action: z.enum(PermissionAction),
});

const permissionGroupMemberResponseSchema = z.object({
  groupId: z.string().uuid(),
  userId: z.string().uuid(),
  tenantId: z.string().uuid(),
});

const groupDetailResponseSchema = z.object({
  group: permissionGroupResponseSchema,
  grants: z.array(permissionGrantResponseSchema),
  members: z.array(permissionGroupMemberResponseSchema),
});

const userPermissionsResponseSchema = z.array(
  z.object({
    area: z.enum(PermissionArea),
    action: z.enum(PermissionAction),
  })
);

const auditLogEntrySchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  userId: z.string().uuid(),
  eventType: z.string(),
  entityType: z.string(),
  entityId: z.string().uuid().nullable(),
  previousValue: z.string().nullable(),
  newValue: z.string().nullable(),
  metadata: z.string().nullable(),
  prevHash: z.string().nullable(),
  createdAt: z.string(),
});

const auditLogVerifyResponseSchema = z.array(
  z.object({
    id: z.string().uuid(),
    expectedHash: z.string(),
    actualHash: z.string(),
    isValid: z.boolean(),
  })
);

export async function rbacRoutes(app: FastifyInstance) {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  // Permission Groups
  typedApp.post(
    "/rbac/groups",
    {
      preHandler: [app.authenticate, app.requireTenant, app.requirePermission("admin")],
      schema: {
        body: zodToJsonSchema(createPermissionGroupSchema, { target: "openApi3" }),
        response: {
          201: zodToJsonSchema(permissionGroupResponseSchema, { target: "openApi3" }),
        },
      },
    },
    async (request, reply) => {
      const user = request.user as { userId: string; email: string };
      const group = await createPermissionGroup(
        request.tenantId!,
        user.userId,
        request.body
      );
      return reply.code(201).send(group);
    }
  );

  typedApp.get(
    "/rbac/groups",
    {
      preHandler: [app.authenticate, app.requireTenant],
      schema: {
        response: {
          200: zodToJsonSchema(z.array(permissionGroupResponseSchema), { target: "openApi3" }),
        },
      },
    },
    async (request) => {
      const user = request.user as { userId: string; email: string };
      return listPermissionGroups(request.tenantId!, user.userId);
    }
  );

  typedApp.get(
    "/rbac/groups/:groupId",
    {
      preHandler: [app.authenticate, app.requireTenant],
      schema: {
        params: zodToJsonSchema(z.object({ groupId: z.string().uuid() }), { target: "openApi3" }),
        response: {
          200: zodToJsonSchema(groupDetailResponseSchema, { target: "openApi3" }),
        },
      },
    },
    async (request) => {
      const user = request.user as { userId: string; email: string };
      return getPermissionGroup(request.tenantId!, user.userId, request.params.groupId);
    }
  );

  typedApp.patch(
    "/rbac/groups/:groupId",
    {
      preHandler: [app.authenticate, app.requireTenant, app.requirePermission("admin")],
      schema: {
        params: zodToJsonSchema(z.object({ groupId: z.string().uuid() }), { target: "openApi3" }),
        body: zodToJsonSchema(updatePermissionGroupSchema, { target: "openApi3" }),
        response: {
          200: zodToJsonSchema(permissionGroupResponseSchema, { target: "openApi3" }),
        },
      },
    },
    async (request, reply) => {
      const user = request.user as { userId: string; email: string };
      const group = await updatePermissionGroup(
        request.tenantId!,
        user.userId,
        request.params.groupId,
        request.body
      );
      return reply.send(group);
    }
  );

  typedApp.delete(
    "/rbac/groups/:groupId",
    {
      preHandler: [app.authenticate, app.requireTenant, app.requirePermission("admin")],
      schema: {
        params: zodToJsonSchema(z.object({ groupId: z.string().uuid() }), { target: "openApi3" }),
        response: {
          200: zodToJsonSchema(z.object({ success: z.boolean() }), { target: "openApi3" }),
        },
      },
    },
    async (request) => {
      const user = request.user as { userId: string; email: string };
      return deletePermissionGroup(
        request.tenantId!,
        user.userId,
        request.params.groupId
      );
    }
  );

  // Permission Grants
  typedApp.post(
    "/rbac/groups/:groupId/grants",
    {
      preHandler: [app.authenticate, app.requireTenant, app.requirePermission("admin")],
      schema: {
        params: zodToJsonSchema(z.object({ groupId: z.string().uuid() }), { target: "openApi3" }),
        body: zodToJsonSchema(grantPermissionSchema, { target: "openApi3" }),
        response: {
          201: zodToJsonSchema(permissionGrantResponseSchema, { target: "openApi3" }),
        },
      },
    },
    async (request, reply) => {
      const user = request.user as { userId: string; email: string };
      const grant = await grantPermission(
        request.tenantId!,
        user.userId,
        request.params.groupId,
        request.body
      );
      return reply.code(201).send(grant);
    }
  );

  typedApp.delete(
    "/rbac/groups/:groupId/grants",
    {
      preHandler: [app.authenticate, app.requireTenant, app.requirePermission("admin")],
      schema: {
        params: zodToJsonSchema(z.object({ groupId: z.string().uuid() }), { target: "openApi3" }),
        body: zodToJsonSchema(
          z.object({
            area: z.enum(PermissionArea),
            action: z.enum(PermissionAction),
          }),
          { target: "openApi3" }
        ),
        response: {
          200: zodToJsonSchema(z.object({ success: z.boolean() }), { target: "openApi3" }),
        },
      },
    },
    async (request) => {
      const user = request.user as { userId: string; email: string };
      return revokePermission(
        request.tenantId!,
        user.userId,
        request.params.groupId,
        request.body.area,
        request.body.action
      );
    }
  );

  // Group Members
  typedApp.post(
    "/rbac/groups/:groupId/members",
    {
      preHandler: [app.authenticate, app.requireTenant, app.requirePermission("admin")],
      schema: {
        params: zodToJsonSchema(z.object({ groupId: z.string().uuid() }), { target: "openApi3" }),
        body: zodToJsonSchema(assignGroupMemberSchema, { target: "openApi3" }),
        response: {
          201: zodToJsonSchema(permissionGroupMemberResponseSchema, { target: "openApi3" }),
        },
      },
    },
    async (request, reply) => {
      const user = request.user as { userId: string; email: string };
      const member = await assignGroupMember(
        request.tenantId!,
        user.userId,
        request.params.groupId,
        request.body
      );
      return reply.code(201).send(member);
    }
  );

  typedApp.delete(
    "/rbac/groups/:groupId/members/:userId",
    {
      preHandler: [app.authenticate, app.requireTenant, app.requirePermission("admin")],
      schema: {
        params: zodToJsonSchema(
          z.object({
            groupId: z.string().uuid(),
            userId: z.string().uuid(),
          }),
          { target: "openApi3" }
        ),
        response: {
          200: zodToJsonSchema(z.object({ success: z.boolean() }), { target: "openApi3" }),
        },
      },
    },
    async (request) => {
      const user = request.user as { userId: string; email: string };
      return removeGroupMember(
        request.tenantId!,
        user.userId,
        request.params.groupId,
        request.params.userId
      );
    }
  );

  // User Effective Permissions
  typedApp.get(
    "/rbac/my-permissions",
    {
      preHandler: [app.authenticate, app.requireTenant],
      schema: {
        response: {
          200: zodToJsonSchema(userPermissionsResponseSchema, { target: "openApi3" }),
        },
      },
    },
    async (request) => {
      const user = request.user as { userId: string; email: string };
      return getUserEffectivePermissions(request.tenantId!, user.userId);
    }
  );

  typedApp.post(
    "/rbac/check-permission",
    {
      preHandler: [app.authenticate, app.requireTenant],
      schema: {
        body: zodToJsonSchema(checkPermissionSchema, { target: "openApi3" }),
        response: {
          200: zodToJsonSchema(z.object({ allowed: z.boolean() }), { target: "openApi3" }),
        },
      },
    },
    async (request) => {
      const user = request.user as { userId: string; email: string };
      const allowed = await checkPermission(
        request.tenantId!,
        user.userId,
        request.body.area,
        request.body.action
      );
      return { allowed };
    }
  );

  // Audit Log
  typedApp.get(
    "/rbac/audit-log",
    {
      preHandler: [app.authenticate, app.requireTenant, app.requirePermission("admin")],
      schema: {
        querystring: zodToJsonSchema(
          z.object({
            limit: z.coerce.number().int().positive().max(500).default(100),
            offset: z.coerce.number().int().nonnegative().default(0),
          }),
          { target: "openApi3" }
        ),
        response: {
          200: zodToJsonSchema(z.array(auditLogEntrySchema), { target: "openApi3" }),
        },
      },
    },
    async (request) => {
      const user = request.user as { userId: string; email: string };
      const { limit = 100, offset = 0 } = request.query as { limit?: number; offset?: number };
      return getAuditLog(request.tenantId!, user.userId, limit, offset);
    }
  );

  typedApp.get(
    "/rbac/audit-log/verify",
    {
      preHandler: [app.authenticate, app.requireTenant, app.requirePermission("admin")],
      schema: {
        response: {
          200: zodToJsonSchema(auditLogVerifyResponseSchema, { target: "openApi3" }),
        },
      },
    },
    async (request) => {
      const user = request.user as { userId: string; email: string };
      return verifyAuditLogChain(request.tenantId!, user.userId);
    }
  );
}