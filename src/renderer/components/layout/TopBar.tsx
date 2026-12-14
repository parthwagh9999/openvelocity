import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ChevronDown,
  Columns,
  Globe,
  Keyboard,
  LayoutGrid,
  Minus,
  Palette,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Square,
  X
} from 'lucide-react';
import { useAppStore } from '@renderer/store/useAppStore';
import { ThemePreviewSelector } from '@renderer/themes/ThemePreviewSelector';
import { useTheme } from '@renderer/themes/ThemeProvider';

export const TopBar: React.FC = () => {
  const {
    preferences,
    workspaces,
    activeWorkspaceId,
    objects,
    tabs,
    cardRuntime,
    viewMode,
    selectedObjectIds,
    themePickerOpen,
    aiDrawerOpen,
    setPreferences,
    switchWorkspace,
    setViewMode,
    setSidebarSection,
    executeSpatialInput,
    setAddWebsiteOpen,
    setThemePickerOpen,
    setAIDrawerOpen,
    setCommandPaletteOpen,
    setShortcutsModalOpen,
    refreshLibraryData
  } = useAppStore();

  const { resolvedThemeId } = useTheme();
  const [address, setAddress] = useState('');
  const [wsMenuOpen, setWsMenuOpen] = useState(false);

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId);
  const selectedCard = objects.find(
    (o) => selectedObjectIds.includes(o.id) && o.type === 'website'
  );
  const activeTab = tabs.find((t) => t.active);

  const currentUrl =
    viewMode === 'tabs'
      ? activeTab?.url ?? 'openvelocity://newtab'
      : selectedCard
        ? cardRuntime[selectedCard.id]?.url ?? selectedCard.url ?? 'openvelocity://newtab'
        : '';

  useEffect(() => {
    setAddress(currentUrl);
  }, [currentUrl]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const input = address.trim();
    if (!input) return;

    if (viewMode === 'tabs' && activeTab) {
      await window.openvelocity.navigateTab(activeTab.id, input);
    } else {
      await executeSpatialInput(input, false);
    }
  };

  const handleNavAction = async (action: 'back' | 'forward' | 'reload') => {
    if (viewMode === 'tabs' && activeTab) {
      await window.openvelocity.tabAction(activeTab.id, action);
    } else if (selectedCard) {
      await window.openvelocity.cardAction(selectedCard.id, action);
    }
  };

  const handleBookmarkCurrent = async () => {
    const target =
      viewMode === 'tabs' && activeTab
        ? { title: activeTab.title, url: activeTab.url, faviconUrl: activeTab.faviconUrl }
        : selectedCard
          ? {
              title: cardRuntime[selectedCard.id]?.title || selectedCard.title,
              url: cardRuntime[selectedCard.id]?.url || selectedCard.url || '',
              faviconUrl: selectedCard.faviconUrl
            }
          : null;
    if (!target || !target.url || target.url.startsWith('openvelocity://')) return;
    await window.openvelocity.addBookmark({
      workspaceId: activeWorkspaceId,
      title: target.title || target.url,
      url: target.url,
      faviconUrl: target.faviconUrl,
      folder: activeWorkspace?.name || 'General',
      tags: []
    });
    await refreshLibraryData();
  };

  return (
    <header
      className="ov-drag-region relative z-40 flex h-12 shrink-0 items-center gap-2 border-b px-3"
      style={{
        backgroundColor: 'var(--ov-bg-secondary)',
        borderColor: 'var(--ov-border-primary)',
        color: 'var(--ov-text-primary)'
      }}
    >
      {/* Brand + Workspace Switcher */}
      <div className="ov-no-drag flex items-center gap-2">
        <div className="flex items-center gap-2 pr-1">
          <div
            className="flex h-7 w-7 items-center justify-center rounded-lg text-xs font-black tracking-tight"
            style={{
              background: 'var(--ov-gradient-accent)',
              color: 'var(--ov-accent-text)'
            }}
          >
            OV
          </div>
          <span className="hidden text-xs font-extrabold tracking-widest uppercase xl:inline">
            OPENVELOCITY
          </span>
        </div>

        <div className="relative">
          <button
            type="button"
            data-testid="workspace-switcher"
            onClick={() => setWsMenuOpen((v) => !v)}
            className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors hover:opacity-90"
            style={{
              backgroundColor: 'var(--ov-surface-primary)',
              borderColor: 'var(--ov-border-primary)'
            }}
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: activeWorkspace?.color || 'var(--ov-accent-primary)' }}
            />
            <span className="max-w-[140px] truncate">{activeWorkspace?.name || 'Workspace'}</span>
            <ChevronDown size={13} className="opacity-65" />
          </button>

          {wsMenuOpen && (
            <div
              className="absolute top-9 left-0 z-50 w-60 rounded-xl border p-1.5 shadow-2xl"
              style={{
                backgroundColor: 'var(--ov-surface-elevated)',
                borderColor: 'var(--ov-border-primary)'
              }}
            >
              <div className="px-2 py-1 text-[10px] font-semibold tracking-wider uppercase" style={{ color: 'var(--ov-text-muted)' }}>
                Workspaces
              </div>
              {workspaces.map((ws) => (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => {
                    setWsMenuOpen(false);
                    void switchWorkspace(ws.id);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-white/10"
                  style={{
                    backgroundColor: ws.id === activeWorkspaceId ? 'var(--ov-selection-bg)' : undefined
                  }}
                >
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: ws.color }} />
                  <span className="flex-1 truncate">{ws.name}</span>
                </button>
              ))}
              <div className="my-1 h-px" style={{ backgroundColor: 'var(--ov-border-primary)' }} />
              <button
                type="button"
                onClick={() => {
                  setWsMenuOpen(false);
                  setSidebarSection('workspaces');
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium"
                style={{ color: 'var(--ov-accent-primary)' }}
              >
                <Plus size={13} /> Manage Workspaces
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Navigation Buttons */}
      <div className="ov-no-drag flex items-center gap-0.5">
        <button
          type="button"
          title="Back"
          onClick={() => void handleNavAction('back')}
          className="rounded-lg p-1.5 opacity-80 hover:bg-white/10 hover:opacity-100"
        >
          <ArrowLeft size={15} />
        </button>
        <button
          type="button"
          title="Forward"
          onClick={() => void handleNavAction('forward')}
          className="rounded-lg p-1.5 opacity-80 hover:bg-white/10 hover:opacity-100"
        >
          <ArrowRight size={15} />
        </button>
        <button
          type="button"
          title="Reload"
          onClick={() => void handleNavAction('reload')}
          className="rounded-lg p-1.5 opacity-80 hover:bg-white/10 hover:opacity-100"
        >
          <RefreshCw size={14} />
        </button>
      </div>

      {/* Omnibox */}
      <form onSubmit={handleSubmit} className="ov-no-drag flex flex-1 items-center">
        <div
          className="flex h-8 w-full items-center gap-2 rounded-lg border px-2.5 transition-colors focus-within:ring-2"
          style={{
            backgroundColor: 'var(--ov-bg-primary)',
            borderColor: 'var(--ov-border-primary)'
          }}
        >
          <Globe size={14} style={{ color: 'var(--ov-text-muted)' }} />
          <input
            data-testid="omnibox-input"
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Enter URL, multiple sites (e.g. YouTube, Amazon, Etsy), or search..."
            className="w-full bg-transparent text-xs outline-none"
            style={{ color: 'var(--ov-text-primary)' }}
          />
          <button
            type="button"
            title="Bookmark current page"
            onClick={() => void handleBookmarkCurrent()}
            className="rounded p-1 opacity-70 hover:opacity-100"
          >
            <Bookmark size={13} />
          </button>
          <button
            type="button"
            title="Command Palette (Ctrl+K)"
            onClick={() => setCommandPaletteOpen(true)}
            className="hidden items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] opacity-70 hover:opacity-100 md:flex"
            style={{ borderColor: 'var(--ov-border-primary)', color: 'var(--ov-text-muted)' }}
          >
            <Search size={10} /> Ctrl+K
          </button>
        </div>
      </form>

      {/* Primary Toolbar Actions */}
      <div className="ov-no-drag flex items-center gap-1.5">
        <button
          type="button"
          data-testid="new-website-btn"
          onClick={() => {
            setViewMode('canvas');
            setSidebarSection('canvas');
            setAddWebsiteOpen(true);
          }}
          className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90"
          style={{
            backgroundColor: 'var(--ov-accent-primary)',
            color: 'var(--ov-accent-text)'
          }}
        >
          <Plus size={14} /> <span className="hidden sm:inline">Add Website</span>
        </button>

        {/* Canvas vs Traditional Tabs Toggle */}
        <div
          className="flex items-center rounded-lg border p-0.5"
          style={{
            backgroundColor: 'var(--ov-bg-primary)',
            borderColor: 'var(--ov-border-primary)'
          }}
        >
          <button
            type="button"
            data-testid="mode-canvas-btn"
            onClick={() => setViewMode('canvas')}
            className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium"
            style={
              viewMode === 'canvas'
                ? { backgroundColor: 'var(--ov-accent-secondary)', color: 'var(--ov-accent-primary)' }
                : { color: 'var(--ov-text-muted)' }
            }
          >
            <LayoutGrid size={13} /> Canvas
          </button>
          <button
            type="button"
            data-testid="mode-tabs-btn"
            onClick={() => setViewMode('tabs')}
            className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium"
            style={
              viewMode === 'tabs'
                ? { backgroundColor: 'var(--ov-accent-secondary)', color: 'var(--ov-accent-primary)' }
                : { color: 'var(--ov-text-muted)' }
            }
          >
            <Columns size={13} /> Tabs
          </button>
        </div>

        <button
          type="button"
          title="AI Assistant"
          onClick={() => setAIDrawerOpen(!aiDrawerOpen)}
          className="rounded-lg border p-1.5 transition-colors"
          style={{
            borderColor: aiDrawerOpen ? 'var(--ov-accent-primary)' : 'var(--ov-border-primary)',
            backgroundColor: aiDrawerOpen ? 'var(--ov-accent-secondary)' : 'var(--ov-surface-primary)',
            color: aiDrawerOpen ? 'var(--ov-accent-primary)' : 'var(--ov-text-primary)'
          }}
        >
          <Sparkles size={15} />
        </button>

        {/* Theme Selector Popover */}
        <div className="relative">
          <button
            type="button"
            data-testid="theme-selector-btn"
            title={`Theme (${resolvedThemeId.toUpperCase()})`}
            onClick={() => setThemePickerOpen(!themePickerOpen)}
            className="flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium"
            style={{
              borderColor: themePickerOpen ? 'var(--ov-accent-primary)' : 'var(--ov-border-primary)',
              backgroundColor: 'var(--ov-surface-primary)'
            }}
          >
            <Palette size={14} style={{ color: 'var(--ov-accent-primary)' }} />
            <span className="hidden uppercase lg:inline">{resolvedThemeId}</span>
          </button>

          {themePickerOpen && (
            <div
              className="fixed top-14 right-4 z-50 w-[560px] max-w-[95vw] rounded-2xl border p-4 shadow-2xl"
              style={{
                backgroundColor: 'var(--ov-surface-elevated)',
                borderColor: 'var(--ov-border-primary)'
              }}
            >
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold">Visual Theme</h3>
                  <p className="text-xs" style={{ color: 'var(--ov-text-muted)' }}>
                    Six cohesive visual identities applied instantaneously across every surface.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setThemePickerOpen(false)}
                  className="rounded-lg p-1 hover:bg-white/10"
                >
                  <X size={16} />
                </button>
              </div>
              <ThemePreviewSelector
                selected={preferences.theme}
                onSelect={(theme) => void setPreferences({ theme })}
                compact
              />
            </div>
          )}
        </div>

        <button
          type="button"
          data-testid="shortcuts-btn"
          title="Keyboard Shortcuts (Ctrl+/)"
          onClick={() => setShortcutsModalOpen(true)}
          className="rounded-lg p-1.5 opacity-80 hover:bg-white/10 hover:opacity-100"
        >
          <Keyboard size={15} />
        </button>

        <button
          type="button"
          title="Settings (Ctrl+,)"
          onClick={() => setSidebarSection('settings')}
          className="rounded-lg p-1.5 opacity-80 hover:bg-white/10 hover:opacity-100"
        >
          <Settings size={15} />
        </button>

        {/* Window Controls (Windows / Linux) */}
        <div className="ml-1 flex items-center gap-0.5 border-l pl-2" style={{ borderColor: 'var(--ov-border-primary)' }}>
          <button
            type="button"
            title="Minimize"
            onClick={() => void window.openvelocity.windowControl('minimize')}
            className="rounded p-1.5 opacity-75 hover:bg-white/10 hover:opacity-100"
          >
            <Minus size={13} />
          </button>
          <button
            type="button"
            title="Maximize"
            onClick={() => void window.openvelocity.windowControl('maximize')}
            className="rounded p-1.5 opacity-75 hover:bg-white/10 hover:opacity-100"
          >
            <Square size={11} />
          </button>
          <button
            type="button"
            title="Close"
            onClick={() => void window.openvelocity.windowControl('close')}
            className="rounded p-1.5 opacity-75 hover:bg-red-500/80 hover:text-white hover:opacity-100"
          >
            <X size={13} />
          </button>
        </div>
      </div>
    </header>
  );
};
