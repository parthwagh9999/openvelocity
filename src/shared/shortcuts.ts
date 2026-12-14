export type ShortcutCategory =
  | 'Navigation'
  | 'Windows & Tabs'
  | 'Spatial Canvas'
  | 'Panels & Views';

export type ShortcutActionId =
  | 'focus-address-bar'
  | 'toggle-command-palette'
  | 'toggle-shortcuts-help'
  | 'new-website-or-tab'
  | 'new-private-tab'
  | 'close-active-card-or-tab'
  | 'reopen-closed-window'
  | 'duplicate-selected-card'
  | 'reload-active'
  | 'nav-back'
  | 'nav-forward'
  | 'bookmark-active'
  | 'toggle-view-mode'
  | 'cycle-next'
  | 'cycle-prev'
  | 'canvas-zoom-in'
  | 'canvas-zoom-out'
  | 'canvas-zoom-reset'
  | 'canvas-fit'
  | 'canvas-undo'
  | 'canvas-redo'
  | 'canvas-select-all'
  | 'canvas-copy'
  | 'canvas-cut'
  | 'canvas-paste'
  | 'canvas-add-sticky'
  | 'canvas-add-group'
  | 'canvas-toggle-minimap'
  | 'toggle-sidebar'
  | 'toggle-inspector'
  | 'toggle-zen-mode'
  | 'toggle-ai-assistant'
  | 'open-bookmarks'
  | 'open-history'
  | 'open-downloads'
  | 'open-settings'
  | 'toggle-fullscreen'
  | 'escape';

export interface ShortcutDefinition {
  id: ShortcutActionId;
  category: ShortcutCategory;
  label: string;
  keys: string;
  macKeys: string;
  description: string;
}

