import { z } from 'zod';

export const themeIdSchema = z.enum(['white', 'dark', 'night', 'day', 'vibrant', 'aesthetic']);
export const themePrefSchema = z.union([themeIdSchema, z.literal('system')]);
export const rectSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  width: z.number().finite().nonnegative(),
  height: z.number().finite().nonnegative()
});
export const cameraSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  zoom: z.number().finite().min(0.1).max(4)
});

export const canvasObjectTypeSchema = z.enum([
  'website',
  'note',
  'sticky',
  'image',
  'screenshot',
  'group',
  'summary',
  'extracted',
  'comparison',
  'workflow'
]);

export const viewportPresetSchema = z.enum(['desktop', 'laptop', 'tablet', 'mobile', 'custom']);

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(1).max(80),
  icon: z.string().trim().min(1).max(16).optional(),
  color: z.string().trim().min(1).max(32).optional(),
  themeOverride: themePrefSchema.nullable().optional(),
  sessionMode: z.enum(['shared', 'isolated']).optional()
});

export const updateWorkspaceSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(80).optional(),
  icon: z.string().trim().min(1).max(16).optional(),
  color: z.string().trim().min(1).max(32).optional(),
  themeOverride: themePrefSchema.nullable().optional(),
  sessionMode: z.enum(['shared', 'isolated']).optional(),
  cameraX: z.number().finite().optional(),
  cameraY: z.number().finite().optional(),
  cameraZoom: z.number().finite().min(0.1).max(4).optional(),
  isArchived: z.boolean().optional()
});

export const createObjectSchema = z.object({
  id: z.string().min(1).optional(),
  workspaceId: z.string().min(1),
  type: canvasObjectTypeSchema,
  title: z.string().max(300).default('Untitled'),
  url: z.string().max(4096).nullable().default(null),
  x: z.number().finite(),
  y: z.number().finite(),
  width: z.number().finite().min(120).max(6000),
  height: z.number().finite().min(80).max(6000),
  zIndex: z.number().int().optional(),
  viewportPreset: viewportPresetSchema.optional(),
  parentGroupId: z.string().nullable().optional(),
  data: z.record(z.string(), z.unknown()).optional()
});

export const updateObjectSchema = z.object({
  id: z.string().min(1),
  title: z.string().max(300).optional(),
  url: z.string().max(4096).nullable().optional(),
  faviconUrl: z.string().max(4096).nullable().optional(),
  x: z.number().finite().optional(),
  y: z.number().finite().optional(),
  width: z.number().finite().min(120).max(6000).optional(),
  height: z.number().finite().min(80).max(6000).optional(),
  zIndex: z.number().int().optional(),
  viewportPreset: viewportPresetSchema.optional(),
  pageZoom: z.number().finite().min(0.25).max(3).optional(),
  isMinimized: z.boolean().optional(),
  isMaximized: z.boolean().optional(),
  isPinned: z.boolean().optional(),
  isLocked: z.boolean().optional(),
  parentGroupId: z.string().nullable().optional(),
  data: z.record(z.string(), z.unknown()).optional()
});

export const createConnectionSchema = z.object({
  workspaceId: z.string().min(1),
  sourceId: z.string().min(1),
  targetId: z.string().min(1),
  style: z.enum(['straight', 'curved', 'dashed']).default('curved'),
  arrowMode: z.enum(['forward', 'bidirectional', 'none']).default('forward'),
  label: z.string().max(120).default(''),
  notes: z.string().max(2000).default(''),
  color: z.string().max(32).default('var(--ov-connector)'),
  sourceAnchor: z
    .object({
      xRatio: z.number().min(0).max(1),
      yRatio: z.number().min(0).max(1)
    })
    .nullable()
    .optional()
});

export const syncCanvasViewsSchema = z.object({
  workspaceId: z.string().min(1),
  viewportRect: rectSchema,
  camera: cameraSchema,
  overlayActive: z.boolean(),
  interacting: z.boolean(),
  mode: z.enum(['canvas', 'tabs', 'compare', 'research', 'scraper', 'automation']),
  activeCardId: z.string().nullable().optional(),
  compareIds: z.array(z.string()).optional(),
  compareRects: z.record(z.string(), rectSchema).optional()
});

export const navigateCardSchema = z.object({
  objectId: z.string().min(1),
  input: z.string().trim().min(1).max(4096)
});

export const aiProviderSaveSchema = z.object({
  id: z.string().min(1).optional(),
  name: z.string().trim().min(1).max(80),
  providerType: z.enum(['openai', 'anthropic', 'gemini', 'ollama', 'custom']),
  baseUrl: z.string().trim().min(1).max(512),
  model: z.string().trim().min(1).max(120),
  apiKey: z.string().max(512).optional(),
  isDefault: z.boolean().default(false)
});

export const aiPromptSchema = z.object({
  providerId: z.string().optional(),
  workspaceId: z.string().min(1),
  objectIds: z.array(z.string()).default([]),
  prompt: z.string().trim().min(1).max(12000),
  includePageContent: z.boolean().default(true)
});

export const preferencesPatchSchema = z.object({
  theme: themePrefSchema.optional(),
  warmNightIntensity: z.number().min(0).max(100).optional(),
  reducedMotion: z.boolean().optional(),
  searchEngine: z.enum(['duckduckgo', 'google', 'bing', 'brave']).optional(),
  maxLiveViews: z.number().int().min(1).max(32).optional(),
  defaultHomepage: z.string().max(512).optional(),
  onboardingCompleted: z.boolean().optional(),
  blockThirdPartyTrackers: z.boolean().optional(),
  openLinksInNewWindow: z.boolean().optional(),
  lastActiveWorkspaceId: z.string().nullable().optional(),
  lastViewMode: z.enum(['canvas', 'tabs', 'compare', 'research', 'scraper', 'automation']).optional(),
  cleanExit: z.boolean().optional()
});
