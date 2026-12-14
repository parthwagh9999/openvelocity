import React, { createContext, useContext, useEffect, useState } from 'react';
import type { ThemeId, ThemePreference } from '@shared/types';
import { THEMES, type ThemeDefinition } from './tokens';

interface ThemeContextValue {
  preference: ThemePreference;
  resolvedThemeId: ThemeId;
  theme: ThemeDefinition;
  warmNightIntensity: number;
  reducedMotion: boolean;
}

const ThemeContext = createContext<ThemeContextValue>({
  preference: 'dark',
  resolvedThemeId: 'dark',
  theme: THEMES.dark,
  warmNightIntensity: 25,
  reducedMotion: false
});

export function resolveThemeId(pref: ThemePreference, systemDark: boolean): ThemeId {
  if (pref === 'system') {
    return systemDark ? 'dark' : 'white';
  }
  return pref;
}

export function ThemeProvider({
  globalTheme,
  workspaceOverride,
  warmNightIntensity,
  reducedMotion,
  children
}: {
  globalTheme: ThemePreference;
  workspaceOverride: ThemePreference | null;
  warmNightIntensity: number;
  reducedMotion: boolean;
  children: React.ReactNode;
}) {
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : true
  );

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, []);

  const effectivePref = workspaceOverride ?? globalTheme;
  const resolvedId = resolveThemeId(effectivePref, systemDark);
  const theme = THEMES[resolvedId];

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = resolvedId;
    root.dataset.reducedMotion = String(reducedMotion);
    for (const [key, value] of Object.entries(theme.tokens)) {
      root.style.setProperty(key, value);
    }
    root.style.colorScheme = theme.isDark ? 'dark' : 'light';
  }, [resolvedId, theme, reducedMotion]);

  return (
    <ThemeContext.Provider
      value={{
        preference: effectivePref,
        resolvedThemeId: resolvedId,
        theme,
        warmNightIntensity,
        reducedMotion
      }}
    >
      {children}
      {resolvedId === 'night' && warmNightIntensity > 0 && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            inset: 0,
            pointerEvents: 'none',
            zIndex: 9999,
            background: `rgba(255, 165, 80, ${(warmNightIntensity / 100) * 0.14})`
          }}
        />
      )}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
