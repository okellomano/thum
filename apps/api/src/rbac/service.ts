import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq, and, inArray } from "drizzle-orm";
import {
  permissionGroups,
  permissionGrants,
  permissionGroupMembers,
  memberships,
  memberRole,
  auditEventType,
  auditLog,
} from "../db/schema";
import {
  CreatePermissionGroupInput,
  UpdatePermissionGroupInput,
  AssignGroupMemberInput,
  GrantPermissionInput,
  CheckPermissionInput,
  PermissionArea,
  PermissionAction,
  getDefaultPermissions,
} from "./schema";
import { withTenant, withUserOnly } from "../db/tenant";
import { randomUUID } from "crypto";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);

export async function createPermissionGroup(
  tenantId: string,
  adminUserId: string,
  input: CreatePermissionGroupInput
) {
  return withTenant(tenantId, adminUserId, async (tx) => {
    // Verify admin
    const membership = await tx
      .select()
      .from(memberships)
      .where(
        and(
          eq(memberships.tenantId, tenantId),
          eq(memberships.userId, adminUserId),
          eq(memberships.role, "admin")
        )
      )
      .limit(1);

    if (membership.length === 0) {
      throw new Error("Not authorized to create permission groups");
    }

    const groupId = randomUUID();
    const [group] = await tx
      .insert(permissionGroups)
      .values({
        id: groupId,
        tenantId,
        name: input.name,
        description: input.description,
      })
      .returning();

    // Add default grants if provided
    if (input.grants && input.grants.length > 0) {
      await tx.insert(permissionGrants).values(
        input.grants.map((g) => ({
          groupId,
          area: g.area,
          action: g.action,
        }))
      );
    }

    return group;
  });
}

export async function listPermissionGroups(tenantId: string, userId: string) {
  return withTenant(tenantId, userId, async (tx) => {
    return tx
      .select()
      .from(permissionGroups)
      .where(eq(permissionGroups.tenantId, tenantId));
  });
}

export async function getPermissionGroup(tenantId: string, userId: string, groupId: string) {
  return withTenant(tenantId, userId, async (tx) => {
    const [group] = await tx
      .select()
      .from(permissionGroups)
      .where(and(eq(permissionGroups.id, groupId), eq(permissionGroups.tenantId, tenantId)))
      .limit(1);

    if (!group) {
      throw new Error("Permission group not found");
    }

    const grants = await tx
      .select()
      .from(permissionGrants)
      .where(eq(permissionGrants.groupId, groupId));

    const members = await tx
      .select({
        userId: permissionGroupMembers.userId,
        userEmail: permissionGroupMembers.userId, // Will join with users if needed
      })
      .from(permissionGroupMembers)
      .where(
        and(
          eq(permissionGroupMembers.groupId, groupId),
          eq(permissionGroupMembers.tenantId, tenantId)
        )
      );

    return { group, grants, members };
  });
}

export async function updatePermissionGroup(
  tenantId: string,
  adminUserId: string,
  groupId: string,
  input: UpdatePermissionGroupInput
) {
  return withTenant(tenantId, adminUserId, async (tx) => {
    // Verify admin
    const membership = await tx
      .select()
      .from(memberships)
      .where(
        and(
          eq(memberships.tenantId, tenantId),
          eq(memberships.userId, adminUserId),
          eq(memberships.role, "admin")
        )
      )
      .limit(1);

    if (membership.length === 0) {
      throw new Error("Not authorized to update permission groups");
    }

    const [group] = await tx
      .update(permissionGroups)
      .set({
        name: input.name,
        description: input.description,
        updatedAt: new Date(),
      })
      .where(and(eq(permissionGroups.id, groupId), eq(permissionGroups.tenantId, tenantId)))
      .returning();

    if (!group) {
      throw new Error("Permission group not found");
    }

    return group;
  });
}

