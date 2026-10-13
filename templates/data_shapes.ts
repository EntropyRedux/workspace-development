/**
 * CANONICAL DATA CONTRACTS & DOMAIN SHAPES
 * File Path: contracts/data_shapes.ts
 * 
 * ARCHITECTURAL INVARIANTS:
 * 1. Single Source of Truth: All domain models, entity types, and boundary payloads
 *    must originate from this file across Web, Desktop, and Mobile runtimes[cite: 4, 14].
 * 2. Zero Ad-Hoc Types: Production components, stores, and Presenters must import
 *    from this file rather than declaring local, inline interface variants[cite: 1, 4, 14].
 * 3. Runtime Boundary Validation: Every entity is paired with a Zod schema to enforce
 *    zero silent failures and runtime payload integrity at IPC and API boundaries[cite: 1, 4, 14].
 * 4. Empty-State Initialization: Domain collections must initialize empty ([] or null);
 *    inline fallback mock arrays (MOCK_*, DEFAULT_*) are strictly prohibited[cite: 1, 4, 14].
 */

import { z } from 'zod';

// ==============================================================================
// 1. SYSTEM, SETTINGS & EXPERIMENTAL GATING SHAPES (PILLAR 7 & PILLAR 8)
// ==============================================================================

/**
 * Settings configuration schema.
 * Mandate: Any background daemon, sync loop, watcher, or autosave routine MUST
 * have an independent toggle defined under experimental[cite: 1, 4, 14].
 */
export const ExperimentalFeaturesSchema = z.object({
  enableBackgroundSync: z.boolean().default(false),
  enableFileWatcher: z.boolean().default(false),
  enableAutosaveDaemon: z.boolean().default(false),
  enableAggressivePolling: z.boolean().default(false),
  customFlags: z.record(z.string(), z.boolean()).default({}),
});

export const AppSettingsSchema = z.object({
  theme: z.enum([
    'obsidian-glass',
    'material-atmosphere',
    'midnight-dark',
    'system',
  ]).default('obsidian-glass'),
  accentColor: z.enum([
    'amber',
    'amethyst',
    'emerald',
    'sapphire',
    'ruby',
    'garnet',
  ]).default('sapphire'),
  fontScale: z.enum(['compact', 'standard', 'expanded']).default('standard'),
  // Background processes strictly gated under Experimental Settings (hidden by default)[cite: 1, 4, 14]
  experimental: ExperimentalFeaturesSchema,
});

export type ExperimentalFeatures = z.infer<typeof ExperimentalFeaturesSchema>;
export type AppSettings = z.infer<typeof AppSettingsSchema>;

// ==============================================================================
// 2. OBSERVABLE FEEDBACK & NOTIFICATION SHAPES (PILLAR 9)
// ==============================================================================

export const NotificationSeveritySchema = z.enum([
  'info',
  'success',
  'warning',
  'error',
]);

/**
 * Toast / Banner notification payload contract.
 * Required: Async actions must dispatch observable feedback on success and failure[cite: 1, 4, 14].
 */
export const AppNotificationSchema = z.object({
  id: z.string().uuid(),
  severity: NotificationSeveritySchema,
  title: z.string().min(1),
  message: z.string(),
  timestamp: z.number().int().positive(),
  timeoutMs: z.number().int().positive().default(4000),
  action: z
    .object({
      label: z.string(),
      callbackKey: z.string(), // Identifier for the callback action (no inline functions in contracts)
    })
    .optional(),
});

export type NotificationSeverity = z.infer<typeof NotificationSeveritySchema>;
export type AppNotification = z.infer<typeof AppNotificationSchema>;

// ==============================================================================
// 3. CORE DOMAIN ENTITY SHAPES (TEMPLATE BASELINE)
// ==============================================================================

export const EntityIdSchema = z.string().min(1, 'Entity ID cannot be empty');

export const BaseRecordMetadataSchema = z.object({
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  version: z.number().int().nonnegative().default(1),
});

/**
 * Baseline Workspace Item entity representing primary managed data objects.
 * Adapt this schema to your application's domain objects (e.g., Documents, Tasks, Profiles)[cite: 14, 15].
 */
export const WorkspaceItemSchema = z.object({
  id: EntityIdSchema,
  title: z.string().min(1, 'Title is required').max(200),
  description: z.string().default(''),
  tags: z.array(z.string()).default([]),
  status: z.enum(['draft', 'active', 'archived', 'completed']).default('draft'),
  metadata: BaseRecordMetadataSchema,
});

export type WorkspaceItem = z.infer<typeof WorkspaceItemSchema>;

// ==============================================================================
// 4. API & IPC BOUNDARY PAYLOAD CONTRACTS (PILLAR 8 & PILLAR 9)
// ==============================================================================

/**
 * Standard Result wrapper enforcing zero silent error swallowing[cite: 1, 4, 14].
 */
export const ApiErrorPayloadSchema = z.object({
  code: z.string(),
  message: z.string(),
  details: z.record(z.string(), z.unknown()).optional(),
});

export const MutationResponseSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z.object({
    success: z.boolean(),
    data: dataSchema.optional(),
    error: ApiErrorPayloadSchema.optional(),
  });

export type ApiErrorPayload = z.infer<typeof ApiErrorPayloadSchema>;

// ==============================================================================
// 5. STARTER TEMPLATE CONTRACTS (ANTI-MOCK QUARANTINE POLICY)
// ==============================================================================

/**
 * Starter template blueprint for initial empty-state hydration[cite: 14].
 * Samples reside strictly in templates/ or mocks/ and conform to this contract[cite: 14].
 */
export const StarterTemplateSchema = z.object({
  templateId: z.string().min(1),
  name: z.string(),
  description: z.string(),
  targetEntity: z.string(),
  initialPayload: WorkspaceItemSchema.omit({
    id: true,
    metadata: true,
  }),
});

export type StarterTemplate = z.infer<typeof StarterTemplateSchema>;