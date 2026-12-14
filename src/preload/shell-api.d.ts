import type {
  AIProviderConfig,
  AppPreferences,
  AutomationLogEntry,
  AutomationWorkflow,
  BookmarkEntry,
  BrowserTab,
  CameraState,
  CanvasConnection,
  CanvasObject,
  ClosedWindowEntry,
  CollectionEntry,
  DetectedBrowserProfile,
  DownloadEntry,
  ExtractionProject,
  HistoryEntry,
  LiveCardRuntimeState,
  PermissionRule,
  Rect,
  SavedLoginEntry,
  ScreenshotEntry,
  ViewMode,
  ViewportPreset,
  Workspace
} from '@shared/types';

export interface OpenVelocityAPI {
  getAppInfo: () => Promise<{
    name: string;
    version: string;
    platform: NodeJS.Platform;
    electronVersion: string;
    chromiumVersion: string;
  }>;
  windowControl: (action: 'minimize' | 'maximize' | 'close' | 'fullscreen') => Promise<void>;
  readClipboardText: () => Promise<string>;
  writeClipboardText: (text: string) => Promise<void>;

  getPreferences: () => Promise<AppPreferences>;
  updatePreferences: (patch: Partial<AppPreferences>) => Promise<AppPreferences>;

  listWorkspaces: (includeArchived?: boolean) => Promise<Workspace[]>;
  createWorkspace: (input: {
    name: string;
    icon?: string;
    color?: string;
    themeOverride?: Workspace['themeOverride'];
  }) => Promise<Workspace>;
  updateWorkspace: (
    patch: Partial<Workspace> & { id: string }
  ) => Promise<Workspace | null>;
  duplicateWorkspace: (id: string, newName: string) => Promise<Workspace>;
  deleteWorkspace: (id: string) => Promise<void>;
  exportWorkspace: (id: string) => Promise<string>;
  importWorkspace: (bundle: Record<string, unknown>) => Promise<Workspace>;
  backupDatabase: () => Promise<string>;

  listObjects: (workspaceId: string) => Promise<CanvasObject[]>;
  createObject: (input: {
    id?: string;
    workspaceId: string;
    type: CanvasObject['type'];
    title?: string;
    url?: string | null;
    x: number;
    y: number;
    width: number;
    height: number;
    viewportPreset?: ViewportPreset;
    parentGroupId?: string | null;
    data?: Record<string, unknown>;
  }) => Promise<CanvasObject>;
  updateObject: (patch: Partial<CanvasObject> & { id: string }) => Promise<CanvasObject | null>;
  deleteObject: (id: string) => Promise<void>;

  getSessionRecoveryInfo: () => Promise<{
    wasUncleanExit: boolean;
    lastActiveWorkspaceId: string | null;
    closedWindowsCount: number;
  }>;
  listClosedWindows: (workspaceId?: string) => Promise<ClosedWindowEntry[]>;
  reopenLastClosedWindow: (
    workspaceId?: string
  ) => Promise<{ card: CanvasObject; connections: CanvasConnection[] } | null>;
  restoreAllClosedWindows: (
    workspaceId: string
  ) => Promise<Array<{ card: CanvasObject; connections: CanvasConnection[] }>>;

  listConnections: (workspaceId: string) => Promise<CanvasConnection[]>;
  createConnection: (
    input: Omit<CanvasConnection, 'id' | 'createdAt'>
  ) => Promise<CanvasConnection>;
  updateConnection: (
    id: string,
    patch: Partial<Pick<CanvasConnection, 'style' | 'arrowMode' | 'label' | 'notes' | 'color'>>
  ) => Promise<void>;
  deleteConnection: (id: string) => Promise<void>;

