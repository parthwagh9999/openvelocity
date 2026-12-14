import { contextBridge, ipcRenderer } from 'electron';
import type { OpenVelocityAPI } from './shell-api';

const api: OpenVelocityAPI = {
  // App & Window controls
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  windowControl: (action) => ipcRenderer.invoke('window:control', action),
  readClipboardText: () => ipcRenderer.invoke('clipboard:read-text'),
  writeClipboardText: (text) => ipcRenderer.invoke('clipboard:write-text', text),

  // Preferences & Themes
  getPreferences: () => ipcRenderer.invoke('prefs:get'),
  updatePreferences: (patch) => ipcRenderer.invoke('prefs:update', patch),

  // Workspaces
  listWorkspaces: (includeArchived) => ipcRenderer.invoke('workspaces:list', includeArchived),
  createWorkspace: (input) => ipcRenderer.invoke('workspaces:create', input),
  updateWorkspace: (patch) => ipcRenderer.invoke('workspaces:update', patch),
  duplicateWorkspace: (id, newName) => ipcRenderer.invoke('workspaces:duplicate', id, newName),
  deleteWorkspace: (id) => ipcRenderer.invoke('workspaces:delete', id),
  exportWorkspace: (id) => ipcRenderer.invoke('workspaces:export', id),
  importWorkspace: (bundle) => ipcRenderer.invoke('workspaces:import', bundle),
  backupDatabase: () => ipcRenderer.invoke('db:backup'),

  // Canvas Objects & Connections
  listObjects: (workspaceId) => ipcRenderer.invoke('objects:list', workspaceId),
  createObject: (input) => ipcRenderer.invoke('objects:create', input),
  updateObject: (patch) => ipcRenderer.invoke('objects:update', patch),
  deleteObject: (id) => ipcRenderer.invoke('objects:delete', id),

  getSessionRecoveryInfo: () => ipcRenderer.invoke('session:recovery-info'),
  listClosedWindows: (workspaceId) => ipcRenderer.invoke('session:list-closed-windows', workspaceId),
  reopenLastClosedWindow: (workspaceId) =>
    ipcRenderer.invoke('session:reopen-last-window', workspaceId),
  restoreAllClosedWindows: (workspaceId) =>
    ipcRenderer.invoke('session:restore-all-closed', workspaceId),
  listConnections: (workspaceId) => ipcRenderer.invoke('connections:list', workspaceId),
  createConnection: (input) => ipcRenderer.invoke('connections:create', input),
  updateConnection: (id, patch) => ipcRenderer.invoke('connections:update', id, patch),
  deleteConnection: (id) => ipcRenderer.invoke('connections:delete', id),

  // Spatial WebContentsView & Browser Navigation
  syncCanvasViews: (payload) => ipcRenderer.invoke('views:sync-canvas', payload),
  syncTabView: (payload) => ipcRenderer.invoke('views:sync-tab', payload),
  navigateCard: (objectId, input) => ipcRenderer.invoke('views:navigate-card', { objectId, input }),
  cardAction: (objectId, action) => ipcRenderer.invoke('views:card-action', objectId, action),
  captureCardScreenshot: (objectId) => ipcRenderer.invoke('views:screenshot', objectId),
  toggleFullPageCard: (objectId) => ipcRenderer.invoke('views:toggle-full-page', objectId),
  setCardViewport: (objectId, preset, emulateDevice) =>
    ipcRenderer.invoke('views:set-viewport', objectId, preset, emulateDevice),
  findInCard: (objectId, text, forward) =>
    ipcRenderer.invoke('views:find-in-page', objectId, text, forward),
  syncCompareScroll: (sourceId, ratioY) =>
    ipcRenderer.invoke('views:sync-compare-scroll', sourceId, ratioY),
  clickInCard: (objectId, target) =>
    ipcRenderer.invoke('views:click-in-card', objectId, target),
  runConsecutiveClicks: (objectId, steps) =>
    ipcRenderer.invoke('views:consecutive-clicks', objectId, steps),
  getResourceMetrics: () => ipcRenderer.invoke('views:metrics'),

  // Traditional Tabs
  listTabs: (workspaceId) => ipcRenderer.invoke('tabs:list', workspaceId),
  createTab: (workspaceId, url, isPrivate) =>
    ipcRenderer.invoke('tabs:create', workspaceId, url, isPrivate),
  activateTab: (tabId) => ipcRenderer.invoke('tabs:activate', tabId),
  closeTab: (tabId) => ipcRenderer.invoke('tabs:close', tabId),
  updateTabMeta: (tab) => ipcRenderer.invoke('tabs:update', tab),
  navigateTab: (tabId, input) => ipcRenderer.invoke('tabs:navigate', tabId, input),
  tabAction: (tabId, action) => ipcRenderer.invoke('tabs:action', tabId, action),
  promoteTabToCanvas: (tabId) => ipcRenderer.invoke('tabs:promote-to-canvas', tabId),
  openCardInTab: (objectId) => ipcRenderer.invoke('tabs:open-from-card', objectId),

  // Bookmarks, History, Downloads, Screenshots, Permissions
  listBookmarks: () => ipcRenderer.invoke('bookmarks:list'),
  addBookmark: (entry) => ipcRenderer.invoke('bookmarks:add', entry),
  deleteBookmark: (id) => ipcRenderer.invoke('bookmarks:delete', id),
  listCollections: (workspaceId) => ipcRenderer.invoke('collections:list', workspaceId),
  saveCollection: (input) => ipcRenderer.invoke('collections:save', input),
  deleteCollection: (id) => ipcRenderer.invoke('collections:delete', id),
  importBookmarksHtml: (html, workspaceId) =>
    ipcRenderer.invoke('bookmarks:import-html', html, workspaceId),
  listHistory: (limit) => ipcRenderer.invoke('history:list', limit),
  clearHistory: () => ipcRenderer.invoke('history:clear'),
  listDownloads: () => ipcRenderer.invoke('downloads:list'),
  listScreenshots: (workspaceId) => ipcRenderer.invoke('screenshots:list', workspaceId),
  listPermissions: () => ipcRenderer.invoke('permissions:list'),
  setPermission: (origin, permission, decision) =>
    ipcRenderer.invoke('permissions:set', origin, permission, decision),
  clearSiteData: (workspaceId) => ipcRenderer.invoke('privacy:clear-site-data', workspaceId),

  detectBrowsers: () => ipcRenderer.invoke('sync:detect-browsers'),
  importFromBrowserProfile: (payload) => ipcRenderer.invoke('sync:import-profile', payload),
  importPasswordsCsv: (csvText, sourceBrowser, workspaceId) =>
    ipcRenderer.invoke('sync:import-passwords-csv', csvText, sourceBrowser, workspaceId),
  importCookies: (rawText, workspaceId) =>
    ipcRenderer.invoke('sync:import-cookies', rawText, workspaceId),
  listSessionCookies: (workspaceId) => ipcRenderer.invoke('sync:list-cookies', workspaceId),
  syncWorkspaceCookies: (sourceWorkspaceId, targetWorkspaceId) =>
    ipcRenderer.invoke('sync:copy-workspace-cookies', sourceWorkspaceId, targetWorkspaceId),
  listSavedLogins: (originFilter) => ipcRenderer.invoke('logins:list', originFilter),
  saveManualLogin: (input) => ipcRenderer.invoke('logins:save', input),
  deleteSavedLogin: (id) => ipcRenderer.invoke('logins:delete', id),
  fillSavedLogin: (objectId, loginId) => ipcRenderer.invoke('logins:fill', objectId, loginId),

  // AI Assistant
  listAIProviders: () => ipcRenderer.invoke('ai:list-providers'),
  saveAIProvider: (input) => ipcRenderer.invoke('ai:save-provider', input),
  deleteAIProvider: (id) => ipcRenderer.invoke('ai:delete-provider', id),
  askAI: (payload) => ipcRenderer.invoke('ai:ask', payload),

  // Smart Web Scraping Engine
  detectPageData: (objectId) => ipcRenderer.invoke('scraper:detect', objectId),
  extractWithSelector: (objectId, selector, fields, maxPages) =>
    ipcRenderer.invoke('scraper:extract', objectId, selector, fields, maxPages),
  toggleFindData: (objectId, enabled) =>
    ipcRenderer.invoke('scraper:toggle-find-data', objectId, enabled),
  listExtractions: (workspaceId) => ipcRenderer.invoke('scraper:list-projects', workspaceId),
  exportExtraction: (projectId, format) =>
    ipcRenderer.invoke('scraper:export', projectId, format),

  // Automation Engine
  listWorkflows: (workspaceId) => ipcRenderer.invoke('automation:list', workspaceId),
  saveWorkflow: (workflow) => ipcRenderer.invoke('automation:save', workflow),
  runWorkflow: (workflowId, approved) =>
    ipcRenderer.invoke('automation:run', workflowId, approved),

  // Main -> Renderer push events
  onCardStateUpdate: (cb) => {
    const listener = (_e: Electron.IpcRendererEvent, payload: Parameters<typeof cb>[0]) =>
      cb(payload);
    ipcRenderer.on('views:card-state', listener);
    return () => ipcRenderer.removeListener('views:card-state', listener);
  },
  onCardFocused: (cb) => {
    const listener = (_e: Electron.IpcRendererEvent, objectId: string) => cb(objectId);
    ipcRenderer.on('views:card-focused', listener);
    return () => ipcRenderer.removeListener('views:card-focused', listener);
  },
  onOpenedChildCard: (cb) => {
    const listener = (_e: Electron.IpcRendererEvent, payload: Parameters<typeof cb>[0]) =>
      cb(payload);
    ipcRenderer.on('views:opened-child-card', listener);
    return () => ipcRenderer.removeListener('views:opened-child-card', listener);
  },
  onTabStateUpdate: (cb) => {
    const listener = (_e: Electron.IpcRendererEvent, payload: Parameters<typeof cb>[0]) =>
      cb(payload);
    ipcRenderer.on('tabs:state', listener);
    return () => ipcRenderer.removeListener('tabs:state', listener);
  },
  onOpenedChildTab: (cb) => {
    const listener = (_e: Electron.IpcRendererEvent, tabs: Parameters<typeof cb>[0]) =>
      cb(tabs);
    ipcRenderer.on('tabs:opened-child', listener);
    return () => ipcRenderer.removeListener('tabs:opened-child', listener);
  },
  onFindDataPicked: (cb) => {
    const listener = (_e: Electron.IpcRendererEvent, payload: Parameters<typeof cb>[0]) =>
      cb(payload);
    ipcRenderer.on('scraper:element-picked', listener);
    return () => ipcRenderer.removeListener('scraper:element-picked', listener);
  },
  onDownloadUpdate: (cb) => {
    const listener = (_e: Electron.IpcRendererEvent, payload: Parameters<typeof cb>[0]) =>
      cb(payload);
    ipcRenderer.on('downloads:update', listener);
    return () => ipcRenderer.removeListener('downloads:update', listener);
  },
  onAutomationLog: (cb) => {
    const listener = (_e: Electron.IpcRendererEvent, payload: Parameters<typeof cb>[0]) =>
      cb(payload);
    ipcRenderer.on('automation:log', listener);
    return () => ipcRenderer.removeListener('automation:log', listener);
  },
  onShortcut: (cb) => {
    const listener = (_e: Electron.IpcRendererEvent, actionId: string) => cb(actionId);
    ipcRenderer.on('app:shortcut', listener);
    return () => ipcRenderer.removeListener('app:shortcut', listener);
  },
  onHoverUrlUpdate: (cb) => {
    const listener = (
      _e: Electron.IpcRendererEvent,
      payload: { objectId?: string; url: string }
    ) => cb(payload);
    ipcRenderer.on('views:hover-url', listener);
    return () => ipcRenderer.removeListener('views:hover-url', listener);
  },
  onCanvasWheel: (cb) => {
    const listener = (
      _e: Electron.IpcRendererEvent,
      payload: { objectId?: string; deltaX: number; deltaY: number; ctrlKey: boolean }
    ) => cb(payload);
    ipcRenderer.on('views:canvas-wheel', listener);
    return () => ipcRenderer.removeListener('views:canvas-wheel', listener);
  }
};

contextBridge.exposeInMainWorld('openvelocity', api);
