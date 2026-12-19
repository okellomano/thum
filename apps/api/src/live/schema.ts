import { z } from "zod";

export const rehearsalStatusEnum = [
  "scheduled",
  "live",
  "paused",
  "ended",
] as const;

export const participantRoleEnum = [
  "conductor",
  "singer",
  "accompanist",
] as const;

export const createRehearsalSchema = z.object({
  tenantId: z.string().uuid(),
  title: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  scheduledAt: z.string().datetime(),
  durationMinutes: z.number().int().positive().default(90),
  planId: z.string().uuid().optional(),
});

export const updateRehearsalSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(1000).optional(),
  scheduledAt: z.string().datetime().optional(),
  durationMinutes: z.number().int().positive().optional(),
  status: z.enum(rehearsalStatusEnum).optional(),
});

export const joinRehearsalSchema = z.object({
  rehearsalId: z.string().uuid(),
  role: z.enum(participantRoleEnum).default("singer"),
  deviceInfo: z.object({
    platform: z.string().optional(),
    version: z.string().optional(),
    screenWidth: z.number().optional(),
    screenHeight: z.number().optional(),
  }).optional(),
});

export const pageChangeSchema = z.object({
  rehearsalId: z.string().uuid(),
  scoreId: z.string().uuid(),
  pageNumber: z.number(),
  source: z.enum(["conductor", "auto"]).default("conductor"),
});

export const annotationSchema = z.object({
  rehearsalId: z.string().uuid(),
  scoreId: z.string().uuid(),
  pageNumber: z.number(),
  strokes: z.array(z.object({
    type: z.enum(["pen", "highlighter", "text", "erase"]),
    points: z.array(z.object({
      x: z.number(),
      y: z.number(),
      pressure: z.number().optional(),
      time: z.number(),
    })),
    color: z.string(),
    width: z.number(),
    tool: z.string(),
  })),
  authorId: z.string().uuid(),
  timestamp: z.number(),
});

export const syncStateSchema = z.object({
  rehearsalId: z.string().uuid(),
  conductorId: z.string().uuid().optional(),
  currentScoreId: z.string().uuid().optional(),
  currentPage: z.number(),
  tempo: z.number().default(100),
  isPlaying: z.boolean().default(false),
  loopStart: z.number().optional(),
  loopEnd: z.number().optional(),
  participants: z.array(z.object({
    userId: z.string().uuid(),
    role: z.enum(participantRoleEnum),
    currentPage: z.number(),
    isSynced: z.boolean(),
    latency: z.number().optional(),
  })),
});

export type CreateRehearsalInput = z.infer<typeof createRehearsalSchema>;
export type UpdateRehearsalInput = z.infer<typeof updateRehearsalSchema>;
export type JoinRehearsalInput = z.infer<typeof joinRehearsalSchema>;
export type PageChangeInput = z.infer<typeof pageChangeSchema>;
export type AnnotationInput = z.infer<typeof annotationSchema>;
export type SyncStateInput = z.infer<typeof syncStateSchema>;