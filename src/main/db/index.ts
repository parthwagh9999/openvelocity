import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { BetterSQLiteSession } from 'drizzle-orm/better-sqlite3/session';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core/db';
import { SQLiteSyncDialect } from 'drizzle-orm/sqlite-core/dialect';
import { createTableRelationsHelpers, extractTablesRelationalConfig } from 'drizzle-orm/relations';
import { desc, eq } from 'drizzle-orm';
import * as schema from './schema';
import type {
  AIProviderConfig,
  AppPreferences,
  AutomationWorkflow,
  BookmarkEntry,
  BrowserTab,
  CanvasConnection,
  CanvasObject,
  CanvasObjectData,
  ClosedWindowEntry,
  CollectionEntry,
  DownloadEntry,
  ExtractionProject,
  HistoryEntry,
  PermissionRule,
  SavedLoginEntry,
  ScreenshotEntry,
  SessionMode,
  Workspace
} from '@shared/types';

export type AppDB = BetterSQLite3Database<typeof schema>;

function wrapNodeSqliteForDrizzle(sqlite: DatabaseSync, isClosedFn: () => boolean) {
  const coerceParams = (params: unknown[]) =>
    params.map((p) => (typeof p === 'boolean' ? (p ? 1 : 0) : p));

  return {
    prepare(sql: string) {
      if (isClosedFn()) {
        return {
          run: () => ({ changes: 0, lastInsertRowid: 0 }),
          all: () => [],
          get: () => undefined,
          raw: () => ({ all: () => [], get: () => undefined })
        };
      }
      const stmt = sqlite.prepare(sql);
      return {
        run: (...params: unknown[]) => {
          if (isClosedFn()) return { changes: 0, lastInsertRowid: 0 };
          return stmt.run(...(coerceParams(params) as never[]));
        },
        all: (...params: unknown[]) => {
          if (isClosedFn()) return [];
          stmt.setReturnArrays(false);
          return stmt.all(...(coerceParams(params) as never[]));
        },
        get: (...params: unknown[]) => {
          if (isClosedFn()) return undefined;
          stmt.setReturnArrays(false);
          return stmt.get(...(coerceParams(params) as never[]));
        },
        raw: () => ({
          all: (...params: unknown[]) => {
            if (isClosedFn()) return [];
            stmt.setReturnArrays(true);
            return stmt.all(...(coerceParams(params) as never[]));
          },
          get: (...params: unknown[]) => {
            if (isClosedFn()) return undefined;
            stmt.setReturnArrays(true);
            return stmt.get(...(coerceParams(params) as never[]));
          }
        })
      };
    },
    exec: (sql: string) => {
      if (!isClosedFn()) sqlite.exec(sql);
    },
    transaction: (fn: (tx: unknown) => unknown) => {
      const runWith = (mode: string) => (tx: unknown) => {
        sqlite.exec(`BEGIN ${mode}`);
        try {
          const res = fn(tx);
          sqlite.exec('COMMIT');
          return res;
        } catch (err) {
          sqlite.exec('ROLLBACK');
          throw err;
        }
      };
      return {
        deferred: runWith('DEFERRED'),
        immediate: runWith('IMMEDIATE'),
        exclusive: runWith('EXCLUSIVE')
      };
    }
  };
}

export const DEFAULT_PREFERENCES: AppPreferences = {
  theme: 'dark',
  warmNightIntensity: 25,
  reducedMotion: false,
  searchEngine: 'duckduckgo',
  maxLiveViews: 12,
  defaultHomepage: 'openvelocity://newtab',
  onboardingCompleted: false,
  blockThirdPartyTrackers: true,
  openLinksInNewWindow: true,
  lastActiveWorkspaceId: null,
  lastViewMode: 'canvas',
  cleanExit: true
};

export interface DatabaseHandle {
  sqlite: DatabaseSync;
  db: AppDB;
  dbPath: string;
  close: () => void;
}

export function createDatabase(dbPath: string, migrationsFolder?: string): DatabaseHandle {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const sqlite = new DatabaseSync(dbPath);
  sqlite.exec('PRAGMA journal_mode = WAL;');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec('PRAGMA synchronous = NORMAL;');

  const dialect = new SQLiteSyncDialect();
  const tablesConfig = extractTablesRelationalConfig(schema, createTableRelationsHelpers);
  const relationalSchema = {
    fullSchema: schema,
    schema: tablesConfig.tables,
    tableNamesMap: tablesConfig.tableNamesMap
  };
  let isClosed = false;
  const rawAdapter = wrapNodeSqliteForDrizzle(sqlite, () => isClosed);
  const guardedAdapter = {
    prepare(sql: string) {
      if (isClosed) {
        return {
          run: () => ({ changes: 0, lastInsertRowid: 0 }),
          all: () => [],
          get: () => undefined,
          raw: () => ({ all: () => [], get: () => undefined })
        };
      }
      return rawAdapter.prepare(sql);
    },
    exec: (sql: string) => {
      if (!isClosed) rawAdapter.exec(sql);
    },
    transaction: rawAdapter.transaction
  };
  const session = new BetterSQLiteSession(
    guardedAdapter as unknown as ConstructorParameters<typeof BetterSQLiteSession>[0],
    dialect,
    relationalSchema as ConstructorParameters<typeof BetterSQLiteSession>[2]
  );
  const db = new BaseSQLiteDatabase('sync', dialect, session, relationalSchema) as unknown as AppDB;

  if (migrationsFolder && fs.existsSync(migrationsFolder)) {
    migrate(db, { migrationsFolder });
  } else {
    ensureFallbackTables(sqlite);
  }

  return {
    sqlite,
    db,
    dbPath,
    close: () => {
      if (isClosed) return;
      isClosed = true;
      try {
        sqlite.close();
      } catch {
        // Ignore already-closed handles
      }
    }
  };
}

