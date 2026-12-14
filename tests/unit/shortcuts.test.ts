import { describe, expect, it } from 'vitest';
import { SHORTCUT_CATALOG, matchShortcutFromInput } from '@shared/shortcuts';

describe('keyboard shortcut matching & catalog', () => {
  it('matches browser & canvas shortcuts across platforms', () => {
    expect(matchShortcutFromInput({ key: 'k', control: true })).toBe('toggle-command-palette');
    expect(matchShortcutFromInput({ key: 'K', meta: true })).toBe('toggle-command-palette');
    expect(matchShortcutFromInput({ key: 'l', control: true })).toBe('focus-address-bar');
    expect(matchShortcutFromInput({ key: 'F6' })).toBe('focus-address-bar');
    expect(matchShortcutFromInput({ key: 't', control: true })).toBe('new-website-or-tab');
    expect(matchShortcutFromInput({ key: 'T', control: true, shift: true })).toBe('reopen-closed-window');
    expect(matchShortcutFromInput({ key: 'w', control: true })).toBe('close-active-card-or-tab');
    expect(matchShortcutFromInput({ key: '/', control: true })).toBe('toggle-shortcuts-help');
    expect(matchShortcutFromInput({ key: 'ArrowLeft', alt: true })).toBe('nav-back');
    expect(matchShortcutFromInput({ key: 'ArrowRight', alt: true })).toBe('nav-forward');
    expect(matchShortcutFromInput({ key: '=', control: true })).toBe('canvas-zoom-in');
    expect(matchShortcutFromInput({ key: '-', control: true })).toBe('canvas-zoom-out');
    expect(matchShortcutFromInput({ key: '0', control: true })).toBe('canvas-zoom-reset');
    expect(matchShortcutFromInput({ key: 'Tab', control: true })).toBe('cycle-next');
    expect(matchShortcutFromInput({ key: 'Tab', control: true, shift: true })).toBe('cycle-prev');
  });

  it('does not hijack editable inputs or live website editing shortcuts', () => {
    expect(matchShortcutFromInput({ key: 'n' }, { isEditableTarget: true })).toBeNull();
    expect(matchShortcutFromInput({ key: 'g' }, { fromWebView: true })).toBeNull();
    expect(matchShortcutFromInput({ key: 'z', control: true }, { fromWebView: true })).toBeNull();
    expect(matchShortcutFromInput({ key: 'a', control: true }, { isEditableTarget: true })).toBeNull();

    // Copy/cut/paste do NOT override inputs, websites, or highlighted text selections
    expect(matchShortcutFromInput({ key: 'c', control: true }, { isEditableTarget: true })).toBeNull();
    expect(matchShortcutFromInput({ key: 'v', control: true }, { fromWebView: true })).toBeNull();
    expect(matchShortcutFromInput({ key: 'c', control: true }, { hasTextSelection: true })).toBeNull();

    // When selecting Canvas objects with no text selection, copy/cut/paste match Canvas actions
    expect(matchShortcutFromInput({ key: 'c', control: true })).toBe('canvas-copy');
    expect(matchShortcutFromInput({ key: 'x', control: true })).toBe('canvas-cut');
    expect(matchShortcutFromInput({ key: 'v', control: true })).toBe('canvas-paste');

    // Shell-level global shortcuts still trigger inside inputs or webviews
    expect(matchShortcutFromInput({ key: 'l', control: true }, { fromWebView: true })).toBe(
      'focus-address-bar'
    );
    expect(matchShortcutFromInput({ key: 't', control: true, shift: true }, { isEditableTarget: true })).toBe(
      'reopen-closed-window'
    );
  });

  it('has unique IDs in SHORTCUT_CATALOG', () => {
    const ids = new Set(SHORTCUT_CATALOG.map((s) => s.id));
    expect(ids.size).toBe(SHORTCUT_CATALOG.length);
  });
});
