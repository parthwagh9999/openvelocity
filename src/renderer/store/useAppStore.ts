import { create } from 'zustand';
import { parseSpatialCommand, type ParsedWebsiteTarget } from '@shared/command-parser';
import { zoomCameraAtPoint } from '@shared/geometry';
import { computeAutoLayout } from '@renderer/components/canvas/AutoLayoutEngine';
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
  DownloadEntry,
  ExtractionProject,
  HistoryEntry,
  LiveCardRuntimeState,
  PermissionRule,
  SavedLoginEntry,
  ScreenshotEntry,
  SidebarSection,
  ViewMode,
  Workspace
} from '@shared/types';
import { DEFAULT_PREFERENCES } from '@shared/defaults';

interface CanvasSnapshot {
  objects: CanvasObject[];
  connections: CanvasConnection[];
}

interface AppState {
  initialized: boolean;
  preferences: AppPreferences;
  workspaces: Workspace[];
  activeWorkspaceId: string;
  objects: CanvasObject[];
  connections: CanvasConnection[];
  tabs: BrowserTab[];
  closedTabs: Array<{ title: string; url: string }>;
  closedWindows: ClosedWindowEntry[];
  copiedObjects: CanvasObject[];
  copiedClipboardSignature: string;
  wasUncleanExit: boolean;
  bookmarks: BookmarkEntry[];
  collections: CollectionEntry[];
  history: HistoryEntry[];
  downloads: DownloadEntry[];
  screenshots: ScreenshotEntry[];
  permissions: PermissionRule[];
  savedLogins: SavedLoginEntry[];
  aiProviders: AIProviderConfig[];
  extractions: ExtractionProject[];
  workflows: AutomationWorkflow[];
  automationLogs: AutomationLogEntry[];

  cardRuntime: Record<string, LiveCardRuntimeState>;
  camera: CameraState;
  viewMode: ViewMode;
  sidebarSection: SidebarSection;
  sidebarCollapsed: boolean;
  inspectorCollapsed: boolean;

  selectedObjectIds: string[];
  selectedConnectionId: string | null;
  connectingFromId: string | null;
  compareIds: string[];

  commandPaletteOpen: boolean;
  shortcutsModalOpen: boolean;
  themePickerOpen: boolean;
  onboardingOpen: boolean;
  findInPageOpen: boolean;
  aiDrawerOpen: boolean;
  addWebsiteOpen: boolean;
  snapToGrid: boolean;
  minimapVisible: boolean;
  zenCanvasMode: boolean;
  focusedCardId: string | null;
  hoverPreviewUrl: string;
  canvasViewportSize: { width: number; height: number };

  undoStack: CanvasSnapshot[];
  redoStack: CanvasSnapshot[];

  // Actions
  bootstrap: () => Promise<void>;
  switchWorkspace: (workspaceId: string) => Promise<void>;
  setPreferences: (patch: Partial<AppPreferences>) => Promise<void>;
  setCamera: (camera: CameraState, persist?: boolean) => void;
  setViewMode: (mode: ViewMode) => void;
  setSidebarSection: (section: SidebarSection) => void;
  toggleSidebar: () => void;
  toggleInspector: () => void;
  setSelectedObjectIds: (ids: string[]) => void;
  setSelectedConnectionId: (id: string | null) => void;
  setConnectingFromId: (id: string | null) => void;
  toggleCompareId: (id: string) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setShortcutsModalOpen: (open: boolean) => void;
  setThemePickerOpen: (open: boolean) => void;
  setOnboardingOpen: (open: boolean) => void;
  setFindInPageOpen: (open: boolean) => void;
  setAIDrawerOpen: (open: boolean) => void;
  setAddWebsiteOpen: (open: boolean) => void;
  toggleSnapToGrid: () => void;
  toggleMinimap: () => void;
  toggleZenCanvasMode: () => void;
  setHoverPreviewUrl: (url: string) => void;
  setCanvasViewportSize: (size: { width: number; height: number }) => void;
  animateCameraTo: (target: CameraState, durationMs?: number) => void;
  zoomCanvasBy: (factor: number) => void;
  resetCanvasZoom: () => void;
  fitCanvasObjects: (subset?: CanvasObject[]) => void;
  centerOnObject: (id: string) => void;
  focusCardInView: (id: string, options?: { toggleOut?: boolean }) => void;

  pushUndo: () => void;
  undo: () => Promise<void>;
  redo: () => Promise<void>;

  createWebsiteCard: (url?: string, x?: number, y?: number, title?: string) => Promise<CanvasObject>;
  openMultipleWebsites: (sites: ParsedWebsiteTarget[], originWorld?: { x: number; y: number }) => Promise<CanvasObject[]>;
  executeSpatialInput: (rawInput: string, forceNewCards?: boolean) => Promise<void>;
  createCanvasNote: (type: 'note' | 'sticky' | 'group' | 'summary', x?: number, y?: number) => Promise<CanvasObject>;
  updateObjectLocal: (id: string, patch: Partial<CanvasObject>) => void;
  commitObjectPatch: (id: string, patch: Partial<CanvasObject>) => Promise<void>;
  bringToFront: (id: string) => Promise<void>;
  deleteObjectById: (id: string) => Promise<void>;
  deleteSelectedObjects: () => Promise<void>;
  reopenLastClosedWindow: () => Promise<void>;
  restoreAllClosedWindows: () => Promise<void>;
  dismissUncleanExitBanner: () => void;
  duplicateObject: (id: string) => Promise<void>;
  toggleFullPageCard: (id: string) => Promise<void>;
  copySelectedObjects: () => Promise<void>;
  cutSelectedObjects: () => Promise<void>;
  pasteClipboardToCanvas: (worldPoint?: { x: number; y: number }) => Promise<void>;
  createConnection: (sourceId: string, targetId: string) => Promise<void>;
  deleteConnection: (id: string) => Promise<void>;