function ensureFallbackTables(sqlite: DatabaseSync): void {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS workspaces (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT 'globe',
      color TEXT NOT NULL DEFAULT '#2563EB',
      theme_override TEXT,
      session_mode TEXT NOT NULL DEFAULT 'shared',
      camera_x REAL NOT NULL DEFAULT 0,
      camera_y REAL NOT NULL DEFAULT 0,
      camera_zoom REAL NOT NULL DEFAULT 1,
      is_archived INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS canvas_objects (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT 'Untitled',
      url TEXT,
      favicon_url TEXT,
      x REAL NOT NULL DEFAULT 0,
      y REAL NOT NULL DEFAULT 0,
      width REAL NOT NULL DEFAULT 720,
      height REAL NOT NULL DEFAULT 520,
      z_index INTEGER NOT NULL DEFAULT 1,
      viewport_preset TEXT NOT NULL DEFAULT 'desktop',
      page_zoom REAL NOT NULL DEFAULT 1,
      is_minimized INTEGER NOT NULL DEFAULT 0,
      is_maximized INTEGER NOT NULL DEFAULT 0,
      is_pinned INTEGER NOT NULL DEFAULT 0,
      is_locked INTEGER NOT NULL DEFAULT 0,
      parent_group_id TEXT,
      data_json TEXT NOT NULL DEFAULT '{}',
      last_visited_at INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS connections (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      source_id TEXT NOT NULL REFERENCES canvas_objects(id) ON DELETE CASCADE,
      target_id TEXT NOT NULL REFERENCES canvas_objects(id) ON DELETE CASCADE,
      style TEXT NOT NULL DEFAULT 'curved',
      arrow_mode TEXT NOT NULL DEFAULT 'forward',
      label TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      color TEXT NOT NULL DEFAULT '#3b82f6',
      source_anchor_json TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS tabs (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      title TEXT NOT NULL DEFAULT 'New Tab',
      url TEXT NOT NULL DEFAULT 'openvelocity://newtab',
      favicon_url TEXT,
      is_pinned INTEGER NOT NULL DEFAULT 0,
      is_private INTEGER NOT NULL DEFAULT 0,
      group_name TEXT,
      order_index INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS bookmarks (
      id TEXT PRIMARY KEY,
      workspace_id TEXT,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      favicon_url TEXT,
      folder TEXT NOT NULL DEFAULT 'General',
      tags_json TEXT NOT NULL DEFAULT '[]',
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS collections (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      items_json TEXT NOT NULL DEFAULT '[]',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS history_entries (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      favicon_url TEXT,
      visited_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS downloads (
      id TEXT PRIMARY KEY,
      filename TEXT NOT NULL,
      url TEXT NOT NULL,
      save_path TEXT NOT NULL,
      total_bytes INTEGER NOT NULL DEFAULT 0,
      received_bytes INTEGER NOT NULL DEFAULT 0,
      state TEXT NOT NULL DEFAULT 'progressing',
      started_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS screenshots (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      object_id TEXT NOT NULL,
      url TEXT NOT NULL,
      title TEXT NOT NULL,
      data_url TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS extraction_projects (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      source_url TEXT NOT NULL,
      adapter_id TEXT NOT NULL DEFAULT 'generic',
      columns_json TEXT NOT NULL DEFAULT '[]',
      records_json TEXT NOT NULL DEFAULT '[]',
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS automation_workflows (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      nodes_json TEXT NOT NULL DEFAULT '[]',
      edges_json TEXT NOT NULL DEFAULT '[]',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS automation_logs (
      id TEXT PRIMARY KEY,
      workflow_id TEXT NOT NULL REFERENCES automation_workflows(id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      message TEXT NOT NULL,
      timestamp INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS preferences (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS ai_providers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      provider_type TEXT NOT NULL,
      base_url TEXT NOT NULL,
      model TEXT NOT NULL,
      is_default INTEGER NOT NULL DEFAULT 0,
      encrypted_api_key TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS permission_rules (
      id TEXT PRIMARY KEY,
      origin TEXT NOT NULL,
      permission TEXT NOT NULL,
      decision TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS saved_logins (
      id TEXT PRIMARY KEY,
      workspace_id TEXT,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      origin TEXT NOT NULL,
      username TEXT NOT NULL,
      encrypted_password TEXT NOT NULL,
      source_browser TEXT NOT NULL DEFAULT 'manual',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);
}

export class WorkspaceRepository {
  constructor(private readonly handle: DatabaseHandle) {}

  private get db(): AppDB {
    return this.handle.db;
  }

  seedInitialDataIfEmpty(): Workspace {
    const existing = this.listWorkspaces();
    if (existing.length > 0) {
      return existing[0];
    }

    const now = Date.now();
    const wsId = 'ws-welcome';
    this.handle.sqlite.exec('BEGIN IMMEDIATE;');
    try {
      this.db
        .insert(schema.workspaces)
        .values({
          id: wsId,
          name: 'Welcome Spatial Workspace',
          icon: 'compass',
          color: '#2563EB',
          themeOverride: null,
          cameraX: 60,
          cameraY: 40,
          cameraZoom: 0.85,
          isArchived: false,
          createdAt: now,
          updatedAt: now
        })
        .run();

      const groupId = crypto.randomUUID();
      const card1Id = crypto.randomUUID();
      const card2Id = crypto.randomUUID();
      const noteId = crypto.randomUUID();

      this.db
        .insert(schema.canvasObjects)
        .values([
          {
            id: groupId,
            workspaceId: wsId,
            type: 'group',
            title: 'Research Cluster — Open Web',
            url: null,
            x: 30,
            y: 30,
            width: 1220,
            height: 620,
            zIndex: 0,
            viewportPreset: 'desktop',
            pageZoom: 1,
            dataJson: JSON.stringify({ color: '#3b82f6', collapsed: false }),
            createdAt: now,
            updatedAt: now
          },
          {
            id: card1Id,
            workspaceId: wsId,
            type: 'website',
            title: 'Wikipedia — Spatial Hypertext',
            url: 'https://en.wikipedia.org/wiki/Hypertext',
            x: 60,
            y: 80,
            width: 560,
            height: 520,
            zIndex: 2,
            viewportPreset: 'desktop',
            pageZoom: 1,
            parentGroupId: groupId,
            dataJson: JSON.stringify({ tags: ['reference', 'hypertext'] }),
            lastVisitedAt: now,
            createdAt: now,
            updatedAt: now
          },
          {
            id: card2Id,
            workspaceId: wsId,
            type: 'website',
            title: 'MDN Web Docs',
            url: 'https://developer.mozilla.org/en-US/',
            x: 660,
            y: 80,
            width: 560,
            height: 520,
            zIndex: 3,
            viewportPreset: 'desktop',
            pageZoom: 1,
            parentGroupId: groupId,
            dataJson: JSON.stringify({ tags: ['documentation', 'web'] }),
            lastVisitedAt: now,
            createdAt: now,
            updatedAt: now
          },
          {
            id: noteId,
            workspaceId: wsId,
            type: 'sticky',
            title: 'Spatial Canvas Tips',
            url: null,
            x: 1300,
            y: 80,
            width: 320,
            height: 260,
            zIndex: 4,
            viewportPreset: 'custom',
            pageZoom: 1,
            dataJson: JSON.stringify({
              color: '#f59e0b',
              content:
                '• Drag any card header to reposition\n• Scroll wheel to zoom toward cursor\n• Hold Space + drag or middle-click to pan\n• Connect cards from the Inspector or link tool\n• Press Ctrl+K (Cmd+K) for Command Palette'
            }),
            createdAt: now,
            updatedAt: now
          }
        ])
        .run();

      this.db
        .insert(schema.connections)
        .values({
          id: crypto.randomUUID(),
          workspaceId: wsId,
          sourceId: card1Id,
          targetId: card2Id,
          style: 'curved',
          arrowMode: 'forward',
          label: 'Web Standards',
          notes: 'Primary reference relationship',
          color: '#3b82f6',
          createdAt: now
        })
        .run();

      this.db
        .insert(schema.tabs)
        .values({
          id: crypto.randomUUID(),
          workspaceId: wsId,
          title: 'OpenVelocity Start',
          url: 'openvelocity://newtab',
          isPinned: false,
          isPrivate: false,
          orderIndex: 0,
          active: true
        })
        .run();

      this.db
        .insert(schema.bookmarks)
        .values([
          {
            id: crypto.randomUUID(),
            workspaceId: wsId,
            title: 'MDN Web Docs',
            url: 'https://developer.mozilla.org/en-US/',
            folder: 'Development',
            tagsJson: JSON.stringify(['docs', 'web']),
            createdAt: now
          },
          {
            id: crypto.randomUUID(),
            workspaceId: wsId,
            title: 'Wikipedia',
            url: 'https://en.wikipedia.org/',
            folder: 'Research',
            tagsJson: JSON.stringify(['encyclopedia']),
            createdAt: now
          }
        ])
        .run();

      this.setPreferences(DEFAULT_PREFERENCES);
      this.handle.sqlite.exec('COMMIT;');
    } catch (error) {
      this.handle.sqlite.exec('ROLLBACK;');
      throw error;
    }

    return this.listWorkspaces()[0];
  }

  getPreferences(): AppPreferences {
    const row = this.db
      .select()
      .from(schema.preferences)
      .where(eq(schema.preferences.key, 'app_preferences'))
      .get();
    if (!row) return { ...DEFAULT_PREFERENCES };
    try {
      return { ...DEFAULT_PREFERENCES, ...JSON.parse(row.valueJson) };
    } catch {
      return { ...DEFAULT_PREFERENCES };
    }
  }

  setPreferences(patch: Partial<AppPreferences>): AppPreferences {
    const next = { ...this.getPreferences(), ...patch };
    const now = Date.now();
    this.db
      .insert(schema.preferences)
      .values({
        key: 'app_preferences',
        valueJson: JSON.stringify(next),
        updatedAt: now
      })
      .onConflictDoUpdate({
        target: schema.preferences.key,
        set: { valueJson: JSON.stringify(next), updatedAt: now }
      })
      .run();
    return next;
  }

  listWorkspaces(includeArchived = false): Workspace[] {
    const rows = this.db.select().from(schema.workspaces).all();
    return rows
      .filter((r) => includeArchived || !r.isArchived)
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((r) => ({
        id: r.id,
        name: r.name,
        icon: r.icon,
        color: r.color,
        themeOverride: (r.themeOverride as Workspace['themeOverride']) ?? null,
        sessionMode: ((r.sessionMode as SessionMode) || 'shared'),
        cameraX: r.cameraX,
        cameraY: r.cameraY,
        cameraZoom: r.cameraZoom,
        isArchived: r.isArchived,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt
      }));
  }

  createWorkspace(input: {
    name: string;
    icon?: string;
    color?: string;
    themeOverride?: Workspace['themeOverride'];
    sessionMode?: SessionMode;
  }): Workspace {
    const now = Date.now();
    const id = `ws-${crypto.randomUUID().slice(0, 8)}`;
    this.db
      .insert(schema.workspaces)
      .values({
        id,
        name: input.name,
        icon: input.icon ?? 'layers',
        color: input.color ?? '#2563EB',
        themeOverride: input.themeOverride ?? null,
        sessionMode: input.sessionMode ?? 'shared',
        cameraX: 0,
        cameraY: 0,
        cameraZoom: 1,
        isArchived: false,
        createdAt: now,
        updatedAt: now
      })
      .run();
    this.db
      .insert(schema.tabs)
      .values({
        id: crypto.randomUUID(),
        workspaceId: id,
        title: 'New Tab',
        url: 'openvelocity://newtab',
        orderIndex: 0,
        active: true
      })
      .run();
    return this.listWorkspaces(true).find((w) => w.id === id)!;
  }

  updateWorkspace(
    id: string,
    patch: Partial<
      Pick<
        Workspace,
        | 'name'
        | 'icon'
        | 'color'
        | 'themeOverride'
        | 'sessionMode'
        | 'cameraX'
        | 'cameraY'
        | 'cameraZoom'
        | 'isArchived'
      >
    >
  ): Workspace | null {
    const now = Date.now();
    this.db
      .update(schema.workspaces)
      .set({ ...patch, updatedAt: now })
      .where(eq(schema.workspaces.id, id))
      .run();
    return this.listWorkspaces(true).find((w) => w.id === id) ?? null;
  }

  deleteWorkspace(id: string): void {
    this.db.delete(schema.workspaces).where(eq(schema.workspaces.id, id)).run();
  }

  duplicateWorkspace(sourceId: string, newName: string): Workspace {
    const source = this.listWorkspaces(true).find((w) => w.id === sourceId);
    if (!source) throw new Error(`Workspace ${sourceId} not found`);

    const created = this.createWorkspace({
      name: newName,
      icon: source.icon,
      color: source.color,
      themeOverride: source.themeOverride
    });
    this.updateWorkspace(created.id, {
      cameraX: source.cameraX,
      cameraY: source.cameraY,
      cameraZoom: source.cameraZoom
    });

    const objs = this.listObjects(sourceId);
    const idMap = new Map<string, string>();
    for (const o of objs) idMap.set(o.id, crypto.randomUUID());

    for (const o of objs) {
      this.createObject({
        ...o,
        id: idMap.get(o.id)!,
        workspaceId: created.id,
        parentGroupId: o.parentGroupId ? (idMap.get(o.parentGroupId) ?? null) : null
      });
    }
    for (const c of this.listConnections(sourceId)) {
      const s = idMap.get(c.sourceId);
      const t = idMap.get(c.targetId);
      if (s && t) {
        this.createConnection({
          workspaceId: created.id,
          sourceId: s,
          targetId: t,
          style: c.style,
          arrowMode: c.arrowMode,
          label: c.label,
          notes: c.notes,
          color: c.color
        });
      }
    }
    return created;
  }

  listObjects(workspaceId: string): CanvasObject[] {
    const rows = this.db
      .select()
      .from(schema.canvasObjects)
      .where(eq(schema.canvasObjects.workspaceId, workspaceId))
      .all();
    return rows
      .sort((a, b) => a.zIndex - b.zIndex)
      .map((r) => ({
        id: r.id,
        workspaceId: r.workspaceId,
        type: r.type as CanvasObject['type'],
        title: r.title,
        url: r.url ?? null,
        faviconUrl: r.faviconUrl ?? null,
        x: r.x,
        y: r.y,
        width: r.width,
        height: r.height,
        zIndex: r.zIndex,
        viewportPreset: r.viewportPreset as CanvasObject['viewportPreset'],
        pageZoom: r.pageZoom,
        isMinimized: r.isMinimized,
        isMaximized: r.isMaximized,
        isPinned: r.isPinned,
        isLocked: r.isLocked,
        parentGroupId: r.parentGroupId ?? null,
        data: safeJsonParse<CanvasObjectData>(r.dataJson, {}),
        lastVisitedAt: r.lastVisitedAt ?? null,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt
      }));
  }

  createObject(input: {
    id?: string;
    workspaceId: string;
    type: CanvasObject['type'];
    title: string;
    url: string | null;
    faviconUrl?: string | null;
    x: number;
    y: number;
    width: number;
    height: number;
    zIndex?: number;
    viewportPreset?: CanvasObject['viewportPreset'];
    pageZoom?: number;
    isMinimized?: boolean;
    isMaximized?: boolean;
    isPinned?: boolean;
    isLocked?: boolean;
    parentGroupId?: string | null;
    data?: CanvasObjectData;
  }): CanvasObject {
    const now = Date.now();
    const id = input.id ?? crypto.randomUUID();
    const existing = this.listObjects(input.workspaceId);
    const maxZ = existing.reduce((m, o) => Math.max(m, o.zIndex), 0);

    this.db
      .insert(schema.canvasObjects)
      .values({
        id,
        workspaceId: input.workspaceId,
        type: input.type,
        title: input.title,
        url: input.url,
        faviconUrl: input.faviconUrl ?? null,
        x: input.x,
        y: input.y,
        width: input.width,
        height: input.height,
        zIndex: input.zIndex ?? maxZ + 1,
        viewportPreset: input.viewportPreset ?? 'desktop',
        pageZoom: input.pageZoom ?? 1,
        isMinimized: input.isMinimized ?? false,
        isMaximized: input.isMaximized ?? false,
        isPinned: input.isPinned ?? false,
        isLocked: input.isLocked ?? false,
        parentGroupId: input.parentGroupId ?? null,
        dataJson: JSON.stringify(input.data ?? {}),
        lastVisitedAt: input.type === 'website' ? now : null,
        createdAt: now,
        updatedAt: now
      })
      .run();

    return this.listObjects(input.workspaceId).find((o) => o.id === id)!;
  }

  getObject(id: string): CanvasObject | null {
    const row = this.db
      .select()
      .from(schema.canvasObjects)
      .where(eq(schema.canvasObjects.id, id))
      .get();
    if (!row) return null;
    return this.listObjects(row.workspaceId).find((o) => o.id === id) ?? null;
  }

  updateObject(
    id: string,
    patch: Partial<
      Pick<
        CanvasObject,
        | 'title'
        | 'url'
        | 'faviconUrl'
        | 'x'
        | 'y'
        | 'width'
        | 'height'
        | 'zIndex'
        | 'viewportPreset'
        | 'pageZoom'
        | 'isMinimized'
        | 'isMaximized'
        | 'isPinned'
        | 'isLocked'
        | 'parentGroupId'
        | 'lastVisitedAt'
      > & { data: CanvasObjectData }
    >
  ): CanvasObject | null {
    const current = this.db
      .select()
      .from(schema.canvasObjects)
      .where(eq(schema.canvasObjects.id, id))
      .get();
    if (!current) return null;

    const now = Date.now();
    const mergedData = patch.data
      ? { ...safeJsonParse<CanvasObjectData>(current.dataJson, {}), ...patch.data }
      : undefined;

    const { data: _ignored, ...rest } = patch;
    this.db
      .update(schema.canvasObjects)
      .set({
        ...rest,
        ...(mergedData ? { dataJson: JSON.stringify(mergedData) } : {}),
        updatedAt: now
      })
      .where(eq(schema.canvasObjects.id, id))
      .run();

    return this.listObjects(current.workspaceId).find((o) => o.id === id) ?? null;
  }

  deleteObject(id: string): void {
    const obj = this.db
      .select()
      .from(schema.canvasObjects)
      .where(eq(schema.canvasObjects.id, id))
      .get();
    if (obj) {
      const wsObjects = this.listObjects(obj.workspaceId);
      const target = wsObjects.find((o) => o.id === id);
      if (target) {
        const relatedConns = this.listConnections(obj.workspaceId).filter(
          (c) => c.sourceId === id || c.targetId === id
        );
        this.pushClosedWindow(target, relatedConns);
      }
    }
    this.db.delete(schema.canvasObjects).where(eq(schema.canvasObjects.id, id)).run();
  }

  listClosedWindows(workspaceId?: string): ClosedWindowEntry[] {
    const row = this.db
      .select()
      .from(schema.preferences)
      .where(eq(schema.preferences.key, 'closed_windows_history'))
      .get();
    const list = row ? safeJsonParse<ClosedWindowEntry[]>(row.valueJson, []) : [];
    return workspaceId ? list.filter((e) => e.workspaceId === workspaceId) : list;
  }

  private saveClosedWindows(list: ClosedWindowEntry[]): void {
    const now = Date.now();
    const trimmed = list.slice(-25);
    this.db
      .insert(schema.preferences)
      .values({
        key: 'closed_windows_history',
        valueJson: JSON.stringify(trimmed),
        updatedAt: now
      })
      .onConflictDoUpdate({
        target: schema.preferences.key,
        set: { valueJson: JSON.stringify(trimmed), updatedAt: now }
      })
      .run();
  }

  pushClosedWindow(object: CanvasObject, connections: CanvasConnection[]): void {
    const list = this.listClosedWindows();
    const next: ClosedWindowEntry = {
      id: crypto.randomUUID(),
      workspaceId: object.workspaceId,
      object,
      connections,
      closedAt: Date.now()
    };
    this.saveClosedWindows([...list.filter((e) => e.object.id !== object.id), next]);
  }

  reopenLastClosedWindow(
    workspaceId?: string
  ): { card: CanvasObject; connections: CanvasConnection[] } | null {
    const all = this.listClosedWindows();
    const idx = workspaceId
      ? [...all].reverse().findIndex((e) => e.workspaceId === workspaceId)
      : all.length > 0
        ? 0
        : -1;
    if (idx === -1) return null;
    const realIdx = workspaceId ? all.length - 1 - idx : all.length - 1;
    const entry = all[realIdx];
    const remaining = all.filter((_, i) => i !== realIdx);
    this.saveClosedWindows(remaining);

    // Ensure target workspace exists
    const wsExists = this.listWorkspaces(true).some((w) => w.id === entry.workspaceId);
    const targetWsId = wsExists ? entry.workspaceId : (this.listWorkspaces()[0]?.id ?? entry.workspaceId);
    const existingIds = new Set(this.listObjects(targetWsId).map((o) => o.id));

    const restoredCard = existingIds.has(entry.object.id)
      ? entry.object
      : this.createObject({
          id: entry.object.id,
          workspaceId: targetWsId,
          type: entry.object.type,
          title: entry.object.title,
          url: entry.object.url,
          faviconUrl: entry.object.faviconUrl,
          x: entry.object.x,
          y: entry.object.y,
          width: entry.object.width,
          height: entry.object.height,
          zIndex: entry.object.zIndex,
          viewportPreset: entry.object.viewportPreset,
          pageZoom: entry.object.pageZoom,
          isMinimized: entry.object.isMinimized,
          isMaximized: entry.object.isMaximized,
          isPinned: entry.object.isPinned,
          isLocked: entry.object.isLocked,
          parentGroupId: entry.object.parentGroupId,
          data: entry.object.data
        });

    const restoredConns: CanvasConnection[] = [];
    const nowIds = new Set(this.listObjects(targetWsId).map((o) => o.id));
    const existingConns = new Set(this.listConnections(targetWsId).map((c) => `${c.sourceId}->${c.targetId}`));
    for (const c of entry.connections) {
      if (
        nowIds.has(c.sourceId) &&
        nowIds.has(c.targetId) &&
        !existingConns.has(`${c.sourceId}->${c.targetId}`)
      ) {
        restoredConns.push(
          this.createConnection({
            workspaceId: targetWsId,
            sourceId: c.sourceId,
            targetId: c.targetId,
            style: c.style,
            arrowMode: c.arrowMode,
            label: c.label,
            notes: c.notes,
            color: c.color,
            sourceAnchor: c.sourceAnchor ?? null
          })
        );
      }
    }

    return { card: restoredCard, connections: restoredConns };
  }

  restoreAllClosedWindows(
    workspaceId: string
  ): Array<{ card: CanvasObject; connections: CanvasConnection[] }> {
    const restored: Array<{ card: CanvasObject; connections: CanvasConnection[] }> = [];
    // Reopen in reverse-close order until none remain for this workspace
    while (this.listClosedWindows(workspaceId).length > 0) {
      const item = this.reopenLastClosedWindow(workspaceId);
      if (!item) break;
      restored.push(item);
    }
    return restored;
  }

  listConnections(workspaceId: string): CanvasConnection[] {
    const rows = this.db
      .select()
      .from(schema.connections)
      .where(eq(schema.connections.workspaceId, workspaceId))
      .all();
    return rows.map((r) => ({
      id: r.id,
      workspaceId: r.workspaceId,
      sourceId: r.sourceId,
      targetId: r.targetId,
      style: r.style as CanvasConnection['style'],
      arrowMode: r.arrowMode as CanvasConnection['arrowMode'],
      label: r.label,
      notes: r.notes,
      color: r.color,
      sourceAnchor: r.sourceAnchorJson
        ? safeJsonParse<{ xRatio: number; yRatio: number } | null>(r.sourceAnchorJson, null)
        : null,
      createdAt: r.createdAt
    }));
  }

  createConnection(input: Omit<CanvasConnection, 'id' | 'createdAt'>): CanvasConnection {
    const now = Date.now();
    const id = crypto.randomUUID();
    this.db
      .insert(schema.connections)
      .values({
        id,
        workspaceId: input.workspaceId,
        sourceId: input.sourceId,
        targetId: input.targetId,
        style: input.style,
        arrowMode: input.arrowMode,
        label: input.label,
        notes: input.notes,
        color: input.color,
        sourceAnchorJson: input.sourceAnchor ? JSON.stringify(input.sourceAnchor) : null,
        createdAt: now
      })
      .run();
    return { id, ...input, createdAt: now };
  }

  updateConnection(
    id: string,
    patch: Partial<Pick<CanvasConnection, 'style' | 'arrowMode' | 'label' | 'notes' | 'color'>>
  ): void {
    this.db.update(schema.connections).set(patch).where(eq(schema.connections.id, id)).run();
  }

  deleteConnection(id: string): void {
    this.db.delete(schema.connections).where(eq(schema.connections.id, id)).run();
  }

  listTabs(workspaceId: string): BrowserTab[] {
    return this.db
      .select()
      .from(schema.tabs)
      .where(eq(schema.tabs.workspaceId, workspaceId))
      .all()
      .sort((a, b) => a.orderIndex - b.orderIndex);
  }

  saveTab(tab: BrowserTab): BrowserTab {
    this.db
      .insert(schema.tabs)
      .values({
        id: tab.id,
        workspaceId: tab.workspaceId,
        title: tab.title,
        url: tab.url,
        faviconUrl: tab.faviconUrl,
        isPinned: tab.isPinned,
        isPrivate: tab.isPrivate,
        groupName: tab.groupName,
        orderIndex: tab.orderIndex,
        active: tab.active
      })
      .onConflictDoUpdate({
        target: schema.tabs.id,
        set: {
          title: tab.title,
          url: tab.url,
          faviconUrl: tab.faviconUrl,
          isPinned: tab.isPinned,
          groupName: tab.groupName,
          orderIndex: tab.orderIndex,
          active: tab.active
        }
      })
      .run();
    return tab;
  }

  deleteTab(id: string): void {
    this.db.delete(schema.tabs).where(eq(schema.tabs.id, id)).run();
  }

  listBookmarks(): BookmarkEntry[] {
    return this.db
      .select()
      .from(schema.bookmarks)
      .orderBy(desc(schema.bookmarks.createdAt))
      .all()
      .map((b) => ({
        id: b.id,
        workspaceId: b.workspaceId,
        title: b.title,
        url: b.url,
        faviconUrl: b.faviconUrl,
        folder: b.folder,
        tags: safeJsonParse<string[]>(b.tagsJson, []),
        createdAt: b.createdAt
      }));
  }

  addBookmark(entry: Omit<BookmarkEntry, 'id' | 'createdAt'>): BookmarkEntry {
    const id = crypto.randomUUID();
    const createdAt = Date.now();
    this.db
      .insert(schema.bookmarks)
      .values({
        id,
        workspaceId: entry.workspaceId,
        title: entry.title,
        url: entry.url,
        faviconUrl: entry.faviconUrl,
        folder: entry.folder,
        tagsJson: JSON.stringify(entry.tags),
        createdAt
      })
      .run();
    return { id, createdAt, ...entry };
  }

  deleteBookmark(id: string): void {
    this.db.delete(schema.bookmarks).where(eq(schema.bookmarks.id, id)).run();
  }

  listCollections(workspaceId: string): CollectionEntry[] {
    return this.db
      .select()
      .from(schema.collections)
      .where(eq(schema.collections.workspaceId, workspaceId))
      .all()
      .map((c) => ({
        id: c.id,
        workspaceId: c.workspaceId,
        name: c.name,
        description: c.description,
        items: safeJsonParse<Array<{ title: string; url: string }>>(c.itemsJson, []),
        createdAt: c.createdAt,
        updatedAt: c.updatedAt
      }));
  }

  saveCollection(input: {
    id?: string;
    workspaceId: string;
    name: string;
    description?: string;
    items?: Array<{ title: string; url: string }>;
  }): CollectionEntry {
    const id = input.id ?? crypto.randomUUID();
    const now = Date.now();
    const existing = this.db
      .select()
      .from(schema.collections)
      .where(eq(schema.collections.id, id))
      .get();
    const items = input.items ?? (existing ? safeJsonParse(existing.itemsJson, []) : []);
    const description = input.description ?? existing?.description ?? '';
    this.db
      .insert(schema.collections)
      .values({
        id,
        workspaceId: input.workspaceId,
        name: input.name,
        description,
        itemsJson: JSON.stringify(items),
        createdAt: existing?.createdAt ?? now,
        updatedAt: now
      })
      .onConflictDoUpdate({
        target: schema.collections.id,
        set: {
          name: input.name,
          description,
          itemsJson: JSON.stringify(items),
          updatedAt: now
        }
      })
      .run();
    return {
      id,
      workspaceId: input.workspaceId,
      name: input.name,
      description,
      items,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now
    };
  }

  deleteCollection(id: string): void {
    this.db.delete(schema.collections).where(eq(schema.collections.id, id)).run();
  }

  listHistory(limit = 200): HistoryEntry[] {
    return this.db
      .select()
      .from(schema.historyEntries)
      .orderBy(desc(schema.historyEntries.visitedAt))
      .limit(limit)
      .all();
  }

  addHistory(entry: Omit<HistoryEntry, 'id' | 'visitedAt'>): void {
    if (entry.url.startsWith('openvelocity://')) return;
    this.db
      .insert(schema.historyEntries)
      .values({
        id: crypto.randomUUID(),
        workspaceId: entry.workspaceId,
        title: entry.title,
        url: entry.url,
        faviconUrl: entry.faviconUrl,
        visitedAt: Date.now()
      })
      .run();
  }

  clearHistory(): void {
    this.db.delete(schema.historyEntries).run();
  }

  listDownloads(): DownloadEntry[] {
    return this.db
      .select()
      .from(schema.downloads)
      .orderBy(desc(schema.downloads.startedAt))
      .all()
      .map((d) => ({ ...d, state: d.state as DownloadEntry['state'] }));
  }

  upsertDownload(entry: DownloadEntry): void {
    this.db
      .insert(schema.downloads)
      .values(entry)
      .onConflictDoUpdate({
        target: schema.downloads.id,
        set: {
          receivedBytes: entry.receivedBytes,
          totalBytes: entry.totalBytes,
          state: entry.state,
          savePath: entry.savePath
        }
      })
      .run();
  }

  listScreenshots(workspaceId: string): ScreenshotEntry[] {
    return this.db
      .select()
      .from(schema.screenshots)
      .where(eq(schema.screenshots.workspaceId, workspaceId))
      .orderBy(desc(schema.screenshots.createdAt))
      .all();
  }

  addScreenshot(entry: Omit<ScreenshotEntry, 'id' | 'createdAt'>): ScreenshotEntry {
    const id = crypto.randomUUID();
    const createdAt = Date.now();
    this.db
      .insert(schema.screenshots)
      .values({ id, createdAt, ...entry })
      .run();
    return { id, createdAt, ...entry };
  }

  listPermissionRules(): PermissionRule[] {
    return this.db
      .select()
      .from(schema.permissionRules)
      .all()
      .map((r) => ({
        origin: r.origin,
        permission: r.permission,
        decision: r.decision as 'allow' | 'deny',
        updatedAt: r.updatedAt
      }));
  }

  setPermissionRule(origin: string, permission: string, decision: 'allow' | 'deny'): void {
    const id = `${origin}::${permission}`;
    this.db
      .insert(schema.permissionRules)
      .values({ id, origin, permission, decision, updatedAt: Date.now() })
      .onConflictDoUpdate({
        target: schema.permissionRules.id,
        set: { decision, updatedAt: Date.now() }
      })
      .run();
  }

  listAIProviders(): Array<AIProviderConfig & { encryptedApiKey: string | null }> {
    return this.db
      .select()
      .from(schema.aiProviders)
      .all()
      .map((p) => ({
        id: p.id,
        name: p.name,
        providerType: p.providerType as AIProviderConfig['providerType'],
        baseUrl: p.baseUrl,
        model: p.model,
        isDefault: p.isDefault,
        hasApiKey: Boolean(p.encryptedApiKey),
        encryptedApiKey: p.encryptedApiKey
      }));
  }

  saveAIProvider(input: {
    id?: string;
    name: string;
    providerType: AIProviderConfig['providerType'];
    baseUrl: string;
    model: string;
    isDefault: boolean;
    encryptedApiKey?: string | null;
  }): AIProviderConfig {
    const id = input.id ?? crypto.randomUUID();
    if (input.isDefault) {
      this.db.update(schema.aiProviders).set({ isDefault: false }).run();
    }
    const existing = this.db
      .select()
      .from(schema.aiProviders)
      .where(eq(schema.aiProviders.id, id))
      .get();

    const encrypted =
      input.encryptedApiKey !== undefined ? input.encryptedApiKey : (existing?.encryptedApiKey ?? null);

    this.db
      .insert(schema.aiProviders)
      .values({
        id,
        name: input.name,
        providerType: input.providerType,
        baseUrl: input.baseUrl,
        model: input.model,
        isDefault: input.isDefault,
        encryptedApiKey: encrypted,
        createdAt: existing?.createdAt ?? Date.now()
      })
      .onConflictDoUpdate({
        target: schema.aiProviders.id,
        set: {
          name: input.name,
          providerType: input.providerType,
          baseUrl: input.baseUrl,
          model: input.model,
          isDefault: input.isDefault,
          encryptedApiKey: encrypted
        }
      })
      .run();

    return {
      id,
      name: input.name,
      providerType: input.providerType,
      baseUrl: input.baseUrl,
      model: input.model,
      isDefault: input.isDefault,
      hasApiKey: Boolean(encrypted)
    };
  }

  deleteAIProvider(id: string): void {
    this.db.delete(schema.aiProviders).where(eq(schema.aiProviders.id, id)).run();
  }

  listSavedLogins(originFilter?: string): SavedLoginEntry[] {
    const all = this.db
      .select()
      .from(schema.savedLogins)
      .orderBy(desc(schema.savedLogins.updatedAt))
      .all();
    return all
      .filter((r) => !originFilter || r.origin === originFilter)
      .map((r) => ({
        id: r.id,
        workspaceId: r.workspaceId ?? null,
        title: r.title,
        url: r.url,
        origin: r.origin,
        username: r.username,
        sourceBrowser: r.sourceBrowser,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt
      }));
  }

  getEncryptedLogin(id: string): { origin: string; username: string; encryptedPassword: string } | null {
    const row = this.db
      .select()
      .from(schema.savedLogins)
      .where(eq(schema.savedLogins.id, id))
      .get();
    if (!row) return null;
    return {
      origin: row.origin,
      username: row.username,
      encryptedPassword: row.encryptedPassword
    };
  }

  saveLogin(input: {
    workspaceId?: string | null;
    title: string;
    url: string;
    origin: string;
    username: string;
    encryptedPassword: string;
    sourceBrowser: string;
  }): SavedLoginEntry {
    const now = Date.now();
    const existing = this.db
      .select()
      .from(schema.savedLogins)
      .all()
      .find((r) => r.origin === input.origin && r.username === input.username);
    const id = existing?.id ?? crypto.randomUUID();
    this.db
      .insert(schema.savedLogins)
      .values({
        id,
        workspaceId: input.workspaceId ?? null,
        title: input.title,
        url: input.url,
        origin: input.origin,
        username: input.username,
        encryptedPassword: input.encryptedPassword,
        sourceBrowser: input.sourceBrowser,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now
      })
      .onConflictDoUpdate({
        target: schema.savedLogins.id,
        set: {
          title: input.title,
          url: input.url,
          encryptedPassword: input.encryptedPassword,
          sourceBrowser: input.sourceBrowser,
          updatedAt: now
        }
      })
      .run();
    return {
      id,
      workspaceId: input.workspaceId ?? null,
      title: input.title,
      url: input.url,
      origin: input.origin,
      username: input.username,
      sourceBrowser: input.sourceBrowser,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now
    };
  }

  deleteSavedLogin(id: string): void {
    this.db.delete(schema.savedLogins).where(eq(schema.savedLogins.id, id)).run();
  }

  listExtractionProjects(workspaceId: string): ExtractionProject[] {
    return this.db
      .select()
      .from(schema.extractionProjects)
      .where(eq(schema.extractionProjects.workspaceId, workspaceId))
      .orderBy(desc(schema.extractionProjects.createdAt))
      .all()
      .map((p) => ({
        id: p.id,
        workspaceId: p.workspaceId,
        name: p.name,
        sourceUrl: p.sourceUrl,
        adapterId: p.adapterId,
        columns: safeJsonParse<string[]>(p.columnsJson, []),
        records: safeJsonParse<Array<Record<string, string>>>(p.recordsJson, []),
        createdAt: p.createdAt
      }));
  }

  saveExtractionProject(proj: Omit<ExtractionProject, 'id' | 'createdAt'>): ExtractionProject {
    const id = crypto.randomUUID();
    const createdAt = Date.now();
    this.db
      .insert(schema.extractionProjects)
      .values({
        id,
        workspaceId: proj.workspaceId,
        name: proj.name,
        sourceUrl: proj.sourceUrl,
        adapterId: proj.adapterId,
        columnsJson: JSON.stringify(proj.columns),
        recordsJson: JSON.stringify(proj.records),
        createdAt
      })
      .run();
    return { id, createdAt, ...proj };
  }

  listWorkflows(workspaceId: string): AutomationWorkflow[] {
    return this.db
      .select()
      .from(schema.automationWorkflows)
      .where(eq(schema.automationWorkflows.workspaceId, workspaceId))
      .orderBy(desc(schema.automationWorkflows.updatedAt))
      .all()
      .map((w) => ({
        id: w.id,
        workspaceId: w.workspaceId,
        name: w.name,
        nodes: safeJsonParse(w.nodesJson, []),
        edges: safeJsonParse(w.edgesJson, []),
        createdAt: w.createdAt,
        updatedAt: w.updatedAt
      }));
  }

  saveWorkflow(
    workflow: Omit<AutomationWorkflow, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ): AutomationWorkflow {
    const id = workflow.id ?? crypto.randomUUID();
    const now = Date.now();
    this.db
      .insert(schema.automationWorkflows)
      .values({
        id,
        workspaceId: workflow.workspaceId,
        name: workflow.name,
        nodesJson: JSON.stringify(workflow.nodes),
        edgesJson: JSON.stringify(workflow.edges),
        createdAt: now,
        updatedAt: now
      })
      .onConflictDoUpdate({
        target: schema.automationWorkflows.id,
        set: {
          name: workflow.name,
          nodesJson: JSON.stringify(workflow.nodes),
          edgesJson: JSON.stringify(workflow.edges),
          updatedAt: now
        }
      })
      .run();
    return this.listWorkflows(workflow.workspaceId).find((w) => w.id === id)!;
  }

  exportWorkspaceBundle(workspaceId: string): Record<string, unknown> {
    const workspace = this.listWorkspaces(true).find((w) => w.id === workspaceId);
    if (!workspace) throw new Error('Workspace not found');
    return {
      format: 'openvelocity-workspace',
      version: 1,
      exportedAt: Date.now(),
      workspace,
      objects: this.listObjects(workspaceId),
      connections: this.listConnections(workspaceId),
      tabs: this.listTabs(workspaceId),
      extractions: this.listExtractionProjects(workspaceId),
      workflows: this.listWorkflows(workspaceId)
    };
  }

  importWorkspaceBundle(bundle: Record<string, unknown>): Workspace {
    // Supports OpenVelocity v1 format and NEXORA workspace JSON backups gracefully
    const rawWs = (bundle.workspace as Record<string, unknown> | undefined) ?? bundle;
    const name = typeof rawWs.name === 'string' && rawWs.name.trim() ? `${rawWs.name} (Imported)` : 'Imported Workspace';
    const created = this.createWorkspace({
      name,
      icon: typeof rawWs.icon === 'string' ? rawWs.icon : 'folder',
      color: typeof rawWs.color === 'string' ? rawWs.color : '#2563EB'
    });

    const rawObjects = Array.isArray(bundle.objects)
      ? bundle.objects
      : Array.isArray(bundle.cards)
        ? bundle.cards
        : [];

    const idMap = new Map<string, string>();
    for (const item of rawObjects as Array<Record<string, unknown>>) {
      const oldId = typeof item.id === 'string' ? item.id : crypto.randomUUID();
      const newId = crypto.randomUUID();
      idMap.set(oldId, newId);
      this.createObject({
        id: newId,
        workspaceId: created.id,
        type: (typeof item.type === 'string' ? item.type : 'website') as CanvasObject['type'],
        title: typeof item.title === 'string' ? item.title : 'Imported Card',
        url: typeof item.url === 'string' ? item.url : null,
        x: Number(item.x ?? 80),
        y: Number(item.y ?? 80),
        width: Math.max(180, Number(item.width ?? 640)),
        height: Math.max(140, Number(item.height ?? 480)),
        data: typeof item.data === 'object' && item.data ? (item.data as CanvasObjectData) : {}
      });
    }

    const rawConnections = Array.isArray(bundle.connections) ? bundle.connections : [];
    for (const c of rawConnections as Array<Record<string, unknown>>) {
      const s = idMap.get(String(c.sourceId ?? ''));
      const t = idMap.get(String(c.targetId ?? ''));
      if (s && t) {
        this.createConnection({
          workspaceId: created.id,
          sourceId: s,
          targetId: t,
          style: (c.style as CanvasConnection['style']) ?? 'curved',
          arrowMode: (c.arrowMode as CanvasConnection['arrowMode']) ?? 'forward',
          label: String(c.label ?? ''),
          notes: String(c.notes ?? ''),
          color: String(c.color ?? '#3b82f6')
        });
      }
    }

    return created;
  }

  backupDatabase(destPath: string): string {
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    this.handle.sqlite.exec(`VACUUM INTO '${destPath.replace(/'/g, "''")}';`);
    return destPath;
  }
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
