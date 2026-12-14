import React from 'react';
import { Check } from 'lucide-react';
import type { ThemeId, ThemePreference } from '@shared/types';
import { THEME_LIST } from './tokens';

interface ThemePreviewSelectorProps {
  selected: ThemePreference;
  onSelect: (theme: ThemePreference) => void;
  allowSystem?: boolean;
  compact?: boolean;
}

export const ThemePreviewSelector: React.FC<ThemePreviewSelectorProps> = ({
  selected,
  onSelect,
  allowSystem = true,
  compact = false
}) => {
  return (
    <div className="space-y-3">
      {allowSystem && (
        <div className="flex items-center justify-between rounded-lg border px-3 py-2 text-xs" style={{
          borderColor: 'var(--ov-border-primary)',
          backgroundColor: 'var(--ov-surface-secondary)',
          color: 'var(--ov-text-secondary)'
        }}>
          <span>Match Operating System Appearance</span>
          <button
            type="button"
            onClick={() => onSelect(selected === 'system' ? 'dark' : 'system')}
            className="rounded-md px-2.5 py-1 font-medium transition-colors"
            style={{
              backgroundColor: selected === 'system' ? 'var(--ov-accent-primary)' : 'var(--ov-bg-tertiary)',
              color: selected === 'system' ? 'var(--ov-accent-text)' : 'var(--ov-text-primary)'
            }}
          >
            {selected === 'system' ? 'System Active' : 'Use System'}
          </button>
        </div>
      )}

      <div className={`grid gap-3 ${compact ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'}`}>
        {THEME_LIST.map((theme) => {
          const isSelected = selected === theme.id;
          const t = theme.tokens;
          return (
            <button
              key={theme.id}
              type="button"
              data-testid={`theme-card-${theme.id}`}
              onClick={() => onSelect(theme.id as ThemeId)}
              className="group relative flex flex-col overflow-hidden rounded-xl border text-left transition-all"
              style={{
                backgroundColor: t['--ov-surface-primary'],
                borderColor: isSelected ? t['--ov-accent-primary'] : t['--ov-border-primary'],
                boxShadow: isSelected ? `0 0 0 2px ${t['--ov-focus-ring']}` : t['--ov-shadow']
              }}
            >
              {/* Miniature Navigation + Canvas Preview */}
              <div
                className="flex h-24 w-full flex-col overflow-hidden border-b"
                style={{
                  backgroundColor: t['--ov-canvas-bg'],
                  borderColor: t['--ov-border-primary'],
                  backgroundImage: `radial-gradient(${t['--ov-canvas-grid']} 1px, transparent 1px)`,
                  backgroundSize: '10px 10px'
                }}
              >
                {/* Mini Topbar */}
                <div
                  className="flex h-5 items-center justify-between border-b px-2"
                  style={{
                    backgroundColor: t['--ov-bg-secondary'],
                    borderColor: t['--ov-border-primary']
                  }}
                >
                  <div className="flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: t['--ov-accent-primary'] }} />
                    <span className="h-1.5 w-10 rounded-full" style={{ backgroundColor: t['--ov-border-secondary'] }} />
                  </div>
                  <span
                    className="h-2.5 w-6 rounded-sm"
                    style={{ background: t['--ov-gradient-accent'] }}
                  />
                </div>

                {/* Mini Canvas with Sample Card & Connector */}
                <div className="relative flex flex-1 items-center justify-center gap-2 p-2">
                  <div
                    className="flex h-12 w-20 flex-col overflow-hidden rounded border"
                    style={{
                      backgroundColor: t['--ov-card-bg'],
                      borderColor: t['--ov-border-primary']
                    }}
                  >
                    <div
                      className="flex h-3 items-center gap-1 border-b px-1"
                      style={{
                        backgroundColor: t['--ov-card-header'],
                        borderColor: t['--ov-border-primary']
                      }}
                    >
                      <span className="h-1 w-1 rounded-full" style={{ backgroundColor: t['--ov-accent-primary'] }} />
                      <span className="h-1 w-8 rounded-full" style={{ backgroundColor: t['--ov-text-muted'] }} />
                    </div>
                    <div className="flex flex-1 flex-col gap-1 p-1.5">
                      <span className="h-1.5 w-12 rounded-full" style={{ backgroundColor: t['--ov-text-primary'], opacity: 0.7 }} />
                      <span className="h-1 w-9 rounded-full" style={{ backgroundColor: t['--ov-text-muted'], opacity: 0.6 }} />
                      <span className="mt-auto h-2 w-8 rounded-sm" style={{ backgroundColor: t['--ov-accent-primary'] }} />
                    </div>
                  </div>

                  <div className="h-0.5 w-4 rounded-full" style={{ backgroundColor: t['--ov-connector'] }} />

                  <div
                    className="flex h-10 w-12 flex-col gap-1 rounded border p-1.5"
                    style={{
                      backgroundColor: t['--ov-surface-elevated'],
                      borderColor: t['--ov-accent-primary']
                    }}
                  >
                    <span className="h-1.5 w-6 rounded-full" style={{ backgroundColor: t['--ov-accent-primary'] }} />
                    <span className="h-1 w-7 rounded-full" style={{ backgroundColor: t['--ov-text-secondary'], opacity: 0.5 }} />
                  </div>
                </div>
              </div>

              {/* Metadata & Swatches */}
              <div className="flex items-start justify-between gap-2 p-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold tracking-wider" style={{ color: t['--ov-text-primary'] }}>
                      {theme.name}
                    </span>
                    {isSelected && (
                      <span
                        className="inline-flex h-4 w-4 items-center justify-center rounded-full"
                        style={{ backgroundColor: t['--ov-accent-primary'], color: t['--ov-accent-text'] }}
                      >
                        <Check size={10} />
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-[11px]" style={{ color: t['--ov-text-muted'] }}>
                    {theme.tagline}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1 pt-0.5">
                  {[t['--ov-bg-primary'], t['--ov-surface-elevated'], t['--ov-accent-primary'], t['--ov-connector']].map(
                    (swatch, i) => (
                      <span
                        key={i}
                        className="h-3 w-3 rounded-full border"
                        style={{ backgroundColor: swatch, borderColor: t['--ov-border-secondary'] }}
                      />
                    )
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
