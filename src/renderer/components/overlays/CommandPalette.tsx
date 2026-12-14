import React, { useMemo, useState } from 'react';
import {
  ExternalLink,
  Globe,
  History,
  Keyboard,
  Layers,
  Palette,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  X
} from 'lucide-react';
import { useAppStore } from '@renderer/store/useAppStore';
import { THEME_LIST } from '@renderer/themes/tokens';

interface PaletteItem {
  id: string;
  label: string;
  subtitle?: string;
  category: string;
  shortcut?: string;
  previewSnapshot?: string | null;
  previewFavicon?: string | null;
  actionLabel?: string;
  icon: React.ReactNode;
  run: () => void;
}

export const CommandPalette: React.FC = () => {
  const {
    commandPaletteOpen,
    workspaces,
    objects,
    tabs,
    bookmarks,
    history,
    cardRuntime,
    viewMode,
    selectedObjectIds,
    setCommandPaletteOpen,
    setShortcutsModalOpen,
    setAddWebsiteOpen,
    createCanvasNote,
    switchWorkspace,
    setPreferences,
    focusCardInView,
    toggleFullPageCard,
    activateTab,
    setViewMode,
    setSidebarSection,
    toggleSidebar,
    toggleInspector,
    fitCanvasObjects,
    resetCanvasZoom,
    reopenLastClosedWindow,
    setAIDrawerOpen
  } = useAppStore();

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const all: PaletteItem[] = [
      ...objects
        .filter((o) => o.type === 'website')
        .map((o) => {
          const rt = cardRuntime[o.id];
          const title = rt?.title || o.title || o.url || 'Website Card';
          const url = rt?.url || o.url || '';
          return {
            id: `obj-${o.id}`,
            label: title,
            subtitle: url,
            category: 'Canvas Cards',
            previewSnapshot: rt?.snapshotDataUrl ?? null,
            previewFavicon: rt?.faviconUrl ?? o.faviconUrl,
            actionLabel: 'Focus on Canvas',
            icon: <Globe size={14} />,
            run: () => {
              setViewMode('canvas');
              setSidebarSection('canvas');
              focusCardInView(o.id);
            }
          };
        }),
      ...tabs.map((t) => ({
        id: `tab-${t.id}`,
        label: t.title || t.url,
        subtitle: t.url,
        category: 'Open Tabs',
        previewFavicon: t.faviconUrl,
        actionLabel: 'Switch to Tab',
        icon: <ExternalLink size={14} />,
        run: () => {
          setSidebarSection('canvas');
          setViewMode('tabs');
          void activateTab(t.id);
        }
      })),
      {
        id: 'cmd-new-card',
        label: 'Add Website to Canvas',
        category: 'Canvas',
        shortcut: 'Ctrl+T',
        icon: <Plus size={14} />,
        run: () => {
          setViewMode('canvas');
          setSidebarSection('canvas');
          setAddWebsiteOpen(true);
        }
      },
      {
        id: 'cmd-reopen-closed',
        label: 'Reopen Last Closed Window',
        category: 'Recovery',
        shortcut: 'Ctrl+Shift+T',
        icon: <RotateCcw size={14} />,
        run: () => void reopenLastClosedWindow()
      },
      {
        id: 'cmd-new-sticky',
        label: 'New Sticky Note',
        category: 'Canvas',
        shortcut: 'N',
        icon: <Plus size={14} />,
        run: () => void createCanvasNote('sticky')
      },
      {
        id: 'cmd-new-group',
        label: 'New Visual Group',
        category: 'Canvas',
        shortcut: 'G',
        icon: <Plus size={14} />,
        run: () => void createCanvasNote('group')
      },
      {
        id: 'cmd-full-page',
        label: 'Show Entire Selected Website Page (No Scroll)',
        category: 'Canvas',
        icon: <Layers size={14} />,
        run: () => {
          const targetId =
            selectedObjectIds.find((id) =>
              objects.some((o) => o.id === id && o.type === 'website')
            ) ?? objects.find((o) => o.type === 'website')?.id;
          if (targetId) void toggleFullPageCard(targetId);
        }
      },
      {
        id: 'cmd-fit-all',
        label: 'Fit All Canvas Objects to Screen',
        category: 'Canvas',
        shortcut: 'Ctrl+Shift+1',
        icon: <Layers size={14} />,
        run: () => fitCanvasObjects()
      },
      {
        id: 'cmd-reset-zoom',
        label: 'Reset Canvas Zoom to 100%',
        category: 'Canvas',
        shortcut: 'Ctrl+0',
        icon: <Layers size={14} />,
        run: () => resetCanvasZoom()
      },
      {
        id: 'cmd-toggle-mode',
        label:
          viewMode === 'canvas' ? 'Switch to Traditional Tabs Mode' : 'Switch to Spatial Canvas Mode',
        category: 'View',
        shortcut: 'Ctrl+Shift+M',
        icon: <Layers size={14} />,
        run: () => {
          setSidebarSection('canvas');
          setViewMode(viewMode === 'canvas' ? 'tabs' : 'canvas');
        }
      },
      {
        id: 'cmd-toggle-sidebar',
        label: 'Toggle Left Sidebar',
        category: 'View',
        shortcut: 'Ctrl+\\',
        icon: <Layers size={14} />,
        run: () => toggleSidebar()
      },
      {
        id: 'cmd-toggle-inspector',
        label: 'Toggle Contextual Inspector',
        category: 'View',
        shortcut: 'Ctrl+.',
        icon: <Layers size={14} />,
        run: () => toggleInspector()
      },
      {
        id: 'cmd-shortcuts',
        label: 'Show Keyboard Shortcuts',
        category: 'Help',
        shortcut: 'Ctrl+/',
        icon: <Keyboard size={14} />,
        run: () => setShortcutsModalOpen(true)
      },
      {
        id: 'cmd-ai',
        label: 'Toggle AI Assistant',
        category: 'AI',
        shortcut: 'Ctrl+Shift+I',
        icon: <Sparkles size={14} />,
        run: () => setAIDrawerOpen(true)
      },
      ...THEME_LIST.map((t) => ({
        id: `theme-${t.id}`,
        label: `Switch Theme: ${t.name}`,
        subtitle: t.tagline,
        category: 'Themes',
        icon: <Palette size={14} />,
        run: () => void setPreferences({ theme: t.id })
      })),
      ...workspaces.map((w) => ({
        id: `ws-${w.id}`,
        label: `Workspace: ${w.name}`,
        category: 'Workspaces',
        icon: <Layers size={14} />,
        run: () => void switchWorkspace(w.id)
      })),
      ...bookmarks.map((b) => ({
        id: `bm-${b.id}`,
        label: b.title,
        subtitle: b.url,
        category: 'Bookmarks',
        actionLabel: 'Open on Canvas',
        icon: <Globe size={14} />,
        run: () => {
          setViewMode('canvas');
          setSidebarSection('canvas');
          void useAppStore.getState().createWebsiteCard(b.url);
        }
      })),
      ...history.slice(0, 12).map((h) => ({
        id: `hist-${h.id}`,
        label: h.title || h.url,
        subtitle: h.url,
        category: 'History',
        actionLabel: 'Open on Canvas',
        icon: <History size={14} />,
        run: () => {
          setViewMode('canvas');
          setSidebarSection('canvas');
          void useAppStore.getState().createWebsiteCard(h.url);
        }
      }))
    ];

    return all
      .filter(
        (item) =>
          !q ||
          item.label.toLowerCase().includes(q) ||
          (item.subtitle && item.subtitle.toLowerCase().includes(q)) ||
          item.category.toLowerCase().includes(q)
      )
      .slice(0, 28);
  }, [
    query,
    objects,
    tabs,
    workspaces,
    bookmarks,
    history,
    cardRuntime,
    viewMode,
    setAddWebsiteOpen,
    createCanvasNote,
    switchWorkspace,
    setPreferences,
    focusCardInView,
    activateTab,
    setViewMode,
    setSidebarSection,
    toggleSidebar,
    toggleInspector,
    fitCanvasObjects,
    resetCanvasZoom,
    reopenLastClosedWindow,
    setShortcutsModalOpen,
    setAIDrawerOpen,
    toggleFullPageCard,
    selectedObjectIds
  ]);

  if (!commandPaletteOpen) return null;

  const safeIdx = Math.min(activeIndex, Math.max(0, items.length - 1));
  const highlighted = items[safeIdx] ?? null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 pt-16 backdrop-blur-sm"
      onClick={() => setCommandPaletteOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[840px] max-w-[94vw] overflow-hidden rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--ov-surface-elevated)',
          borderColor: 'var(--ov-border-primary)',
          color: 'var(--ov-text-primary)'
        }}
      >
        <div
          className="flex items-center gap-2 border-b px-4 py-3"
          style={{ borderColor: 'var(--ov-border-primary)' }}
        >
          <Search size={16} style={{ color: 'var(--ov-accent-primary)' }} />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((i) => (items.length ? (i + 1) % items.length : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
              } else if (e.key === 'Enter' && highlighted) {
                e.preventDefault();
                setCommandPaletteOpen(false);
                highlighted.run();
              }
            }}
            placeholder="Search open cards, tabs, history, bookmarks, workspaces, and commands..."
            className="flex-1 bg-transparent text-sm outline-none"
          />
          <button type="button" onClick={() => setCommandPaletteOpen(false)}>
            <X size={16} />
          </button>
        </div>

        <div className="grid max-h-[420px] grid-cols-1 md:grid-cols-12">
          {/* Left Result List */}
          <div
            className="max-h-[420px] overflow-y-auto border-r p-2 md:col-span-7"
            style={{ borderColor: 'var(--ov-border-primary)' }}
          >
            {items.map((item, idx) => {
              const selected = idx === safeIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    setCommandPaletteOpen(false);
                    item.run();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs"
                  style={
                    selected
                      ? { backgroundColor: 'var(--ov-selection-bg)' }
                      : undefined
                  }
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span style={{ color: 'var(--ov-accent-primary)' }}>{item.icon}</span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{item.label}</span>
                      {item.subtitle && (
                        <span
                          className="block truncate text-[10px]"
                          style={{ color: 'var(--ov-text-muted)' }}
                        >
                          {item.subtitle}
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    {item.shortcut && (
                      <kbd
                        className="rounded border px-1.5 py-0.5 font-mono text-[10px]"
                        style={{
                          borderColor: 'var(--ov-border-primary)',
                          backgroundColor: 'var(--ov-bg-primary)',
                          color: 'var(--ov-text-secondary)'
                        }}
                      >
                        {item.shortcut}
                      </kbd>
                    )}
                    <span className="text-[10px] uppercase" style={{ color: 'var(--ov-text-muted)' }}>
                      {item.category}
                    </span>
                  </span>
                </button>
              );
            })}
            {items.length === 0 && (
              <div className="py-10 text-center text-xs" style={{ color: 'var(--ov-text-muted)' }}>
                No matching cards, history, or commands.
              </div>
            )}
          </div>

          {/* Right Live Preview Pane */}
          <div
            className="hidden flex-col justify-between p-4 md:col-span-5 md:flex"
            style={{ backgroundColor: 'var(--ov-bg-secondary)' }}
          >
            {highlighted ? (
              <>
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    {highlighted.previewFavicon ? (
                      <img src={highlighted.previewFavicon} alt="" className="h-4 w-4 rounded-sm" />
                    ) : (
                      <span style={{ color: 'var(--ov-accent-primary)' }}>{highlighted.icon}</span>
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold">{highlighted.label}</div>
                      {highlighted.subtitle && (
                        <div className="truncate text-[10px]" style={{ color: 'var(--ov-text-muted)' }}>
                          {highlighted.subtitle}
                        </div>
                      )}
                    </div>
                  </div>
                  {highlighted.previewSnapshot ? (
                    <div
                      className="overflow-hidden rounded-xl border shadow-md"
                      style={{ borderColor: 'var(--ov-border-primary)' }}
                    >
                      <img
                        src={highlighted.previewSnapshot}
                        alt={highlighted.label}
                        className="h-52 w-full object-cover object-top"
                      />
                    </div>
                  ) : (
                    <div
                      className="flex h-44 flex-col items-center justify-center rounded-xl border p-4 text-center text-xs"
                      style={{
                        borderColor: 'var(--ov-border-primary)',
                        backgroundColor: 'var(--ov-surface-primary)',
                        color: 'var(--ov-text-muted)'
                      }}
                    >
                      <span className="mb-1 text-[10px] uppercase">{highlighted.category}</span>
                      <span>{highlighted.subtitle || highlighted.label}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 text-[11px]">
                  <span style={{ color: 'var(--ov-text-muted)' }}>Press Enter to open</span>
                  <button
                    type="button"
                    onClick={() => {
                      setCommandPaletteOpen(false);
                      highlighted.run();
                    }}
                    className="rounded-lg px-3 py-1.5 font-semibold"
                    style={{
                      backgroundColor: 'var(--ov-accent-primary)',
                      color: 'var(--ov-accent-text)'
                    }}
                  >
                    {highlighted.actionLabel || 'Run'}
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};

