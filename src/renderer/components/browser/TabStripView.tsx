import React, { useEffect, useRef, useState } from 'react';
import { Globe, LayoutGrid, Lock, Pin, Plus, RotateCcw, Shield, X } from 'lucide-react';
import type { Rect } from '@shared/types';
import { useAppStore } from '@renderer/store/useAppStore';

export const TabStripView: React.FC = () => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [viewportRect, setViewportRect] = useState<Rect>({ x: 0, y: 0, width: 800, height: 600 });

  const {
    activeWorkspaceId,
    tabs,
    closedTabs,
    viewMode,
    commandPaletteOpen,
    shortcutsModalOpen,
    themePickerOpen,
    onboardingOpen,
    aiDrawerOpen,
    createTab,
    activateTab,
    closeTab,
    reopenClosedTab,
    togglePinTab,
    promoteTabToCanvas
  } = useAppStore();

  const activeTab = tabs.find((t) => t.active) ?? tabs[0] ?? null;
  const overlayOpen =
    commandPaletteOpen || shortcutsModalOpen || themePickerOpen || onboardingOpen || aiDrawerOpen;

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setViewportRect({
        x: Math.round(r.left),
        y: Math.round(r.top),
        width: Math.round(r.width),
        height: Math.round(r.height)
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  useEffect(() => {
    if (!activeWorkspaceId) return;
    void window.openvelocity.syncTabView({
      workspaceId: activeWorkspaceId,
      tabId: activeTab?.id ?? null,
      viewportRect,
      visible: viewMode === 'tabs' && !overlayOpen
    });
  }, [activeWorkspaceId, activeTab?.id, viewportRect, viewMode, overlayOpen]);

  return (
    <div className="flex flex-1 flex-col overflow-hidden" style={{ backgroundColor: 'var(--ov-bg-primary)' }}>
      {/* Traditional Tab Bar */}
      <div
        className="flex h-10 shrink-0 items-center gap-1 overflow-x-auto border-b px-2"
        style={{
          backgroundColor: 'var(--ov-bg-tertiary)',
          borderColor: 'var(--ov-border-primary)'
        }}
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab?.id;
          return (
            <div
              key={tab.id}
              onClick={() => void activateTab(tab.id)}
              className="group flex h-7 max-w-[220px] min-w-[120px] cursor-pointer items-center gap-1.5 rounded-lg border px-2 text-xs transition-colors"
              style={{
                backgroundColor: isActive ? 'var(--ov-surface-primary)' : 'transparent',
                borderColor: isActive ? 'var(--ov-border-secondary)' : 'transparent',
                color: isActive ? 'var(--ov-text-primary)' : 'var(--ov-text-muted)'
              }}
            >
              {tab.isPrivate ? (
                <Shield size={12} style={{ color: 'var(--ov-warning)' }} />
              ) : (
                <Globe size={12} className="shrink-0 opacity-75" />
              )}
              <span className="flex-1 truncate">{tab.title}</span>
              <button
                type="button"
                title={tab.isPinned ? 'Unpin Tab' : 'Pin Tab'}
                onClick={(e) => {
                  e.stopPropagation();
                  void togglePinTab(tab.id);
                }}
                className="rounded p-0.5 opacity-0 group-hover:opacity-80 hover:!opacity-100"
                style={tab.isPinned ? { opacity: 1, color: 'var(--ov-accent-primary)' } : undefined}
              >
                <Pin size={11} />
              </button>
              <button
                type="button"
                title="Send Tab to Spatial Canvas"
                onClick={(e) => {
                  e.stopPropagation();
                  void promoteTabToCanvas(tab.id);
                }}
                className="rounded p-0.5 opacity-0 group-hover:opacity-80 hover:!opacity-100"
              >
                <LayoutGrid size={11} />
              </button>
              <button
                type="button"
                title="Close Tab"
                onClick={(e) => {
                  e.stopPropagation();
                  void closeTab(tab.id);
                }}
                className="rounded p-0.5 opacity-60 hover:opacity-100"
              >
                <X size={11} />
              </button>
            </div>
          );
        })}

        <button
          type="button"
          title="New Standard Tab"
          onClick={() => void createTab('openvelocity://newtab', false)}
          className="rounded-lg p-1.5 opacity-75 hover:bg-white/10 hover:opacity-100"
        >
          <Plus size={14} />
        </button>
        <button
          type="button"
          title="New Private Tab"
          onClick={() => void createTab('openvelocity://newtab', true)}
          className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] opacity-80 hover:bg-white/10 hover:opacity-100"
        >
          <Lock size={12} /> Private
        </button>
        {closedTabs.length > 0 && (
          <button
            type="button"
            title="Reopen Closed Tab"
            onClick={() => void reopenClosedTab()}
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] opacity-80 hover:bg-white/10 hover:opacity-100"
          >
            <RotateCcw size={12} /> Reopen
          </button>
        )}
      </div>

      {/* Live WebContentsView Host Container */}
      <div ref={hostRef} className="relative flex-1 overflow-hidden">
        {!activeTab && (
          <div className="flex h-full items-center justify-center text-sm" style={{ color: 'var(--ov-text-muted)' }}>
            Open a tab or switch back to Spatial Canvas.
          </div>
        )}
      </div>
    </div>
  );
};
