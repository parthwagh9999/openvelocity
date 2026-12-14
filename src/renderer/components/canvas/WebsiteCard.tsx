import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Copy,
  ExternalLink,
  FoldVertical,
  Globe,
  Link2,
  Maximize2,
  Minimize2,
  Pin,
  RefreshCw,
  Scan,
  Smartphone,
  UnfoldVertical,
  X
} from 'lucide-react';
import { CARD_HEADER_HEIGHT } from '@shared/geometry';
import type { CanvasObject, LiveCardRuntimeState, ViewportPreset } from '@shared/types';

interface WebsiteCardProps {
  card: CanvasObject;
  runtime?: LiveCardRuntimeState;
  isSelected: boolean;
  isConnectingSource: boolean;
  zoom: number;
  onSelect: (additive: boolean) => void;
  onStartDrag: (e: React.MouseEvent) => void;
  onStartResize: (e: React.MouseEvent, edge: string) => void;
  onAction: (action: 'back' | 'forward' | 'reload' | 'stop' | 'print' | 'devtools') => void;
  onNavigate: (url: string) => void;
  onMinimizeToggle: () => void;
  onMaximizeToggle: () => void;
  onToggleFullPage: () => void;
  onFocusZoom: () => void;
  onPinToggle: () => void;
  onDuplicate: () => void;
  onScreenshot: () => void;
  onOpenInTab: () => void;
  onStartConnect: () => void;
  onViewportPreset: (preset: ViewportPreset, emulate: boolean) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  onClose: () => void;
}

