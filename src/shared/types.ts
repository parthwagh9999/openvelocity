export type ThemeId = 'white' | 'dark' | 'night' | 'day' | 'vibrant' | 'aesthetic';
export type ThemePreference = ThemeId | 'system';

export type ViewMode = 'canvas' | 'tabs' | 'compare' | 'research' | 'scraper' | 'automation';

export type SidebarSection =
  | 'home'
  | 'canvas'
  | 'workspaces'
  | 'bookmarks'
  | 'collections'
  | 'history'
  | 'downloads'
  | 'research'
  | 'compare'
  | 'scraper'
  | 'automations'
  | 'extensions'
  | 'settings';

export type CanvasObjectType =
  | 'website'
  | 'note'
  | 'sticky'
  | 'image'
  | 'screenshot'
  | 'group'
  | 'summary'
  | 'extracted'
  | 'comparison'
  | 'workflow';

export type ViewportPreset = 'desktop' | 'laptop' | 'tablet' | 'mobile' | 'custom';

export const VIEWPORT_PRESETS: Record<
  Exclude<ViewportPreset, 'custom'>,
  { label: string; width: number; height: number; mobileEmulation: boolean }
> = {
  desktop: { label: 'Desktop (1440×900)', width: 1440, height: 900, mobileEmulation: false },
  laptop: { label: 'Laptop (1280×800)', width: 1280, height: 800, mobileEmulation: false },
  tablet: { label: 'Tablet (768×1024)', width: 768, height: 1024, mobileEmulation: true },
  mobile: { label: 'Mobile (390×844)', width: 390, height: 844, mobileEmulation: true }
};

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
}

export type SessionMode = 'shared' | 'isolated';