  refreshTabs: () => Promise<void>;
  createTab: (url?: string, isPrivate?: boolean) => Promise<void>;
  activateTab: (tabId: string) => Promise<void>;
  closeTab: (tabId: string) => Promise<void>;
  reopenClosedTab: () => Promise<void>;
  togglePinTab: (tabId: string) => Promise<void>;
  setTabGroup: (tabId: string, groupName: string | null) => Promise<void>;
  promoteTabToCanvas: (tabId: string) => Promise<void>;
  openCardInTab: (objectId: string) => Promise<void>;

  refreshLibraryData: () => Promise<void>;
  updateCardRuntime: (state: LiveCardRuntimeState) => void;
  receiveChildCard: (payload: { card: CanvasObject; connection?: CanvasConnection }) => void;
  receiveChildTabs: (tabs: BrowserTab[]) => void;
  updateTabRuntime: (tab: BrowserTab) => void;
  pushDownload: (entry: DownloadEntry) => void;
  pushAutomationLog: (entry: AutomationLogEntry) => void;
}

let cameraSaveTimer: ReturnType<typeof setTimeout> | null = null;
let cameraAnimRaf: number | null = null;

async function syncCanvasSnapshotToDb(
  fromObjects: CanvasObject[],
  toObjects: CanvasObject[]
): Promise<void> {
  const fromMap = new Map(fromObjects.map((o) => [o.id, o]));
  const toMap = new Map(toObjects.map((o) => [o.id, o]));

  for (const oldObj of fromObjects) {
    if (!toMap.has(oldObj.id)) {
      await window.openvelocity.deleteObject(oldObj.id);
    }
  }
  for (const target of toObjects) {
    if (!fromMap.has(target.id)) {
      await window.openvelocity.createObject({
        id: target.id,
        workspaceId: target.workspaceId,
        type: target.type,
        title: target.title,
        url: target.url,
        x: target.x,
        y: target.y,
        width: target.width,
        height: target.height,
        viewportPreset: target.viewportPreset,
        parentGroupId: target.parentGroupId,
        data: target.data as Record<string, unknown>
      });
    } else {
      await window.openvelocity.updateObject({
        id: target.id,
        x: target.x,
        y: target.y,
        width: target.width,
        height: target.height,
        zIndex: target.zIndex,
        title: target.title,
        isMinimized: target.isMinimized
      });
    }
  }
}