export const WebsiteCard: React.FC<WebsiteCardProps> = ({
  card,
  runtime,
  isSelected,
  isConnectingSource,
  zoom,
  onSelect,
  onStartDrag,
  onStartResize,
  onAction,
  onNavigate,
  onMinimizeToggle,
  onMaximizeToggle,
  onToggleFullPage,
  onFocusZoom,
  onPinToggle,
  onDuplicate,
  onScreenshot,
  onOpenInTab,
  onStartConnect,
  onViewportPreset,
  onContextMenu,
  onClose
}) => {
  const [editingUrl, setEditingUrl] = useState(false);
  const [urlDraft, setUrlDraft] = useState(card.url ?? '');
  const [viewportMenuOpen, setViewportMenuOpen] = useState(false);
  const headerDownPos = useRef<{ x: number; y: number } | null>(null);

  const displayUrl = runtime?.url || card.url || 'openvelocity://newtab';
  const displayTitle = runtime?.title || card.title || 'Website';
  const isLive = runtime?.status === 'live';
  const domainLabel = (() => {
    try {
      const u = new URL(displayUrl);
      return u.protocol === 'openvelocity:' ? '' : u.hostname.replace(/^www\./, '');
    } catch {
      return '';
    }
  })();

  const commitUrl = (e: React.FormEvent) => {
    e.preventDefault();
    setEditingUrl(false);
    if (urlDraft.trim()) {
      onNavigate(urlDraft.trim());
    }
  };

  return (
    <div
      data-testid={`website-card-${card.id}`}
      onContextMenu={(e) => {
        if (onContextMenu) {
          e.preventDefault();
          e.stopPropagation();
          onContextMenu(e);
        }
      }}
      onMouseDown={(e) => {
        e.stopPropagation();
        onSelect(e.shiftKey || e.ctrlKey || e.metaKey);
      }}
      className="group absolute flex flex-col overflow-hidden rounded-xl border transition-shadow"
      style={{
        left: card.x,
        top: card.y,
        width: card.width,
        height: card.isMinimized ? CARD_HEADER_HEIGHT : card.height,
        zIndex: card.zIndex,
        backgroundColor: 'var(--ov-card-bg)',
        borderColor: isConnectingSource
          ? 'var(--ov-warning)'
          : isSelected
            ? 'var(--ov-accent-primary)'
            : 'var(--ov-border-primary)',
        boxShadow: isSelected
          ? `0 0 0 2px var(--ov-focus-ring), var(--ov-shadow)`
          : 'var(--ov-shadow)'
      }}
    >
      {/* Card Header */}
      <div
        onMouseDown={onStartDrag}
        onDoubleClick={onMaximizeToggle}
        className="flex shrink-0 cursor-grab items-center gap-1.5 border-b px-2 active:cursor-grabbing"
        style={{
          height: CARD_HEADER_HEIGHT,
          backgroundColor: 'var(--ov-card-header)',
          borderColor: 'var(--ov-border-primary)',
          color: 'var(--ov-text-primary)'
        }}
      >
        <div className="flex items-center gap-0.5" onMouseDown={(e) => e.stopPropagation()}>
          <button
            type="button"
            title="Back"
            onClick={() => onAction('back')}
            disabled={!runtime?.canGoBack}
            className="rounded p-1 opacity-75 hover:opacity-100 disabled:opacity-30"
          >
            <ArrowLeft size={13} />
          </button>
          <button
            type="button"
            title="Forward"
            onClick={() => onAction('forward')}
            disabled={!runtime?.canGoForward}
            className="rounded p-1 opacity-75 hover:opacity-100 disabled:opacity-30"
          >
            <ArrowRight size={13} />
          </button>
          <button
            type="button"
            title="Reload"
            onClick={() => onAction(runtime?.isLoading ? 'stop' : 'reload')}
            className="rounded p-1 opacity-75 hover:opacity-100"
          >
            <RefreshCw size={13} className={runtime?.isLoading ? 'animate-spin' : ''} />
          </button>
        </div>

        {/* Title / Editable URL — allows dragging anywhere on header, click without drag edits URL */}
        <div className="min-w-0 flex-1">
          {editingUrl ? (
            <form onSubmit={commitUrl} onMouseDown={(e) => e.stopPropagation()}>
              <input
                autoFocus
                value={urlDraft}
                onChange={(e) => setUrlDraft(e.target.value)}
                onBlur={() => setEditingUrl(false)}
                className="w-full rounded border px-2 py-0.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--ov-bg-primary)',
                  borderColor: 'var(--ov-accent-primary)',
                  color: 'var(--ov-text-primary)'
                }}
              />
            </form>
          ) : (
            <button
              type="button"
              onMouseDown={(e) => {
                headerDownPos.current = { x: e.clientX, y: e.clientY };
              }}
              onClick={(e) => {
                const start = headerDownPos.current;
                headerDownPos.current = null;
                if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 4) {
                  return;
                }
                setUrlDraft(displayUrl);
                setEditingUrl(true);
              }}
              className="flex w-full cursor-grab items-center gap-1.5 truncate rounded px-1.5 py-0.5 text-left text-xs hover:bg-black/10 active:cursor-grabbing"
              title={`${displayTitle}\n${displayUrl}`}
            >
              {card.faviconUrl ? (
                <img src={card.faviconUrl} alt="" className="h-3.5 w-3.5 shrink-0 rounded-sm" />
              ) : (
                <Globe size={13} className="shrink-0 opacity-70" />
              )}
              <span className="truncate font-medium">{displayTitle}</span>
              {domainLabel && (
                <span className="hidden truncate text-[10px] opacity-55 sm:inline">
                  — {domainLabel}
                </span>
              )}
              <span
                className="ml-auto flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase"
                style={{
                  backgroundColor: isLive ? 'var(--ov-accent-secondary)' : 'var(--ov-bg-tertiary)',
                  color: isLive ? 'var(--ov-accent-primary)' : 'var(--ov-text-muted)'
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: isLive ? 'var(--ov-success)' : 'var(--ov-text-muted)'
                  }}
                />
                {isLive ? 'Live' : runtime?.status || 'Ready'}
              </span>
            </button>
          )}
        </div>

        {/* Card Action Buttons */}
        <div
          className="relative flex items-center gap-0.5 opacity-60 transition-opacity group-hover:opacity-100"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            data-testid={`full-page-btn-${card.id}`}
            title={
              card.data.fullPageView
                ? 'Restore Card Height'
                : 'Show Entire Page (No Scroll)'
            }
            onClick={onToggleFullPage}
            className="flex items-center gap-0.5 rounded px-1 py-0.5 text-[10px] font-medium opacity-85 hover:opacity-100"
            style={
              card.data.fullPageView
                ? {
                    backgroundColor: 'var(--ov-accent-secondary)',
                    color: 'var(--ov-accent-primary)',
                    opacity: 1
                  }
                : undefined
            }
          >
            {card.data.fullPageView ? <FoldVertical size={13} /> : <UnfoldVertical size={13} />}
          </button>
          <button
            type="button"
            title="Focus Zoom (Toggle)"
            onClick={onFocusZoom}
            className="rounded p-1 opacity-80 hover:opacity-100"
          >
            <Scan size={13} />
          </button>
          <button
            type="button"
            title="Viewport Preset"
            onClick={() => setViewportMenuOpen((v) => !v)}
            className="rounded p-1 opacity-70 hover:opacity-100"
          >
            <Smartphone size={13} />
          </button>
          {viewportMenuOpen && (
            <div
              className="absolute top-8 right-0 z-50 w-44 rounded-lg border p-1 shadow-xl"
              style={{
                backgroundColor: 'var(--ov-surface-elevated)',
                borderColor: 'var(--ov-border-primary)'
              }}
            >
              {(['desktop', 'laptop', 'tablet', 'mobile'] as const).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setViewportMenuOpen(false);
                    onViewportPreset(preset, preset === 'tablet' || preset === 'mobile');
                  }}
                  className="flex w-full items-center justify-between rounded px-2 py-1 text-left text-xs capitalize hover:bg-white/10"
                  style={{ color: 'var(--ov-text-primary)' }}
                >
                  <span>{preset}</span>
                  {card.viewportPreset === preset && (
                    <span className="text-[10px]" style={{ color: 'var(--ov-accent-primary)' }}>
                      Active
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            title="Connect to another object"
            onClick={onStartConnect}
            className="rounded p-1 opacity-70 hover:opacity-100"
            style={isConnectingSource ? { color: 'var(--ov-warning)', opacity: 1 } : undefined}
          >
            <Link2 size={13} />
          </button>
          <button
            type="button"
            title="Capture Screenshot"
            onClick={onScreenshot}
            className="rounded p-1 opacity-70 hover:opacity-100"
          >
            <Camera size={13} />
          </button>
          <button
            type="button"
            title="Open in Traditional Tab"
            onClick={onOpenInTab}
            className="rounded p-1 opacity-70 hover:opacity-100"
          >
            <ExternalLink size={13} />
          </button>
          <button
            type="button"
            title={card.isPinned ? 'Unpin' : 'Pin'}
            onClick={onPinToggle}
            className="rounded p-1 opacity-70 hover:opacity-100"
            style={card.isPinned ? { color: 'var(--ov-accent-primary)', opacity: 1 } : undefined}
          >
            <Pin size={13} />
          </button>
          <button
            type="button"
            title="Duplicate"
            onClick={onDuplicate}
            className="rounded p-1 opacity-70 hover:opacity-100"
          >
            <Copy size={13} />
          </button>
          <button
            type="button"
            title={card.isMinimized ? 'Restore' : 'Minimize'}
            onClick={onMinimizeToggle}
            className="rounded p-1 opacity-70 hover:opacity-100"
          >
            <Minimize2 size={13} />
          </button>
          <button
            type="button"
            title="Maximize"
            onClick={onMaximizeToggle}
            className="rounded p-1 opacity-70 hover:opacity-100"
          >
            <Maximize2 size={13} />
          </button>
          <button
            type="button"
            title="Close Card"
            onClick={onClose}
            className="rounded p-1 opacity-70 hover:text-red-400 hover:opacity-100"
          >
            <X size={13} />
          </button>
        </div>
      </div>

      {/* Live WebContentsView Slot / Always-On Snapshot Backdrop */}
      {!card.isMinimized && (
        <div
          className="relative flex flex-1 items-center justify-center overflow-hidden px-[5px] pb-[5px]"
          style={{ backgroundColor: 'var(--ov-card-bg)' }}
        >
          {runtime?.snapshotDataUrl ? (
            <img
              src={runtime.snapshotDataUrl}
              alt={displayTitle}
              draggable={false}
              className="max-h-full w-full self-start rounded-b-lg object-contain object-top"
            />
          ) : !isLive ? (
            <div className="flex flex-col items-center gap-2 p-6 text-center" style={{ color: 'var(--ov-text-muted)' }}>
              <Globe size={28} className="opacity-40" />
              <div className="text-xs font-medium">{displayTitle}</div>
              <div className="max-w-xs truncate text-[11px] opacity-75">{displayUrl}</div>
              <div className="text-[11px] opacity-65">
                {zoom < 0.18
                  ? 'Zoom in (≥ 18%) to interact live or double-click to focus'
                  : 'Pan into viewport or click card to activate live view'}
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* Resize Handles (8-way, outside the 5px WebContentsView inset) */}
      {!card.isMinimized && !card.isLocked && (
        <>
          <div
            data-testid={`resize-n-${card.id}`}
            onMouseDown={(e) => onStartResize(e, 'n')}
            className="absolute top-0 right-3 left-3 z-20 h-2 cursor-ns-resize"
          />
          <div
            data-testid={`resize-w-${card.id}`}
            onMouseDown={(e) => onStartResize(e, 'w')}
            className="absolute top-3 bottom-3 left-0 z-20 w-2 cursor-ew-resize"
          />
          <div
            data-testid={`resize-e-${card.id}`}
            onMouseDown={(e) => onStartResize(e, 'e')}
            className="absolute top-3 right-0 bottom-3 z-20 w-2 cursor-ew-resize"
          />
          <div
            data-testid={`resize-s-${card.id}`}
            onMouseDown={(e) => onStartResize(e, 's')}
            className="absolute right-3 bottom-0 left-3 z-20 h-2 cursor-ns-resize"
          />
          <div
            data-testid={`resize-nw-${card.id}`}
            onMouseDown={(e) => onStartResize(e, 'nw')}
            className="absolute top-0 left-0 z-20 h-4 w-4 cursor-nwse-resize"
          />
          <div
            data-testid={`resize-ne-${card.id}`}
            onMouseDown={(e) => onStartResize(e, 'ne')}
            className="absolute top-0 right-0 z-20 h-4 w-4 cursor-nesw-resize"
          />
          <div
            data-testid={`resize-se-${card.id}`}
            onMouseDown={(e) => onStartResize(e, 'se')}
            className="absolute right-0 bottom-0 z-20 h-4 w-4 cursor-nwse-resize"
          />
          <div
            data-testid={`resize-sw-${card.id}`}
            onMouseDown={(e) => onStartResize(e, 'sw')}
            className="absolute bottom-0 left-0 z-20 h-4 w-4 cursor-nesw-resize"
          />
        </>
      )}
    </div>
  );
};
