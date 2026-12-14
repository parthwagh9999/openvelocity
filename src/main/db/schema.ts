import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const workspaces = sqliteTable('workspaces', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  icon: text('icon').notNull().default('globe'),
  color: text('color').notNull().default('#2563EB'),
  themeOverride: text('theme_override'),
  sessionMode: text('session_mode').notNull().default('shared'),
  cameraX: real('camera_x').notNull().default(0),
  cameraY: real('camera_y').notNull().default(0),
  cameraZoom: real('camera_zoom').notNull().default(1),
  isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull()
});

export const canvasObjects = sqliteTable('canvas_objects', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  type: text('type').notNull(),
  title: text('title').notNull().default('Untitled'),
  url: text('url'),
  faviconUrl: text('favicon_url'),
  x: real('x').notNull().default(0),
  y: real('y').notNull().default(0),
  width: real('width').notNull().default(720),
  height: real('height').notNull().default(520),
  zIndex: integer('z_index').notNull().default(1),
  viewportPreset: text('viewport_preset').notNull().default('desktop'),
  pageZoom: real('page_zoom').notNull().default(1),
  isMinimized: integer('is_minimized', { mode: 'boolean' }).notNull().default(false),
  isMaximized: integer('is_maximized', { mode: 'boolean' }).notNull().default(false),
  isPinned: integer('is_pinned', { mode: 'boolean' }).notNull().default(false),
  isLocked: integer('is_locked', { mode: 'boolean' }).notNull().default(false),
  parentGroupId: text('parent_group_id'),
  dataJson: text('data_json').notNull().default('{}'),
  lastVisitedAt: integer('last_visited_at'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull()
});

export const connections = sqliteTable('connections', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  sourceId: text('source_id')
    .notNull()
    .references(() => canvasObjects.id, { onDelete: 'cascade' }),
  targetId: text('target_id')
    .notNull()
    .references(() => canvasObjects.id, { onDelete: 'cascade' }),
  style: text('style').notNull().default('curved'),
  arrowMode: text('arrow_mode').notNull().default('forward'),
  label: text('label').notNull().default(''),
  notes: text('notes').notNull().default(''),
  color: text('color').notNull().default('#3b82f6'),
  sourceAnchorJson: text('source_anchor_json'),
  createdAt: integer('created_at').notNull()
});

export const tabs = sqliteTable('tabs', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  title: text('title').notNull().default('New Tab'),
  url: text('url').notNull().default('openvelocity://newtab'),
  faviconUrl: text('favicon_url'),
  isPinned: integer('is_pinned', { mode: 'boolean' }).notNull().default(false),
  isPrivate: integer('is_private', { mode: 'boolean' }).notNull().default(false),
  groupName: text('group_name'),
  orderIndex: integer('order_index').notNull().default(0),
  active: integer('active', { mode: 'boolean' }).notNull().default(false)
});

export const bookmarks = sqliteTable('bookmarks', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id'),
  title: text('title').notNull(),
  url: text('url').notNull(),
  faviconUrl: text('favicon_url'),
  folder: text('folder').notNull().default('General'),
  tagsJson: text('tags_json').notNull().default('[]'),
  createdAt: integer('created_at').notNull()
});

export const collections = sqliteTable('collections', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  itemsJson: text('items_json').notNull().default('[]'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull()
});

export const historyEntries = sqliteTable('history_entries', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id').notNull(),
  title: text('title').notNull(),
  url: text('url').notNull(),
  faviconUrl: text('favicon_url'),
  visitedAt: integer('visited_at').notNull()
});

export const downloads = sqliteTable('downloads', {
  id: text('id').primaryKey(),
  filename: text('filename').notNull(),
  url: text('url').notNull(),
  savePath: text('save_path').notNull(),
  totalBytes: integer('total_bytes').notNull().default(0),
  receivedBytes: integer('received_bytes').notNull().default(0),
  state: text('state').notNull().default('progressing'),
  startedAt: integer('started_at').notNull()
});

export const screenshots = sqliteTable('screenshots', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  objectId: text('object_id').notNull(),
  url: text('url').notNull(),
  title: text('title').notNull(),
  dataUrl: text('data_url').notNull(),
  createdAt: integer('created_at').notNull()
});

export const extractionProjects = sqliteTable('extraction_projects', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  sourceUrl: text('source_url').notNull(),
  adapterId: text('adapter_id').notNull().default('generic'),
  columnsJson: text('columns_json').notNull().default('[]'),
  recordsJson: text('records_json').notNull().default('[]'),
  createdAt: integer('created_at').notNull()
});

export const automationWorkflows = sqliteTable('automation_workflows', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  nodesJson: text('nodes_json').notNull().default('[]'),
  edgesJson: text('edges_json').notNull().default('[]'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull()
});

export const automationLogs = sqliteTable('automation_logs', {
  id: text('id').primaryKey(),
  workflowId: text('workflow_id')
    .notNull()
    .references(() => automationWorkflows.id, { onDelete: 'cascade' }),
  status: text('status').notNull(),
  message: text('message').notNull(),
  timestamp: integer('timestamp').notNull()
});

export const preferences = sqliteTable('preferences', {
  key: text('key').primaryKey(),
  valueJson: text('value_json').notNull(),
  updatedAt: integer('updated_at').notNull()
});

export const aiProviders = sqliteTable('ai_providers', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  providerType: text('provider_type').notNull(),
  baseUrl: text('base_url').notNull(),
  model: text('model').notNull(),
  isDefault: integer('is_default', { mode: 'boolean' }).notNull().default(false),
  encryptedApiKey: text('encrypted_api_key'),
  createdAt: integer('created_at').notNull()
});

export const permissionRules = sqliteTable('permission_rules', {
  id: text('id').primaryKey(),
  origin: text('origin').notNull(),
  permission: text('permission').notNull(),
  decision: text('decision').notNull(),
  updatedAt: integer('updated_at').notNull()
});

export const savedLogins = sqliteTable('saved_logins', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id'),
  title: text('title').notNull(),
  url: text('url').notNull(),
  origin: text('origin').notNull(),
  username: text('username').notNull(),
  encryptedPassword: text('encrypted_password').notNull(),
  sourceBrowser: text('source_browser').notNull().default('manual'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull()
});
