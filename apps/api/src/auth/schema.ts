import { z } from "zod";

export const signUpSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  displayName: z.string().min(1).max(100),
});

export const signInSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const createTenantSchema = z.object({
  name: z.string().min(1).max(100),
  parish: z.string().max(200).optional(),
  liturgicalTradition: z.enum(["roman", "byzantine", "anglican"]).default("roman"),
});

export const createInviteSchema = z.object({
  tenantId: z.string().uuid(),
  role: z.enum(["admin", "editor", "member", "guest"]).default("member"),
  email: z.string().email().optional(),
  maxUses: z.number().int().positive().default(1),
  expiresInDays: z.number().int().positive().default(7),
});

export const acceptInviteSchema = z.object({
  token: z.string().min(1),
});

export type SignUpInput = z.infer<typeof signUpSchema>;
export type SignInInput = z.infer<typeof signInSchema>;
export type CreateTenantInput = z.infer<typeof createTenantSchema>;
export type CreateInviteInput = z.infer<typeof createInviteSchema>;
export type AcceptInviteInput = z.infer<typeof acceptInviteSchema>;