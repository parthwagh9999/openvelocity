import React from 'react';
import { Compass, Layers, Palette, Sparkles, X } from 'lucide-react';
import { useAppStore } from '@renderer/store/useAppStore';
import { ThemePreviewSelector } from '@renderer/themes/ThemePreviewSelector';

export const OnboardingModal: React.FC = () => {
  const { onboardingOpen, preferences, setOnboardingOpen, setPreferences } = useAppStore();

  if (!onboardingOpen) return null;

  const complete = async () => {
    setOnboardingOpen(false);
    await setPreferences({ onboardingCompleted: true });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div
        className="w-[740px] max-w-full overflow-hidden rounded-2xl border p-6 shadow-2xl"
        style={{
          backgroundColor: 'var(--ov-surface-elevated)',
          borderColor: 'var(--ov-border-primary)',
          color: 'var(--ov-text-primary)'
        }}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-extrabold tracking-widest uppercase" style={{ color: 'var(--ov-accent-primary)' }}>
              WELCOME TO OPENVELOCITY
            </div>
            <h2 className="mt-1 text-2xl font-bold">The Web Without Limits.</h2>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--ov-text-muted)' }}>
              An open-source, local-first spatial desktop browser. No cloud accounts or subscriptions required.
            </p>
          </div>
          <button type="button" onClick={() => void complete()} className="rounded-lg p-1.5 hover:bg-white/10">
            <X size={18} />
          </button>
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-3 text-xs">
          <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--ov-surface-primary)', borderColor: 'var(--ov-border-primary)' }}>
            <Compass size={16} style={{ color: 'var(--ov-accent-primary)' }} />
            <div className="mt-2 font-bold">Infinite Spatial Canvas</div>
            <p className="mt-1" style={{ color: 'var(--ov-text-muted)' }}>
              Open live websites as movable, resizable cards. Zoom with your wheel, pan with Space+drag, and connect ideas.
            </p>
          </div>
          <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--ov-surface-primary)', borderColor: 'var(--ov-border-primary)' }}>
            <Layers size={16} style={{ color: 'var(--ov-accent-primary)' }} />
            <div className="mt-2 font-bold">Workspaces & Tabs</div>
            <p className="mt-1" style={{ color: 'var(--ov-text-muted)' }}>
              Switch between spatial mode and traditional tabs anytime, with automatic SQLite session restoration.
            </p>
          </div>
          <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--ov-surface-primary)', borderColor: 'var(--ov-border-primary)' }}>
            <Sparkles size={16} style={{ color: 'var(--ov-accent-primary)' }} />
            <div className="mt-2 font-bold">Optional AI & Extraction</div>
            <p className="mt-1" style={{ color: 'var(--ov-text-muted)' }}>
              Extract tables & lists locally or connect Ollama, OpenAI, Anthropic, or Gemini whenever you choose.
            </p>
          </div>
        </div>

        <div className="mt-5">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold">
            <Palette size={14} style={{ color: 'var(--ov-accent-primary)' }} /> Pick Your Starting Theme
          </div>
          <ThemePreviewSelector
            selected={preferences.theme}
            onSelect={(theme) => void setPreferences({ theme })}
            allowSystem={false}
            compact
          />
        </div>

        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => void complete()}
            className="rounded-xl border px-4 py-2 text-xs font-medium hover:bg-white/10"
            style={{ borderColor: 'var(--ov-border-primary)' }}
          >
            Skip
          </button>
          <button
            type="button"
            onClick={() => void complete()}
            className="rounded-xl px-5 py-2 text-xs font-semibold"
            style={{ backgroundColor: 'var(--ov-accent-primary)', color: 'var(--ov-accent-text)' }}
          >
            Explore Sample Workspace
          </button>
        </div>
      </div>
    </div>
  );
};
