import React, { useEffect, useRef, useState } from 'react';
import { Columns2, RefreshCw, Sparkles } from 'lucide-react';
import type { Rect } from '@shared/types';
import { useAppStore } from '@renderer/store/useAppStore';

export const CompareView: React.FC = () => {
  const slotRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const {
    activeWorkspaceId,
    objects,
    compareIds,
    viewMode,
    commandPaletteOpen,
    shortcutsModalOpen,
    themePickerOpen,
    aiDrawerOpen,
    toggleCompareId,
    setAIDrawerOpen
  } = useAppStore();

  const [syncScroll, setSyncScroll] = useState(true);
  const websiteCards = objects.filter((o) => o.type === 'website');
  const activeCompareCards = websiteCards.filter((o) => compareIds.includes(o.id)).slice(0, 4);
  const overlayActive = commandPaletteOpen || shortcutsModalOpen || themePickerOpen || aiDrawerOpen;

  useEffect(() => {
    if (viewMode !== 'compare' || !activeWorkspaceId) return;

    const syncRects = () => {
      const compareRects: Record<string, Rect> = {};
      for (const card of activeCompareCards) {
        const el = slotRefs.current[card.id];
        if (!el) continue;
        const r = el.getBoundingClientRect();
        compareRects[card.id] = {
          x: Math.round(r.left),
          y: Math.round(r.top),
          width: Math.round(r.width),
          height: Math.round(r.height)
        };
      }
      void window.openvelocity.syncCanvasViews({
        workspaceId: activeWorkspaceId,
        viewportRect: { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight },
        camera: { x: 0, y: 0, zoom: 1 },
        overlayActive,
        interacting: false,
        mode: 'compare',
        compareIds: activeCompareCards.map((c) => c.id),
        compareRects
      });
    };

    syncRects();
    window.addEventListener('resize', syncRects);
    const timer = setTimeout(syncRects, 80);
    return () => {
      window.removeEventListener('resize', syncRects);
      clearTimeout(timer);
    };
  }, [viewMode, activeWorkspaceId, activeCompareCards, overlayActive]);

  return (
    <div className="flex flex-1 flex-col overflow-hidden" style={{ backgroundColor: 'var(--ov-bg-primary)' }}>
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5"
        style={{
          backgroundColor: 'var(--ov-bg-secondary)',
          borderColor: 'var(--ov-border-primary)'
        }}
      >
        <div className="flex items-center gap-2 text-xs font-semibold">
          <Columns2 size={15} style={{ color: 'var(--ov-accent-primary)' }} />
          <span>Visual Side-by-Side Comparison ({activeCompareCards.length}/4)</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {websiteCards.map((c) => {
            const active = compareIds.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => toggleCompareId(c.id)}
                className="max-w-[160px] truncate rounded-lg border px-2.5 py-1"
                style={{
                  borderColor: active ? 'var(--ov-accent-primary)' : 'var(--ov-border-primary)',
                  backgroundColor: active ? 'var(--ov-accent-secondary)' : 'var(--ov-surface-primary)'
                }}
              >
                {c.title}
              </button>
            );
          })}
          <label className="flex items-center gap-1.5 px-2">
            <input
              type="checkbox"
              checked={syncScroll}
              onChange={(e) => setSyncScroll(e.target.checked)}
            />
            Sync Scroll
          </label>
          <button
            type="button"
            onClick={() => setAIDrawerOpen(true)}
            className="flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold"
            style={{
              backgroundColor: 'var(--ov-accent-primary)',
              color: 'var(--ov-accent-text)'
            }}
          >
            <Sparkles size={13} /> AI Compare
          </button>
        </div>
      </div>

      {activeCompareCards.length === 0 ? (
        <div className="flex flex-1 items-center justify-center text-sm" style={{ color: 'var(--ov-text-muted)' }}>
          Select 2 or more website cards above to compare live side-by-side.
        </div>
      ) : (
        <div
          className="grid flex-1 gap-2 p-2"
          style={{
            gridTemplateColumns: `repeat(${activeCompareCards.length}, minmax(0, 1fr))`
          }}
        >
          {activeCompareCards.map((card) => (
            <div
              key={card.id}
              className="flex flex-col overflow-hidden rounded-xl border"
              style={{
                backgroundColor: 'var(--ov-card-bg)',
                borderColor: 'var(--ov-border-primary)'
              }}
            >
              <div
                className="flex h-9 items-center justify-between border-b px-3 text-xs"
                style={{
                  backgroundColor: 'var(--ov-card-header)',
                  borderColor: 'var(--ov-border-primary)'
                }}
              >
                <span className="truncate font-semibold">{card.title}</span>
                <button
                  type="button"
                  onClick={() => void window.openvelocity.cardAction(card.id, 'reload')}
                  className="rounded p-1 opacity-70 hover:opacity-100"
                >
                  <RefreshCw size={12} />
                </button>
              </div>
              <div
                ref={(el) => {
                  slotRefs.current[card.id] = el;
                }}
                className="flex-1"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
