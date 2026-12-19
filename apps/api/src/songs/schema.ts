import { z } from "zod";

export const songStatusEnum = [
  "draft",
  "pending",
  "approved",
  "rejected",
  "archived",
] as const;

export const voicePartEnum = [
  "soprano",
  "alto",
  "tenor",
  "bass",
  "other",
] as const;

export const fileTypeEnum = [
  "pdf",
  "musicxml",
  "audio",
  "image",
  "other",
] as const;

export const liturgicalSlotEnum = [
  "entrance",
  "kyrie",
  "gloria",
  "responsorial_psalm",
  "gospel_acclamation",
  "credo",
  "offertory",
  "sanctus",
  "memorial_acclamation",
  "agnus_dei",
  "communion",
  "recessional",
  "other",
] as const;

export const createSongSchema = z.object({
  title: z.string().min(1).max(200),
  composer: z.string().max(200).optional(),
  arranger: z.string().max(200).optional(),
  lyricist: z.string().max(200).optional(),
  keySignature: z.string().max(50).optional(),
  timeSignature: z.string().max(20).optional(),
  tempo: z.string().max(50).optional(),
  language: z.string().max(10).optional(),
  copyright: z.string().max(500).optional(),
  ccliNumber: z.string().max(50).optional(),
  publisher: z.string().max(200).optional(),
  yearPublished: z.number().int().positive().optional(),
  description: z.string().max(2000).optional(),
  tags: z.array(z.string().uuid()).optional(), // tag IDs
  slotMappings: z.array(
    z.object({
      slot: z.enum(liturgicalSlotEnum),
      season: z.string().max(50).optional(),
      feastDay: z.string().max(100).optional(),
      isDefault: z.boolean().default(false),
    })
  ).optional(),
});

export const updateSongSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  composer: z.string().max(200).optional(),
  arranger: z.string().max(200).optional(),
  lyricist: z.string().max(200).optional(),
  keySignature: z.string().max(50).optional(),
  timeSignature: z.string().max(20).optional(),
  tempo: z.string().max(50).optional(),
  language: z.string().max(10).optional(),
  copyright: z.string().max(500).optional(),
  ccliNumber: z.string().max(50).optional(),
  publisher: z.string().max(200).optional(),
  yearPublished: z.number().int().positive().optional(),
  description: z.string().max(2000).optional(),
  status: z.enum(songStatusEnum).optional(),
  tags: z.array(z.string().uuid()).optional(),
  slotMappings: z.array(
    z.object({
      slot: z.enum(liturgicalSlotEnum),
      season: z.string().max(50).optional(),
      feastDay: z.string().max(100).optional(),
      isDefault: z.boolean().default(false),
    })
  ).optional(),
});

export const submitForApprovalSchema = z.object({
  songId: z.string().uuid(),
});

export const approveSongSchema = z.object({
  songId: z.string().uuid(),
  action: z.enum(["approve", "reject", "request_changes"]),
  comment: z.string().max(1000).optional(),
});

export const createTagSchema = z.object({
  name: z.string().min(1).max(50),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
});

export const updateTagSchema = z.object({
  name: z.string().min(1).max(50).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
});

export const presignedUploadSchema = z.object({
  fileName: z.string().min(1).max(255),
  fileSize: z.number().int().positive(),
  mimeType: z.string().min(1),
  fileType: z.enum(fileTypeEnum),
  songId: z.string().uuid().optional(),
  voicePart: z.enum(voicePartEnum).optional(),
  isPrimary: z.boolean().default(false).optional(),
});

export const importGlobalSongSchema = z.object({
  globalSongId: z.string().uuid(),
  overrideFields: z.object({
    title: z.string().optional(),
    composer: z.string().optional(),
    arranger: z.string().optional(),
    keySignature: z.string().optional(),
    copyright: z.string().optional(),
  }).optional(),
});

export type CreateSongInput = z.infer<typeof createSongSchema>;
export type UpdateSongInput = z.infer<typeof updateSongSchema>;
export type SubmitForApprovalInput = z.infer<typeof submitForApprovalSchema>;
export type ApproveSongInput = z.infer<typeof approveSongSchema>;
export type CreateTagInput = z.infer<typeof createTagSchema>;
export type UpdateTagInput = z.infer<typeof updateTagSchema>;
export type PresignedUploadInput = z.infer<typeof presignedUploadSchema>;
export type ImportGlobalSongInput = z.infer<typeof importGlobalSongSchema>;