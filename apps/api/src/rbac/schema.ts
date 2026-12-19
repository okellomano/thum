import { z } from "zod";

export const permissionAreaEnum = [
  "song_library",
  "mass_planner",
  "member_directory",
  "communications",
  "financials",
] as const;

export const permissionActionEnum = [
  "create",
  "read",
  "update",
  "delete",
  "approve",
  "manage_roles",
] as const;

export const createPermissionGroupSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  grants: z.array(
    z.object({
      area: z.enum(permissionAreaEnum),
      action: z.enum(permissionActionEnum),
    })
  ).optional(),
});

export const updatePermissionGroupSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
});

export const assignGroupMemberSchema = z.object({
  userId: z.string().uuid(),
});

export const grantPermissionSchema = z.object({
  area: z.enum(permissionAreaEnum),
  action: z.enum(permissionActionEnum),
});

export const checkPermissionSchema = z.object({
  area: z.enum(permissionAreaEnum),
  action: z.enum(permissionActionEnum),
});

export type CreatePermissionGroupInput = z.infer<typeof createPermissionGroupSchema>;
export type UpdatePermissionGroupInput = z.infer<typeof updatePermissionGroupSchema>;
export type AssignGroupMemberInput = z.infer<typeof assignGroupMemberSchema>;
export type GrantPermissionInput = z.infer<typeof grantPermissionSchema>;
export type CheckPermissionInput = z.infer<typeof checkPermissionSchema>;

export type PermissionArea = typeof permissionAreaEnum[number];
export type PermissionAction = typeof permissionActionEnum[number];

// Runtime values for zod schemas
export const PermissionAreaValues = permissionAreaEnum;
export const PermissionActionValues = permissionActionEnum;

// Default permission sets per role
export const DEFAULT_PERMISSIONS: Record<string, Array<{ area: PermissionArea; action: PermissionAction }>> = {
  admin: [
    // Admins have all permissions
    ...permissionAreaEnum.flatMap(area =>
      permissionActionEnum.map(action => ({ area, action }))
    ),
  ],
  editor: [
    // Editors can create/read/update songs and plans, read members
    { area: "song_library", action: "create" },
    { area: "song_library", action: "read" },
    { area: "song_library", action: "update" },
    { area: "song_library", action: "approve" },
    { area: "mass_planner", action: "create" },
    { area: "mass_planner", action: "read" },
    { area: "mass_planner", action: "update" },
    { area: "mass_planner", action: "approve" },
    { area: "member_directory", action: "read" },
  ],
  member: [
    // Members can read songs, plans, members
    { area: "song_library", action: "read" },
    { area: "mass_planner", action: "read" },
    { area: "member_directory", action: "read" },
  ],
  guest: [
    // Guests can only read published content
    { area: "song_library", action: "read" },
    { area: "mass_planner", action: "read" },
  ],
};

export function getDefaultPermissions(role: string): Array<{ area: PermissionArea; action: PermissionAction }> {
  return DEFAULT_PERMISSIONS[role] || [];
}