export const SHORTCUT_CATALOG: ShortcutDefinition[] = [
  // Navigation
  {
    id: 'focus-address-bar',
    category: 'Navigation',
    label: 'Focus Address Bar',
    keys: 'Ctrl+L',
    macKeys: 'Cmd+L',
    description: 'Jump to the address bar / omnibox (also F6)'
  },
  {
    id: 'reload-active',
    category: 'Navigation',
    label: 'Reload Active Page',
    keys: 'Ctrl+R',
    macKeys: 'Cmd+R',
    description: 'Reload the active website card or browser tab (also F5)'
  },
  {
    id: 'nav-back',
    category: 'Navigation',
    label: 'Navigate Back',
    keys: 'Alt+Left',
    macKeys: 'Cmd+[',
    description: 'Go back in history on the active website card or tab'
  },
  {
    id: 'nav-forward',
    category: 'Navigation',
    label: 'Navigate Forward',
    keys: 'Alt+Right',
    macKeys: 'Cmd+]',
    description: 'Go forward in history on the active website card or tab'
  },
  {
    id: 'bookmark-active',
    category: 'Navigation',
    label: 'Bookmark Current Page',
    keys: 'Ctrl+D',
    macKeys: 'Cmd+D',
    description: 'Save the active website card or tab to Bookmarks'
  },

  // Windows & Tabs
  {
    id: 'new-website-or-tab',
    category: 'Windows & Tabs',
    label: 'New Website / Tab',
    keys: 'Ctrl+T',
    macKeys: 'Cmd+T',
    description: 'Open Add Website dialog in Canvas mode, or new tab in Tabs mode'
  },
  {
    id: 'new-private-tab',
    category: 'Windows & Tabs',
    label: 'New Private Tab',
    keys: 'Ctrl+Shift+N',
    macKeys: 'Cmd+Shift+N',
    description: 'Open an isolated private browsing tab'
  },
  {
    id: 'close-active-card-or-tab',
    category: 'Windows & Tabs',
    label: 'Close Selected Card / Tab',
    keys: 'Ctrl+W',
    macKeys: 'Cmd+W',
    description: 'Close the selected Canvas website card(s) or active tab'
  },
  {
    id: 'reopen-closed-window',
    category: 'Windows & Tabs',
    label: 'Reopen Last Closed Window',
    keys: 'Ctrl+Shift+T',
    macKeys: 'Cmd+Shift+T',
    description: 'Restore the most recently closed card (with connections) or tab'
  },
  {
    id: 'duplicate-selected-card',
    category: 'Windows & Tabs',
    label: 'Duplicate Selected Card',
    keys: 'Ctrl+Shift+D',
    macKeys: 'Cmd+Shift+D',
    description: 'Duplicate the selected Canvas object or website card'
  },
  {
    id: 'toggle-view-mode',
    category: 'Windows & Tabs',
    label: 'Switch Canvas / Tabs Mode',
    keys: 'Ctrl+Shift+M',
    macKeys: 'Cmd+Shift+M',
    description: 'Toggle between Infinite Spatial Canvas and Traditional Tabs'
  },
  {
    id: 'cycle-next',
    category: 'Windows & Tabs',
    label: 'Next Card or Tab',
    keys: 'Ctrl+Tab',
    macKeys: 'Ctrl+Tab',
    description: 'Select & center the next Canvas card or activate the next tab'
  },
  {
    id: 'cycle-prev',
    category: 'Windows & Tabs',
    label: 'Previous Card or Tab',
    keys: 'Ctrl+Shift+Tab',
    macKeys: 'Ctrl+Shift+Tab',
    description: 'Select & center the previous Canvas card or activate the previous tab'
  },

  // Spatial Canvas
  {
    id: 'canvas-zoom-in',
    category: 'Spatial Canvas',
    label: 'Zoom In',
    keys: 'Ctrl+=',
    macKeys: 'Cmd+=',
    description: 'Zoom into the center of the Spatial Canvas'
  },
  {
    id: 'canvas-zoom-out',
    category: 'Spatial Canvas',
    label: 'Zoom Out',
    keys: 'Ctrl+-',
    macKeys: 'Cmd+-',
    description: 'Zoom out of the Spatial Canvas'
  },
  {
    id: 'canvas-zoom-reset',
    category: 'Spatial Canvas',
    label: 'Reset Zoom (100%)',
    keys: 'Ctrl+0',
    macKeys: 'Cmd+0',
    description: 'Reset Spatial Canvas zoom level to 100%'
  },
  {
    id: 'canvas-fit',
    category: 'Spatial Canvas',
    label: 'Fit All Objects',
    keys: 'Ctrl+Shift+1',
    macKeys: 'Cmd+Shift+1',
    description: 'Fit all open cards and notes inside the Canvas viewport'
  },
  {
    id: 'canvas-undo',
    category: 'Spatial Canvas',
    label: 'Undo Canvas Action',
    keys: 'Ctrl+Z',
    macKeys: 'Cmd+Z',
    description: 'Undo the last Canvas move, resize, or close'
  },
  {
    id: 'canvas-redo',
    category: 'Spatial Canvas',
    label: 'Redo Canvas Action',
    keys: 'Ctrl+Y',
    macKeys: 'Cmd+Shift+Z',
    description: 'Redo an undone Canvas action'
  },
  {
    id: 'canvas-select-all',
    category: 'Spatial Canvas',
    label: 'Select All Objects',
    keys: 'Ctrl+A',
    macKeys: 'Cmd+A',
    description: 'Select all cards, notes, and groups on the Canvas'
  },
  {
    id: 'canvas-copy',
    category: 'Spatial Canvas',
    label: 'Copy Selected Card / URL',
    keys: 'Ctrl+C',
    macKeys: 'Cmd+C',
    description: 'Copy selected Canvas cards/notes or selected text'
  },
  {
    id: 'canvas-cut',
    category: 'Spatial Canvas',
    label: 'Cut Selected Card / Text',
    keys: 'Ctrl+X',
    macKeys: 'Cmd+X',
    description: 'Cut selected Canvas objects or editable text'
  },
  {
    id: 'canvas-paste',
    category: 'Spatial Canvas',
    label: 'Paste Card / URL / Note',
    keys: 'Ctrl+V',
    macKeys: 'Cmd+V',
    description: 'Paste copied cards, open clipboard URLs on Canvas, or paste text'
  },
  {
    id: 'canvas-add-sticky',
    category: 'Spatial Canvas',
    label: 'Add Sticky Note',
    keys: 'N',
    macKeys: 'N',
    description: 'Create a new Sticky Note on the Canvas'
  },
  {
    id: 'canvas-add-group',
    category: 'Spatial Canvas',
    label: 'Add Visual Group',
    keys: 'G',
    macKeys: 'G',
    description: 'Create a new visual container group on the Canvas'
  },
  {
    id: 'canvas-toggle-minimap',
    category: 'Spatial Canvas',
    label: 'Toggle Minimap',
    keys: 'M',
    macKeys: 'M',
    description: 'Show or hide the Spatial Canvas minimap'
  },

  // Panels & Views
  {
    id: 'toggle-command-palette',
    category: 'Panels & Views',
    label: 'Command Palette',
    keys: 'Ctrl+K',
    macKeys: 'Cmd+K',
    description: 'Search commands, cards, workspaces, bookmarks, and themes'
  },
  {
    id: 'toggle-shortcuts-help',
    category: 'Panels & Views',
    label: 'Keyboard Shortcuts',
    keys: 'Ctrl+/',
    macKeys: 'Cmd+/',
    description: 'Show or hide this Keyboard Shortcuts reference (also ?)'
  },
  {
    id: 'toggle-sidebar',
    category: 'Panels & Views',
    label: 'Toggle Left Sidebar',
    keys: 'Ctrl+\\',
    macKeys: 'Cmd+\\',
    description: 'Collapse or expand the Left Navigation Sidebar'
  },
  {
    id: 'toggle-inspector',
    category: 'Panels & Views',
    label: 'Toggle Inspector Panel',
    keys: 'Ctrl+.',
    macKeys: 'Cmd+.',
    description: 'Collapse or expand the Contextual Inspector panel'
  },
  {
    id: 'toggle-zen-mode',
    category: 'Panels & Views',
    label: 'Toggle Zen Canvas Mode',
    keys: 'Ctrl+Shift+F',
    macKeys: 'Cmd+Shift+F',
    description: 'Collapse sidebar and inspector for full-bleed spatial browsing'
  },
  {
    id: 'toggle-ai-assistant',
    category: 'Panels & Views',
    label: 'Toggle AI Assistant',
    keys: 'Ctrl+Shift+I',
    macKeys: 'Cmd+Shift+I',
    description: 'Open or close the contextual AI Assistant drawer'
  },
  {
    id: 'open-bookmarks',
    category: 'Panels & Views',
    label: 'Open Bookmarks',
    keys: 'Ctrl+Shift+B',
    macKeys: 'Cmd+Shift+B',
    description: 'Jump to the Bookmarks library view'
  },
  {
    id: 'open-history',
    category: 'Panels & Views',
    label: 'Open History',
    keys: 'Ctrl+H',
    macKeys: 'Cmd+H',
    description: 'Jump to Browsing History'
  },
  {
    id: 'open-downloads',
    category: 'Panels & Views',
    label: 'Open Downloads',
    keys: 'Ctrl+J',
    macKeys: 'Cmd+J',
    description: 'Jump to Downloads manager'
  },
  {
    id: 'open-settings',
    category: 'Panels & Views',
    label: 'Open Settings',
    keys: 'Ctrl+,',
    macKeys: 'Cmd+,',
    description: 'Open OPENVELOCITY Settings & Browser Sync'
  },
  {
    id: 'toggle-fullscreen',
    category: 'Panels & Views',
    label: 'Toggle Fullscreen',
    keys: 'F11',
    macKeys: 'F11',
    description: 'Toggle application fullscreen mode'
  },
  {
    id: 'escape',
    category: 'Panels & Views',
    label: 'Dismiss / Clear Selection',
    keys: 'Escape',
    macKeys: 'Escape',
    description: 'Close active overlay or clear current Canvas selection'
  }
];