export async function deletePermissionGroup(
  tenantId: string,
  adminUserId: string,
  groupId: string
) {
  return withTenant(tenantId, adminUserId, async (tx) => {
    // Verify admin
    const membership = await tx
      .select()
      .from(memberships)
      .where(
        and(
          eq(memberships.tenantId, tenantId),
          eq(memberships.userId, adminUserId),
          eq(memberships.role, "admin")
        )
      )
      .limit(1);

    if (membership.length === 0) {
      throw new Error("Not authorized to delete permission groups");
    }

    await tx
      .delete(permissionGroups)
      .where(and(eq(permissionGroups.id, groupId), eq(permissionGroups.tenantId, tenantId)));

    return { success: true };
  });
}

export async function grantPermission(
  tenantId: string,
  adminUserId: string,
  groupId: string,
  input: GrantPermissionInput
) {
  return withTenant(tenantId, adminUserId, async (tx) => {
    // Verify admin
    const membership = await tx
      .select()
      .from(memberships)
      .where(
        and(
          eq(memberships.tenantId, tenantId),
          eq(memberships.userId, adminUserId),
          eq(memberships.role, "admin")
        )
      )
      .limit(1);

    if (membership.length === 0) {
      throw new Error("Not authorized to grant permissions");
    }

    // Verify group exists
    const [group] = await tx
      .select()
      .from(permissionGroups)
      .where(and(eq(permissionGroups.id, groupId), eq(permissionGroups.tenantId, tenantId)))
      .limit(1);

    if (!group) {
      throw new Error("Permission group not found");
    }

    const [grant] = await tx
      .insert(permissionGrants)
      .values({
        groupId,
        area: input.area,
        action: input.action,
      })
      .onConflictDoNothing()
      .returning();

    return grant || { groupId, area: input.area, action: input.action };
  });
}

export async function revokePermission(
  tenantId: string,
  adminUserId: string,
  groupId: string,
  area: PermissionArea,
  action: PermissionAction
) {
  return withTenant(tenantId, adminUserId, async (tx) => {
    // Verify admin
    const membership = await tx
      .select()
      .from(memberships)
      .where(
        and(
          eq(memberships.tenantId, tenantId),
          eq(memberships.userId, adminUserId),
          eq(memberships.role, "admin")
        )
      )
      .limit(1);

    if (membership.length === 0) {
      throw new Error("Not authorized to revoke permissions");
    }

    await tx
      .delete(permissionGrants)
      .where(
        and(
          eq(permissionGrants.groupId, groupId),
          eq(permissionGrants.area, area),
          eq(permissionGrants.action, action)
        )
      );

    return { success: true };
  });
}

export async function assignGroupMember(
  tenantId: string,
  adminUserId: string,
  groupId: string,
  input: AssignGroupMemberInput
) {
  return withTenant(tenantId, adminUserId, async (tx) => {
    // Verify admin
    const membership = await tx
      .select()
      .from(memberships)
      .where(
        and(
          eq(memberships.tenantId, tenantId),
          eq(memberships.userId, adminUserId),
          eq(memberships.role, "admin")
        )
      )
      .limit(1);

    if (membership.length === 0) {
      throw new Error("Not authorized to assign group members");
    }

    // Verify user is member of tenant
    const userMembership = await tx
      .select()
      .from(memberships)
      .where(
        and(
          eq(memberships.tenantId, tenantId),
          eq(memberships.userId, input.userId)
        )
      )
      .limit(1);

    if (userMembership.length === 0) {
      throw new Error("User is not a member of this tenant");
    }

    // Verify group exists
    const [group] = await tx
      .select()
      .from(permissionGroups)
      .where(and(eq(permissionGroups.id, groupId), eq(permissionGroups.tenantId, tenantId)))
      .limit(1);

    if (!group) {
      throw new Error("Permission group not found");
    }

    const [member] = await tx
      .insert(permissionGroupMembers)
      .values({
        groupId,
        userId: input.userId,
        tenantId,
      })
      .onConflictDoNothing()
      .returning();

    return member || { groupId, userId: input.userId, tenantId };
  });
}