export interface Workspace {
  id: string;
  name: string;
  icon: string;
  color: string;
  themeOverride: ThemePreference | null;
  sessionMode: SessionMode;
  cameraX: number;
  cameraY: number;
  cameraZoom: number;
  isArchived: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface SavedLoginEntry {
  id: string;
  workspaceId: string | null;
  title: string;
  url: string;
  origin: string;
  username: string;
  sourceBrowser: string;
  createdAt: number;
  updatedAt: number;
}

export interface DetectedBrowserProfile {
  browser: 'chrome' | 'edge' | 'brave' | 'firefox';
  displayName: string;
  profileName: string;
  profilePath: string;
  bookmarksAvailable: boolean;
  historyAvailable: boolean;
  cookiesDirectlyReadable: boolean;
  note: string;
}

export interface CanvasObjectData {
  // Note / sticky / summary / group / image / extracted / workflow payloads
  content?: string;
  color?: string;
  tags?: string[];
  notes?: string;
  summary?: string;
  collapsed?: boolean;
  childIds?: string[];
  deviceEmulation?: boolean;
  fullPageView?: boolean;
  prevHeightBeforeFullPage?: number;
  screenshotUrl?: string;
  extractedRows?: Array<Record<string, string>>;
  extractedColumns?: string[];
  sourceCardIds?: string[];
  workflowId?: string;
  imageSrc?: string;
}

export interface CanvasObject {
  id: string;
  workspaceId: string;
  type: CanvasObjectType;
  title: string;
  url: string | null;
  faviconUrl: string | null;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  viewportPreset: ViewportPreset;
  pageZoom: number;
  isMinimized: boolean;
  isMaximized: boolean;
  isPinned: boolean;
  isLocked: boolean;
  parentGroupId: string | null;
  data: CanvasObjectData;
  lastVisitedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export type ConnectorStyle = 'straight' | 'curved' | 'dashed';
export type ArrowMode = 'forward' | 'bidirectional' | 'none';

export interface CanvasConnection {
  id: string;
  workspaceId: string;
  sourceId: string;
  targetId: string;
  style: ConnectorStyle;
  arrowMode: ArrowMode;
  label: string;
  notes: string;
  color: string;
  sourceAnchor?: { xRatio: number; yRatio: number } | null;
  createdAt: number;
}

export interface BrowserTab {
  id: string;
  workspaceId: string;
  title: string;
  url: string;
  faviconUrl: string | null;
  isPinned: boolean;
  isPrivate: boolean;
  groupName: string | null;
  orderIndex: number;
  active: boolean;
  isLoading?: boolean;
  canGoBack?: boolean;
  canGoForward?: boolean;
}

export interface LiveCardRuntimeState {
  objectId: string;
  url: string;
  title: string;
  faviconUrl: string | null;
  isLoading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  status: 'live' | 'suspended' | 'snapshot' | 'crashed' | 'idle';
  snapshotDataUrl: string | null;
  memoryKb?: number;
}

export interface CollectionEntry {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  items: Array<{ title: string; url: string }>;
  createdAt: number;
  updatedAt: number;
}

export interface BookmarkEntry {
  id: string;
  workspaceId: string | null;
  title: string;
  url: string;
  faviconUrl: string | null;
  folder: string;
  tags: string[];
  createdAt: number;
}

export interface HistoryEntry {
  id: string;
  workspaceId: string;
  title: string;
  url: string;
  faviconUrl: string | null;
  visitedAt: number;
}

export interface DownloadEntry {
  id: string;
  filename: string;
  url: string;
  savePath: string;
  totalBytes: number;
  receivedBytes: number;
  state: 'progressing' | 'completed' | 'cancelled' | 'interrupted';
  startedAt: number;
}

export interface ScreenshotEntry {
  id: string;
  workspaceId: string;
  objectId: string;
  url: string;
  title: string;
  dataUrl: string;
  createdAt: number;
}

export interface PermissionRule {
  origin: string;
  permission: string;
  decision: 'allow' | 'deny';
  updatedAt: number;
}

export type AIProviderType = 'openai' | 'anthropic' | 'gemini' | 'ollama' | 'custom';

export interface AIProviderConfig {
  id: string;
  name: string;
  providerType: AIProviderType;
  baseUrl: string;
  model: string;
  isDefault: boolean;
  hasApiKey: boolean;
}

export interface AppPreferences {
  theme: ThemePreference;
  warmNightIntensity: number; // 0..100 for NIGHT mode optional warm filter
  reducedMotion: boolean;
  searchEngine: 'duckduckgo' | 'google' | 'bing' | 'brave';
  maxLiveViews: number;
  defaultHomepage: string;
  onboardingCompleted: boolean;
  blockThirdPartyTrackers: boolean;
  openLinksInNewWindow: boolean;
  lastActiveWorkspaceId: string | null;
  lastViewMode: ViewMode;
  cleanExit: boolean;
}

export interface ClosedWindowEntry {
  id: string;
  workspaceId: string;
  object: CanvasObject;
  connections: CanvasConnection[];
  closedAt: number;
}

export interface ExtractionProject {
  id: string;
  workspaceId: string;
  name: string;
  sourceUrl: string;
  adapterId: string;
  columns: string[];
  records: Array<Record<string, string>>;
  createdAt: number;
}

export type AutomationNodeType =
  | 'navigate'
  | 'search_input'
  | 'click'
  | 'wait'
  | 'extract'
  | 'paginate'
  | 'approval'
  | 'report';

export interface AutomationNode {
  id: string;
  type: AutomationNodeType;
  label: string;
  config: Record<string, string | number | boolean>;
  x: number;
  y: number;
}

export interface AutomationWorkflow {
  id: string;
  workspaceId: string;
  name: string;
  nodes: AutomationNode[];
  edges: Array<{ id: string; source: string; target: string }>;
  createdAt: number;
  updatedAt: number;
}

export interface AutomationLogEntry {
  id: string;
  workflowId: string;
  status: 'info' | 'success' | 'warning' | 'error' | 'waiting_approval';
  message: string;
  timestamp: number;
}

export type AutoLayoutMode =
  | 'grid'
  | 'horizontal'
  | 'vertical'
  | 'mindmap'
  | 'hierarchical'
  | 'comparison'
  | 'timeline';