export interface ShortcutInputLike {
  key: string;
  code?: string;
  control?: boolean;
  meta?: boolean;
  shift?: boolean;
  alt?: boolean;
}

export interface MatchShortcutOptions {
  isEditableTarget?: boolean;
  fromWebView?: boolean;
  hasTextSelection?: boolean;
}

export function matchShortcutFromInput(
  input: ShortcutInputLike,
  options: MatchShortcutOptions = {}
): ShortcutActionId | null {
  const { isEditableTarget = false, fromWebView = false, hasTextSelection = false } = options;
  const mod = Boolean(input.control || input.meta);
  const shift = Boolean(input.shift);
  const alt = Boolean(input.alt);
  const key = (input.key || '').toLowerCase();
  const code = input.code || '';

  // Function keys
  if (!mod && !alt && !shift && key === 'f5') return 'reload-active';
  if (!mod && !alt && !shift && key === 'f6') return 'focus-address-bar';
  if (!mod && !alt && !shift && key === 'f11') return 'toggle-fullscreen';

  // Escape works everywhere inside the shell (don't swallow Escape inside websites)
  if (!mod && !alt && !shift && key === 'escape' && !fromWebView) {
    return 'escape';
  }

  // Browser back / forward
  if (alt && !mod && !shift && (key === 'arrowleft' || code === 'ArrowLeft')) return 'nav-back';
  if (alt && !mod && !shift && (key === 'arrowright' || code === 'ArrowRight')) return 'nav-forward';
  if (Boolean(input.meta) && !input.control && !alt && !shift && (key === '[' || code === 'BracketLeft')) {
    return 'nav-back';
  }
  if (Boolean(input.meta) && !input.control && !alt && !shift && (key === ']' || code === 'BracketRight')) {
    return 'nav-forward';
  }

  // Primary Ctrl/Cmd+Tab cycling (Ctrl+Tab works even on macOS without clobbering Cmd+Tab OS switcher)
  if (Boolean(input.control) && !alt && (key === 'tab' || code === 'Tab')) {
    return shift ? 'cycle-prev' : 'cycle-next';
  }

  // Modifier (Ctrl/Cmd) global shortcuts
  if (mod && !alt) {
    // Shift variants first so they don't fall through to non-shift variants
    if (shift) {
      if (key === 't' || code === 'KeyT') return 'reopen-closed-window';
      if (key === 'n' || code === 'KeyN') return 'new-private-tab';
      if (key === 'd' || code === 'KeyD') return 'duplicate-selected-card';
      if (key === 'm' || code === 'KeyM') return 'toggle-view-mode';
      if (key === 'f' || code === 'KeyF') return 'toggle-zen-mode';
      if (key === 'i' || code === 'KeyI') return 'toggle-ai-assistant';
      if (key === 'b' || code === 'KeyB') return 'open-bookmarks';
      if (key === '!' || key === '1' || code === 'Digit1') return 'canvas-fit';
      if ((key === 'z' || code === 'KeyZ') && !fromWebView && !isEditableTarget) {
        return 'canvas-redo';
      }
      if (key === '+' || key === '=' || code === 'Equal') return 'canvas-zoom-in';
      if (key === '?' || key === '/' || code === 'Slash') return 'toggle-shortcuts-help';
      return null;
    }

    if (key === 'k' || code === 'KeyK') return 'toggle-command-palette';
    if (key === 'l' || code === 'KeyL') return 'focus-address-bar';
    if (key === 't' || code === 'KeyT') return 'new-website-or-tab';
    if (key === 'w' || code === 'KeyW') return 'close-active-card-or-tab';
    if (key === 'r' || code === 'KeyR') return 'reload-active';
    if (key === 'd' || code === 'KeyD') return 'bookmark-active';
    if (key === 'h' || code === 'KeyH') return 'open-history';
    if (key === 'j' || code === 'KeyJ') return 'open-downloads';
    if (key === ',' || code === 'Comma') return 'open-settings';
    if (key === '/' || code === 'Slash') return 'toggle-shortcuts-help';
    if (key === '\\' || code === 'Backslash') return 'toggle-sidebar';
    if (key === '.' || code === 'Period') return 'toggle-inspector';
    if (key === '=' || key === '+' || code === 'Equal' || code === 'NumpadAdd') {
      return 'canvas-zoom-in';
    }
    if (key === '-' || key === '_' || code === 'Minus' || code === 'NumpadSubtract') {
      return 'canvas-zoom-out';
    }
    if (key === '0' || code === 'Digit0' || code === 'Numpad0') return 'canvas-zoom-reset';

    // Text-editing / canvas shortcuts must NOT override input fields, website editors, or highlighted text
    if (!fromWebView && !isEditableTarget) {
      if (key === 'z' || code === 'KeyZ') return 'canvas-undo';
      if (key === 'y' || code === 'KeyY') return 'canvas-redo';
      if (key === 'a' || code === 'KeyA') return 'canvas-select-all';
      if (!hasTextSelection) {
        if (key === 'c' || code === 'KeyC') return 'canvas-copy';
        if (key === 'x' || code === 'KeyX') return 'canvas-cut';
        if (key === 'v' || code === 'KeyV') return 'canvas-paste';
      }
    }

    return null;
  }

  // Single-key shortcuts (only in shell outside inputs and outside webviews)
  if (!mod && !alt && !fromWebView && !isEditableTarget) {
    if (key === '?') return 'toggle-shortcuts-help';
    if (!shift) {
      if (key === 'n') return 'canvas-add-sticky';
      if (key === 'g') return 'canvas-add-group';
      if (key === 'm') return 'canvas-toggle-minimap';
    }
  }

  return null;
}

export function formatShortcutKeys(def: Pick<ShortcutDefinition, 'keys' | 'macKeys'>, isMac: boolean): string {
  return isMac ? def.macKeys : def.keys;
}
