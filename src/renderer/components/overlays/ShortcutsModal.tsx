import React, { useMemo, useState } from 'react';
import { Keyboard, Search, X } from 'lucide-react';
import { useAppStore } from '@renderer/store/useAppStore';
import { SHORTCUT_CATALOG, formatShortcutKeys, type ShortcutCategory } from '@shared/shortcuts';

const CATEGORY_ORDER: ShortcutCategory[] = [
  'Navigation',
  'Windows & Tabs',
  'Spatial Canvas',
  'Panels & Views'
];

export const ShortcutsModal: React.FC = () => {
  const { shortcutsModalOpen, setShortcutsModalOpen } = useAppStore();
  const [query, setQuery] = useState('');

  const isMac = useMemo(
    () => typeof navigator !== 'undefined' && navigator.platform.toLowerCase().includes('mac'),
    []
  );

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = SHORTCUT_CATALOG.filter(
      (s) =>
        !q ||
        s.label.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.keys.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
    );
    return CATEGORY_ORDER.map((category) => ({
      category,
      items: filtered.filter((item) => item.category === category)
    })).filter((g) => g.items.length > 0);
  }, [query]);

  if (!shortcutsModalOpen) return null;

  return (
    <div
      data-testid="shortcuts-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={() => setShortcutsModalOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[84vh] w-[760px] max-w-[94vw] flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--ov-surface-elevated)',
          borderColor: 'var(--ov-border-primary)',
          color: 'var(--ov-text-primary)'
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{ borderColor: 'var(--ov-border-primary)' }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--ov-accent-secondary)', color: 'var(--ov-accent-primary)' }}
            >
              <Keyboard size={16} />
            </div>
            <div>
              <h2 className="text-sm font-bold">Keyboard Shortcuts</h2>
              <p className="text-[11px]" style={{ color: 'var(--ov-text-muted)' }}>
                Browser, window recovery, and spatial canvas controls work anywhere in OPENVELOCITY
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Keyboard Shortcuts"
            onClick={() => setShortcutsModalOpen(false)}
            className="rounded-lg p-1.5 opacity-75 hover:bg-white/10 hover:opacity-100"
          >
            <X size={16} />
          </button>
        </div>

        {/* Search */}
        <div
          className="flex items-center gap-2 border-b px-5 py-2.5"
          style={{ borderColor: 'var(--ov-border-primary)', backgroundColor: 'var(--ov-bg-secondary)' }}
        >
          <Search size={14} style={{ color: 'var(--ov-text-muted)' }} />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter shortcuts (e.g. reopen, zoom, bookmark, tab)..."
            className="flex-1 bg-transparent text-xs outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-[11px] opacity-70 hover:opacity-100"
            >
              Clear
            </button>
          )}
        </div>

        {/* Shortcut Grid */}
        <div className="grid gap-5 overflow-y-auto p-5 md:grid-cols-2">
          {grouped.map((group) => (
            <div key={group.category} className="space-y-2">
              <h3
                className="text-[10px] font-bold tracking-wider uppercase"
                style={{ color: 'var(--ov-accent-primary)' }}
              >
                {group.category}
              </h3>
              <div
                className="divide-y rounded-xl border"
                style={{
                  borderColor: 'var(--ov-border-primary)',
                  backgroundColor: 'var(--ov-surface-primary)'
                }}
              >
                {group.items.map((item) => {
                  const combo = formatShortcutKeys(item, isMac);
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                      style={{ borderColor: 'var(--ov-border-primary)' }}
                    >
                      <div className="min-w-0">
                        <div className="font-medium">{item.label}</div>
                        <div className="truncate text-[10px]" style={{ color: 'var(--ov-text-muted)' }}>
                          {item.description}
                        </div>
                      </div>
                      <kbd
                        className="shrink-0 rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold"
                        style={{
                          backgroundColor: 'var(--ov-bg-primary)',
                          borderColor: 'var(--ov-border-primary)',
                          color: 'var(--ov-text-primary)'
                        }}
                      >
                        {combo}
                      </kbd>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          {grouped.length === 0 && (
            <div className="col-span-2 py-10 text-center text-xs" style={{ color: 'var(--ov-text-muted)' }}>
              No shortcuts matched &ldquo;{query}&rdquo;.
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-between border-t px-5 py-2.5 text-[11px]"
          style={{
            borderColor: 'var(--ov-border-primary)',
            backgroundColor: 'var(--ov-bg-secondary)',
            color: 'var(--ov-text-muted)'
          }}
        >
          <span>Additional canvas gestures: Space+Drag to pan, Scroll to zoom, Shift+Drag for marquee select</span>
          <span>Press Esc or Ctrl+/ to close</span>
        </div>
      </div>
    </div>
  );
};