export const useAppStore = create<AppState>((set, get) => ({
  initialized: false,
  preferences: DEFAULT_PREFERENCES,
  workspaces: [],
  activeWorkspaceId: '',
  objects: [],
  connections: [],
  tabs: [],
  closedTabs: [],
  closedWindows: [],
  copiedObjects: [],
  copiedClipboardSignature: '',
  wasUncleanExit: false,
  bookmarks: [],
  collections: [],
  history: [],
  downloads: [],
  screenshots: [],
  permissions: [],
  savedLogins: [],
  aiProviders: [],
  extractions: [],
  workflows: [],
  automationLogs: [],

  cardRuntime: {},
  camera: { x: 40, y: 40, zoom: 0.9 },
  viewMode: 'canvas',
  sidebarSection: 'canvas',
  sidebarCollapsed: false,
  inspectorCollapsed: false,

  selectedObjectIds: [],
  selectedConnectionId: null,
  connectingFromId: null,
  compareIds: [],

  commandPaletteOpen: false,
  shortcutsModalOpen: false,
  themePickerOpen: false,
  onboardingOpen: false,
  findInPageOpen: false,
  aiDrawerOpen: false,
  addWebsiteOpen: false,
  snapToGrid: true,
  minimapVisible: true,
  zenCanvasMode: false,
  focusedCardId: null,
  hoverPreviewUrl: '',
  canvasViewportSize: { width: 1000, height: 700 },

  undoStack: [],
  redoStack: [],

  bootstrap: async () => {
    const api = window.openvelocity;
    const [prefs, workspaces, recovery] = await Promise.all([
      api.getPreferences(),
      api.listWorkspaces(),
      api.getSessionRecoveryInfo()
    ]);
    const active =
      (prefs.lastActiveWorkspaceId &&
        workspaces.find((w) => w.id === prefs.lastActiveWorkspaceId)) ||
      workspaces[0];
    if (!active) return;

    const [
      objects,
      connections,
      tabs,
      closedWindows,
      bookmarks,
      collections,
      history,
      downloads,
      screenshots,
      permissions,
      savedLogins,
      aiProviders,
      extractions,
      workflows
    ] = await Promise.all([
      api.listObjects(active.id),
      api.listConnections(active.id),
      api.listTabs(active.id),
      api.listClosedWindows(active.id),
      api.listBookmarks(),
      api.listCollections(active.id),
      api.listHistory(200),
      api.listDownloads(),
      api.listScreenshots(active.id),
      api.listPermissions(),
      api.listSavedLogins(),
      api.listAIProviders(),
      api.listExtractions(active.id),
      api.listWorkflows(active.id)
    ]);

    const websiteIds = objects.filter((o) => o.type === 'website').slice(0, 2).map((o) => o.id);

    set({
      initialized: true,
      preferences: prefs,
      workspaces,
      activeWorkspaceId: active.id,
      objects,
      connections,
      tabs,
      closedWindows,
      wasUncleanExit: recovery.wasUncleanExit,
      bookmarks,
      collections,
      history,
      downloads,
      screenshots,
      permissions,
      savedLogins,
      aiProviders,
      extractions,
      workflows,
      compareIds: websiteIds,
      viewMode: prefs.lastViewMode || 'canvas',
      camera: { x: active.cameraX, y: active.cameraY, zoom: active.cameraZoom },
      onboardingOpen: !prefs.onboardingCompleted
    });

    if (prefs.lastActiveWorkspaceId !== active.id) {
      void api.updatePreferences({ lastActiveWorkspaceId: active.id });
    }
  },

  switchWorkspace: async (workspaceId) => {
    const api = window.openvelocity;
    const ws = get().workspaces.find((w) => w.id === workspaceId);
    if (!ws) return;
    void api.updatePreferences({ lastActiveWorkspaceId: workspaceId });
    const [objects, connections, tabs, closedWindows, screenshots, extractions, workflows] =
      await Promise.all([
        api.listObjects(workspaceId),
        api.listConnections(workspaceId),
        api.listTabs(workspaceId),
        api.listClosedWindows(workspaceId),
        api.listScreenshots(workspaceId),
        api.listExtractions(workspaceId),
        api.listWorkflows(workspaceId)
      ]);
    set({
      activeWorkspaceId: workspaceId,
      objects,
      connections,
      tabs,
      closedWindows,
      screenshots,
      extractions,
      workflows,
      selectedObjectIds: [],
      selectedConnectionId: null,
      undoStack: [],
      redoStack: [],
      camera: { x: ws.cameraX, y: ws.cameraY, zoom: ws.cameraZoom }
    });
  },

  setPreferences: async (patch) => {
    const updated = await window.openvelocity.updatePreferences(patch);
    set({ preferences: updated });
  },

  setCamera: (camera, persist = true) => {
    if (cameraAnimRaf !== null) {
      cancelAnimationFrame(cameraAnimRaf);
      cameraAnimRaf = null;
    }
    set({ camera });
    if (persist) {
      const wsId = get().activeWorkspaceId;
      if (cameraSaveTimer) clearTimeout(cameraSaveTimer);
      cameraSaveTimer = setTimeout(() => {
        void window.openvelocity.updateWorkspace({
          id: wsId,
          cameraX: camera.x,
          cameraY: camera.y,
          cameraZoom: camera.zoom
        });
      }, 280);
    }
  },

  animateCameraTo: (target, durationMs = 240) => {
    if (cameraAnimRaf !== null) {
      cancelAnimationFrame(cameraAnimRaf);
      cameraAnimRaf = null;
    }
    const { camera: from, preferences } = get();
    if (preferences.reducedMotion || durationMs <= 0) {
      get().setCamera(target, true);
      return;
    }
    const startTime = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const next: CameraState = {
        x: from.x + (target.x - from.x) * eased,
        y: from.y + (target.y - from.y) * eased,
        zoom: from.zoom + (target.zoom - from.zoom) * eased
      };
      set({ camera: next });
      if (t < 1) {
        cameraAnimRaf = requestAnimationFrame(step);
      } else {
        cameraAnimRaf = null;
        get().setCamera(target, true);
      }
    };
    cameraAnimRaf = requestAnimationFrame(step);
  },

  setViewMode: (viewMode) => {
    set({ viewMode });
    if (viewMode === 'canvas' || viewMode === 'tabs') {
      void window.openvelocity.updatePreferences({ lastViewMode: viewMode });
    }
  },
  setSidebarSection: (sidebarSection) => {
    const modeMap: Partial<Record<SidebarSection, ViewMode>> = {
      canvas: 'canvas',
      compare: 'compare',
      research: 'research',
      scraper: 'scraper',
      automations: 'automation'
    };
    const nextMode = modeMap[sidebarSection];
    set((s) => ({ sidebarSection, viewMode: nextMode ?? s.viewMode }));
  },
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  toggleInspector: () => set((s) => ({ inspectorCollapsed: !s.inspectorCollapsed })),
  setSelectedObjectIds: (selectedObjectIds) =>
    set({ selectedObjectIds, selectedConnectionId: null }),
  setSelectedConnectionId: (selectedConnectionId) =>
    set({ selectedConnectionId, selectedObjectIds: [] }),
  setConnectingFromId: (connectingFromId) => set({ connectingFromId }),
  toggleCompareId: (id) =>
    set((s) => {
      const exists = s.compareIds.includes(id);
      if (exists) return { compareIds: s.compareIds.filter((x) => x !== id) };
      if (s.compareIds.length >= 4) return { compareIds: [...s.compareIds.slice(1), id] };
      return { compareIds: [...s.compareIds, id] };
    }),

  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
  setShortcutsModalOpen: (shortcutsModalOpen) => set({ shortcutsModalOpen }),
  setThemePickerOpen: (themePickerOpen) => set({ themePickerOpen }),
  setOnboardingOpen: (onboardingOpen) => set({ onboardingOpen }),
  setFindInPageOpen: (findInPageOpen) => set({ findInPageOpen }),
  setAIDrawerOpen: (aiDrawerOpen) => set({ aiDrawerOpen }),
  setAddWebsiteOpen: (addWebsiteOpen) => set({ addWebsiteOpen }),
  toggleSnapToGrid: () => set((s) => ({ snapToGrid: !s.snapToGrid })),
  toggleMinimap: () => set((s) => ({ minimapVisible: !s.minimapVisible })),
  toggleZenCanvasMode: () =>
    set((s) => {
      const next = !s.zenCanvasMode;
      return {
        zenCanvasMode: next,
        sidebarCollapsed: next,
        inspectorCollapsed: next
      };
    }),
  setHoverPreviewUrl: (hoverPreviewUrl) => set({ hoverPreviewUrl }),
  setCanvasViewportSize: (canvasViewportSize) => set({ canvasViewportSize }),
  zoomCanvasBy: (factor) => {
    const { camera, canvasViewportSize, setCamera } = get();
    set({ focusedCardId: null });
    setCamera(
      zoomCameraAtPoint(camera, camera.zoom * factor, {
        x: canvasViewportSize.width / 2,
        y: canvasViewportSize.height / 2
      })
    );
  },
  resetCanvasZoom: () => {
    const { camera, setCamera } = get();
    set({ focusedCardId: null });
    setCamera({ ...camera, zoom: 1 });
  },
  fitCanvasObjects: (subset) => {
    const { objects, canvasViewportSize, animateCameraTo } = get();
    const list = subset ?? objects;
    if (!list.length) return;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const o of list) {
      minX = Math.min(minX, o.x);
      minY = Math.min(minY, o.y);
      maxX = Math.max(maxX, o.x + o.width);
      maxY = Math.max(maxY, o.y + o.height);
    }
    const bw = Math.max(200, maxX - minX);
    const bh = Math.max(200, maxY - minY);
    const zoom = Math.min(
      1.15,
      Math.max(
        0.08,
        Math.min((canvasViewportSize.width - 110) / bw, (canvasViewportSize.height - 110) / bh)
      )
    );
    set({ focusedCardId: null });
    animateCameraTo({
      x: Math.round(canvasViewportSize.width / 2 - ((minX + maxX) / 2) * zoom),
      y: Math.round(canvasViewportSize.height / 2 - ((minY + maxY) / 2) * zoom),
      zoom
    });
  },
  centerOnObject: (id) => {
    const { objects, camera, canvasViewportSize, animateCameraTo } = get();
    const target = objects.find((o) => o.id === id);
    if (!target) return;
    animateCameraTo({
      ...camera,
      x: Math.round(canvasViewportSize.width / 2 - (target.x + target.width / 2) * camera.zoom),
      y: Math.round(canvasViewportSize.height / 2 - (target.y + target.height / 2) * camera.zoom)
    });
  },
  focusCardInView: (id, options) => {
    const { objects, focusedCardId, camera, canvasViewportSize, animateCameraTo } = get();
    const target = objects.find((o) => o.id === id);
    if (!target) return;

    // Clicking Focus button again on the card itself toggles back out to show the connected graph
    if (options?.toggleOut !== false && focusedCardId === id && camera.zoom >= 0.72) {
      get().fitCanvasObjects(objects);
      return;
    }

    const isFull = Boolean(target.data?.fullPageView);
    const fitZoom = isFull
      ? Math.min(1.05, Math.max(0.72, (canvasViewportSize.width - 96) / Math.max(320, target.width)))
      : Math.min(
          1.15,
          Math.max(
            0.55,
            Math.min(
              (canvasViewportSize.width - 96) / Math.max(320, target.width),
              (canvasViewportSize.height - 96) / Math.max(260, target.height)
            )
          )
        );
    set({
      focusedCardId: id,
      selectedObjectIds: [id]
    });
    void get().bringToFront(id);
    animateCameraTo({
      x: Math.round(canvasViewportSize.width / 2 - (target.x + target.width / 2) * fitZoom),
      y: isFull
        ? Math.round(24 - target.y * fitZoom)
        : Math.round(canvasViewportSize.height / 2 - (target.y + target.height / 2) * fitZoom),
      zoom: fitZoom
    });
  },

  pushUndo: () => {
    const { objects, connections, undoStack } = get();
    set({
      undoStack: [...undoStack.slice(-29), { objects: structuredClone(objects), connections: structuredClone(connections) }],
      redoStack: []
    });
  },

  undo: async () => {
    const { undoStack, objects, connections, redoStack } = get();
    const prev = undoStack[undoStack.length - 1];
    if (!prev) return;
    set({
      undoStack: undoStack.slice(0, -1),
      redoStack: [...redoStack, { objects: structuredClone(objects), connections: structuredClone(connections) }],
      objects: prev.objects,
      connections: prev.connections
    });
    await syncCanvasSnapshotToDb(objects, prev.objects);
  },

  redo: async () => {
    const { redoStack, objects, connections, undoStack } = get();
    const next = redoStack[redoStack.length - 1];
    if (!next) return;
    set({
      redoStack: redoStack.slice(0, -1),
      undoStack: [...undoStack, { objects: structuredClone(objects), connections: structuredClone(connections) }],
      objects: next.objects,
      connections: next.connections
    });
    await syncCanvasSnapshotToDb(objects, next.objects);
  },

  createWebsiteCard: async (url = 'openvelocity://newtab', x, y, title) => {
    get().pushUndo();
    const { activeWorkspaceId, objects, camera, canvasViewportSize } = get();
    const websiteCount = objects.filter((o) => o.type === 'website').length;
    const cardW = Math.min(1180, Math.max(740, canvasViewportSize.width - 220));
    const cardH = Math.min(760, Math.max(520, canvasViewportSize.height - 170));
    const gap = 48;
    const spawnX = x ?? Math.round(32 + (websiteCount % 3) * (cardW + gap));
    const spawnY = y ?? Math.round(24 + Math.floor(websiteCount / 3) * (cardH + gap));
    const created = await window.openvelocity.createObject({
      workspaceId: activeWorkspaceId,
      type: 'website',
      title: title || (url === 'openvelocity://newtab' ? 'New Website Card' : url),
      url,
      x: spawnX,
      y: spawnY,
      width: cardW,
      height: cardH
    });
    const nextObjects = [...objects, created];
    // Adjust camera if needed so the new card is inside the visible canvas viewport
    const screenX = camera.x + created.x * camera.zoom;
    const screenRight = camera.x + (created.x + created.width) * camera.zoom;
    const screenY = camera.y + created.y * camera.zoom;
    const screenBottom = camera.y + (created.y + created.height) * camera.zoom;
    const fitsInView =
      screenX >= 0 &&
      screenY >= 0 &&
      screenRight <= canvasViewportSize.width &&
      screenBottom <= canvasViewportSize.height;

    set({
      objects: nextObjects,
      selectedObjectIds: [created.id],
      viewMode: 'canvas',
      sidebarSection: 'canvas'
    });

    if (!fitsInView) {
      const websites = nextObjects.filter((o) => o.type === 'website');
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const o of websites) {
        minX = Math.min(minX, o.x);
        minY = Math.min(minY, o.y);
        maxX = Math.max(maxX, o.x + o.width);
        maxY = Math.max(maxY, o.y + o.height);
      }
      const spanW = Math.max(200, maxX - minX);
      const spanH = Math.max(200, maxY - minY);
      const fitZoom = Math.min(
        1,
        Math.max(
          0.38,
          Math.min(
            (canvasViewportSize.width - 64) / spanW,
            (canvasViewportSize.height - 96) / spanH
          )
        )
      );
      get().setCamera({
        x: Math.round(canvasViewportSize.width / 2 - ((minX + maxX) / 2) * fitZoom),
        y: Math.round(canvasViewportSize.height / 2 - ((minY + maxY) / 2) * fitZoom),
        zoom: fitZoom
      });
    }
    return created;
  },

  openMultipleWebsites: async (sites, originWorld) => {
    if (!sites.length) return [];
    get().pushUndo();
    const { activeWorkspaceId, objects, canvasViewportSize } = get();
    const cardW = Math.min(1160, Math.max(1060, canvasViewportSize.width - 80));
    const cardH = Math.min(760, Math.max(680, canvasViewportSize.height - 80));
    const gap = 56;
    const cols = sites.length <= 3 ? sites.length : Math.min(4, Math.ceil(Math.sqrt(sites.length)));
    const baseY =
      originWorld?.y ??
      (objects.length > 0
        ? Math.max(...objects.map((o) => o.y + o.height)) + 60
        : 60);
    const baseX = originWorld?.x ?? 50;

    const createdList: CanvasObject[] = [];
    for (let i = 0; i < sites.length; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const created = await window.openvelocity.createObject({
        workspaceId: activeWorkspaceId,
        type: 'website',
        title: sites[i].title,
        url: sites[i].url,
        x: Math.round(baseX + col * (cardW + gap)),
        y: Math.round(baseY + row * (cardH + gap)),
        width: cardW,
        height: cardH
      });
      createdList.push(created);
    }

    const nextObjects = [...objects, ...createdList];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const o of createdList) {
      minX = Math.min(minX, o.x);
      minY = Math.min(minY, o.y);
      maxX = Math.max(maxX, o.x + o.width);
      maxY = Math.max(maxY, o.y + o.height);
    }
    const spanW = Math.max(200, maxX - minX);
    const spanH = Math.max(200, maxY - minY);
    const fitZoom = Math.min(
      1,
      Math.max(
        0.24,
        Math.min(
          (canvasViewportSize.width - 56) / spanW,
          (canvasViewportSize.height - 96) / spanH
        )
      )
    );

    set({
      objects: nextObjects,
      selectedObjectIds: createdList.map((c) => c.id),
      viewMode: 'canvas',
      sidebarSection: 'canvas'
    });
    get().setCamera({
      x: Math.round(canvasViewportSize.width / 2 - ((minX + maxX) / 2) * fitZoom),
      y: Math.round(canvasViewportSize.height / 2 - ((minY + maxY) / 2) * fitZoom),
      zoom: fitZoom
    });
    return createdList;
  },

  executeSpatialInput: async (rawInput, forceNewCards = false) => {
    const { preferences, objects, selectedObjectIds, viewMode, tabs } = get();
    const parsed = parseSpatialCommand(rawInput, preferences.searchEngine);

    if (parsed.kind === 'layout') {
      get().pushUndo();
      const positions = computeAutoLayout(objects, parsed.mode);
      for (const p of positions) {
        get().updateObjectLocal(p.id, p);
        await get().commitObjectPatch(p.id, p);
      }
      return;
    }

    if (parsed.kind === 'open_websites') {
      if (
        !forceNewCards &&
        parsed.sites.length === 1 &&
        selectedObjectIds.length === 1 &&
        !/^(open|launch|add)\s+/i.test(rawInput.trim())
      ) {
        const selected = objects.find(
          (o) => o.id === selectedObjectIds[0] && o.type === 'website'
        );
        if (selected) {
          await window.openvelocity.navigateCard(selected.id, parsed.sites[0].url);
          return;
        }
      }
      if (parsed.sites.length === 1) {
        await get().createWebsiteCard(parsed.sites[0].url, undefined, undefined, parsed.sites[0].title);
      } else {
        await get().openMultipleWebsites(parsed.sites);
      }
      return;
    }

    // search_or_url
    if (viewMode === 'tabs') {
      const activeTab = tabs.find((t) => t.active);
      if (activeTab) {
        await window.openvelocity.navigateTab(activeTab.id, parsed.url);
        return;
      }
    }

    if (!forceNewCards && selectedObjectIds.length === 1) {
      const selected = objects.find(
        (o) => o.id === selectedObjectIds[0] && o.type === 'website'
      );
      if (selected) {
        await window.openvelocity.navigateCard(selected.id, parsed.url);
        return;
      }
    }

    await get().createWebsiteCard(parsed.url, undefined, undefined, parsed.title);
  },

  createCanvasNote: async (type, x, y) => {
    get().pushUndo();
    const { activeWorkspaceId, objects, camera } = get();
    const offset = (objects.length % 5) * 35;
    const spawnX = x ?? Math.round((180 - camera.x) / camera.zoom + offset);
    const spawnY = y ?? Math.round((140 - camera.y) / camera.zoom + offset);
    const defaults: Record<'note' | 'sticky' | 'group' | 'summary', { title: string; w: number; h: number; content: string }> = {
      sticky: { title: 'Quick Note', w: 280, h: 240, content: 'Double-click or edit in Inspector...' },
      note: { title: 'Research Note', w: 360, h: 280, content: 'Write structured research notes here.' },
      group: { title: 'New Group', w: 780, h: 560, content: '' },
      summary: { title: 'Research Summary', w: 420, h: 300, content: 'Key findings and citations...' }
    };
    const cfg = defaults[type];
    const created = await window.openvelocity.createObject({
      workspaceId: activeWorkspaceId,
      type,
      title: cfg.title,
      url: null,
      x: spawnX,
      y: spawnY,
      width: cfg.w,
      height: cfg.h,
      data: { content: cfg.content, color: type === 'sticky' ? '#f59e0b' : '#3b82f6' }
    });
    set((s) => ({
      objects: [...s.objects, created],
      selectedObjectIds: [created.id]
    }));
    return created;
  },

  updateObjectLocal: (id, patch) => {
    set((s) => ({
      objects: s.objects.map((o) =>
        o.id === id ? { ...o, ...patch, data: patch.data ? { ...o.data, ...patch.data } : o.data } : o
      )
    }));
  },

  commitObjectPatch: async (id, patch) => {
    const updated = await window.openvelocity.updateObject({ id, ...patch });
    if (updated) {
      set((s) => ({
        objects: s.objects.map((o) => (o.id === id ? updated : o))
      }));
    }
  },

  bringToFront: async (id) => {
    const objects = get().objects;
    const target = objects.find((o) => o.id === id);
    if (!target || target.type === 'group') return;
    const maxZ = objects.reduce((m, o) => Math.max(m, o.zIndex), 0);
    if (target.zIndex === maxZ) return;
    const nextZ = maxZ + 1;
    get().updateObjectLocal(id, { zIndex: nextZ });
    await window.openvelocity.updateObject({ id, zIndex: nextZ });
  },

  deleteObjectById: async (id) => {
    get().pushUndo();
    await window.openvelocity.deleteObject(id);
    const closedWindows = await window.openvelocity.listClosedWindows(get().activeWorkspaceId);
    set((s) => ({
      objects: s.objects.filter((o) => o.id !== id),
      connections: s.connections.filter((c) => c.sourceId !== id && c.targetId !== id),
      selectedObjectIds: s.selectedObjectIds.filter((x) => x !== id),
      closedWindows
    }));
  },

  deleteSelectedObjects: async () => {
    const ids = get().selectedObjectIds;
    if (!ids.length) return;
    get().pushUndo();
    for (const id of ids) {
      await window.openvelocity.deleteObject(id);
    }
    const closedWindows = await window.openvelocity.listClosedWindows(get().activeWorkspaceId);
    set((s) => ({
      objects: s.objects.filter((o) => !ids.includes(o.id)),
      connections: s.connections.filter((c) => !ids.includes(c.sourceId) && !ids.includes(c.targetId)),
      selectedObjectIds: [],
      closedWindows
    }));
  },

  reopenLastClosedWindow: async () => {
    const wsId = get().activeWorkspaceId;
    const res = await window.openvelocity.reopenLastClosedWindow(wsId);
    if (!res) return;
    const closedWindows = await window.openvelocity.listClosedWindows(wsId);
    set((s) => ({
      objects: s.objects.some((o) => o.id === res.card.id) ? s.objects : [...s.objects, res.card],
      connections: [
        ...s.connections,
        ...res.connections.filter((c) => !s.connections.some((x) => x.id === c.id))
      ],
      selectedObjectIds: [res.card.id],
      closedWindows,
      viewMode: 'canvas',
      sidebarSection: 'canvas'
    }));
  },

  restoreAllClosedWindows: async () => {
    const wsId = get().activeWorkspaceId;
    const items = await window.openvelocity.restoreAllClosedWindows(wsId);
    if (!items.length) return;
    const closedWindows = await window.openvelocity.listClosedWindows(wsId);
    set((s) => {
      const nextObjects = [...s.objects];
      const nextConns = [...s.connections];
      for (const item of items) {
        if (!nextObjects.some((o) => o.id === item.card.id)) {
          nextObjects.push(item.card);
        }
        for (const c of item.connections) {
          if (!nextConns.some((x) => x.id === c.id)) {
            nextConns.push(c);
          }
        }
      }
      return {
        objects: nextObjects,
        connections: nextConns,
        closedWindows,
        viewMode: 'canvas',
        sidebarSection: 'canvas'
      };
    });
  },

  dismissUncleanExitBanner: () => set({ wasUncleanExit: false }),

  copySelectedObjects: async () => {
    const { objects, selectedObjectIds } = get();
    const selected = objects.filter((o) => selectedObjectIds.includes(o.id));
    if (!selected.length) return;
    const text = selected
      .map((o) => o.url || o.data.content || o.title)
      .filter(Boolean)
      .join('\n');
    if (text) {
      await window.openvelocity.writeClipboardText(text);
    }
    set({
      copiedObjects: structuredClone(selected),
      copiedClipboardSignature: text
    });
  },

  cutSelectedObjects: async () => {
    await get().copySelectedObjects();
    await get().deleteSelectedObjects();
  },

  pasteClipboardToCanvas: async (worldPoint) => {
    const {
      activeWorkspaceId,
      copiedObjects,
      copiedClipboardSignature,
      objects,
      camera,
      canvasViewportSize
    } = get();
    const clipText = (await window.openvelocity.readClipboardText()).trim();

    // If internal objects were copied and OS clipboard wasn't replaced with new content, paste those objects
    if (copiedObjects.length > 0 && clipText === copiedClipboardSignature) {
      get().pushUndo();
      const baseX = worldPoint?.x ?? copiedObjects[0].x + 40;
      const baseY = worldPoint?.y ?? copiedObjects[0].y + 40;
      const dx = baseX - copiedObjects[0].x;
      const dy = baseY - copiedObjects[0].y;
      const created: CanvasObject[] = [];
      for (const src of copiedObjects) {
        const obj = await window.openvelocity.createObject({
          workspaceId: activeWorkspaceId,
          type: src.type,
          title: src.title,
          url: src.url,
          x: Math.round(src.x + dx),
          y: Math.round(src.y + dy),
          width: src.width,
          height: src.height,
          viewportPreset: src.viewportPreset,
          data: { ...(src.data as Record<string, unknown>) }
        });
        created.push(obj);
      }
      set((s) => ({
        objects: [...s.objects, ...created],
        selectedObjectIds: created.map((c) => c.id),
        copiedObjects: created,
        viewMode: 'canvas',
        sidebarSection: 'canvas'
      }));
      return;
    }

    if (!clipText) return;

    const targetX =
      worldPoint?.x ?? Math.round((canvasViewportSize.width / 2 - camera.x) / camera.zoom - 300);
    const targetY =
      worldPoint?.y ?? Math.round((canvasViewportSize.height / 2 - camera.y) / camera.zoom - 220);

    // Check if clipboard contains one or more URLs
    const lines = clipText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const urlPattern = /^(https?:\/\/|www\.|[a-z0-9-]+\.(com|org|net|io|dev|in|co|ai|edu|gov)(\/|$))/i;
    const urlLines = lines.filter((l) => !/\s/.test(l) && urlPattern.test(l));

    if (urlLines.length > 0) {
      get().pushUndo();
      const created: CanvasObject[] = [];
      for (let i = 0; i < urlLines.length; i++) {
        const raw = urlLines[i];
        const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
        const obj = await window.openvelocity.createObject({
          workspaceId: activeWorkspaceId,
          type: 'website',
          title: normalized,
          url: normalized,
          x: targetX + i * 48,
          y: targetY + i * 48,
          width: 680,
          height: 500,
          viewportPreset: 'desktop'
        });
        created.push(obj);
      }
      set((s) => ({
        objects: [...s.objects, ...created],
        selectedObjectIds: created.map((c) => c.id),
        viewMode: 'canvas',
        sidebarSection: 'canvas'
      }));
      return;
    }

    // Fallback: paste clipboard text as a Sticky Note on the Canvas
    get().pushUndo();
    const note = await window.openvelocity.createObject({
      workspaceId: activeWorkspaceId,
      type: 'sticky',
      title: clipText.slice(0, 32) + (clipText.length > 32 ? '…' : ''),
      x: targetX,
      y: targetY,
      width: 300,
      height: Math.min(340, 160 + objects.length * 0),
      data: { content: clipText, color: '#f59e0b' }
    });
    set((s) => ({
      objects: [...s.objects, note],
      selectedObjectIds: [note.id],
      viewMode: 'canvas',
      sidebarSection: 'canvas'
    }));
  },

  duplicateObject: async (id) => {
    const obj = get().objects.find((o) => o.id === id);
    if (!obj) return;
    get().pushUndo();
    const created = await window.openvelocity.createObject({
      workspaceId: obj.workspaceId,
      type: obj.type,
      title: `${obj.title} (Copy)`,
      url: obj.url,
      x: obj.x + 48,
      y: obj.y + 48,
      width: obj.width,
      height: obj.height,
      viewportPreset: obj.viewportPreset,
      data: obj.data as Record<string, unknown>
    });
    set((s) => ({
      objects: [...s.objects, created],
      selectedObjectIds: [created.id]
    }));
  },

  toggleFullPageCard: async (id) => {
    const before = get().objects.find((o) => o.id === id);
    if (!before || before.type !== 'website') return;
    const wasFull = Boolean(before.data.fullPageView);
    get().pushUndo();
    const updated = await window.openvelocity.toggleFullPageCard(id);
    if (!updated) return;
    set((s) => ({
      objects: s.objects.map((o) => (o.id === id ? updated : o)),
      selectedObjectIds: [id]
    }));
    // Keep readable zoom and align to the very TOP of the expanded live page
    const { canvasViewportSize, camera, animateCameraTo } = get();
    if (!wasFull) {
      const readZoom = Math.min(
        1.0,
        Math.max(
          0.72,
          Math.min(camera.zoom >= 0.65 ? camera.zoom : 0.9, (canvasViewportSize.width - 96) / Math.max(320, updated.width))
        )
      );
      animateCameraTo({
        x: Math.round(canvasViewportSize.width / 2 - (updated.x + updated.width / 2) * readZoom),
        y: Math.round(24 - updated.y * readZoom),
        zoom: readZoom
      });
    } else {
      get().focusCardInView(id, { toggleOut: false });
    }
  },

  createConnection: async (sourceId, targetId) => {
    if (sourceId === targetId) return;
    get().pushUndo();
    const conn = await window.openvelocity.createConnection({
      workspaceId: get().activeWorkspaceId,
      sourceId,
      targetId,
      style: 'curved',
      arrowMode: 'forward',
      label: '',
      notes: '',
      color: '#3b82f6'
    });
    set((s) => ({
      connections: [...s.connections, conn],
      connectingFromId: null,
      selectedConnectionId: conn.id
    }));
  },

  deleteConnection: async (id) => {
    get().pushUndo();
    await window.openvelocity.deleteConnection(id);
    set((s) => ({
      connections: s.connections.filter((c) => c.id !== id),
      selectedConnectionId: s.selectedConnectionId === id ? null : s.selectedConnectionId
    }));
  },

  refreshTabs: async () => {
    const tabs = await window.openvelocity.listTabs(get().activeWorkspaceId);
    set({ tabs });
  },

  createTab: async (url = 'openvelocity://newtab', isPrivate = false) => {
    await window.openvelocity.createTab(get().activeWorkspaceId, url, isPrivate);
    await get().refreshTabs();
    set({ viewMode: 'tabs' });
  },

  activateTab: async (tabId) => {
    await window.openvelocity.activateTab(tabId);
    await get().refreshTabs();
    set({ viewMode: 'tabs' });
  },

  closeTab: async (tabId) => {
    const closing = get().tabs.find((t) => t.id === tabId);
    if (closing && !closing.isPrivate) {
      set((s) => ({ closedTabs: [...s.closedTabs.slice(-19), { title: closing.title, url: closing.url }] }));
    }
    await window.openvelocity.closeTab(tabId);
    const tabs = await window.openvelocity.listTabs(get().activeWorkspaceId);
    if (tabs.length > 0 && !tabs.some((t) => t.active)) {
      await window.openvelocity.activateTab(tabs[tabs.length - 1].id);
      await get().refreshTabs();
    } else {
      set({ tabs });
    }
  },

  reopenClosedTab: async () => {
    const list = get().closedTabs;
    const last = list[list.length - 1];
    if (!last) return;
    set({ closedTabs: list.slice(0, -1) });
    await get().createTab(last.url, false);
  },

  togglePinTab: async (tabId) => {
    const tab = get().tabs.find((t) => t.id === tabId);
    if (!tab) return;
    await window.openvelocity.updateTabMeta({
      id: tab.id,
      workspaceId: tab.workspaceId,
      isPinned: !tab.isPinned
    });
    await get().refreshTabs();
  },

  setTabGroup: async (tabId, groupName) => {
    const tab = get().tabs.find((t) => t.id === tabId);
    if (!tab) return;
    await window.openvelocity.updateTabMeta({
      id: tab.id,
      workspaceId: tab.workspaceId,
      groupName
    });
    await get().refreshTabs();
  },

  promoteTabToCanvas: async (tabId) => {
    const created = await window.openvelocity.promoteTabToCanvas(tabId);
    if (created) {
      set((s) => ({
        objects: [...s.objects, created],
        selectedObjectIds: [created.id],
        viewMode: 'canvas',
        sidebarSection: 'canvas'
      }));
    }
  },

  openCardInTab: async (objectId) => {
    await window.openvelocity.openCardInTab(objectId);
    await get().refreshTabs();
    set({ viewMode: 'tabs' });
  },

  refreshLibraryData: async () => {
    const api = window.openvelocity;
    const wsId = get().activeWorkspaceId;
    const [bookmarks, collections, history, downloads, screenshots, permissions, savedLogins, aiProviders, extractions, workflows, workspaces] =
      await Promise.all([
        api.listBookmarks(),
        api.listCollections(wsId),
        api.listHistory(200),
        api.listDownloads(),
        api.listScreenshots(wsId),
        api.listPermissions(),
        api.listSavedLogins(),
        api.listAIProviders(),
        api.listExtractions(wsId),
        api.listWorkflows(wsId),
        api.listWorkspaces()
      ]);
    set({
      bookmarks,
      collections,
      history,
      downloads,
      screenshots,
      permissions,
      savedLogins,
      aiProviders,
      extractions,
      workflows,
      workspaces
    });
  },

  updateCardRuntime: (state) => {
    set((s) => ({
      cardRuntime: { ...s.cardRuntime, [state.objectId]: state },
      objects: s.objects.map((o) =>
        o.id === state.objectId
          ? {
              ...o,
              title: state.title || o.title,
              url: state.url || o.url,
              faviconUrl: state.faviconUrl ?? o.faviconUrl
            }
          : o
      )
    }));
  },

  updateTabRuntime: (tab) => {
    set((s) => ({
      tabs: s.tabs.map((t) => (t.id === tab.id ? { ...t, ...tab } : t))
    }));
  },

  receiveChildCard: ({ card, connection }) => {
    const { objects, connections, canvasViewportSize } = get();
    if (objects.some((o) => o.id === card.id)) return;
    const nextObjects = [...objects, card];
    const nextConnections =
      connection && !connections.some((c) => c.id === connection.id)
        ? [...connections, connection]
        : connections;

    set({
      objects: nextObjects,
      connections: nextConnections,
      selectedObjectIds: [card.id],
      focusedCardId: card.id,
      viewMode: 'canvas',
      sidebarSection: 'canvas'
    });

    // Always smoothly bring the TOP of the newly opened link page cleanly into view at readable scale
    const fitZoom = Math.min(
      1.0,
      Math.max(
        0.55,
        Math.min(
          (canvasViewportSize.width - 96) / Math.max(320, card.width),
          (canvasViewportSize.height - 96) / Math.max(260, card.height)
        )
      )
    );
    const topMargin = Math.max(20, Math.round((canvasViewportSize.height - card.height * fitZoom) / 2));
    get().animateCameraTo({
      x: Math.round(canvasViewportSize.width / 2 - (card.x + card.width / 2) * fitZoom),
      y: Math.round(topMargin - card.y * fitZoom),
      zoom: fitZoom
    });
  },

  receiveChildTabs: (tabs) => {
    set({
      tabs,
      viewMode: 'tabs',
      sidebarSection: 'canvas'
    });
  },

  pushDownload: (entry) => {
    set((s) => {
      const exists = s.downloads.some((d) => d.id === entry.id);
      return {
        downloads: exists
          ? s.downloads.map((d) => (d.id === entry.id ? entry : d))
          : [entry, ...s.downloads]
      };
    });
  },

  pushAutomationLog: (entry) => {
    set((s) => ({
      automationLogs: [...s.automationLogs.slice(-99), entry]
    }));
  }
}));