  syncCanvasViews: (payload: {
    workspaceId: string;
    viewportRect: Rect;
    camera: CameraState;
    overlayActive: boolean;
    interacting: boolean;
    mode: ViewMode;
    activeCardId?: string | null;
    compareIds?: string[];
    compareRects?: Record<string, Rect>;
  }) => Promise<void>;
  syncTabView: (payload: {
    workspaceId: string;
    tabId: string | null;
    viewportRect: Rect;
    visible: boolean;
  }) => Promise<void>;
  navigateCard: (objectId: string, input: string) => Promise<void>;
  cardAction: (
    objectId: string,
    action: 'back' | 'forward' | 'reload' | 'stop' | 'print' | 'devtools'
  ) => Promise<void>;
  captureCardScreenshot: (objectId: string) => Promise<ScreenshotEntry | null>;
  toggleFullPageCard: (objectId: string) => Promise<CanvasObject | null>;
  setCardViewport: (
    objectId: string,
    preset: ViewportPreset,
    emulateDevice: boolean
  ) => Promise<void>;
  findInCard: (objectId: string, text: string, forward?: boolean) => Promise<void>;
  syncCompareScroll: (sourceId: string, ratioY: number) => Promise<void>;
  clickInCard: (
    objectId: string,
    target: { selector?: string; textMatch?: string; x?: number; y?: number }
  ) => Promise<{ clicked: boolean; label: string; url: string }>;
  runConsecutiveClicks: (
    objectId: string,
    steps: Array<{ selector?: string; textMatch?: string; x?: number; y?: number; delayMs?: number }>
  ) => Promise<Array<{ step: number; clicked: boolean; label: string; url: string }>>;
  getResourceMetrics: () => Promise<{
    activeLiveViews: number;
    suspendedViews: number;
    totalMemoryMb: number;
    views: Array<{ objectId: string; title: string; status: string }>;
  }>;

  listTabs: (workspaceId: string) => Promise<BrowserTab[]>;
  createTab: (workspaceId: string, url?: string, isPrivate?: boolean) => Promise<BrowserTab>;
  activateTab: (tabId: string) => Promise<void>;
  closeTab: (tabId: string) => Promise<void>;
  updateTabMeta: (tab: {
    id: string;
    workspaceId: string;
    isPinned?: boolean;
    groupName?: string | null;
  }) => Promise<BrowserTab | null>;
  navigateTab: (tabId: string, input: string) => Promise<void>;
  tabAction: (tabId: string, action: 'back' | 'forward' | 'reload' | 'stop') => Promise<void>;
  promoteTabToCanvas: (tabId: string) => Promise<CanvasObject | null>;
  openCardInTab: (objectId: string) => Promise<BrowserTab | null>;

  listBookmarks: () => Promise<BookmarkEntry[]>;
  addBookmark: (entry: Omit<BookmarkEntry, 'id' | 'createdAt'>) => Promise<BookmarkEntry>;
  deleteBookmark: (id: string) => Promise<void>;
  listCollections: (workspaceId: string) => Promise<CollectionEntry[]>;
  saveCollection: (input: {
    id?: string;
    workspaceId: string;
    name: string;
    description?: string;
    items?: Array<{ title: string; url: string }>;
  }) => Promise<CollectionEntry>;
  deleteCollection: (id: string) => Promise<void>;
  importBookmarksHtml: (html: string, workspaceId: string | null) => Promise<number>;
  listHistory: (limit?: number) => Promise<HistoryEntry[]>;
  clearHistory: () => Promise<void>;
  listDownloads: () => Promise<DownloadEntry[]>;
  listScreenshots: (workspaceId: string) => Promise<ScreenshotEntry[]>;
  listPermissions: () => Promise<PermissionRule[]>;
  setPermission: (
    origin: string,
    permission: string,
    decision: 'allow' | 'deny'
  ) => Promise<void>;
  clearSiteData: (workspaceId: string) => Promise<void>;