export async function removeGroupMember(
  tenantId: string,
  adminUserId: string,
  groupId: string,
  userId: string
) {
  return withTenant(tenantId, adminUserId, async (tx) => {
    // Verify admin
    const membership = await tx
      .select()
      .from(memberships)
      .where(
        and(
          eq(memberships.tenantId, tenantId),
          eq(memberships.userId, adminUserId),
          eq(memberships.role, "admin")
        )
      )
      .limit(1);

    if (membership.length === 0) {
      throw new Error("Not authorized to remove group members");
    }

    await tx
      .delete(permissionGroupMembers)
      .where(
        and(
          eq(permissionGroupMembers.groupId, groupId),
          eq(permissionGroupMembers.userId, userId),
          eq(permissionGroupMembers.tenantId, tenantId)
        )
      );

    return { success: true };
  });
}

export async function getUserEffectivePermissions(
  tenantId: string,
  userId: string
): Promise<Array<{ area: PermissionArea; action: PermissionAction }>> {
  return withTenant(tenantId, userId, async (tx) => {
    // Get user's role-based defaults
    const membership = await tx
      .select({ role: memberships.role })
      .from(memberships)
      .where(
        and(
          eq(memberships.tenantId, tenantId),
          eq(memberships.userId, userId)
        )
      )
      .limit(1);

    const rolePermissions = membership.length > 0
      ? getDefaultPermissions(membership[0].role)
      : [];

    // Get custom group permissions
    const groupMemberships = await tx
      .select({ groupId: permissionGroupMembers.groupId })
      .from(permissionGroupMembers)
      .where(
        and(
          eq(permissionGroupMembers.tenantId, tenantId),
          eq(permissionGroupMembers.userId, userId)
        )
      );

    if (groupMemberships.length === 0) {
      return rolePermissions;
    }

    const groupIds = groupMemberships.map((g) => g.groupId);
    const grants = await tx
      .select()
      .from(permissionGrants)
      .where(inArray(permissionGrants.groupId, groupIds));

    const groupPermissions = grants.map((g) => ({
      area: g.area as PermissionArea,
      action: g.action as PermissionAction,
    }));

    // Merge and deduplicate
    const allPermissions = [...rolePermissions, ...groupPermissions];
    const unique = new Map<string, { area: PermissionArea; action: PermissionAction }>();
    for (const p of allPermissions) {
      unique.set(`${p.area}:${p.action}`, p);
    }
    return Array.from(unique.values());
  });
}

export async function checkPermission(
  tenantId: string,
  userId: string,
  area: PermissionArea,
  action: PermissionAction
): Promise<boolean> {
  const permissions = await getUserEffectivePermissions(tenantId, userId);
  return permissions.some(
    (p) => p.area === area && p.action === action
  );
}

// Audit log functions
export async function appendAuditLog(
  tenantId: string,
  userId: string,
  eventType: string,
  entityType: string,
  entityId: string | null,
  previousValue: Record<string, any> | null,
  newValue: Record<string, any> | null,
  metadata: Record<string, any> | null
) {
  const client = await pool.connect();
  try {
    const result = await client.query(
      "SELECT audit_log_append($1, $2, $3, $4, $5, $6, $7, $8)",
      [
        tenantId,
        userId,
        eventType,
        entityType,
        entityId,
        previousValue ? JSON.stringify(previousValue) : null,
        newValue ? JSON.stringify(newValue) : null,
        metadata ? JSON.stringify(metadata) : null,
      ]
    );
    return result.rows[0];
  } finally {
    client.release();
  }
}

export async function getAuditLog(
  tenantId: string,
  userId: string,
  limit: number = 100,
  offset: number = 0
) {
  return withTenant(tenantId, userId, async (tx) => {
    // Only admins can view audit log (enforced by RLS policy)
    return tx
      .select()
      .from(auditLog)
      .where(eq(auditLog.tenantId, tenantId))
      .orderBy(auditLog.createdAt)
      .limit(limit)
      .offset(offset);
  });
}

export async function verifyAuditLogChain(tenantId: string, userId: string) {
  const client = await pool.connect();
  try {
    const result = await client.query("SELECT * FROM audit_log_verify_chain($1)", [tenantId]);
    return result.rows;
  } finally {
    client.release();
  }
}