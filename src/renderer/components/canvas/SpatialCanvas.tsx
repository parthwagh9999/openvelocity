import React, { useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  ExternalLink,
  FolderPlus,
  Globe,
  Grid3x3,
  LayoutGrid,
  Magnet,
  Map as MapIcon,
  Maximize,
  Minimize,
  Minus,
  Plus,
  Redo2,
  RotateCcw,
  Search,
  Sparkles,
  StickyNote,
  Undo2,
  X
} from 'lucide-react';
import { zoomCameraAtPoint } from '@shared/geometry';
import { parseSpatialCommand } from '@shared/command-parser';
import type { AutoLayoutMode, Rect } from '@shared/types';
import { useAppStore } from '@renderer/store/useAppStore';
import { WebsiteCard } from './WebsiteCard';
import { CanvasObjectCard } from './CanvasObjects';
import { ConnectorLayer } from './ConnectorLayer';
import { Minimap } from './Minimap';
import { computeAutoLayout } from './AutoLayoutEngine';

const SNAP_STEP = 20;

interface AlignmentGuide {
  axis: 'x' | 'y';
  pos: number;
}

export const SpatialCanvas: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [viewportRect, setViewportRect] = useState<Rect>({ x: 0, y: 0, width: 1000, height: 700 });
  const [spacePressed, setSpacePressed] = useState(false);
  const [layoutMenuOpen, setLayoutMenuOpen] = useState(false);
  const [marquee, setMarquee] = useState<Rect | null>(null);
  const [guides, setGuides] = useState<AlignmentGuide[]>([]);
  const [addSiteDraft, setAddSiteDraft] = useState('');
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    worldX: number;
    worldY: number;
    cardId?: string;
  } | null>(null);

  const {
    workspaces,
    activeWorkspaceId,
    objects,
    connections,
    cardRuntime,
    camera,
    viewMode,
    preferences,
    selectedObjectIds,
    selectedConnectionId,
    connectingFromId,
    commandPaletteOpen,
    shortcutsModalOpen,
    themePickerOpen,
    onboardingOpen,
    aiDrawerOpen,
    addWebsiteOpen,
    snapToGrid,
    minimapVisible,
    zenCanvasMode,
    focusedCardId,
    hoverPreviewUrl,
    undoStack,
    redoStack,
    closedWindows,
    wasUncleanExit,
    setCamera,
    setSelectedObjectIds,
    setSelectedConnectionId,
    setConnectingFromId,
    setCommandPaletteOpen,
    setAIDrawerOpen,
    setAddWebsiteOpen,
    setPreferences,
    toggleSnapToGrid,
    toggleMinimap,
    toggleZenCanvasMode,
    setCanvasViewportSize,
    zoomCanvasBy,
    resetCanvasZoom,
    fitCanvasObjects,
    centerOnObject,
    focusCardInView,
    pushUndo,
    undo,
    redo,
    createWebsiteCard,
    openMultipleWebsites,
    executeSpatialInput,
    createCanvasNote,
    updateObjectLocal,
    commitObjectPatch,
    bringToFront,
    deleteObjectById,
    deleteSelectedObjects,
    reopenLastClosedWindow,
    restoreAllClosedWindows,
    dismissUncleanExitBanner,
    duplicateObject,
    toggleFullPageCard,
    copySelectedObjects,
    pasteClipboardToCanvas,
    createConnection,
    openCardInTab
  } = useAppStore();

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId);
  const overlayActive =
    commandPaletteOpen ||
    shortcutsModalOpen ||
    themePickerOpen ||
    onboardingOpen ||
    aiDrawerOpen ||
    layoutMenuOpen ||
    addWebsiteOpen ||
    Boolean(contextMenu);

  // Measure unobstructed canvas viewport rectangle
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const next = {
        x: Math.round(r.left),
        y: Math.round(r.top),
        width: Math.round(r.width),
        height: Math.round(r.height)
      };
      setViewportRect(next);
      setCanvasViewportSize({ width: next.width, height: next.height });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [setCanvasViewportSize]);

  // Sync live Chromium WebContentsViews deterministically whenever camera/objects/viewport/overlay change
  useEffect(() => {
    if (!activeWorkspaceId) return;
    void window.openvelocity.syncCanvasViews({
      workspaceId: activeWorkspaceId,
      viewportRect,
      camera,
      overlayActive,
      interacting: false,
      mode: viewMode,
      activeCardId: selectedObjectIds[0] ?? focusedCardId ?? null
    });
  }, [
    activeWorkspaceId,
    viewportRect,
    camera,
    overlayActive,
    viewMode,
    objects,
    selectedObjectIds,
    focusedCardId
  ]);

  // Canvas-local keyboard gestures (Space pan, Delete/Backspace, Arrow nudge or pan)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }

      if (e.code === 'Space') {
        setSpacePressed(true);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && !e.ctrlKey && !e.metaKey) {
        if (selectedObjectIds.length > 0 && viewMode === 'canvas') {
          e.preventDefault();
          void deleteSelectedObjects();
        }
      } else if (
        viewMode === 'canvas' &&
        !overlayActive &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight')
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 60 : 20;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        if (selectedObjectIds.length > 0) {
          pushUndo();
          for (const id of selectedObjectIds) {
            const obj = objects.find((o) => o.id === id);
            if (!obj) continue;
            updateObjectLocal(id, { x: obj.x + dx, y: obj.y + dy });
            void commitObjectPatch(id, { x: obj.x + dx, y: obj.y + dy });
          }
        } else {
          setCamera({ ...camera, x: camera.x - dx * 2, y: camera.y - dy * 2 });
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    deleteSelectedObjects,
    selectedObjectIds,
    viewMode,
    overlayActive,
    objects,
    camera,
    pushUndo,
    updateObjectLocal,
    commitObjectPatch,
    setCamera
  ]);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey || !e.shiftKey) {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const pointer = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      const factor = e.deltaY < 0 ? 1.1 : 0.91;
      setCamera(zoomCameraAtPoint(camera, camera.zoom * factor, pointer));
    } else {
      setCamera({
        ...camera,
        x: camera.x - e.deltaX,
        y: camera.y - e.deltaY
      });
    }
  };

  const startPan = (e: React.MouseEvent) => {
    setContextMenu(null);

    if (e.button === 0 && e.shiftKey && !spacePressed && e.target === e.currentTarget) {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const startX = e.clientX - rect.left;
      const startY = e.clientY - rect.top;
      setMarquee({ x: startX, y: startY, width: 0, height: 0 });
      const onMove = (ev: MouseEvent) => {
        const curX = ev.clientX - rect.left;
        const curY = ev.clientY - rect.top;
        setMarquee({
          x: Math.min(startX, curX),
          y: Math.min(startY, curY),
          width: Math.abs(curX - startX),
          height: Math.abs(curY - startY)
        });
      };
      const onUp = (ev: MouseEvent) => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        const curX = ev.clientX - rect.left;
        const curY = ev.clientY - rect.top;
        const box = {
          x: (Math.min(startX, curX) - camera.x) / camera.zoom,
          y: (Math.min(startY, curY) - camera.y) / camera.zoom,
          width: Math.abs(curX - startX) / camera.zoom,
          height: Math.abs(curY - startY) / camera.zoom
        };
        const hitIds = objects
          .filter(
            (o) =>
              o.x < box.x + box.width &&
              o.x + o.width > box.x &&
              o.y < box.y + box.height &&
              o.y + o.height > box.y
          )
          .map((o) => o.id);
        setSelectedObjectIds(hitIds);
        setMarquee(null);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      return;
    }

    if (e.button === 1 || (e.button === 0 && (spacePressed || e.target === e.currentTarget))) {
      if (e.button === 0 && !spacePressed) {
        setSelectedObjectIds([]);
        setSelectedConnectionId(null);
        setConnectingFromId(null);
      }
      const startX = e.clientX;
      const startY = e.clientY;
      const initCam = { ...camera };

      const onMove = (ev: MouseEvent) => {
        setCamera(
          {
            ...initCam,
            x: initCam.x + (ev.clientX - startX),
            y: initCam.y + (ev.clientY - startY)
          },
          false
        );
      };
      const onUp = (ev: MouseEvent) => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        setCamera({
          ...initCam,
          x: initCam.x + (ev.clientX - startX),
          y: initCam.y + (ev.clientY - startY)
        });
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    }
  };

  const computeSnappedDelta = (
    primaryId: string,
    orig: { x: number; y: number; width: number; height: number },
    rawDx: number,
    rawDy: number
  ) => {
    let nextX = orig.x + rawDx;
    let nextY = orig.y + rawDy;
    const activeGuides: AlignmentGuide[] = [];

    if (snapToGrid) {
      nextX = Math.round(nextX / SNAP_STEP) * SNAP_STEP;
      nextY = Math.round(nextY / SNAP_STEP) * SNAP_STEP;
    }

    // Alignment guides against non-moving cards
    const threshold = 10;
    for (const other of objects) {
      if (other.id === primaryId || other.type === 'group') continue;
      if (Math.abs(nextX - other.x) <= threshold) {
        nextX = other.x;
        activeGuides.push({ axis: 'x', pos: other.x });
      }
      if (Math.abs(nextY - other.y) <= threshold) {
        nextY = other.y;
        activeGuides.push({ axis: 'y', pos: other.y });
      }
    }

    return {
      dx: Math.round(nextX - orig.x),
      dy: Math.round(nextY - orig.y),
      activeGuides
    };
  };

  const startCardDrag = (e: React.MouseEvent, cardId: string) => {
    e.stopPropagation();
    const card = objects.find((o) => o.id === cardId);
    if (!card || card.isLocked) return;
    pushUndo();
    void bringToFront(cardId);

    const movingIds = new Set<string>(
      selectedObjectIds.includes(cardId) ? selectedObjectIds : [cardId]
    );
    if (card.type === 'group') {
      for (const o of objects) {
        if (
          o.parentGroupId === card.id ||
          (o.x >= card.x &&
            o.y >= card.y &&
            o.x + o.width <= card.x + card.width &&
            o.y + o.height <= card.y + card.height)
        ) {
          movingIds.add(o.id);
        }
      }
    }
    const origins = new Map<string, { x: number; y: number }>();
    for (const id of movingIds) {
      const target = objects.find((o) => o.id === id);
      if (target && !target.isLocked) origins.set(id, { x: target.x, y: target.y });
    }

    const startX = e.clientX;
    const startY = e.clientY;

    const onMove = (ev: MouseEvent) => {
      const rawDx = (ev.clientX - startX) / camera.zoom;
      const rawDy = (ev.clientY - startY) / camera.zoom;
      const { dx, dy, activeGuides } = computeSnappedDelta(cardId, card, rawDx, rawDy);
      setGuides(activeGuides);
      for (const [id, orig] of origins.entries()) {
        updateObjectLocal(id, { x: orig.x + dx, y: orig.y + dy });
      }
    };
    const onUp = (ev: MouseEvent) => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      setGuides([]);
      const rawDx = (ev.clientX - startX) / camera.zoom;
      const rawDy = (ev.clientY - startY) / camera.zoom;
      const { dx, dy } = computeSnappedDelta(cardId, card, rawDx, rawDy);
      for (const [id, orig] of origins.entries()) {
        void commitObjectPatch(id, { x: orig.x + dx, y: orig.y + dy });
      }
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startCardResize = (e: React.MouseEvent, cardId: string, edge: string) => {
    e.stopPropagation();
    const card = objects.find((o) => o.id === cardId);
    if (!card || card.isLocked) return;
    pushUndo();
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { x: card.x, y: card.y, width: card.width, height: card.height };

    const computeNext = (ev: MouseEvent) => {
      const dx = (ev.clientX - startX) / camera.zoom;
      const dy = (ev.clientY - startY) / camera.zoom;
      let nextX = orig.x;
      let nextY = orig.y;
      let nextW = orig.width;
      let nextH = orig.height;
      if (edge.includes('e')) nextW = Math.max(240, Math.round(orig.width + dx));
      if (edge.includes('s')) nextH = Math.max(160, Math.round(orig.height + dy));
      if (edge.includes('w')) {
        const w = Math.max(240, Math.round(orig.width - dx));
        nextX = Math.round(orig.x + (orig.width - w));
        nextW = w;
      }
      if (edge.includes('n')) {
        const h = Math.max(160, Math.round(orig.height - dy));
        nextY = Math.round(orig.y + (orig.height - h));
        nextH = h;
      }
      return { x: nextX, y: nextY, width: nextW, height: nextH };
    };

    const onMove = (ev: MouseEvent) => {
      updateObjectLocal(cardId, computeNext(ev));
    };
    const onUp = (ev: MouseEvent) => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      void commitObjectPatch(cardId, computeNext(ev));
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const centerSelected = () => {
    if (!selectedObjectIds.length) return;
    centerOnObject(selectedObjectIds[0]);
  };

  const applyAutoLayout = async (mode: AutoLayoutMode) => {
    setLayoutMenuOpen(false);
    pushUndo();
    const positions = computeAutoLayout(objects, mode, 44, connections);
    for (const p of positions) {
      updateObjectLocal(p.id, p);
      await commitObjectPatch(p.id, p);
    }
    fitCanvasObjects(useAppStore.getState().objects);
  };

  const handleCardSelect = (id: string, additive: boolean) => {
    setContextMenu(null);
    if (connectingFromId && connectingFromId !== id) {
      void createConnection(connectingFromId, id);
      return;
    }
    void bringToFront(id);
    if (additive) {
      setSelectedObjectIds(
        selectedObjectIds.includes(id)
          ? selectedObjectIds.filter((x) => x !== id)
          : [...selectedObjectIds, id]
      );
    } else {
      setSelectedObjectIds([id]);
    }
  };

  const handleCanvasDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    const raw =
      e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain');
    if (!raw?.trim()) return;
    const rect = containerRef.current?.getBoundingClientRect();
    const worldX = rect ? Math.round((e.clientX - rect.left - camera.x) / camera.zoom) : 100;
    const worldY = rect ? Math.round((e.clientY - rect.top - camera.y) / camera.zoom) : 100;
    const parsed = parseSpatialCommand(raw, preferences.searchEngine);
    if (parsed.kind === 'open_websites') {
      await openMultipleWebsites(parsed.sites, { x: worldX, y: worldY });
    } else if (parsed.kind === 'search_or_url') {
      await createWebsiteCard(parsed.url, worldX, worldY, parsed.title);
    }
  };

  const handleAddWebsiteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = addSiteDraft.trim();
    if (!val) return;
    setAddSiteDraft('');
    setAddWebsiteOpen(false);
    await executeSpatialInput(val, true);
  };

  const gridSize = Math.max(12, 28 * camera.zoom);
  const contextCard = contextMenu?.cardId
    ? objects.find((o) => o.id === contextMenu.cardId)
    : null;

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Canvas Workspace Top Controls Bar */}
      <div
        className="z-30 flex h-10 shrink-0 items-center justify-between gap-2 border-b px-3 text-xs"
        style={{
          backgroundColor: 'var(--ov-bg-tertiary)',
          borderColor: 'var(--ov-border-primary)',
          color: 'var(--ov-text-primary)'
        }}
      >
        <div className="flex items-center gap-2">
          <span className="font-bold tracking-tight">{activeWorkspace?.name || 'Spatial Canvas'}</span>
          <span
            className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
            style={{
              backgroundColor: 'var(--ov-accent-secondary)',
              color: 'var(--ov-accent-primary)'
            }}
          >
            {objects.filter((o) => o.type === 'website').length} live sites
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            data-testid="canvas-add-website-btn"
            onClick={() => setAddWebsiteOpen(true)}
            className="flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold"
            style={{
              backgroundColor: 'var(--ov-accent-primary)',
              color: 'var(--ov-accent-text)'
            }}
          >
            <Plus size={13} /> Add Website
          </button>
          <button
            type="button"
            onClick={() => void createCanvasNote('sticky')}
            className="flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-white/10"
          >
            <StickyNote size={13} /> Note
          </button>
          <button
            type="button"
            onClick={() => void createCanvasNote('group')}
            className="flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-white/10"
          >
            <FolderPlus size={13} /> Group
          </button>
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            className="flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-white/10"
          >
            <Search size={13} /> Search
          </button>
          <button
            type="button"
            onClick={() => setAIDrawerOpen(true)}
            className="flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-white/10"
          >
            <Sparkles size={13} /> AI
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setLayoutMenuOpen((v) => !v)}
              className="flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-white/10"
            >
              <LayoutGrid size={13} /> Layout
            </button>
            {layoutMenuOpen && (
              <div
                className="absolute top-9 right-0 z-50 w-40 rounded-xl border p-1 shadow-xl"
                style={{
                  backgroundColor: 'var(--ov-surface-elevated)',
                  borderColor: 'var(--ov-border-primary)'
                }}
              >
                {(
                  ['grid', 'horizontal', 'vertical', 'mindmap', 'hierarchical', 'comparison', 'timeline'] as AutoLayoutMode[]
                ).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => void applyAutoLayout(mode)}
                    className="block w-full rounded-lg px-2.5 py-1.5 text-left text-xs capitalize hover:bg-white/10"
                  >
                    {mode}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            title="Open clicked links in a new full-size card linked with an arrow thread"
            onClick={() =>
              void setPreferences({ openLinksInNewWindow: !preferences.openLinksInNewWindow })
            }
            className="flex items-center gap-1 rounded-lg px-2 py-1"
            style={
              preferences.openLinksInNewWindow
                ? { backgroundColor: 'var(--ov-accent-secondary)', color: 'var(--ov-accent-primary)' }
                : undefined
            }
          >
            <ExternalLink size={13} /> Link → New Card
          </button>
          <button
            type="button"
            title="Toggle Snap to Grid"
            onClick={toggleSnapToGrid}
            className="flex items-center gap-1 rounded-lg px-2 py-1"
            style={
              snapToGrid
                ? { backgroundColor: 'var(--ov-accent-secondary)', color: 'var(--ov-accent-primary)' }
                : undefined
            }
          >
            <Magnet size={13} /> Snap
          </button>
          <button
            type="button"
            title="Toggle Minimap"
            onClick={toggleMinimap}
            className="flex items-center gap-1 rounded-lg px-2 py-1"
            style={
              minimapVisible
                ? { backgroundColor: 'var(--ov-accent-secondary)', color: 'var(--ov-accent-primary)' }
                : undefined
            }
          >
            <MapIcon size={13} /> Minimap
          </button>
          <button
            type="button"
            data-testid="zen-canvas-btn"
            title="Toggle Zen Canvas (Collapse Sidebars)"
            onClick={toggleZenCanvasMode}
            className="flex items-center gap-1 rounded-lg px-2 py-1"
            style={
              zenCanvasMode
                ? { backgroundColor: 'var(--ov-accent-secondary)', color: 'var(--ov-accent-primary)' }
                : undefined
            }
          >
            {zenCanvasMode ? <Minimize size={13} /> : <Maximize size={13} />} Zen
          </button>
          {closedWindows.length > 0 && (
            <button
              type="button"
              data-testid="reopen-closed-window-btn"
              title="Reopen Last Closed Window (Ctrl+Shift+T)"
              onClick={() => void reopenLastClosedWindow()}
              className="flex items-center gap-1 rounded-lg border px-2 py-1 font-medium hover:bg-white/10"
              style={{
                borderColor: 'var(--ov-accent-primary)',
                color: 'var(--ov-accent-primary)'
              }}
            >
              <RotateCcw size={12} /> Reopen ({closedWindows.length})
            </button>
          )}
        </div>
      </div>

      {/* Infinite Canvas Viewport */}
      <div
        ref={containerRef}
        data-testid="spatial-canvas"
        onWheel={handleWheel}
        onMouseDown={startPan}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => void handleCanvasDrop(e)}
        onContextMenu={(e) => {
          if (e.target === e.currentTarget) {
            e.preventDefault();
            const r = containerRef.current?.getBoundingClientRect();
            const localX = r ? e.clientX - r.left : e.clientX;
            const localY = r ? e.clientY - r.top : e.clientY;
            setContextMenu({
              x: e.clientX,
              y: e.clientY,
              worldX: Math.round((localX - camera.x) / camera.zoom),
              worldY: Math.round((localY - camera.y) / camera.zoom)
            });
          }
        }}
        className="relative flex-1 overflow-hidden"
        style={{
          backgroundColor: 'var(--ov-canvas-bg)',
          backgroundImage: `radial-gradient(var(--ov-canvas-grid) 1.25px, transparent 1.25px), var(--ov-canvas-ambient)`,
          backgroundSize: `${gridSize}px ${gridSize}px, 100% 100%`,
          backgroundPosition: `${camera.x}px ${camera.y}px, 0 0`,
          cursor: spacePressed ? 'grab' : 'default'
        }}
      >
        {/* World Space Transform Layer */}
        <div
          className="absolute top-0 left-0 origin-top-left"
          style={{
            transform: `translate3d(${camera.x}px, ${camera.y}px, 0) scale(${camera.zoom})`
          }}
        >
          <ConnectorLayer
            objects={objects}
            connections={connections}
            selectedConnectionId={selectedConnectionId}
            onSelectConnection={setSelectedConnectionId}
          />

          {/* Alignment Guides */}
          {guides.map((g, idx) =>
            g.axis === 'x' ? (
              <div
                key={idx}
                className="pointer-events-none absolute -top-[4000px] h-[8000px] w-px"
                style={{ left: g.pos, backgroundColor: 'var(--ov-accent-primary)', opacity: 0.7 }}
              />
            ) : (
              <div
                key={idx}
                className="pointer-events-none absolute -left-[4000px] h-px w-[8000px]"
                style={{ top: g.pos, backgroundColor: 'var(--ov-accent-primary)', opacity: 0.7 }}
              />
            )
          )}

          {objects.map((obj) =>
            obj.type === 'website' ? (
              <WebsiteCard
                key={obj.id}
                card={obj}
                runtime={cardRuntime[obj.id]}
                isSelected={selectedObjectIds.includes(obj.id)}
                isConnectingSource={connectingFromId === obj.id}
                zoom={camera.zoom}
                onSelect={(add) => handleCardSelect(obj.id, add)}
                onStartDrag={(e) => startCardDrag(e, obj.id)}
                onStartResize={(e, edge) => startCardResize(e, obj.id, edge)}
                onAction={(act) => void window.openvelocity.cardAction(obj.id, act)}
                onNavigate={(url) => void window.openvelocity.navigateCard(obj.id, url)}
                onMinimizeToggle={() =>
                  void commitObjectPatch(obj.id, { isMinimized: !obj.isMinimized })
                }
                onMaximizeToggle={() => {
                  if (obj.isMaximized) {
                    void commitObjectPatch(obj.id, { isMaximized: false, width: 460, height: 540 });
                  } else {
                    const w = Math.max(720, Math.round((viewportRect.width - 48) / camera.zoom));
                    const h = Math.max(520, Math.round((viewportRect.height - 48) / camera.zoom));
                    void commitObjectPatch(obj.id, {
                      isMaximized: true,
                      x: Math.round((24 - camera.x) / camera.zoom),
                      y: Math.round((24 - camera.y) / camera.zoom),
                      width: w,
                      height: h
                    });
                  }
                }}
                onFocusZoom={() => focusCardInView(obj.id)}
                onToggleFullPage={() => void toggleFullPageCard(obj.id)}
                onPinToggle={() => void commitObjectPatch(obj.id, { isPinned: !obj.isPinned })}
                onDuplicate={() => void duplicateObject(obj.id)}
                onScreenshot={() => void window.openvelocity.captureCardScreenshot(obj.id)}
                onOpenInTab={() => void openCardInTab(obj.id)}
                onStartConnect={() =>
                  setConnectingFromId(connectingFromId === obj.id ? null : obj.id)
                }
                onViewportPreset={(preset, emu) =>
                  void window.openvelocity.setCardViewport(obj.id, preset, emu)
                }
                onContextMenu={(e) => {
                  setSelectedObjectIds([obj.id]);
                  setContextMenu({
                    x: e.clientX,
                    y: e.clientY,
                    worldX: obj.x,
                    worldY: obj.y,
                    cardId: obj.id
                  });
                }}
                onClose={() => void deleteObjectById(obj.id)}
              />
            ) : (
              <CanvasObjectCard
                key={obj.id}
                obj={obj}
                isSelected={selectedObjectIds.includes(obj.id)}
                isConnectingSource={connectingFromId === obj.id}
                onSelect={(add) => handleCardSelect(obj.id, add)}
                onStartDrag={(e) => startCardDrag(e, obj.id)}
                onStartResize={(e, edge) => startCardResize(e, obj.id, edge)}
                onUpdate={(patch) => void commitObjectPatch(obj.id, patch)}
                onStartConnect={() =>
                  setConnectingFromId(connectingFromId === obj.id ? null : obj.id)
                }
                onDelete={() => void deleteObjectById(obj.id)}
              />
            )
          )}
        </div>

        {/* Unclean-Exit Session Recovery Banner */}
        {wasUncleanExit && (
          <div
            onMouseDown={(e) => e.stopPropagation()}
            className="absolute top-3 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-xl border px-4 py-2 text-xs shadow-xl"
            style={{
              backgroundColor: 'var(--ov-surface-elevated)',
              borderColor: 'var(--ov-accent-primary)',
              color: 'var(--ov-text-primary)'
            }}
          >
            <span>Previous session & windows restored automatically after unexpected shutdown.</span>
            {closedWindows.length > 0 && (
              <button
                type="button"
                onClick={() => void restoreAllClosedWindows()}
                className="rounded-lg px-2.5 py-1 font-semibold"
                style={{
                  backgroundColor: 'var(--ov-accent-primary)',
                  color: 'var(--ov-accent-text)'
                }}
              >
                Restore Closed ({closedWindows.length})
              </button>
            )}
            <button type="button" onClick={dismissUncleanExitBanner} className="opacity-70 hover:opacity-100">
              <X size={14} />
            </button>
          </div>
        )}

        {/* Empty Canvas State Helper */}
        {objects.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div
              className="pointer-events-auto max-w-md rounded-2xl border p-6 text-center shadow-xl"
              style={{
                backgroundColor: 'var(--ov-surface-elevated)',
                borderColor: 'var(--ov-border-primary)'
              }}
            >
              <Globe size={28} className="mx-auto" style={{ color: 'var(--ov-accent-primary)' }} />
              <div className="mt-2 text-sm font-bold">Empty Spatial Canvas</div>
              <p className="mt-1 text-xs" style={{ color: 'var(--ov-text-muted)' }}>
                Click <strong>Add Website</strong>, drop URLs onto the canvas, or type multiple sites like{' '}
                <code>YouTube, Amazon, Etsy</code> to launch independent live browser objects.
              </p>
              <div className="mt-3 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setAddWebsiteOpen(true)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold"
                  style={{ backgroundColor: 'var(--ov-accent-primary)', color: 'var(--ov-accent-text)' }}
                >
                  + Add Websites
                </button>
                {closedWindows.length > 0 && (
                  <button
                    type="button"
                    data-testid="empty-restore-all-btn"
                    onClick={() => void restoreAllClosedWindows()}
                    className="rounded-xl border px-4 py-2 text-xs font-semibold hover:bg-white/10"
                    style={{
                      borderColor: 'var(--ov-accent-primary)',
                      color: 'var(--ov-accent-primary)'
                    }}
                  >
                    Restore Closed ({closedWindows.length})
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Marquee Rubber-Band Selection Box */}
        {marquee && (
          <div
            className="pointer-events-none absolute z-40 rounded border"
            style={{
              left: marquee.x,
              top: marquee.y,
              width: marquee.width,
              height: marquee.height,
              borderColor: 'var(--ov-accent-primary)',
              backgroundColor: 'var(--ov-selection-bg)'
            }}
          />
        )}

        {/* Connecting Banner */}
        {connectingFromId && (
          <div
            className="absolute top-3 left-1/2 z-40 -translate-x-1/2 rounded-full border px-4 py-1.5 text-xs font-medium shadow-lg"
            style={{
              backgroundColor: 'var(--ov-surface-elevated)',
              borderColor: 'var(--ov-warning)',
              color: 'var(--ov-text-primary)'
            }}
          >
            Click any target card or note to create connection (or click canvas background to cancel)
          </div>
        )}

        {/* Left Floating Quick-Jump Website Card Dock */}
        {objects.some((o) => o.type === 'website') && (
          <div
            data-testid="canvas-card-dock"
            onMouseDown={(e) => e.stopPropagation()}
            className="absolute top-1/2 left-3 z-30 flex max-h-[65%] -translate-y-1/2 flex-col gap-2 overflow-y-auto rounded-2xl border p-2 backdrop-blur-md"
            style={{
              backgroundColor: 'var(--ov-surface-elevated)',
              borderColor: 'var(--ov-border-primary)',
              boxShadow: 'var(--ov-shadow)'
            }}
          >
            {objects
              .filter((o) => o.type === 'website')
              .map((card) => {
                const rt = cardRuntime[card.id];
                const isActive =
                  focusedCardId === card.id || selectedObjectIds.includes(card.id);
                const title = rt?.title || card.title || card.url || 'Website';
                return (
                  <div key={card.id} className="group relative flex shrink-0 items-center justify-center">
                    <button
                      type="button"
                      data-testid={`dock-item-${card.id}`}
                      title={`${title}${rt?.url || card.url ? `\n${rt?.url || card.url}` : ''}\nMiddle-click or × to close`}
                      onClick={() => focusCardInView(card.id, { toggleOut: false })}
                      onAuxClick={(e) => {
                        if (e.button === 1) {
                          e.preventDefault();
                          e.stopPropagation();
                          void deleteObjectById(card.id);
                        }
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setSelectedObjectIds([card.id]);
                        setContextMenu({
                          x: e.clientX,
                          y: e.clientY,
                          worldX: card.x,
                          worldY: card.y,
                          cardId: card.id
                        });
                      }}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition-transform hover:scale-105"
                      style={{
                        backgroundColor: isActive
                          ? 'var(--ov-accent-secondary)'
                          : 'var(--ov-surface-primary)',
                        borderColor: isActive
                          ? 'var(--ov-accent-primary)'
                          : 'var(--ov-border-primary)'
                      }}
                    >
                      {rt?.faviconUrl || card.faviconUrl ? (
                        <img
                          src={rt?.faviconUrl || card.faviconUrl || ''}
                          alt=""
                          className="h-4 w-4 rounded-sm"
                        />
                      ) : (
                        <Globe
                          size={14}
                          style={{
                            color: isActive ? 'var(--ov-accent-primary)' : 'var(--ov-text-muted)'
                          }}
                        />
                      )}
                    </button>
                    <button
                      type="button"
                      data-testid={`dock-close-${card.id}`}
                      aria-label={`Close ${title}`}
                      title={`Close ${title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        void deleteObjectById(card.id);
                      }}
                      className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full border opacity-0 shadow-sm transition-opacity group-hover:opacity-100 focus:opacity-100"
                      style={{
                        backgroundColor: 'var(--ov-surface-elevated)',
                        borderColor: 'var(--ov-border-primary)',
                        color: 'var(--ov-text-secondary)'
                      }}
                    >
                      <X size={9} />
                    </button>
                  </div>
                );
              })}
          </div>
        )}

        {/* Link Hover Status Pill */}
        {hoverPreviewUrl && (
          <div
            data-testid="canvas-hover-url"
            className="pointer-events-none absolute right-4 bottom-4 z-30 max-w-md truncate rounded-lg border px-2.5 py-1 font-mono text-[11px] shadow-md backdrop-blur-md"
            style={{
              backgroundColor: 'var(--ov-surface-elevated)',
              borderColor: 'var(--ov-border-primary)',
              color: 'var(--ov-text-secondary)'
            }}
          >
            {hoverPreviewUrl}
          </div>
        )}

        {/* Add Website Modal */}
        {addWebsiteOpen && (
          <div
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() => setAddWebsiteOpen(false)}
            className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 pt-24 backdrop-blur-xs"
          >
            <form
              onClick={(e) => e.stopPropagation()}
              onSubmit={(e) => void handleAddWebsiteSubmit(e)}
              className="w-[520px] max-w-[92vw] rounded-2xl border p-5 shadow-2xl"
              style={{
                backgroundColor: 'var(--ov-surface-elevated)',
                borderColor: 'var(--ov-border-primary)'
              }}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">Add Live Website Card(s)</h3>
                <button type="button" onClick={() => setAddWebsiteOpen(false)}>
                  <X size={16} />
                </button>
              </div>
              <p className="mt-1 text-xs" style={{ color: 'var(--ov-text-muted)' }}>
                Enter one URL/site (e.g. <code>https://www.youtube.com/</code>) or multiple separated by commas (e.g. <code>YouTube, Amazon, Etsy</code>).
              </p>
              <input
                autoFocus
                data-testid="add-website-modal-input"
                value={addSiteDraft}
                onChange={(e) => setAddSiteDraft(e.target.value)}
                placeholder="Open YouTube, Amazon and Etsy..."
                className="mt-3 w-full rounded-xl border px-3 py-2.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--ov-bg-primary)',
                  borderColor: 'var(--ov-accent-primary)'
                }}
              />
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAddWebsiteOpen(false)}
                  className="rounded-lg border px-3 py-1.5 text-xs"
                  style={{ borderColor: 'var(--ov-border-primary)' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg px-4 py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--ov-accent-primary)',
                    color: 'var(--ov-accent-text)'
                  }}
                >
                  Open on Canvas
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Right-Click Context Menu */}
        {contextMenu && (
          <div
            onMouseDown={(e) => e.stopPropagation()}
            className="fixed z-50 w-52 rounded-xl border p-1.5 text-xs shadow-2xl"
            style={{
              left: contextMenu.x,
              top: contextMenu.y,
              backgroundColor: 'var(--ov-surface-elevated)',
              borderColor: 'var(--ov-border-primary)',
              color: 'var(--ov-text-primary)'
            }}
          >
            {contextCard ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    void window.openvelocity.cardAction(contextCard.id, 'reload');
                    setContextMenu(null);
                  }}
                  className="block w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-white/10"
                >
                  Reload Website
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void openCardInTab(contextCard.id);
                    setContextMenu(null);
                  }}
                  className="block w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-white/10"
                >
                  Open in Traditional Tab
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void toggleFullPageCard(contextCard.id);
                    setContextMenu(null);
                  }}
                  className="block w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-white/10"
                >
                  {contextCard.data.fullPageView
                    ? 'Restore Card Height'
                    : 'Show Entire Page (No Scroll)'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedObjectIds([contextCard.id]);
                    void copySelectedObjects();
                    setContextMenu(null);
                  }}
                  className="block w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-white/10"
                >
                  Copy Card / URL (Ctrl+C)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void duplicateObject(contextCard.id);
                    setContextMenu(null);
                  }}
                  className="block w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-white/10"
                >
                  Duplicate Card
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConnectingFromId(contextCard.id);
                    setContextMenu(null);
                  }}
                  className="block w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-white/10"
                >
                  Connect to Card...
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void window.openvelocity.captureCardScreenshot(contextCard.id);
                    setContextMenu(null);
                  }}
                  className="block w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-white/10"
                >
                  Capture Screenshot
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedObjectIds([contextCard.id]);
                    void deleteSelectedObjects();
                    setContextMenu(null);
                  }}
                  className="block w-full rounded-lg px-2.5 py-1.5 text-left text-red-400 hover:bg-red-500/10"
                >
                  Close Website Card
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setContextMenu(null);
                    setAddWebsiteOpen(true);
                  }}
                  className="block w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-white/10"
                >
                  Add Website Here...
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void createCanvasNote('sticky', contextMenu.worldX, contextMenu.worldY);
                    setContextMenu(null);
                  }}
                  className="block w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-white/10"
                >
                  Add Sticky Note Here
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void createCanvasNote('group', contextMenu.worldX, contextMenu.worldY);
                    setContextMenu(null);
                  }}
                  className="block w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-white/10"
                >
                  Add Group Here
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void pasteClipboardToCanvas({
                      x: contextMenu.worldX,
                      y: contextMenu.worldY
                    });
                    setContextMenu(null);
                  }}
                  className="block w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-white/10"
                >
                  Paste Here (Ctrl+V)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    fitCanvasObjects(objects);
                    setContextMenu(null);
                  }}
                  className="block w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-white/10"
                >
                  Fit All Objects
                </button>
                {closedWindows.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      void restoreAllClosedWindows();
                      setContextMenu(null);
                    }}
                    className="block w-full rounded-lg px-2.5 py-1.5 text-left font-medium hover:bg-white/10"
                    style={{ color: 'var(--ov-accent-primary)' }}
                  >
                    Restore All Closed ({closedWindows.length})
                  </button>
                )}
              </>
            )}
          </div>
        )}

        {/* Floating Bottom-Left Canvas Controls */}
        <div
          onMouseDown={(e) => e.stopPropagation()}
          className="absolute bottom-4 left-4 z-30 flex items-center gap-1 rounded-xl border p-1.5 backdrop-blur-md"
          style={{
            backgroundColor: 'var(--ov-surface-elevated)',
            borderColor: 'var(--ov-border-primary)',
            boxShadow: 'var(--ov-shadow)',
            color: 'var(--ov-text-primary)'
          }}
        >
          <button
            type="button"
            title="Undo (Ctrl+Z)"
            disabled={!undoStack.length}
            onClick={() => void undo()}
            className="rounded-lg p-1.5 hover:bg-white/10 disabled:opacity-30"
          >
            <Undo2 size={14} />
          </button>
          <button
            type="button"
            title="Redo (Ctrl+Y)"
            disabled={!redoStack.length}
            onClick={() => void redo()}
            className="rounded-lg p-1.5 hover:bg-white/10 disabled:opacity-30"
          >
            <Redo2 size={14} />
          </button>

          <div className="mx-1 h-4 w-px" style={{ backgroundColor: 'var(--ov-border-primary)' }} />

          <button
            type="button"
            title="Zoom Out"
            onClick={() => zoomCanvasBy(0.85)}
            className="rounded-lg p-1.5 hover:bg-white/10"
          >
            <Minus size={14} />
          </button>
          <button
            type="button"
            data-testid="reset-zoom-btn"
            title="Reset Zoom (100%)"
            onClick={() => resetCanvasZoom()}
            className="min-w-[46px] rounded-lg px-1.5 py-1 text-center text-xs font-medium hover:bg-white/10"
          >
            {Math.round(camera.zoom * 100)}%
          </button>
          <button
            type="button"
            title="Zoom In"
            onClick={() => zoomCanvasBy(1.15)}
            className="rounded-lg p-1.5 hover:bg-white/10"
          >
            <Plus size={14} />
          </button>
          <button
            type="button"
            title="Fit All to Screen (Ctrl+Shift+1)"
            onClick={() => fitCanvasObjects(objects)}
            className="rounded-lg p-1.5 hover:bg-white/10"
          >
            <Maximize size={14} />
          </button>
          <button
            type="button"
            title="Center Selected"
            disabled={!selectedObjectIds.length}
            onClick={centerSelected}
            className="rounded-lg p-1.5 hover:bg-white/10 disabled:opacity-30"
          >
            <Grid3x3 size={14} />
          </button>
          <button
            type="button"
            title="Zoom to Selection"
            disabled={!selectedObjectIds.length}
            onClick={() => fitCanvasObjects(objects.filter((o) => selectedObjectIds.includes(o.id)))}
            className="rounded-lg p-1.5 hover:bg-white/10 disabled:opacity-30"
          >
            <Crosshair size={14} />
          </button>
          <button
            type="button"
            title="Reset Camera"
            onClick={() => setCamera({ x: 40, y: 40, zoom: 1 })}
            className="rounded-lg p-1.5 hover:bg-white/10"
          >
            <RotateCcw size={14} />
          </button>
        </div>

        {/* Minimap */}
        {minimapVisible && (
          <Minimap
            objects={objects}
            camera={camera}
            viewportRect={viewportRect}
            onNavigateCamera={(c) => setCamera(c)}
          />
        )}
      </div>
    </div>
  );
};