  detectBrowsers: () => Promise<DetectedBrowserProfile[]>;
  importFromBrowserProfile: (payload: {
    browser: 'chrome' | 'edge' | 'brave' | 'firefox';
    profilePath: string;
    workspaceId: string;
    bookmarks: boolean;
    history: boolean;
    cookies: boolean;
  }) => Promise<{ bookmarksImported: number; historyImported: number; cookiesImported: number }>;
  importPasswordsCsv: (
    csvText: string,
    sourceBrowser: string,
    workspaceId: string | null
  ) => Promise<{ imported: number }>;
  importCookies: (
    rawText: string,
    workspaceId: string
  ) => Promise<{ imported: number; failed: number }>;
  listSessionCookies: (
    workspaceId: string
  ) => Promise<Array<{ name: string; domain: string; path: string; secure: boolean; httpOnly: boolean }>>;
  syncWorkspaceCookies: (
    sourceWorkspaceId: string,
    targetWorkspaceId: string
  ) => Promise<{ synced: number }>;
  listSavedLogins: (originFilter?: string) => Promise<SavedLoginEntry[]>;
  saveManualLogin: (input: {
    workspaceId?: string | null;
    title: string;
    url: string;
    username: string;
    password: string;
  }) => Promise<SavedLoginEntry>;
  deleteSavedLogin: (id: string) => Promise<void>;
  fillSavedLogin: (objectId: string, loginId: string) => Promise<{ filled: boolean; reason?: string }>;

  listAIProviders: () => Promise<AIProviderConfig[]>;
  saveAIProvider: (input: {
    id?: string;
    name: string;
    providerType: AIProviderConfig['providerType'];
    baseUrl: string;
    model: string;
    apiKey?: string;
    isDefault?: boolean;
  }) => Promise<AIProviderConfig>;
  deleteAIProvider: (id: string) => Promise<void>;
  askAI: (payload: {
    providerId?: string;
    workspaceId: string;
    objectIds?: string[];
    prompt: string;
    includePageContent?: boolean;
  }) => Promise<{ reply: string; citations: Array<{ title: string; url: string }> }>;

  detectPageData: (objectId: string) => Promise<{
    tables: Array<{ selector: string; headers: string[]; rowCount: number; sample: string[][] }>;
    repeatedLists: Array<{ selector: string; itemCount: number; preview: string[] }>;
    metadata: { title: string; description: string; links: number; images: number };
    pagination: { nextSelector: string | null; patternHint: string | null };
  }>;
  extractWithSelector: (
    objectId: string,
    selector: string,
    fields: Array<{ name: string; subSelector: string }>,
    maxPages?: number
  ) => Promise<ExtractionProject>;
  toggleFindData: (objectId: string, enabled: boolean) => Promise<void>;
  listExtractions: (workspaceId: string) => Promise<ExtractionProject[]>;
  exportExtraction: (
    projectId: string,
    format: 'csv' | 'json' | 'xlsx' | 'txt' | 'html'
  ) => Promise<{ content: string; filePath?: string }>;

  listWorkflows: (workspaceId: string) => Promise<AutomationWorkflow[]>;
  saveWorkflow: (
    workflow: Omit<AutomationWorkflow, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<AutomationWorkflow>;
  runWorkflow: (
    workflowId: string,
    approved?: boolean
  ) => Promise<{ status: 'completed' | 'waiting_approval' | 'failed'; logs: AutomationLogEntry[] }>;

  onCardStateUpdate: (cb: (state: LiveCardRuntimeState) => void) => () => void;
  onCardFocused: (cb: (objectId: string) => void) => () => void;
  onOpenedChildCard: (
    cb: (payload: { card: CanvasObject; connection?: CanvasConnection }) => void
  ) => () => void;
  onTabStateUpdate: (cb: (tab: BrowserTab) => void) => () => void;
  onOpenedChildTab: (cb: (tabs: BrowserTab[]) => void) => () => void;
  onFindDataPicked: (
    cb: (payload: { objectId: string; selector: string; tagName: string; sampleText: string }) => void
  ) => () => void;
  onDownloadUpdate: (cb: (entry: DownloadEntry) => void) => () => void;
  onAutomationLog: (cb: (entry: AutomationLogEntry) => void) => () => void;
  onShortcut: (cb: (actionId: string) => void) => () => void;
  onHoverUrlUpdate: (cb: (payload: { objectId?: string; url: string }) => void) => () => void;
  onCanvasWheel: (
    cb: (payload: { objectId?: string; deltaX: number; deltaY: number; ctrlKey: boolean }) => void
  ) => () => void;
}

declare global {
  interface Window {
    openvelocity: OpenVelocityAPI;
  }
}
