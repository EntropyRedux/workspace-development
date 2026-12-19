import { z } from 'zod';

/**
 * Canonical workspace data contracts.
 * Single source of truth for shared domain entities, notifications, and API payloads.
 */

export const WorkspaceItemSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  status: z.enum(['draft', 'active', 'archived']),
  tags: z.array(z.string()).default([]),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type WorkspaceItem = z.infer<typeof WorkspaceItemSchema>;

export const AppNotificationSchema = z.object({
  id: z.string().min(1),
  level: z.enum(['info', 'success', 'warning', 'error']),
  message: z.string().min(1),
  dismissible: z.boolean().default(true),
  createdAt: z.string().datetime(),
});

export type AppNotification = z.infer<typeof AppNotificationSchema>;

export const ApiErrorPayloadSchema = z.object({
  code: z.string().min(1),
  message: z.string().min(1),
  details: z.record(z.string(), z.unknown()).optional(),
  requestId: z.string().optional(),
});

export type ApiErrorPayload = z.infer<typeof ApiErrorPayloadSchema>;

export const MutationResponseSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z.discriminatedUnion('ok', [
    z.object({
      ok: z.literal(true),
      data: dataSchema,
    }),
    z.object({
      ok: z.literal(false),
      error: ApiErrorPayloadSchema,
    }),
  ]);

export type MutationResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: ApiErrorPayload };
