import React, { useEffect } from 'react';
import { ThemeProvider } from '@renderer/themes/ThemeProvider';
import { useAppStore } from '@renderer/store/useAppStore';
import { TopBar } from '@renderer/components/layout/TopBar';
import { LeftSidebar } from '@renderer/components/layout/LeftSidebar';
import { ContextualInspector } from '@renderer/components/layout/ContextualInspector';
import { SpatialCanvas } from '@renderer/components/canvas/SpatialCanvas';
import { TabStripView } from '@renderer/components/browser/TabStripView';
import { CompareView } from '@renderer/components/panels/CompareView';
import { ScraperView } from '@renderer/components/panels/ScraperView';
import { AutomationView } from '@renderer/components/panels/AutomationView';
import { AIDrawer } from '@renderer/components/panels/AIDrawer';
import { SecondaryViews } from '@renderer/components/panels/SecondaryViews';
import { CommandPalette } from '@renderer/components/overlays/CommandPalette';
import { ShortcutsModal } from '@renderer/components/overlays/ShortcutsModal';
import { OnboardingModal } from '@renderer/components/overlays/OnboardingModal';
import { matchShortcutFromInput, type ShortcutActionId } from '@shared/shortcuts';

export const App: React.FC = () => {
  const {
    initialized,
    preferences,
    workspaces,
    activeWorkspaceId,
    viewMode,
    sidebarSection,
    bootstrap,
    bringToFront,
    setSelectedObjectIds,
    updateCardRuntime,
    receiveChildCard,
    receiveChildTabs,
    updateTabRuntime,
    pushDownload,
    pushAutomationLog,
    setHoverPreviewUrl
  } = useAppStore();

  useEffect(() => {
    void bootstrap();
    const unsubCard = window.openvelocity.onCardStateUpdate(updateCardRuntime);
    const unsubFocus = window.openvelocity.onCardFocused((objectId) => {
      setSelectedObjectIds([objectId]);
      void bringToFront(objectId);
    });
    const unsubChildCard = window.openvelocity.onOpenedChildCard(receiveChildCard);
    const unsubTab = window.openvelocity.onTabStateUpdate(updateTabRuntime);
    const unsubChildTab = window.openvelocity.onOpenedChildTab(receiveChildTabs);
    const unsubDl = window.openvelocity.onDownloadUpdate(pushDownload);
    const unsubLog = window.openvelocity.onAutomationLog(pushAutomationLog);
    const unsubHover = window.openvelocity.onHoverUrlUpdate((payload) => {
      setHoverPreviewUrl(payload.url || '');
    });
    const unsubWheel = window.openvelocity.onCanvasWheel(({ deltaX, deltaY, ctrlKey }) => {
      const s = useAppStore.getState();
      if (s.viewMode !== 'canvas') return;
      if (ctrlKey) {
        s.zoomCanvasBy(deltaY < 0 ? 1.08 : 0.92);
      } else {
        s.setCamera({
          ...s.camera,
          x: s.camera.x - deltaX,
          y: s.camera.y - deltaY
        });
      }
    });

    const runShortcutAction = (actionId: ShortcutActionId) => {
      const s = useAppStore.getState();
      const activeTab = s.tabs.find((t) => t.active) ?? s.tabs[0];
      const selectedCard = s.objects.find(
        (o) => s.selectedObjectIds.includes(o.id) && o.type === 'website'
      );

      switch (actionId) {
        case 'focus-address-bar': {
          const omnibox = document.querySelector<HTMLInputElement>('[data-testid="omnibox-input"]');
          omnibox?.focus();
          omnibox?.select();
          break;
        }
        case 'toggle-command-palette':
          s.setCommandPaletteOpen(!s.commandPaletteOpen);
          break;
        case 'toggle-shortcuts-help':
          s.setShortcutsModalOpen(!s.shortcutsModalOpen);
          break;
        case 'new-website-or-tab':
          if (s.viewMode === 'tabs') {
            void s.createTab('openvelocity://newtab', false);
          } else {
            s.setViewMode('canvas');
            s.setSidebarSection('canvas');
            s.setAddWebsiteOpen(true);
          }
          break;
        case 'new-private-tab':
          s.setSidebarSection('canvas');
          s.setViewMode('tabs');
          void s.createTab('openvelocity://newtab', true);
          break;
        case 'close-active-card-or-tab':
          if (s.viewMode === 'tabs' && activeTab) {
            void s.closeTab(activeTab.id);
          } else if (s.viewMode === 'canvas' && s.selectedObjectIds.length > 0) {
            void s.deleteSelectedObjects();
          }
          break;
        case 'reopen-closed-window':
          if (s.viewMode === 'tabs') {
            void s.reopenClosedTab();
          } else {
            void s.reopenLastClosedWindow();
          }
          break;
        case 'duplicate-selected-card':
          if (s.viewMode === 'canvas' && s.selectedObjectIds.length > 0) {
            void s.duplicateObject(s.selectedObjectIds[0]);
          }
          break;
        case 'reload-active':
          if (s.viewMode === 'tabs' && activeTab) {
            void window.openvelocity.tabAction(activeTab.id, 'reload');
          } else if (selectedCard) {
            void window.openvelocity.cardAction(selectedCard.id, 'reload');
          }
          break;
        case 'nav-back':
          if (s.viewMode === 'tabs' && activeTab) {
            void window.openvelocity.tabAction(activeTab.id, 'back');
          } else if (selectedCard) {
            void window.openvelocity.cardAction(selectedCard.id, 'back');
          }
          break;
        case 'nav-forward':
          if (s.viewMode === 'tabs' && activeTab) {
            void window.openvelocity.tabAction(activeTab.id, 'forward');
          } else if (selectedCard) {
            void window.openvelocity.cardAction(selectedCard.id, 'forward');
          }
          break;
        case 'bookmark-active': {
          const target =
            s.viewMode === 'tabs' && activeTab
              ? { title: activeTab.title, url: activeTab.url, faviconUrl: activeTab.faviconUrl }
              : selectedCard
                ? {
                    title: s.cardRuntime[selectedCard.id]?.title || selectedCard.title,
                    url: s.cardRuntime[selectedCard.id]?.url || selectedCard.url || '',
                    faviconUrl: selectedCard.faviconUrl
                  }
                : null;
          if (target && target.url && !target.url.startsWith('openvelocity://')) {
            const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
            void window.openvelocity
              .addBookmark({
                workspaceId: s.activeWorkspaceId,
                title: target.title || target.url,
                url: target.url,
                faviconUrl: target.faviconUrl,
                folder: ws?.name || 'General',
                tags: []
              })
              .then(() => s.refreshLibraryData());
          }
          break;
        }
        case 'toggle-view-mode':
          s.setSidebarSection('canvas');
          s.setViewMode(s.viewMode === 'canvas' ? 'tabs' : 'canvas');
          break;
        case 'cycle-next':
        case 'cycle-prev': {
          const delta = actionId === 'cycle-next' ? 1 : -1;
          if (s.viewMode === 'tabs' && s.tabs.length > 1) {
            const idx = Math.max(0, s.tabs.findIndex((t) => t.active));
            const next = s.tabs[(idx + delta + s.tabs.length) % s.tabs.length];
            if (next) void s.activateTab(next.id);
          } else if (s.viewMode === 'canvas') {
            const cards = s.objects.filter((o) => o.type === 'website');
            if (cards.length > 0) {
              const curIdx = cards.findIndex((c) => s.selectedObjectIds.includes(c.id));
              const nextIdx =
                curIdx === -1 ? 0 : (curIdx + delta + cards.length) % cards.length;
              const nextCard = cards[nextIdx];
              s.setSelectedObjectIds([nextCard.id]);
              s.centerOnObject(nextCard.id);
              void s.bringToFront(nextCard.id);
            }
          }
          break;
        }
        case 'canvas-zoom-in':
          if (s.viewMode === 'canvas') s.zoomCanvasBy(1.15);
          break;
        case 'canvas-zoom-out':
          if (s.viewMode === 'canvas') s.zoomCanvasBy(0.85);
          break;
        case 'canvas-zoom-reset':
          if (s.viewMode === 'canvas') s.resetCanvasZoom();
          break;
        case 'canvas-fit':
          if (s.viewMode === 'canvas') s.fitCanvasObjects();
          break;
        case 'canvas-undo':
          if (s.viewMode === 'canvas') void s.undo();
          break;
        case 'canvas-redo':
          if (s.viewMode === 'canvas') void s.redo();
          break;
        case 'canvas-select-all':
          if (s.viewMode === 'canvas' && s.objects.length > 0) {
            s.setSelectedObjectIds(s.objects.map((o) => o.id));
          }
          break;
        case 'canvas-copy':
          if (s.viewMode === 'canvas' && s.selectedObjectIds.length > 0) {
            void s.copySelectedObjects();
          }
          break;
        case 'canvas-cut':
          if (s.viewMode === 'canvas' && s.selectedObjectIds.length > 0) {
            void s.cutSelectedObjects();
          }
          break;
        case 'canvas-paste':
          if (s.viewMode === 'canvas') {
            void s.pasteClipboardToCanvas();
          }
          break;
        case 'canvas-add-sticky':
          s.setSidebarSection('canvas');
          s.setViewMode('canvas');
          void s.createCanvasNote('sticky');
          break;
        case 'canvas-add-group':
          s.setSidebarSection('canvas');
          s.setViewMode('canvas');
          void s.createCanvasNote('group');
          break;
        case 'canvas-toggle-minimap':
          s.toggleMinimap();
          break;
        case 'toggle-sidebar':
          s.toggleSidebar();
          break;
        case 'toggle-inspector':
          s.toggleInspector();
          break;
        case 'toggle-zen-mode':
          s.toggleZenCanvasMode();
          break;
        case 'toggle-ai-assistant':
          s.setAIDrawerOpen(!s.aiDrawerOpen);
          break;
        case 'open-bookmarks':
          s.setSidebarSection('bookmarks');
          break;
        case 'open-history':
          s.setSidebarSection('history');
          break;
        case 'open-downloads':
          s.setSidebarSection('downloads');
          break;
        case 'open-settings':
          s.setSidebarSection('settings');
          break;
        case 'toggle-fullscreen':
          void window.openvelocity.windowControl('fullscreen');
          break;
        case 'escape':
          if (s.shortcutsModalOpen) s.setShortcutsModalOpen(false);
          else if (s.commandPaletteOpen) s.setCommandPaletteOpen(false);
          else if (s.addWebsiteOpen) s.setAddWebsiteOpen(false);
          else if (s.themePickerOpen) s.setThemePickerOpen(false);
          else if (s.aiDrawerOpen) s.setAIDrawerOpen(false);
          else if (s.connectingFromId) s.setConnectingFromId(null);
          else if (s.selectedObjectIds.length || s.selectedConnectionId) {
            s.setSelectedObjectIds([]);
            s.setSelectedConnectionId(null);
          }
          break;
      }
    };

    const unsubShortcut = window.openvelocity.onShortcut((rawId) => {
      runShortcutAction(rawId as ShortcutActionId);
    });

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      const isEditableTarget =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        Boolean(target?.isContentEditable);

      const hasTextSelection = Boolean(window.getSelection()?.toString());

      const actionId = matchShortcutFromInput(
        {
          key: e.key,
          code: e.code,
          control: e.ctrlKey,
          meta: e.metaKey,
          shift: e.shiftKey,
          alt: e.altKey
        },
        { isEditableTarget, fromWebView: false, hasTextSelection }
      );
      if (!actionId) return;
      e.preventDefault();
      runShortcutAction(actionId);
    };
    const onBeforeUnload = () => {
      const s = useAppStore.getState();
      if (s.activeWorkspaceId) {
        void window.openvelocity.updateWorkspace({
          id: s.activeWorkspaceId,
          cameraX: s.camera.x,
          cameraY: s.camera.y,
          cameraZoom: s.camera.zoom
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('beforeunload', onBeforeUnload);

    const onDocumentCopy = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable) return;
      if (window.getSelection()?.toString()) return;
      const s = useAppStore.getState();
      if (s.viewMode === 'canvas' && s.selectedObjectIds.length > 0) {
        e.preventDefault();
        void s.copySelectedObjects();
      }
    };
    const onDocumentCut = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable) return;
      if (window.getSelection()?.toString()) return;
      const s = useAppStore.getState();
      if (s.viewMode === 'canvas' && s.selectedObjectIds.length > 0) {
        e.preventDefault();
        void s.cutSelectedObjects();
      }
    };
    const onDocumentPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable) return;
      const s = useAppStore.getState();
      if (s.viewMode === 'canvas') {
        e.preventDefault();
        void s.pasteClipboardToCanvas();
      }
    };
    document.addEventListener('copy', onDocumentCopy);
    document.addEventListener('cut', onDocumentCut);
    document.addEventListener('paste', onDocumentPaste);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('copy', onDocumentCopy);
      document.removeEventListener('cut', onDocumentCut);
      document.removeEventListener('paste', onDocumentPaste);
      unsubShortcut();
      unsubCard();
      unsubFocus();
      unsubChildCard();
      unsubTab();
      unsubChildTab();
      unsubDl();
      unsubLog();
      unsubHover();
      unsubWheel();
    };
  }, [
    bootstrap,
    bringToFront,
    setSelectedObjectIds,
    updateCardRuntime,
    receiveChildCard,
    receiveChildTabs,
    updateTabRuntime,
    pushDownload,
    pushAutomationLog,
    setHoverPreviewUrl
  ]);

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId);

  const isPrimaryCanvasOrTabs =
    sidebarSection === 'canvas' && (viewMode === 'canvas' || viewMode === 'tabs');

  const renderMainSurface = () => {
    if (viewMode === 'tabs' && sidebarSection === 'canvas') {
      return <TabStripView />;
    }
    if (sidebarSection === 'compare' || viewMode === 'compare') {
      return <CompareView />;
    }
    if (sidebarSection === 'scraper' || viewMode === 'scraper') {
      return <ScraperView />;
    }
    if (sidebarSection === 'automations' || viewMode === 'automation') {
      return <AutomationView />;
    }
    if (sidebarSection === 'canvas' || isPrimaryCanvasOrTabs) {
      return <SpatialCanvas />;
    }
    return <SecondaryViews />;
  };

  // Ensure native WebContentsViews hide cleanly when viewing secondary screens (Home, Settings, Bookmarks, etc.)
  useEffect(() => {
    if (!initialized || !activeWorkspaceId) return;
    if (sidebarSection !== 'canvas' && sidebarSection !== 'compare') {
      void window.openvelocity.syncCanvasViews({
        workspaceId: activeWorkspaceId,
        viewportRect: { x: 0, y: 0, width: 0, height: 0 },
        camera: { x: 0, y: 0, zoom: 1 },
        overlayActive: true,
        interacting: false,
        mode: 'research'
      });
      void window.openvelocity.syncTabView({
        workspaceId: activeWorkspaceId,
        tabId: null,
        viewportRect: { x: 0, y: 0, width: 0, height: 0 },
        visible: false
      });
    }
  }, [initialized, activeWorkspaceId, sidebarSection]);

  return (
    <ThemeProvider
      globalTheme={preferences.theme}
      workspaceOverride={activeWorkspace?.themeOverride ?? null}
      warmNightIntensity={preferences.warmNightIntensity}
      reducedMotion={preferences.reducedMotion}
    >
      <div
        className="flex h-screen w-screen flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--ov-bg-primary)',
          color: 'var(--ov-text-primary)'
        }}
      >
        <TopBar />
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <LeftSidebar />
          <main className="flex min-w-0 flex-1 overflow-hidden">{renderMainSurface()}</main>
          {sidebarSection === 'canvas' && viewMode === 'canvas' && <ContextualInspector />}
        </div>
        <AIDrawer />
        <CommandPalette />
        <ShortcutsModal />
        <OnboardingModal />
      </div>
    </ThemeProvider>
  );
};
