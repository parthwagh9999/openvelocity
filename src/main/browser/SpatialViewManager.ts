import path from 'node:path';
import crypto from 'node:crypto';
import { app, BrowserWindow, clipboard, Menu, session, shell, WebContentsView } from 'electron';
import type { Session } from 'electron';
import {
  CARD_FRAME_INSET,
  CARD_HEADER_HEIGHT,
  rectsIntersect,
  resolveAddressInput,
  solveCanvasViewPlacements
} from '@shared/geometry';
import { matchShortcutFromInput } from '@shared/shortcuts';
import {
  VIEWPORT_PRESETS,
  type BrowserTab,
  type CameraState,
  type CanvasObject,
  type LiveCardRuntimeState,
  type Rect,
  type ScreenshotEntry,
  type ViewMode,
  type ViewportPreset
} from '@shared/types';
import type { WorkspaceRepository } from '@main/db';
import { getOriginSafe, isSafeExternalProtocol, isSafeNavigationUrl } from '@main/security/navigation-guard';
import { configureSessionPermissions } from '@main/security/permissions';
import { decryptSecret } from '@main/security/secret-store';
import { toElectronCookieDetails, type ParsedCookieImport } from './browser-importer';

interface ManagedCardView {
  objectId: string;
  workspaceId: string;
  view: WebContentsView;
  isAttached: boolean;
  isVisible: boolean;
  lastUrl: string;
  lastTitle: string;
  faviconUrl: string | null;
  isLoading: boolean;
  snapshotDataUrl: string | null;
  lastSnapshotAt: number;
  lastBoundsKey: string;
  lastZoomFactor: number;
  lastCssZoom: number;
  lastFullPageOverflow: boolean;
  lastScrollOffsetX: number;
  lastScrollOffsetY: number;
  lastLockedWidthPx: number;
  status: LiveCardRuntimeState['status'];
}

interface ManagedTabView {
  tabId: string;
  workspaceId: string;
  isPrivate: boolean;
  view: WebContentsView;
  isAttached: boolean;
  isVisible: boolean;
}

export class SpatialViewManager {
  private readonly cardViews = new Map<string, ManagedCardView>();
  private readonly tabViews = new Map<string, ManagedTabView>();
  private readonly configuredSessions = new Set<string>();
  private lastZOrderKey = '';
  private destroyed = false;
  private currentMode: ViewMode = 'canvas';
  private lastViewportRect: Rect = { x: 0, y: 0, width: 1120, height: 740 };

  constructor(
    private readonly win: BrowserWindow,
    private readonly repo: WorkspaceRepository,
    private readonly webPreloadPath: string
  ) {
    this.win.webContents.on('did-finish-load', () => {
      for (const managed of this.cardViews.values()) {
        managed.status = 'idle';
      }
    });
  }

  private getSessionForWorkspace(workspaceId: string, isPrivate = false, privateKey = ''): Session {
    const ws = this.repo.listWorkspaces(true).find((w) => w.id === workspaceId);
    const partition = isPrivate
      ? `incognito-${privateKey || crypto.randomUUID()}`
      : ws?.sessionMode === 'isolated'
        ? `persist:ws-${workspaceId}`
        : 'persist:shared-default';
    const sess = session.fromPartition(partition);

    if (!this.configuredSessions.has(partition)) {
      this.configuredSessions.add(partition);
      const cleanUa = sess
        .getUserAgent()
        .replace(/\s*Electron\/[^\s]+/gi, '')
        .replace(/\s*openvelocity\/[^\s]+/gi, '');
      sess.setUserAgent(cleanUa);
      configureSessionPermissions(sess, this.repo);

      sess.on('will-download', (_event, item) => {
        const id = crypto.randomUUID();
        const filename = item.getFilename();
        const savePath = path.join(app.getPath('downloads'), filename);
        item.setSavePath(savePath);
        const startedAt = Date.now();

        const emit = (state: 'progressing' | 'completed' | 'cancelled' | 'interrupted') => {
          const entry = {
            id,
            filename,
            url: item.getURL(),
            savePath,
            totalBytes: item.getTotalBytes(),
            receivedBytes: item.getReceivedBytes(),
            state,
            startedAt
          };
          this.repo.upsertDownload(entry);
          if (!this.win.isDestroyed()) {
            this.win.webContents.send('downloads:update', entry);
          }
        };

        emit('progressing');
        item.on('updated', () => emit('progressing'));
        item.once('done', (_e, state) => {
          emit(state === 'completed' ? 'completed' : state === 'cancelled' ? 'cancelled' : 'interrupted');
        });
      });
    }

    return sess;
  }

  private spawnChildCard(
    workspaceId: string,
    url: string,
    sourceObjectId?: string,
    linkOrigin?: { label: string; xRatio: number; yRatio: number }
  ): void {
    const objs = this.repo.listObjects(workspaceId);
    const parent = sourceObjectId ? objs.find((o) => o.id === sourceObjectId) : undefined;
    const sameParentChildren = parent
      ? this.repo.listConnections(workspaceId).filter((c) => c.sourceId === parent.id).length
      : 0;

    // Open new browser windows at full available desktop viewport dimensions without overflowing edges or inheriting huge full-page heights
    const fullW = Math.max(640, Math.min(1180, Math.round(this.lastViewportRect.width - 48)));
    const fullH = Math.max(520, Math.min(820, Math.round(this.lastViewportRect.height - 48)));
    const parentNormalHeight = parent?.data?.fullPageView
      ? (parent.data.prevHeightBeforeFullPage ?? fullH)
      : (parent?.height ?? fullH);
    const width = Math.max(fullW, Math.min(1200, parent?.width ?? fullW));
    const height = Math.max(fullH, Math.min(860, parentNormalHeight));
    const baseX = parent ? Math.round(parent.x + parent.width + 72) : 60;
    const baseY = parent ? Math.round(parent.y + sameParentChildren * (height + 44)) : 60;

    // Step neatly past any existing cards so consecutive branches never overlap
    const x = baseX;
    let y = baseY;
    for (let attempt = 0; attempt < 18; attempt++) {
      const candidate = { x, y, width, height };
      const collides = objs.some(
        (o) =>
          o.type !== 'group' &&
          rectsIntersect(candidate, {
            x: o.x - 16,
            y: o.y - 16,
            width: o.width + 32,
            height: o.height + 32
          })
      );
      if (!collides) break;
      y += height + 44;
    }

    const card = this.repo.createObject({
      workspaceId,
      type: 'website',
      title: linkOrigin?.label || url,
      url,
      x,
      y,
      width,
      height
    });

    const connection = parent
      ? this.repo.createConnection({
          workspaceId,
          sourceId: parent.id,
          targetId: card.id,
          style: 'curved',
          arrowMode: 'forward',
          label: linkOrigin?.label ? `↗ ${linkOrigin.label.slice(0, 26)}` : '↗ Link',
          notes: `Opened from ${parent.url ?? parent.title}`,
          color: '#3b82f6',
          sourceAnchor: linkOrigin
            ? { xRatio: linkOrigin.xRatio, yRatio: linkOrigin.yRatio }
            : null
        })
      : undefined;

    // Pre-start navigation for the newly spawned child card so it is ready immediately
    this.ensureCardView(card);

    if (!this.win.isDestroyed()) {
      this.win.webContents.send('views:opened-child-card', { card, connection });
    }
  }

