import path from 'node:path';
import { app, BrowserWindow, clipboard, ipcMain } from 'electron';
import {
  aiPromptSchema,
  aiProviderSaveSchema,
  createConnectionSchema,
  createObjectSchema,
  createWorkspaceSchema,
  navigateCardSchema,
  preferencesPatchSchema,
  syncCanvasViewsSchema,
  updateObjectSchema,
  updateWorkspaceSchema
} from '@shared/ipc-schemas';
import { resolveAddressInput } from '@shared/geometry';
import type {
  AutomationWorkflow,
  BookmarkEntry,
  CanvasConnection,
  CanvasObjectData,
  ViewportPreset
} from '@shared/types';
import type { WorkspaceRepository } from '@main/db';
import type { SpatialViewManager } from '@main/browser/SpatialViewManager';
import { encryptSecret } from '@main/security/secret-store';
import { getOriginSafe, isSafeNavigationUrl } from '@main/security/navigation-guard';
import {
  detectInstalledBrowsers,
  extractChromiumBookmarks,
  extractChromiumHistory,
  extractFirefoxCookies,
  extractFirefoxPlaces,
  parseCookiesTextOrJson,
  parsePasswordsCsv
} from '@main/browser/browser-importer';
import { invokeAIProvider } from '@main/ai/provider-registry';
import {
  deduplicateRecords,
  exportRecordsToCsv,
  exportRecordsToHtml,
  exportRecordsToTxt,
  exportRecordsToXlsxBuffer,
  parseNetscapeBookmarksHtml
} from '@main/scraper/exporters';
import { executeWorkflow } from '@main/automation/runner';
import fs from 'node:fs/promises';

