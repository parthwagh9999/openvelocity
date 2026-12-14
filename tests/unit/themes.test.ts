import { describe, expect, it } from 'vitest';
import { REQUIRED_THEME_TOKEN_KEYS, THEME_LIST, THEMES } from '@renderer/themes/tokens';
import { resolveThemeId } from '@renderer/themes/ThemeProvider';

describe('Six-Theme Token Engine', () => {
  it('defines all six mandatory themes', () => {
    expect(THEME_LIST.map((t) => t.id)).toEqual([
      'white',
      'dark',
      'night',
      'day',
      'vibrant',
      'aesthetic'
    ]);
  });

  it('populates 100% of required design tokens in every theme', () => {
    for (const theme of THEME_LIST) {
      for (const key of REQUIRED_THEME_TOKEN_KEYS) {
        expect(theme.tokens[key]).toBeTruthy();
      }
    }
  });

  it('keeps WHITE and DAY visually distinct and DARK and NIGHT distinct', () => {
    expect(THEMES.white.tokens['--ov-bg-primary']).not.toBe(THEMES.day.tokens['--ov-bg-primary']);
    expect(THEMES.dark.tokens['--ov-bg-primary']).not.toBe(THEMES.night.tokens['--ov-bg-primary']);
  });

  it('resolves system appearance preference cleanly', () => {
    expect(resolveThemeId('system', true)).toBe('dark');
    expect(resolveThemeId('system', false)).toBe('white');
    expect(resolveThemeId('vibrant', false)).toBe('vibrant');
  });
});