  private spawnChildTab(workspaceId: string, url: string, isPrivate = false): void {
    const existing = this.repo.listTabs(workspaceId);
    for (const t of existing) {
      if (t.active) this.repo.saveTab({ ...t, active: false });
    }
    this.repo.saveTab({
      id: crypto.randomUUID(),
      workspaceId,
      title: url,
      url,
      faviconUrl: null,
      isPinned: false,
      isPrivate,
      groupName: null,
      orderIndex: existing.length,
      active: true
    });
    const updatedTabs = this.repo.listTabs(workspaceId);
    if (!this.win.isDestroyed()) {
      this.win.webContents.send('tabs:opened-child', updatedTabs);
    }
  }

  private createSandboxedView(
    workspaceId: string,
    isPrivate = false,
    privateKey = '',
    sourceObjectId?: string
  ): WebContentsView {
    const sess = this.getSessionForWorkspace(workspaceId, isPrivate, privateKey);
    const view = new WebContentsView({
      webPreferences: {
        preload: this.webPreloadPath,
        session: sess,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
        allowRunningInsecureContent: false,
        backgroundThrottling: true,
        zoomMode: 'isolated'
      }
    });
    view.webContents.setZoomMode('isolated');

    let lastLinkClick: {
      href: string;
      label: string;
      xRatio: number;
      yRatio: number;
      timestamp: number;
    } | null = null;

    view.webContents.on('ipc-message', (_e, channel, payload) => {
      if (channel === 'web:link-clicked' && payload && typeof payload === 'object') {
        const p = payload as { href?: string; label?: string; xRatio?: number; yRatio?: number };
        if (typeof p.href === 'string') {
          lastLinkClick = {
            href: p.href,
            label: String(p.label ?? ''),
            xRatio: Number(p.xRatio ?? 0.5),
            yRatio: Number(p.yRatio ?? 0.5),
            timestamp: Date.now()
          };
        }
      } else if (channel === 'web:canvas-wheel' && payload && typeof payload === 'object') {
        const w = payload as { deltaX?: number; deltaY?: number; ctrlKey?: boolean };
        if (!this.destroyed && !this.win.isDestroyed()) {
          this.win.webContents.send('views:canvas-wheel', {
            objectId: sourceObjectId,
            deltaX: Number(w.deltaX ?? 0),
            deltaY: Number(w.deltaY ?? 0),
            ctrlKey: Boolean(w.ctrlKey)
          });
        }
      }
    });

    view.webContents.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown' || this.destroyed || this.win.isDestroyed()) return;
      const actionId = matchShortcutFromInput(
        {
          key: input.key,
          code: input.code,
          control: input.control,
          meta: input.meta,
          shift: input.shift,
          alt: input.alt
        },
        { fromWebView: true }
      );
      if (!actionId) return;
      event.preventDefault();
      if (
        actionId === 'focus-address-bar' ||
        actionId === 'toggle-command-palette' ||
        actionId === 'toggle-shortcuts-help' ||
        actionId === 'new-website-or-tab' ||
        actionId === 'open-settings' ||
        actionId === 'open-bookmarks' ||
        actionId === 'open-history' ||
        actionId === 'open-downloads' ||
        actionId === 'toggle-ai-assistant'
      ) {
        this.win.webContents.focus();
      }
      this.win.webContents.send('app:shortcut', actionId);
    });

    view.webContents.on('update-target-url', (_e, targetUrl) => {
      if (this.destroyed || this.win.isDestroyed()) return;
      this.win.webContents.send('views:hover-url', {
        objectId: sourceObjectId,
        url: targetUrl || ''
      });
    });

    view.webContents.setWindowOpenHandler(({ url }) => {
      if (isSafeNavigationUrl(url)) {
        const recent =
          lastLinkClick && Date.now() - lastLinkClick.timestamp < 3000 ? lastLinkClick : undefined;
        lastLinkClick = null;
        if (this.currentMode === 'tabs') {
          this.spawnChildTab(workspaceId, url, isPrivate);
        } else {
          this.spawnChildCard(workspaceId, url, sourceObjectId, recent);
        }
      } else if (isSafeExternalProtocol(url)) {
        shell.openExternal(url).catch(() => {});
      }
      return { action: 'deny' };
    });

    view.webContents.on('context-menu', (_e, params) => {
      if (this.destroyed || this.win.isDestroyed()) return;
      const menuTemplate: Electron.MenuItemConstructorOptions[] = [];
      if (params.linkURL && isSafeNavigationUrl(params.linkURL)) {
        const recent =
          lastLinkClick && Date.now() - lastLinkClick.timestamp < 4000 ? lastLinkClick : undefined;
        menuTemplate.push(
          {
            label: 'Open Link in New Website Card',
            click: () => this.spawnChildCard(workspaceId, params.linkURL, sourceObjectId, recent)
          },
          {
            label: 'Open Link in New Tab',
            click: () => this.spawnChildTab(workspaceId, params.linkURL, isPrivate)
          },
          {
            label: 'Copy Link Address',
            click: () => clipboard.writeText(params.linkURL)
          },
          { type: 'separator' }
        );
      }
      if (params.isEditable || params.selectionText) {
        if (params.isEditable) {
          menuTemplate.push(
            { label: 'Cut', role: 'cut', enabled: params.editFlags.canCut },
            { label: 'Copy', role: 'copy', enabled: params.editFlags.canCopy },
            { label: 'Paste', role: 'paste', enabled: params.editFlags.canPaste },
            { label: 'Select All', role: 'selectAll', enabled: params.editFlags.canSelectAll },
            { type: 'separator' }
          );
        } else if (params.selectionText) {
          menuTemplate.push(
            { label: 'Copy', role: 'copy', enabled: params.editFlags.canCopy },
            { label: 'Select All', role: 'selectAll', enabled: params.editFlags.canSelectAll },
            { type: 'separator' }
          );
        }
      }
      menuTemplate.push(
        {
          label: 'Back',
          enabled: view.webContents.navigationHistory.canGoBack(),
          click: () => view.webContents.navigationHistory.goBack()
        },
        {
          label: 'Forward',
          enabled: view.webContents.navigationHistory.canGoForward(),
          click: () => view.webContents.navigationHistory.goForward()
        },
        {
          label: 'Reload',
          click: () => view.webContents.reload()
        }
      );
      Menu.buildFromTemplate(menuTemplate).popup({ window: this.win });
    });

    view.webContents.on('will-navigate', (event, url) => {
      if (!isSafeNavigationUrl(url)) {
        event.preventDefault();
        return;
      }

      // On Spatial Canvas with openLinksInNewWindow enabled, user hyperlink clicks open
      // a new full-size Website Card linked by an arrow thread while keeping the source card open.
      const prefs = this.repo.getPreferences();
      const recent =
        lastLinkClick && Date.now() - lastLinkClick.timestamp < 2500 ? lastLinkClick : null;
      if (
        recent &&
        sourceObjectId &&
        this.currentMode === 'canvas' &&
        prefs.openLinksInNewWindow
      ) {
        event.preventDefault();
        lastLinkClick = null;
        this.spawnChildCard(workspaceId, url, sourceObjectId, recent);
      }
    });

    return view;
  }

  private ensureCardView(card: CanvasObject): ManagedCardView {
    const existing = this.cardViews.get(card.id);
    if (existing) return existing;

    const view = this.createSandboxedView(card.workspaceId, false, '', card.id);
    const managed: ManagedCardView = {
      objectId: card.id,
      workspaceId: card.workspaceId,
      view,
      isAttached: false,
      isVisible: false,
      lastUrl: card.url ?? 'openvelocity://newtab',
      lastTitle: card.title,
      faviconUrl: card.faviconUrl,
      isLoading: false,
      snapshotDataUrl: null,
      lastSnapshotAt: 0,
      lastBoundsKey: '',
      lastZoomFactor: 1,
      lastCssZoom: 1,
      lastFullPageOverflow: false,
      lastScrollOffsetX: 0,
      lastScrollOffsetY: 0,
      lastLockedWidthPx: 0,
      status: 'idle'
    };

    const emitState = () => {
      if (this.win.isDestroyed()) return;
      const wc = view.webContents;
      const state: LiveCardRuntimeState = {
        objectId: card.id,
        url: wc.getURL() || managed.lastUrl,
        title: wc.getTitle() || managed.lastTitle,
        faviconUrl: managed.faviconUrl,
        isLoading: managed.isLoading,
        canGoBack: wc.navigationHistory.canGoBack(),
        canGoForward: wc.navigationHistory.canGoForward(),
        status: managed.status,
        snapshotDataUrl: managed.snapshotDataUrl
      };
      this.win.webContents.send('views:card-state', state);
    };

    view.webContents.on('did-start-loading', () => {
      if (this.destroyed || this.win.isDestroyed()) return;
      managed.isLoading = true;
      emitState();
    });

    view.webContents.on('did-stop-loading', () => {
      if (this.destroyed || this.win.isDestroyed()) return;
      managed.isLoading = false;
      const currentUrl = view.webContents.getURL() || managed.lastUrl;
      const currentTitle = view.webContents.getTitle() || managed.lastTitle;
      managed.lastUrl = currentUrl;
      managed.lastTitle = currentTitle;

      this.repo.updateObject(card.id, {
        url: currentUrl,
        title: currentTitle,
        lastVisitedAt: Date.now()
      });
      this.repo.addHistory({
        workspaceId: card.workspaceId,
        title: currentTitle,
        url: currentUrl,
        faviconUrl: managed.faviconUrl
      });

      void this.refreshSnapshot(managed, emitState);
      // Capture a second post-hydration snapshot for JS-heavy sites (e.g. YouTube, Amazon, Etsy)
      setTimeout(() => {
        if (!this.destroyed && managed.isVisible && managed.isAttached) {
          void this.refreshSnapshot(managed, emitState);
        }
      }, 1600);
    });

    view.webContents.on('did-finish-load', () => {
      if (this.destroyed || this.win.isDestroyed()) return;
      const loadedUrl = view.webContents.getURL();
      if (!loadedUrl.includes('#') && !card.data?.fullPageView) {
        void view.webContents
          .executeJavaScript('window.scrollTo({ top: 0, left: 0, behavior: "instant" });')
          .catch(() => {});
      }
    });

    view.webContents.on('page-title-updated', (_e, title) => {
      if (this.destroyed || this.win.isDestroyed()) return;
      managed.lastTitle = title;
      this.repo.updateObject(card.id, { title });
      emitState();
    });

    view.webContents.on('page-favicon-updated', (_e, favicons) => {
      if (this.destroyed || this.win.isDestroyed()) return;
      if (favicons.length > 0) {
        managed.faviconUrl = favicons[0];
        this.repo.updateObject(card.id, { faviconUrl: favicons[0] });
        emitState();
      }
    });

    view.webContents.on('did-navigate', (_e, url) => {
      if (this.destroyed || this.win.isDestroyed()) return;
      managed.lastUrl = url;
      this.repo.updateObject(card.id, { url, lastVisitedAt: Date.now() });
      emitState();
    });

    view.webContents.on('did-navigate-in-page', (_e, url) => {
      if (this.destroyed || this.win.isDestroyed()) return;
      managed.lastUrl = url;
      this.repo.updateObject(card.id, { url });
      emitState();
    });

    view.webContents.on('render-process-gone', () => {
      managed.status = 'crashed';
      managed.isLoading = false;
      emitState();
    });

    const createdAt = Date.now();
    view.webContents.on('focus', () => {
      if (this.destroyed || this.win.isDestroyed()) return;
      if (Date.now() - createdAt < 800 || !managed.isVisible) return;
      this.win.webContents.send('views:card-focused', card.id);
    });

    view.webContents.on('ipc-message', (_e, channel, payload) => {
      if (channel === 'web:find-data-pick' && !this.win.isDestroyed()) {
        this.win.webContents.send('scraper:element-picked', {
          objectId: card.id,
          ...payload
        });
      } else if (channel === 'web:scroll-ratio') {
        void this.syncCompareScroll(card.id, Number(payload ?? 0));
      }
    });

    this.cardViews.set(card.id, managed);

    const targetUrl = card.url || 'openvelocity://newtab';
    if (isSafeNavigationUrl(targetUrl)) {
      view.webContents.loadURL(targetUrl).catch(() => {});
    }

    return managed;
  }

  private async refreshSnapshot(managed: ManagedCardView, onDone?: () => void): Promise<void> {
    try {
      if (!managed.isAttached || !managed.isVisible) {
        onDone?.();
        return;
      }
      const bounds = managed.view.getBounds();
      if (managed.snapshotDataUrl && (bounds.width < 320 || bounds.height < 220)) {
        onDone?.();
        return;
      }
      const image = await managed.view.webContents.capturePage();
      if (!image.isEmpty()) {
        managed.snapshotDataUrl = image.toDataURL();
        managed.lastSnapshotAt = Date.now();
      }
    } catch {
      // View might be hidden or navigating
    } finally {
      onDone?.();
    }
  }

  private attachView(managed: { view: WebContentsView; isAttached: boolean }): void {
    if (this.win.isDestroyed()) return;
    if (!managed.isAttached) {
      this.win.contentView.addChildView(managed.view);
      managed.isAttached = true;
    }
  }

  private setViewVisible(managed: { view: WebContentsView; isVisible: boolean }, visible: boolean): void {
    if (managed.isVisible === visible) return;
    managed.view.setVisible(visible);
    managed.isVisible = visible;
  }

  async syncCanvasViews(payload: {
    workspaceId: string;
    viewportRect: Rect;
    camera: CameraState;
    overlayActive: boolean;
    interacting: boolean;
    mode: ViewMode;
    activeCardId?: string | null;
    compareIds?: string[];
    compareRects?: Record<string, Rect>;
  }): Promise<void> {
    if (this.win.isDestroyed()) return;
    this.currentMode = payload.mode;
    if (payload.viewportRect.width > 120 && payload.viewportRect.height > 120) {
      this.lastViewportRect = payload.viewportRect;
    }

    // Hide all traditional tab views when not in tabs mode
    if (payload.mode !== 'tabs') {
      for (const tv of this.tabViews.values()) {
        this.setViewVisible(tv, false);
      }
    }

    // Visual Compare mode: show selected cards side-by-side in compareRects
    if (payload.mode === 'compare' && payload.compareIds && payload.compareRects) {
      const compareSet = new Set(payload.compareIds);
      const objects = this.repo.listObjects(payload.workspaceId);
      for (const managed of this.cardViews.values()) {
        if (!compareSet.has(managed.objectId) || managed.workspaceId !== payload.workspaceId) {
          this.setViewVisible(managed, false);
        }
      }
      for (const id of payload.compareIds) {
        const card = objects.find((o) => o.id === id && o.type === 'website');
        const rect = payload.compareRects[id];
        if (!card || !rect || rect.width < 40 || rect.height < 40) continue;
        const managed = this.ensureCardView(card);
        this.attachView(managed);
        const targetBounds = {
          x: Math.round(rect.x),
          y: Math.round(rect.y),
          width: Math.round(rect.width),
          height: Math.round(rect.height)
        };
        const wasHidden = !managed.isVisible;
        managed.view.setBounds(targetBounds);
        managed.lastBoundsKey = `${targetBounds.x},${targetBounds.y},${targetBounds.width},${targetBounds.height}`;
        managed.view.webContents.setZoomFactor(1);
        managed.status = 'live';
        this.setViewVisible(managed, !payload.overlayActive);
        if (!payload.overlayActive) {
          this.win.contentView.addChildView(managed.view);
          if (wasHidden || !managed.view.webContents.isDestroyed()) {
            managed.view.webContents.invalidate();
          }
        }
      }
      return;
    }

    // Non-canvas modes: hide all canvas views cleanly
    if (payload.mode !== 'canvas') {
      for (const managed of this.cardViews.values()) {
        this.setViewVisible(managed, false);
      }
      return;
    }

    const prefs = this.repo.getPreferences();
    const objects = this.repo.listObjects(payload.workspaceId);

    // Hide views belonging to other workspaces
    for (const managed of this.cardViews.values()) {
      if (managed.workspaceId !== payload.workspaceId) {
        this.setViewVisible(managed, false);
        managed.status = 'suspended';
      }
    }

    // Clean up deleted objects
    const objectIds = new Set(objects.map((o) => o.id));
    for (const [id, managed] of this.cardViews.entries()) {
      if (managed.workspaceId === payload.workspaceId && !objectIds.has(id)) {
        if (managed.isAttached) {
          this.win.contentView.removeChildView(managed.view);
        }
        managed.view.webContents.close();
        this.cardViews.delete(id);
      }
    }

    const decisions = solveCanvasViewPlacements({
      cards: objects,
      camera: payload.camera,
      viewportRect: payload.viewportRect,
      overlayActive: payload.overlayActive,
      interacting: payload.interacting,
      maxLiveViews: prefs.maxLiveViews,
      activeCardId: payload.activeCardId ?? null
    });

    const cardById = new Map(objects.map((o) => [o.id, o]));
    const liveIdsInOrder: string[] = [];

    for (const decision of decisions) {
      const card = cardById.get(decision.objectId);
      if (!card) continue;

      if (decision.shouldShowLiveView) {
        const managed = this.ensureCardView(card);
        this.attachView(managed);

        const boundsKey = `${decision.screenRect.x},${decision.screenRect.y},${decision.screenRect.width},${decision.screenRect.height}`;
        const boundsChanged = managed.lastBoundsKey !== boundsKey;
        if (boundsChanged) {
          managed.view.setBounds(decision.screenRect);
          managed.lastBoundsKey = boundsKey;
        }

        const desiredTotalZoom = Math.min(3.0, Math.max(0.08, payload.camera.zoom * card.pageZoom));
        const nativeZoom = Math.max(0.25, desiredTotalZoom);
        const cssZoom = desiredTotalZoom < 0.25 ? Number((desiredTotalZoom / 0.25).toFixed(4)) : 1;

        const zoomChanged = Math.abs(managed.lastZoomFactor - nativeZoom) > 0.01;
        if (zoomChanged) {
          managed.view.webContents.setZoomFactor(nativeZoom);
          managed.lastZoomFactor = nativeZoom;
        }

        const isFullPage = Boolean(card.data?.fullPageView);
        const scrollX = isFullPage ? (decision.scrollOffsetXWorld ?? 0) : 0;
        const scrollY = isFullPage ? (decision.scrollOffsetYWorld ?? 0) : 0;
        const lockedW = isFullPage ? Math.max(320, Math.round(card.width - CARD_FRAME_INSET * 2)) : 0;
        const needCssZoomSync = Math.abs(managed.lastCssZoom - cssZoom) > 0.005;
        const needOverflowSync =
          managed.lastFullPageOverflow !== isFullPage || managed.lastLockedWidthPx !== lockedW;
        const needScrollSync =
          isFullPage &&
          (Math.abs(managed.lastScrollOffsetX - scrollX) > 2 ||
            Math.abs(managed.lastScrollOffsetY - scrollY) > 2);

        if (needCssZoomSync || needOverflowSync || needScrollSync) {
          managed.lastCssZoom = cssZoom;
          managed.lastFullPageOverflow = isFullPage;
          managed.lastScrollOffsetX = scrollX;
          managed.lastScrollOffsetY = scrollY;
          managed.lastLockedWidthPx = lockedW;
          const jsParts: string[] = [];
          if (needCssZoomSync) {
            jsParts.push(`document.documentElement.style.zoom = ${cssZoom === 1 ? "''" : `'${cssZoom}'`};`);
          }
          if (needOverflowSync) {
            jsParts.push(
              `document.documentElement.dataset.ovFullPage = ${isFullPage ? "'1'" : "''"};` +
                `document.documentElement.style.overflow = ${isFullPage ? "'hidden'" : "''"};` +
                `document.documentElement.style.width = ${lockedW > 0 ? `'${lockedW}px'` : "''"};` +
                `document.documentElement.style.minWidth = ${lockedW > 0 ? `'${lockedW}px'` : "''"};`
            );
          }
          if (needScrollSync || (needOverflowSync && isFullPage)) {
            jsParts.push(`window.scrollTo({ top: ${scrollY}, left: ${scrollX}, behavior: 'instant' });`);
          }
          if (jsParts.length > 0 && !managed.view.webContents.isDestroyed()) {
            void managed.view.webContents.executeJavaScript(`(() => { ${jsParts.join(' ')} })()`).catch(() => {});
          }
        }

        const wasHidden = !managed.isVisible;
        const prevStatus = managed.status;
        managed.status = 'live';
        this.setViewVisible(managed, true);
        if (boundsChanged || zoomChanged || wasHidden) {
          managed.view.webContents.invalidate();
        }
        if (prevStatus !== 'live' && !this.win.isDestroyed()) {
          this.win.webContents.send('views:card-state', {
            objectId: managed.objectId,
            url: managed.view.webContents.getURL() || managed.lastUrl,
            title: managed.view.webContents.getTitle() || managed.lastTitle,
            faviconUrl: managed.faviconUrl,
            isLoading: managed.isLoading,
            canGoBack: managed.view.webContents.navigationHistory.canGoBack(),
            canGoForward: managed.view.webContents.navigationHistory.canGoForward(),
            status: 'live',
            snapshotDataUrl: managed.snapshotDataUrl
          } satisfies LiveCardRuntimeState);
        }
        liveIdsInOrder.push(card.id);
      } else {
        const managed = this.cardViews.get(card.id);
        if (managed) {
          // Capture fresh snapshot right before hiding if we were live
          if (managed.isVisible && Date.now() - managed.lastSnapshotAt > 250) {
            await this.refreshSnapshot(managed);
          }
          const nextStatus = decision.reason === 'lru_suspended' ? 'suspended' : 'snapshot';
          const prevStatus = managed.status;
          managed.status = nextStatus;
          this.setViewVisible(managed, false);
          if (prevStatus !== nextStatus && !this.win.isDestroyed()) {
            this.win.webContents.send('views:card-state', {
              objectId: managed.objectId,
              url: managed.lastUrl,
              title: managed.lastTitle,
              faviconUrl: managed.faviconUrl,
              isLoading: managed.isLoading,
              canGoBack: managed.view.webContents.navigationHistory.canGoBack(),
              canGoForward: managed.view.webContents.navigationHistory.canGoForward(),
              status: nextStatus,
              snapshotDataUrl: managed.snapshotDataUrl
            } satisfies LiveCardRuntimeState);
          }
        }
      }
    }

    // Maintain exact native view stacking order when live z-order changes
    const zOrderKey = liveIdsInOrder.join('|');
    if (zOrderKey !== this.lastZOrderKey) {
      this.lastZOrderKey = zOrderKey;
      for (const id of liveIdsInOrder) {
        const managed = this.cardViews.get(id);
        if (managed && managed.isAttached) {
          this.win.contentView.addChildView(managed.view);
        }
      }
    }
  }

  async syncTabView(payload: {
    workspaceId: string;
    tabId: string | null;
    viewportRect: Rect;
    visible: boolean;
  }): Promise<void> {
    if (this.win.isDestroyed()) return;
    if (payload.visible) {
      this.currentMode = 'tabs';
    }

    // Hide canvas cards when showing a traditional tab
    if (payload.visible) {
      for (const cv of this.cardViews.values()) {
        this.setViewVisible(cv, false);
      }
    }

    for (const [id, tv] of this.tabViews.entries()) {
      if (!payload.visible || id !== payload.tabId) {
        this.setViewVisible(tv, false);
      }
    }

    if (!payload.visible || !payload.tabId) return;

    const tab = this.repo.listTabs(payload.workspaceId).find((t) => t.id === payload.tabId);
    if (!tab) return;

    const managed = this.ensureTabView(tab);
    this.attachView(managed);
    if (Math.abs((managed.view.webContents.getZoomFactor() || 1) - 1) > 0.01) {
      managed.view.webContents.setZoomFactor(1);
    }
    if (payload.viewportRect.width > 40 && payload.viewportRect.height > 40) {
      managed.view.setBounds({
        x: Math.round(payload.viewportRect.x),
        y: Math.round(payload.viewportRect.y),
        width: Math.round(payload.viewportRect.width),
        height: Math.round(payload.viewportRect.height)
      });
    }
    const wasHidden = !managed.isVisible;
    this.setViewVisible(managed, true);
    if (wasHidden) {
      this.win.contentView.addChildView(managed.view);
    }
    if (!managed.view.webContents.isDestroyed()) {
      managed.view.webContents.invalidate();
    }
  }

  private ensureTabView(tab: BrowserTab): ManagedTabView {
    const existing = this.tabViews.get(tab.id);
    if (existing) return existing;

    const view = this.createSandboxedView(tab.workspaceId, tab.isPrivate, tab.id);
    const managed: ManagedTabView = {
      tabId: tab.id,
      workspaceId: tab.workspaceId,
      isPrivate: tab.isPrivate,
      view,
      isAttached: false,
      isVisible: false
    };

    const emitTab = () => {
      if (this.destroyed || this.win.isDestroyed()) return;
      const wc = view.webContents;
      const latest: BrowserTab = {
        ...tab,
        url: wc.getURL() || tab.url,
        title: wc.getTitle() || tab.title,
        isLoading: wc.isLoading(),
        canGoBack: wc.navigationHistory.canGoBack(),
        canGoForward: wc.navigationHistory.canGoForward()
      };
      if (!tab.isPrivate) {
        this.repo.saveTab(latest);
      }
      this.win.webContents.send('tabs:state', latest);
    };

    view.webContents.on('did-start-loading', emitTab);
    view.webContents.on('did-stop-loading', () => {
      if (this.destroyed || this.win.isDestroyed()) return;
      emitTab();
      if (!tab.isPrivate) {
        this.repo.addHistory({
          workspaceId: tab.workspaceId,
          title: view.webContents.getTitle() || tab.title,
          url: view.webContents.getURL() || tab.url,
          faviconUrl: tab.faviconUrl
        });
      }
    });
    view.webContents.on('page-title-updated', (_e, title) => {
      if (this.destroyed || this.win.isDestroyed()) return;
      tab.title = title;
      emitTab();
    });
    view.webContents.on('did-navigate', (_e, url) => {
      if (this.destroyed || this.win.isDestroyed()) return;
      tab.url = url;
      emitTab();
    });

    this.tabViews.set(tab.id, managed);
    if (isSafeNavigationUrl(tab.url)) {
      view.webContents.loadURL(tab.url).catch(() => {});
    }
    return managed;
  }

  closeTabView(tabId: string): void {
    const managed = this.tabViews.get(tabId);
    if (!managed) return;
    if (managed.isAttached && !this.win.isDestroyed()) {
      this.win.contentView.removeChildView(managed.view);
    }
    managed.view.webContents.close();
    this.tabViews.delete(tabId);
  }

  async navigateCard(objectId: string, rawInput: string): Promise<void> {
    const prefs = this.repo.getPreferences();
    const targetUrl = resolveAddressInput(rawInput, prefs.searchEngine);
    if (!isSafeNavigationUrl(targetUrl)) return;

    const managed = this.cardViews.get(objectId);
    if (managed) {
      await managed.view.webContents.loadURL(targetUrl).catch(() => {});
    } else {
      this.repo.updateObject(objectId, { url: targetUrl });
    }
  }

  async navigateTab(tabId: string, rawInput: string): Promise<void> {
    const prefs = this.repo.getPreferences();
    const targetUrl = resolveAddressInput(rawInput, prefs.searchEngine);
    if (!isSafeNavigationUrl(targetUrl)) return;

    const managed = this.tabViews.get(tabId);
    if (managed) {
      await managed.view.webContents.loadURL(targetUrl).catch(() => {});
    }
  }

  async cardAction(
    objectId: string,
    action: 'back' | 'forward' | 'reload' | 'stop' | 'print' | 'devtools'
  ): Promise<void> {
    const managed = this.cardViews.get(objectId);
    if (!managed) return;
    const wc = managed.view.webContents;
    switch (action) {
      case 'back':
        if (wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack();
        break;
      case 'forward':
        if (wc.navigationHistory.canGoForward()) wc.navigationHistory.goForward();
        break;
      case 'reload':
        wc.reload();
        break;
      case 'stop':
        wc.stop();
        break;
      case 'print':
        wc.print();
        break;
      case 'devtools':
        wc.openDevTools({ mode: 'detach' });
        break;
    }
  }

  async tabAction(
    tabId: string,
    action: 'back' | 'forward' | 'reload' | 'stop'
  ): Promise<void> {
    const managed = this.tabViews.get(tabId);
    if (!managed) return;
    const wc = managed.view.webContents;
    if (action === 'back' && wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack();
    if (action === 'forward' && wc.navigationHistory.canGoForward()) wc.navigationHistory.goForward();
    if (action === 'reload') wc.reload();
    if (action === 'stop') wc.stop();
  }

  async captureCardScreenshot(objectId: string): Promise<ScreenshotEntry | null> {
    const managed = this.cardViews.get(objectId);
    if (!managed) return null;
    const img = await managed.view.webContents.capturePage();
    if (img.isEmpty()) return null;
    const dataUrl = img.toDataURL();
    managed.snapshotDataUrl = dataUrl;
    managed.lastSnapshotAt = Date.now();
    if (!this.win.isDestroyed()) {
      this.win.webContents.send('views:card-state', {
        objectId,
        url: managed.view.webContents.getURL() || managed.lastUrl,
        title: managed.view.webContents.getTitle() || managed.lastTitle,
        faviconUrl: managed.faviconUrl,
        isLoading: managed.isLoading,
        canGoBack: managed.view.webContents.navigationHistory.canGoBack(),
        canGoForward: managed.view.webContents.navigationHistory.canGoForward(),
        status: managed.status,
        snapshotDataUrl: dataUrl
      } satisfies LiveCardRuntimeState);
    }
    return this.repo.addScreenshot({
      workspaceId: managed.workspaceId,
      objectId,
      url: managed.view.webContents.getURL() || managed.lastUrl,
      title: managed.view.webContents.getTitle() || managed.lastTitle,
      dataUrl
    });
  }

  async toggleFullPageView(objectId: string): Promise<CanvasObject | null> {
    const card = this.repo.getObject(objectId);
    if (!card || card.type !== 'website') return null;

    const maxSaneNormalH = Math.max(520, Math.min(860, Math.round((this.lastViewportRect.height || 760) - 48)));

    if (card.data.fullPageView) {
      const prevH = card.data.prevHeightBeforeFullPage ?? maxSaneNormalH;
      const restoredHeight = Math.max(360, prevH > 1200 ? maxSaneNormalH : prevH);
      const managed = this.cardViews.get(objectId);
      if (managed && !managed.view.webContents.isDestroyed()) {
        managed.lastFullPageOverflow = false;
        managed.lastScrollOffsetX = 0;
        managed.lastScrollOffsetY = 0;
        managed.lastLockedWidthPx = 0;
        void managed.view.webContents
          .executeJavaScript(
            `(() => { document.documentElement.dataset.ovFullPage = ''; document.documentElement.style.overflow = ''; document.documentElement.style.overflowY = ''; document.documentElement.style.width = ''; document.documentElement.style.minWidth = ''; document.documentElement.style.zoom = ''; window.scrollTo(0, 0); })()`
          )
          .catch(() => {});
      }
      return this.repo.updateObject(objectId, {
        height: restoredHeight,
        isMinimized: false,
        data: {
          ...card.data,
          fullPageView: false
        }
      });
    }

    const managed = this.ensureCardView(card);
    const wc = managed.view.webContents;
    const metrics = (await wc
      .executeJavaScript(
        `(() => {
          document.documentElement.style.zoom = '';
          window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
          const de = document.documentElement;
          const b = document.body;
          const scrollHeight = Math.max(
            de ? de.scrollHeight : 0,
            b ? b.scrollHeight : 0,
            de ? de.offsetHeight : 0,
            b ? b.offsetHeight : 0
          );
          if (de) {
            de.dataset.ovFullPage = '1';
            de.style.overflow = 'hidden';
          }
          return { scrollHeight };
        })()`
      )
      .catch(() => ({ scrollHeight: card.height }))) as { scrollHeight: number };

    managed.lastFullPageOverflow = true;
    managed.lastScrollOffsetY = 0;

    const rawHeight = Math.ceil(metrics?.scrollHeight || card.height);
    const expandedHeight = Math.max(
      card.height,
      Math.min(12000, rawHeight + CARD_HEADER_HEIGHT + CARD_FRAME_INSET + 8)
    );

    const safePrevHeight = card.height > 1200 ? maxSaneNormalH : card.height;

    return this.repo.updateObject(objectId, {
      height: expandedHeight,
      isMinimized: false,
      data: {
        ...card.data,
        fullPageView: true,
        prevHeightBeforeFullPage: safePrevHeight
      }
    });
  }

  async setCardViewport(
    objectId: string,
    preset: ViewportPreset,
    emulateDevice: boolean
  ): Promise<void> {
    const patch: Partial<CanvasObject> & { data?: Record<string, unknown> } = {
      viewportPreset: preset,
      data: { deviceEmulation: emulateDevice }
    };
    if (preset !== 'custom') {
      const dims = VIEWPORT_PRESETS[preset];
      patch.width = Math.min(1440, dims.width);
      patch.height = Math.min(920, dims.height);
    }
    this.repo.updateObject(objectId, patch);

    const managed = this.cardViews.get(objectId);
    if (!managed) return;
    if (emulateDevice && preset !== 'custom') {
      const dims = VIEWPORT_PRESETS[preset];
      managed.view.webContents.enableDeviceEmulation({
        screenPosition: dims.mobileEmulation ? 'mobile' : 'desktop',
        screenSize: { width: dims.width, height: dims.height },
        viewPosition: { x: 0, y: 0 },
        deviceScaleFactor: dims.mobileEmulation ? 2 : 1,
        viewSize: { width: dims.width, height: dims.height },
        scale: 1
      });
    } else {
      managed.view.webContents.disableDeviceEmulation();
    }
  }

  findInCard(objectId: string, text: string, forward = true): void {
    const managed = this.cardViews.get(objectId);
    if (!managed) return;
    if (!text) {
      managed.view.webContents.stopFindInPage('clearSelection');
    } else {
      managed.view.webContents.findInPage(text, { forward });
    }
  }

  async syncCompareScroll(sourceId: string, ratioY: number): Promise<void> {
    for (const [id, managed] of this.cardViews.entries()) {
      if (id === sourceId || !managed.isVisible) continue;
      await managed.view.webContents
        .executeJavaScript(
          `window.scrollTo({ top: Math.max(0, (document.documentElement.scrollHeight - window.innerHeight) * ${Number(ratioY)}), behavior: 'instant' });`
        )
        .catch(() => {});
    }
  }

  async getPageTextContent(objectId: string): Promise<{ title: string; url: string; text: string }> {
    const managed = this.cardViews.get(objectId);
    if (!managed) {
      return { title: '', url: '', text: '' };
    }
    const text = await managed.view.webContents
      .executeJavaScript(`(document.body?.innerText || '').slice(0, 20000)`)
      .catch(() => '');
    return {
      title: managed.view.webContents.getTitle() || managed.lastTitle,
      url: managed.view.webContents.getURL() || managed.lastUrl,
      text: String(text || '')
    };
  }

  async detectPageData(objectId: string): Promise<{
    tables: Array<{ selector: string; headers: string[]; rowCount: number; sample: string[][] }>;
    repeatedLists: Array<{ selector: string; itemCount: number; preview: string[] }>;
    metadata: { title: string; description: string; links: number; images: number };
    pagination: { nextSelector: string | null; patternHint: string | null };
  }> {
    const managed = this.cardViews.get(objectId);
    if (!managed) {
      return {
        tables: [],
        repeatedLists: [],
        metadata: { title: '', description: '', links: 0, images: 0 },
        pagination: { nextSelector: null, patternHint: null }
      };
    }

    return managed.view.webContents.executeJavaScript(`(() => {
      const tables = Array.from(document.querySelectorAll('table')).slice(0, 8).map((tbl, idx) => {
        const headers = Array.from(tbl.querySelectorAll('thead th, tr:first-child th')).map(th => th.textContent.trim());
        const rows = Array.from(tbl.querySelectorAll('tbody tr, tr')).slice(0, 50).map(tr =>
          Array.from(tr.querySelectorAll('td, th')).map(cell => cell.textContent.trim())
        ).filter(r => r.length > 0);
        return {
          selector: tbl.id ? '#' + CSS.escape(tbl.id) : 'table:nth-of-type(' + (idx + 1) + ')',
          headers: headers.length ? headers : (rows[0] || []).map((_, i) => 'Column ' + (i + 1)),
          rowCount: rows.length,
          sample: rows.slice(0, 5)
        };
      });

      const listCandidates = Array.from(document.querySelectorAll('ul, ol, [role="list"], .products, .results, article'));
      const repeatedLists = [];
      for (const el of listCandidates.slice(0, 25)) {
        if (el.children.length >= 3) {
          const preview = Array.from(el.children).slice(0, 4).map(c => (c.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 120)).filter(Boolean);
          if (preview.length >= 2) {
            const cls = typeof el.className === 'string' && el.className.trim()
              ? '.' + el.className.trim().split(/\\s+/).slice(0, 2).map(c => CSS.escape(c)).join('.')
              : el.tagName.toLowerCase();
            repeatedLists.push({ selector: el.id ? '#' + CSS.escape(el.id) : cls, itemCount: el.children.length, preview });
          }
        }
        if (repeatedLists.length >= 8) break;
      }

      const nextLink = document.querySelector('a[rel="next"], button[aria-label*="Next" i], a[aria-label*="Next" i], .pagination .next a, a.next');
      const nextSelector = nextLink ? (nextLink.id ? '#' + CSS.escape(nextLink.id) : 'a[rel="next"], .pagination .next a, a.next') : null;
      const metaDesc = document.querySelector('meta[name="description"]')?.getAttribute('content') || '';

      return {
        tables,
        repeatedLists,
        metadata: {
          title: document.title || '',
          description: metaDesc,
          links: document.querySelectorAll('a').length,
          images: document.querySelectorAll('img').length
        },
        pagination: {
          nextSelector,
          patternHint: location.search.includes('page=') ? 'query:page' : null
        }
      };
    })()`);
  }

  async extractBySelector(
    objectId: string,
    selector: string,
    fields: Array<{ name: string; subSelector: string }>
  ): Promise<{ sourceUrl: string; columns: string[]; records: Array<Record<string, string>> }> {
    const managed = this.cardViews.get(objectId);
    if (!managed) return { sourceUrl: '', columns: [], records: [] };

    const records = await managed.view.webContents.executeJavaScript(`((sel, fieldDefs) => {
      const nodes = Array.from(document.querySelectorAll(sel));
      if (!nodes.length) return [];
      const rows = [];
      for (const node of nodes.slice(0, 500)) {
        if (node.tagName === 'TABLE') {
          const headers = Array.from(node.querySelectorAll('thead th')).map(h => h.textContent.trim());
          const trs = Array.from(node.querySelectorAll('tbody tr, tr'));
          for (const tr of trs) {
            const cells = Array.from(tr.querySelectorAll('td')).map(td => td.textContent.trim());
            if (!cells.length) continue;
            const row = {};
            cells.forEach((val, idx) => {
              const key = headers[idx] || ('col_' + (idx + 1));
              row[key] = val;
            });
            rows.push(row);
          }
          continue;
        }
        const row = {};
        if (!fieldDefs || !fieldDefs.length) {
          row['text'] = (node.textContent || '').trim().replace(/\\s+/g, ' ');
          const href = node.querySelector('a')?.getAttribute('href') || node.getAttribute?.('href');
          if (href) row['link'] = href;
        } else {
          for (const f of fieldDefs) {
            const target = f.subSelector ? node.querySelector(f.subSelector) : node;
            row[f.name] = target ? (target.textContent || '').trim().replace(/\\s+/g, ' ') : '';
          }
        }
        rows.push(row);
      }
      return rows;
    })(${JSON.stringify(selector)}, ${JSON.stringify(fields)})`);

    const typedRecords = Array.isArray(records) ? (records as Array<Record<string, string>>) : [];
    const colSet = new Set<string>();
    for (const r of typedRecords) {
      for (const k of Object.keys(r)) colSet.add(k);
    }

    return {
      sourceUrl: managed.view.webContents.getURL() || managed.lastUrl,
      columns: Array.from(colSet),
      records: typedRecords
    };
  }

  async extractWithPagination(
    objectId: string,
    selector: string,
    fields: Array<{ name: string; subSelector: string }>,
    maxPages = 1
  ): Promise<{ sourceUrl: string; columns: string[]; records: Array<Record<string, string>> }> {
    const pageLimit = Math.min(10, Math.max(1, maxPages));
    const allRecords: Array<Record<string, string>> = [];
    const colSet = new Set<string>();
    let sourceUrl = '';

    for (let page = 0; page < pageLimit; page++) {
      const res = await this.extractBySelector(objectId, selector, fields);
      if (!sourceUrl) sourceUrl = res.sourceUrl;
      for (const c of res.columns) colSet.add(c);
      allRecords.push(...res.records);

      if (page + 1 >= pageLimit) break;
      const clicked = await this.runCardScript(
        objectId,
        `(() => {
          const next = document.querySelector('a[rel="next"], button[aria-label*="Next" i], a[aria-label*="Next" i], .pagination .next a, a.next');
          if (!next) return false;
          next.click();
          return true;
        })()`
      );
      if (!clicked) break;
      await new Promise((r) => setTimeout(r, 1200));
    }

    return { sourceUrl, columns: Array.from(colSet), records: allRecords };
  }

  async toggleFindData(objectId: string, enabled: boolean): Promise<void> {
    const managed = this.cardViews.get(objectId);
    if (!managed) return;
    if (!enabled) {
      await managed.view.webContents
        .executeJavaScript(`window.__ovFindDataCleanup?.();`)
        .catch(() => {});
      return;
    }

    await managed.view.webContents
      .executeJavaScript(`(() => {
        window.__ovFindDataCleanup?.();
        const box = document.createElement('div');
        box.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483647;border:2px solid #2563eb;background:rgba(37,99,235,0.12);border-radius:4px;transition:all 60ms ease;';
        document.documentElement.appendChild(box);
        const onMove = (e) => {
          const el = document.elementFromPoint(e.clientX, e.clientY);
          if (!el || el === box) return;
          const r = el.getBoundingClientRect();
          box.style.left = r.left + 'px';
          box.style.top = r.top + 'px';
          box.style.width = r.width + 'px';
          box.style.height = r.height + 'px';
        };
        const onClick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          const el = e.target;
          if (!el) return;
          const cls = typeof el.className === 'string' && el.className.trim()
            ? '.' + el.className.trim().split(/\\s+/).slice(0, 2).map(c => CSS.escape(c)).join('.')
            : el.tagName.toLowerCase();
          const selector = el.id ? '#' + CSS.escape(el.id) : cls;
          window.__ovWebBridge?.notifyFindDataPick({
            selector,
            tagName: el.tagName.toLowerCase(),
            sampleText: (el.textContent || '').trim().slice(0, 140)
          });
        };
        document.addEventListener('mousemove', onMove, true);
        document.addEventListener('click', onClick, true);
        window.__ovFindDataCleanup = () => {
          document.removeEventListener('mousemove', onMove, true);
          document.removeEventListener('click', onClick, true);
          box.remove();
        };
      })()`)
      .catch(() => {});
  }

  async runCardScript(objectId: string, script: string): Promise<unknown> {
    const managed = this.cardViews.get(objectId);
    if (!managed) return null;
    return managed.view.webContents.executeJavaScript(script);
  }

  async clickInCard(
    objectId: string,
    target: { selector?: string; textMatch?: string; x?: number; y?: number }
  ): Promise<{ clicked: boolean; label: string; url: string }> {
    const managed = this.cardViews.get(objectId);
    if (!managed) return { clicked: false, label: 'Card not found', url: '' };
    const wc = managed.view.webContents;

    let clickX = target.x;
    let clickY = target.y;
    let label = target.selector || target.textMatch || `(${clickX}, ${clickY})`;

    if (clickX === undefined || clickY === undefined) {
      const located = (await wc
        .executeJavaScript(
          `((sel, txt) => {
            const isVisible = (el) => {
              const r = el.getBoundingClientRect();
              const st = getComputedStyle(el);
              return r.width > 2 && r.height > 2 && st.visibility !== 'hidden' && st.display !== 'none';
            };
            let el = null;
            if (sel) {
              const all = Array.from(document.querySelectorAll(sel));
              el = all.find(isVisible) || all[0] || null;
            }
            if (!el && txt) {
              const lower = txt.toLowerCase();
              const candidates = Array.from(document.querySelectorAll('a, button, [role="button"], input[type="submit"], [tabindex]'));
              el = candidates.find(c => isVisible(c) && (c.textContent || c.getAttribute('aria-label') || '').toLowerCase().includes(lower)) || null;
            }
            if (!el) return null;
            el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
            const r = el.getBoundingClientRect();
            return {
              x: Math.round(r.left + r.width / 2),
              y: Math.round(r.top + r.height / 2),
              label: ((el.textContent || el.getAttribute('aria-label') || el.tagName) + '').trim().slice(0, 80)
            };
          })(${JSON.stringify(target.selector || '')}, ${JSON.stringify(target.textMatch || '')})`
        )
        .catch(() => null)) as { x: number; y: number; label: string } | null;

      if (!located) {
        return { clicked: false, label: `Not found: ${label}`, url: wc.getURL() || managed.lastUrl };
      }
      clickX = located.x;
      clickY = located.y;
      label = located.label || label;
    }

    const zoom = wc.getZoomFactor() || 1;
    const bounds = managed.view.getBounds();
    const viewX = Math.max(2, Math.min(Math.max(4, bounds.width - 2), Math.round(clickX * zoom)));
    const viewY = Math.max(2, Math.min(Math.max(4, bounds.height - 2), Math.round(clickY * zoom)));

    wc.focus();
    wc.sendInputEvent({ type: 'mouseMove', x: viewX, y: viewY });
    await new Promise((r) => setTimeout(r, 35));
    wc.sendInputEvent({ type: 'mouseDown', x: viewX, y: viewY, button: 'left', clickCount: 1 });
    wc.sendInputEvent({ type: 'mouseUp', x: viewX, y: viewY, button: 'left', clickCount: 1 });

    return { clicked: true, label, url: wc.getURL() || managed.lastUrl };
  }

  async runConsecutiveClicks(
    objectId: string,
    steps: Array<{ selector?: string; textMatch?: string; x?: number; y?: number; delayMs?: number }>
  ): Promise<Array<{ step: number; clicked: boolean; label: string; url: string }>> {
    const results: Array<{ step: number; clicked: boolean; label: string; url: string }> = [];
    const managed = this.cardViews.get(objectId);
    if (!managed) return results;

    for (let i = 0; i < steps.length; i++) {
      const s = steps[i];
      const res = await this.clickInCard(objectId, s);
      const waitMs = Math.min(8000, Math.max(400, s.delayMs ?? 1800));
      await new Promise((r) => setTimeout(r, waitMs));
      results.push({
        step: i + 1,
        clicked: res.clicked,
        label: res.label,
        url: managed.view.webContents.getURL() || res.url
      });
    }
    return results;
  }

  async clearWorkspaceSiteData(workspaceId: string): Promise<void> {
    const sess = this.getSessionForWorkspace(workspaceId, false);
    await sess.clearStorageData();
    await sess.clearCache();
  }

  async importCookiesIntoWorkspace(
    workspaceId: string,
    cookies: ParsedCookieImport[]
  ): Promise<{ imported: number; failed: number }> {
    const sess = this.getSessionForWorkspace(workspaceId, false);
    let imported = 0;
    let failed = 0;
    for (const c of cookies) {
      try {
        await sess.cookies.set(toElectronCookieDetails(c));
        imported += 1;
      } catch {
        failed += 1;
      }
    }
    return { imported, failed };
  }

  async listSessionCookieSummary(
    workspaceId: string
  ): Promise<Array<{ name: string; domain: string; path: string; secure: boolean; httpOnly: boolean }>> {
    const sess = this.getSessionForWorkspace(workspaceId, false);
    const all = await sess.cookies.get({});
    return all.map((c) => ({
      name: c.name,
      domain: c.domain ?? '',
      path: c.path ?? '/',
      secure: Boolean(c.secure),
      httpOnly: Boolean(c.httpOnly)
    }));
  }

  async syncCookiesBetweenWorkspaces(
    sourceWorkspaceId: string,
    targetWorkspaceId: string
  ): Promise<{ synced: number }> {
    const sourceSess = this.getSessionForWorkspace(sourceWorkspaceId, false);
    const targetSess = this.getSessionForWorkspace(targetWorkspaceId, false);
    const cookies = await sourceSess.cookies.get({});
    let synced = 0;
    for (const c of cookies) {
      if (!c.domain) continue;
      const cleanDomain = c.domain.replace(/^\.+/, '');
      const url = `${c.secure ? 'https' : 'http'}://${cleanDomain}${c.path || '/'}`;
      try {
        await targetSess.cookies.set({
          url,
          name: c.name,
          value: c.value,
          domain: c.domain,
          path: c.path || '/',
          secure: Boolean(c.secure),
          httpOnly: Boolean(c.httpOnly),
          ...(c.expirationDate ? { expirationDate: c.expirationDate } : {})
        });
        synced += 1;
      } catch {
        // Ignore expired/invalid host cookie pairs
      }
    }
    return { synced };
  }

  async fillSavedLogin(objectId: string, loginId: string): Promise<{ filled: boolean; reason?: string }> {
    const managed = this.cardViews.get(objectId);
    if (!managed) return { filled: false, reason: 'Card view is not active' };
    const login = this.repo.getEncryptedLogin(loginId);
    if (!login) return { filled: false, reason: 'Saved login not found' };

    const currentOrigin = getOriginSafe(managed.view.webContents.getURL() || managed.lastUrl);
    if (currentOrigin !== login.origin) {
      return {
        filled: false,
        reason: `Origin mismatch: page is ${currentOrigin}, credential belongs to ${login.origin}`
      };
    }

    const password = decryptSecret(login.encryptedPassword);
    const filled = await managed.view.webContents.executeJavaScript(`((user, pass) => {
      const setVal = (el, val) => {
        if (!el) return false;
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
        if (setter) setter.call(el, val);
        else el.value = val;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      };
      const passInput = document.querySelector('input[type="password"]');
      const userInput = document.querySelector('input[type="email"], input[name*="user" i], input[name*="email" i], input[name*="login" i], input[type="text"]');
      let ok = false;
      if (userInput) ok = setVal(userInput, user) || ok;
      if (passInput) ok = setVal(passInput, pass) || ok;
      return ok;
    })(${JSON.stringify(login.username)}, ${JSON.stringify(password)})`);

    return { filled: Boolean(filled) };
  }

  getResourceMetrics(): {
    activeLiveViews: number;
    suspendedViews: number;
    totalMemoryMb: number;
    views: Array<{ objectId: string; title: string; status: string }>;
  } {
    let activeLiveViews = 0;
    let suspendedViews = 0;
    const views: Array<{ objectId: string; title: string; status: string }> = [];
    for (const m of this.cardViews.values()) {
      if (m.isVisible) activeLiveViews += 1;
      else suspendedViews += 1;
      views.push({ objectId: m.objectId, title: m.lastTitle, status: m.status });
    }
    const mem = process.memoryUsage();
    return {
      activeLiveViews,
      suspendedViews,
      totalMemoryMb: Math.round(mem.rss / (1024 * 1024)),
      views
    };
  }

  destroyAll(): void {
    this.destroyed = true;
    for (const m of this.cardViews.values()) {
      try {
        m.view.webContents.removeAllListeners();
        m.view.webContents.close();
      } catch {
        // ignore
      }
    }
    for (const t of this.tabViews.values()) {
      try {
        t.view.webContents.removeAllListeners();
        t.view.webContents.close();
      } catch {
        // ignore
      }
    }
    this.cardViews.clear();
    this.tabViews.clear();
  }
}