export function registerIpcHandlers(
  win: BrowserWindow,
  repo: WorkspaceRepository,
  viewManager: SpatialViewManager,
  wasUncleanExit = false
): void {
  ipcMain.handle('app:info', () => ({
    name: 'OpenVelocity',
    version: app.getVersion(),
    platform: process.platform,
    electronVersion: process.versions.electron,
    chromiumVersion: process.versions.chrome
  }));

  ipcMain.handle('window:control', (_e, action: 'minimize' | 'maximize' | 'close' | 'fullscreen') => {
    if (win.isDestroyed()) return;
    if (action === 'minimize') win.minimize();
    else if (action === 'maximize') {
      if (win.isMaximized()) win.unmaximize();
      else win.maximize();
    } else if (action === 'fullscreen') {
      win.setFullScreen(!win.isFullScreen());
    } else if (action === 'close') win.close();
  });

  ipcMain.handle('clipboard:read-text', () => clipboard.readText());
  ipcMain.handle('clipboard:write-text', (_e, text: string) => {
    clipboard.writeText(String(text ?? ''));
  });

  // Preferences & Themes
  ipcMain.handle('prefs:get', () => repo.getPreferences());
  ipcMain.handle('prefs:update', (_e, rawPatch) => {
    const patch = preferencesPatchSchema.parse(rawPatch);
    return repo.setPreferences(patch);
  });

  // Workspaces
  ipcMain.handle('workspaces:list', (_e, includeArchived?: boolean) =>
    repo.listWorkspaces(Boolean(includeArchived))
  );
  ipcMain.handle('workspaces:create', (_e, rawInput) => {
    const input = createWorkspaceSchema.parse(rawInput);
    return repo.createWorkspace(input);
  });
  ipcMain.handle('workspaces:update', (_e, rawPatch) => {
    const { id, ...patch } = updateWorkspaceSchema.parse(rawPatch);
    return repo.updateWorkspace(id, patch);
  });
  ipcMain.handle('workspaces:duplicate', (_e, id: string, newName: string) =>
    repo.duplicateWorkspace(id, newName)
  );
  ipcMain.handle('workspaces:delete', (_e, id: string) => {
    repo.deleteWorkspace(id);
  });
  ipcMain.handle('workspaces:export', (_e, id: string) =>
    JSON.stringify(repo.exportWorkspaceBundle(id), null, 2)
  );
  ipcMain.handle('workspaces:import', (_e, bundle: Record<string, unknown>) =>
    repo.importWorkspaceBundle(bundle)
  );
  ipcMain.handle('db:backup', () => {
    const dest = path.join(
      app.getPath('userData'),
      'backups',
      `openvelocity-${new Date().toISOString().replace(/[:.]/g, '-')}.db`
    );
    return repo.backupDatabase(dest);
  });

  // Canvas Objects & Connections
  ipcMain.handle('objects:list', (_e, workspaceId: string) => repo.listObjects(workspaceId));
  ipcMain.handle('objects:create', (_e, rawInput) => {
    const input = createObjectSchema.parse(rawInput);
    const prefs = repo.getPreferences();
    const normalizedUrl =
      input.type === 'website' && input.url
        ? resolveAddressInput(input.url, prefs.searchEngine)
        : input.url;
    return repo.createObject({
      ...input,
      url: normalizedUrl,
      data: (input.data ?? {}) as CanvasObjectData
    });
  });
  ipcMain.handle('objects:update', (_e, rawPatch) => {
    const { id, ...patch } = updateObjectSchema.parse(rawPatch);
    return repo.updateObject(id, patch as Parameters<WorkspaceRepository['updateObject']>[1]);
  });
  ipcMain.handle('objects:delete', (_e, id: string) => {
    repo.deleteObject(id);
  });

  // Session Recovery & Closed Window Restoration
  ipcMain.handle('session:recovery-info', () => {
    const prefs = repo.getPreferences();
    return {
      wasUncleanExit,
      lastActiveWorkspaceId: prefs.lastActiveWorkspaceId,
      closedWindowsCount: repo.listClosedWindows().length
    };
  });
  ipcMain.handle('session:list-closed-windows', (_e, workspaceId?: string) =>
    repo.listClosedWindows(workspaceId)
  );
  ipcMain.handle('session:reopen-last-window', (_e, workspaceId?: string) =>
    repo.reopenLastClosedWindow(workspaceId)
  );
  ipcMain.handle('session:restore-all-closed', (_e, workspaceId: string) =>
    repo.restoreAllClosedWindows(workspaceId)
  );

  ipcMain.handle('connections:list', (_e, workspaceId: string) =>
    repo.listConnections(workspaceId)
  );
  ipcMain.handle('connections:create', (_e, rawInput) => {
    const input = createConnectionSchema.parse(rawInput);
    return repo.createConnection(input);
  });
  ipcMain.handle(
    'connections:update',
    (
      _e,
      id: string,
      patch: Partial<Pick<CanvasConnection, 'style' | 'arrowMode' | 'label' | 'notes' | 'color'>>
    ) => {
      repo.updateConnection(id, patch);
    }
  );
  ipcMain.handle('connections:delete', (_e, id: string) => {
    repo.deleteConnection(id);
  });

  // Spatial WebContentsView & Browser Actions
  ipcMain.handle('views:sync-canvas', async (_e, rawPayload) => {
    const payload = syncCanvasViewsSchema.parse(rawPayload);
    await viewManager.syncCanvasViews(payload);
  });
  ipcMain.handle(
    'views:sync-tab',
    async (
      _e,
      payload: {
        workspaceId: string;
        tabId: string | null;
        viewportRect: { x: number; y: number; width: number; height: number };
        visible: boolean;
      }
    ) => {
      await viewManager.syncTabView(payload);
    }
  );
  ipcMain.handle('views:navigate-card', async (_e, rawPayload) => {
    const { objectId, input } = navigateCardSchema.parse(rawPayload);
    await viewManager.navigateCard(objectId, input);
  });
  ipcMain.handle(
    'views:card-action',
    async (
      _e,
      objectId: string,
      action: 'back' | 'forward' | 'reload' | 'stop' | 'print' | 'devtools'
    ) => {
      await viewManager.cardAction(objectId, action);
    }
  );
  ipcMain.handle('views:screenshot', async (_e, objectId: string) =>
    viewManager.captureCardScreenshot(objectId)
  );
  ipcMain.handle('views:toggle-full-page', async (_e, objectId: string) =>
    viewManager.toggleFullPageView(objectId)
  );
  ipcMain.handle(
    'views:set-viewport',
    async (_e, objectId: string, preset: ViewportPreset, emulateDevice: boolean) => {
      await viewManager.setCardViewport(objectId, preset, emulateDevice);
    }
  );
  ipcMain.handle('views:find-in-page', (_e, objectId: string, text: string, forward = true) => {
    viewManager.findInCard(objectId, text, forward);
  });
  ipcMain.handle('views:sync-compare-scroll', async (_e, sourceId: string, ratioY: number) => {
    await viewManager.syncCompareScroll(sourceId, ratioY);
  });
  ipcMain.handle(
    'views:click-in-card',
    async (
      _e,
      objectId: string,
      target: { selector?: string; textMatch?: string; x?: number; y?: number }
    ) => viewManager.clickInCard(objectId, target)
  );
  ipcMain.handle(
    'views:consecutive-clicks',
    async (
      _e,
      objectId: string,
      steps: Array<{ selector?: string; textMatch?: string; x?: number; y?: number; delayMs?: number }>
    ) => viewManager.runConsecutiveClicks(objectId, steps)
  );
  ipcMain.handle('views:metrics', () => viewManager.getResourceMetrics());

  // Traditional Tabs & Tab <-> Canvas Bridge
  ipcMain.handle('tabs:list', (_e, workspaceId: string) => repo.listTabs(workspaceId));
  ipcMain.handle(
    'tabs:create',
    (_e, workspaceId: string, url = 'openvelocity://newtab', isPrivate = false) => {
      const existing = repo.listTabs(workspaceId);
      for (const t of existing) {
        if (t.active) repo.saveTab({ ...t, active: false });
      }
      const tab = {
        id: crypto.randomUUID(),
        workspaceId,
        title: isPrivate ? 'Private Tab' : 'New Tab',
        url: resolveAddressInput(url, repo.getPreferences().searchEngine),
        faviconUrl: null,
        isPinned: false,
        isPrivate,
        groupName: null,
        orderIndex: existing.length,
        active: true
      };
      return repo.saveTab(tab);
    }
  );
  ipcMain.handle('tabs:activate', (_e, tabId: string) => {
    const allWorkspaces = repo.listWorkspaces(true);
    for (const ws of allWorkspaces) {
      const tabs = repo.listTabs(ws.id);
      if (tabs.some((t) => t.id === tabId)) {
        for (const t of tabs) {
          repo.saveTab({ ...t, active: t.id === tabId });
        }
        break;
      }
    }
  });
  ipcMain.handle('tabs:close', (_e, tabId: string) => {
    viewManager.closeTabView(tabId);
    repo.deleteTab(tabId);
  });
  ipcMain.handle(
    'tabs:update',
    (_e, tab: { id: string; workspaceId: string; isPinned?: boolean; groupName?: string | null }) => {
      const existing = repo.listTabs(tab.workspaceId).find((t) => t.id === tab.id);
      if (!existing) return null;
      return repo.saveTab({
        ...existing,
        isPinned: tab.isPinned ?? existing.isPinned,
        groupName: tab.groupName !== undefined ? tab.groupName : existing.groupName
      });
    }
  );
  ipcMain.handle('tabs:navigate', async (_e, tabId: string, input: string) => {
    await viewManager.navigateTab(tabId, input);
  });
  ipcMain.handle(
    'tabs:action',
    async (_e, tabId: string, action: 'back' | 'forward' | 'reload' | 'stop') => {
      await viewManager.tabAction(tabId, action);
    }
  );
  ipcMain.handle('tabs:promote-to-canvas', (_e, tabId: string) => {
    for (const ws of repo.listWorkspaces(true)) {
      const tab = repo.listTabs(ws.id).find((t) => t.id === tabId);
      if (tab) {
        const objs = repo.listObjects(ws.id);
        return repo.createObject({
          workspaceId: ws.id,
          type: 'website',
          title: tab.title,
          url: tab.url,
          faviconUrl: tab.faviconUrl,
          x: 120 + (objs.length % 4) * 60,
          y: 100 + (objs.length % 4) * 60,
          width: 700,
          height: 520
        });
      }
    }
    return null;
  });
  ipcMain.handle('tabs:open-from-card', (_e, objectId: string) => {
    for (const ws of repo.listWorkspaces(true)) {
      const card = repo.listObjects(ws.id).find((o) => o.id === objectId);
      if (card) {
        const tabs = repo.listTabs(ws.id);
        for (const t of tabs) {
          if (t.active) repo.saveTab({ ...t, active: false });
        }
        return repo.saveTab({
          id: crypto.randomUUID(),
          workspaceId: ws.id,
          title: card.title,
          url: card.url ?? 'openvelocity://newtab',
          faviconUrl: card.faviconUrl,
          isPinned: false,
          isPrivate: false,
          groupName: null,
          orderIndex: tabs.length,
          active: true
        });
      }
    }
    return null;
  });

  // Bookmarks, History, Downloads, Screenshots, Permissions
  ipcMain.handle('bookmarks:list', () => repo.listBookmarks());
  ipcMain.handle('bookmarks:add', (_e, entry: Omit<BookmarkEntry, 'id' | 'createdAt'>) =>
    repo.addBookmark(entry)
  );
  ipcMain.handle('bookmarks:delete', (_e, id: string) => repo.deleteBookmark(id));
  ipcMain.handle('collections:list', (_e, workspaceId: string) => repo.listCollections(workspaceId));
  ipcMain.handle(
    'collections:save',
    (
      _e,
      input: {
        id?: string;
        workspaceId: string;
        name: string;
        description?: string;
        items?: Array<{ title: string; url: string }>;
      }
    ) => repo.saveCollection(input)
  );
  ipcMain.handle('collections:delete', (_e, id: string) => repo.deleteCollection(id));
  ipcMain.handle(
    'bookmarks:import-html',
    (_e, html: string, workspaceId: string | null) => {
      const parsed = parseNetscapeBookmarksHtml(html);
      for (const b of parsed) {
        repo.addBookmark({
          workspaceId,
          title: b.title,
          url: b.url,
          faviconUrl: null,
          folder: b.folder,
          tags: ['imported']
        });
      }
      return parsed.length;
    }
  );
  ipcMain.handle('history:list', (_e, limit = 200) => repo.listHistory(limit));
  ipcMain.handle('history:clear', () => repo.clearHistory());
  ipcMain.handle('downloads:list', () => repo.listDownloads());
  ipcMain.handle('screenshots:list', (_e, workspaceId: string) =>
    repo.listScreenshots(workspaceId)
  );
  ipcMain.handle('permissions:list', () => repo.listPermissionRules());
  ipcMain.handle(
    'permissions:set',
    (_e, origin: string, permission: string, decision: 'allow' | 'deny') => {
      repo.setPermissionRule(origin, permission, decision);
    }
  );
  ipcMain.handle('privacy:clear-site-data', async (_e, workspaceId: string) => {
    await viewManager.clearWorkspaceSiteData(workspaceId);
  });

  // Browser Sync, Cookies & Encrypted Credential Vault
  ipcMain.handle('sync:detect-browsers', () => detectInstalledBrowsers());
  ipcMain.handle(
    'sync:import-profile',
    async (
      _e,
      payload: {
        browser: 'chrome' | 'edge' | 'brave' | 'firefox';
        profilePath: string;
        workspaceId: string;
        bookmarks: boolean;
        history: boolean;
        cookies: boolean;
      }
    ) => {
      let bookmarksImported = 0;
      let historyImported = 0;
      let cookiesImported = 0;

      if (payload.browser === 'firefox') {
        if (payload.bookmarks || payload.history) {
          const places = extractFirefoxPlaces(path.join(payload.profilePath, 'places.sqlite'));
          if (payload.bookmarks) {
            for (const b of places.bookmarks) {
              repo.addBookmark({
                workspaceId: payload.workspaceId,
                title: b.title,
                url: b.url,
                faviconUrl: null,
                folder: b.folder,
                tags: ['firefox-import']
              });
              bookmarksImported++;
            }
          }
          if (payload.history) {
            for (const h of places.history) {
              repo.addHistory({
                workspaceId: payload.workspaceId,
                title: h.title,
                url: h.url,
                faviconUrl: null
              });
              historyImported++;
            }
          }
        }
        if (payload.cookies) {
          const parsed = extractFirefoxCookies(path.join(payload.profilePath, 'cookies.sqlite'));
          const res = await viewManager.importCookiesIntoWorkspace(payload.workspaceId, parsed);
          cookiesImported = res.imported;
        }
      } else {
        if (payload.bookmarks) {
          const bms = extractChromiumBookmarks(path.join(payload.profilePath, 'Bookmarks'));
          for (const b of bms) {
            repo.addBookmark({
              workspaceId: payload.workspaceId,
              title: b.title,
              url: b.url,
              faviconUrl: null,
              folder: b.folder,
              tags: [`${payload.browser}-import`]
            });
            bookmarksImported++;
          }
        }
        if (payload.history) {
          const hist = extractChromiumHistory(path.join(payload.profilePath, 'History'));
          for (const h of hist) {
            repo.addHistory({
              workspaceId: payload.workspaceId,
              title: h.title,
              url: h.url,
              faviconUrl: null
            });
            historyImported++;
          }
        }
      }

      return { bookmarksImported, historyImported, cookiesImported };
    }
  );

  ipcMain.handle(
    'sync:import-passwords-csv',
    (_e, csvText: string, sourceBrowser: string, workspaceId: string | null) => {
      const rows = parsePasswordsCsv(csvText);
      let imported = 0;
      for (const row of rows) {
        repo.saveLogin({
          workspaceId,
          title: row.title,
          url: row.url,
          origin: row.origin,
          username: row.username,
          encryptedPassword: encryptSecret(row.password),
          sourceBrowser
        });
        imported++;
      }
      return { imported };
    }
  );

  ipcMain.handle(
    'sync:import-cookies',
    async (_e, rawText: string, workspaceId: string) => {
      const parsed = parseCookiesTextOrJson(rawText);
      return viewManager.importCookiesIntoWorkspace(workspaceId, parsed);
    }
  );

  ipcMain.handle('sync:list-cookies', async (_e, workspaceId: string) =>
    viewManager.listSessionCookieSummary(workspaceId)
  );

  ipcMain.handle(
    'sync:copy-workspace-cookies',
    async (_e, sourceWorkspaceId: string, targetWorkspaceId: string) =>
      viewManager.syncCookiesBetweenWorkspaces(sourceWorkspaceId, targetWorkspaceId)
  );

  ipcMain.handle('logins:list', (_e, originFilter?: string) =>
    repo.listSavedLogins(originFilter)
  );

  ipcMain.handle(
    'logins:save',
    (
      _e,
      input: {
        workspaceId?: string | null;
        title: string;
        url: string;
        username: string;
        password: string;
      }
    ) => {
      if (!isSafeNavigationUrl(input.url)) {
        throw new Error('Invalid login URL');
      }
      const origin = getOriginSafe(input.url);
      return repo.saveLogin({
        workspaceId: input.workspaceId ?? null,
        title: input.title,
        url: input.url,
        origin,
        username: input.username,
        encryptedPassword: encryptSecret(input.password),
        sourceBrowser: 'manual'
      });
    }
  );

  ipcMain.handle('logins:delete', (_e, id: string) => repo.deleteSavedLogin(id));
  ipcMain.handle('logins:fill', async (_e, objectId: string, loginId: string) =>
    viewManager.fillSavedLogin(objectId, loginId)
  );

  // AI Assistant
  ipcMain.handle('ai:list-providers', () =>
    repo.listAIProviders().map(({ encryptedApiKey: _hidden, ...rest }) => rest)
  );
  ipcMain.handle('ai:save-provider', (_e, rawInput) => {
    const input = aiProviderSaveSchema.parse(rawInput);
    const encryptedApiKey = input.apiKey ? encryptSecret(input.apiKey) : undefined;
    return repo.saveAIProvider({
      id: input.id,
      name: input.name,
      providerType: input.providerType,
      baseUrl: input.baseUrl,
      model: input.model,
      isDefault: input.isDefault,
      encryptedApiKey
    });
  });
  ipcMain.handle('ai:delete-provider', (_e, id: string) => repo.deleteAIProvider(id));
  ipcMain.handle('ai:ask', async (_e, rawPayload) => {
    const payload = aiPromptSchema.parse(rawPayload);
    const providers = repo.listAIProviders();
    const provider =
      providers.find((p) => p.id === payload.providerId) ??
      providers.find((p) => p.isDefault) ??
      providers[0];
    if (!provider) {
      throw new Error(
        'No AI provider is configured. Add OpenAI, Anthropic, Gemini, or local Ollama in Settings.'
      );
    }

    const objects = repo.listObjects(payload.workspaceId);
    const targetCards = payload.objectIds.length
      ? objects.filter((o) => payload.objectIds.includes(o.id))
      : objects.slice(0, 8);

    const citations: Array<{ title: string; url: string }> = [];
    const contextChunks: string[] = [];

    for (const card of targetCards) {
      if (card.type === 'website' && card.url) {
        citations.push({ title: card.title, url: card.url });
        if (payload.includePageContent) {
          const page = await viewManager.getPageTextContent(card.id);
          contextChunks.push(
            `[Website: ${page.title || card.title} | URL: ${page.url || card.url}]\n${page.text.slice(0, 4500)}`
          );
        } else {
          contextChunks.push(`[Website: ${card.title} | URL: ${card.url}]`);
        }
      } else if (card.data.content) {
        contextChunks.push(`[Note "${card.title}"]: ${card.data.content}`);
      }
    }

    const systemPrompt =
      'You are the OPENVELOCITY Research Assistant. Only cite sources explicitly provided in the context. Never fabricate URLs, facts, or citations.';
    const userPrompt = `Workspace Context:\n${contextChunks.join('\n\n---\n\n')}\n\nUser Question:\n${payload.prompt}`;
    const reply = await invokeAIProvider({ provider, systemPrompt, userPrompt });
    return { reply, citations };
  });

  // Smart Scraper
  ipcMain.handle('scraper:detect', async (_e, objectId: string) =>
    viewManager.detectPageData(objectId)
  );
  ipcMain.handle(
    'scraper:extract',
    async (
      _e,
      objectId: string,
      selector: string,
      fields: Array<{ name: string; subSelector: string }>,
      maxPages = 1
    ) => {
      const result = await viewManager.extractWithPagination(
        objectId,
        selector,
        fields,
        maxPages
      );
      const deduped = deduplicateRecords(result.records);
      let workspaceId = repo.listWorkspaces()[0]?.id ?? 'ws-welcome';
      for (const ws of repo.listWorkspaces(true)) {
        if (repo.listObjects(ws.id).some((o) => o.id === objectId)) {
          workspaceId = ws.id;
          break;
        }
      }
      return repo.saveExtractionProject({
        workspaceId,
        name: `Extraction (${new Date().toLocaleTimeString()})`,
        sourceUrl: result.sourceUrl,
        adapterId: 'custom',
        columns: result.columns,
        records: deduped
      });
    }
  );
  ipcMain.handle('scraper:toggle-find-data', async (_e, objectId: string, enabled: boolean) => {
    await viewManager.toggleFindData(objectId, enabled);
  });
  ipcMain.handle('scraper:list-projects', (_e, workspaceId: string) =>
    repo.listExtractionProjects(workspaceId)
  );
  ipcMain.handle(
    'scraper:export',
    async (_e, projectId: string, format: 'csv' | 'json' | 'xlsx' | 'txt' | 'html') => {
      for (const ws of repo.listWorkspaces(true)) {
        const proj = repo.listExtractionProjects(ws.id).find((p) => p.id === projectId);
        if (!proj) continue;
        if (format === 'csv') {
          const content = exportRecordsToCsv(proj.columns, proj.records);
          clipboard.writeText(content);
          return { content };
        }
        if (format === 'json') {
          const content = JSON.stringify(proj.records, null, 2);
          clipboard.writeText(content);
          return { content };
        }
        if (format === 'txt') {
          const content = exportRecordsToTxt(proj.columns, proj.records);
          return { content };
        }
        if (format === 'html') {
          const content = exportRecordsToHtml(proj.name, proj.columns, proj.records);
          return { content };
        }
        if (format === 'xlsx') {
          const buf = await exportRecordsToXlsxBuffer(proj.name, proj.columns, proj.records);
          const outDir = path.join(app.getPath('downloads'), 'OpenVelocity Exports');
          await fs.mkdir(outDir, { recursive: true });
          const filePath = path.join(outDir, `${proj.id.slice(0, 8)}.xlsx`);
          await fs.writeFile(filePath, buf);
          return { content: `Saved XLSX to ${filePath}`, filePath };
        }
      }
      throw new Error('Extraction project not found');
    }
  );

  // Automation
  ipcMain.handle('automation:list', (_e, workspaceId: string) =>
    repo.listWorkflows(workspaceId)
  );
  ipcMain.handle(
    'automation:save',
    (_e, workflow: Omit<AutomationWorkflow, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) =>
      repo.saveWorkflow(workflow)
  );
  ipcMain.handle('automation:run', async (_e, workflowId: string, approved = false) => {
    for (const ws of repo.listWorkspaces(true)) {
      const wf = repo.listWorkflows(ws.id).find((w) => w.id === workflowId);
      if (wf) {
        return executeWorkflow({
          workflow: wf,
          approved,
          repo,
          viewManager,
          onLog: (entry) => {
            if (!win.isDestroyed()) win.webContents.send('automation:log', entry);
          }
        });
      }
    }
    throw new Error('Workflow not found');
  });
}
