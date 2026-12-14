# OPENVELOCITY

**The Web Without Limits.**

OPENVELOCITY (`com.openvelocity.browser`) is an open-source, local-first, cross-platform spatial desktop web browser powered by Electron and Chromium `WebContentsView`.

Instead of forcing research and multi-site workflows into narrow linear tabs, OPENVELOCITY turns every live website into a movable, resizable, connectable object on an infinite spatial canvas—while preserving traditional browser tabs, bookmarks, history, private sessions, smart extraction, workflow automation, and six cohesive built-in visual themes.

---

## Spatial Browsing Showcase

OPENVELOCITY runs real, isolated Chromium `WebContentsView` websites (`Google`, `Wikipedia`, `Python`, `MDN Web Docs`, and more) simultaneously on a hardware-accelerated spatial canvas.

![Spatial Canvas Multi-Site Overview (VIBRANT Theme)](docs/screenshots/01-spatial-canvas-vibrant.png)

### Mind Map & Auto-Layout Presets (Zero Overlap)

Arrange cards automatically with **Grid**, **Horizontal**, **Vertical**, **Mind Map**, **Hierarchical**, **Comparison**, and **Timeline** presets—each using real card geometry and deterministic overlap clearance.

![Mind Map Layout on Dark Theme](docs/screenshots/02-spatial-canvas-mindmap-dark.png)

### Link Branching, Arrow Threads & Contextual Inspector

Clicking links opens new full-size live cards linked back to their source with glowing directional arrow threads (`↗`), while the side dock lets you jump to or close any site directly.

![Link Branching and Arrow Threads](docs/screenshots/07-link-branching-arrow-threads.png)

---

## Six Built-In Visual Themes

Every UI surface, canvas grid, card chrome, scroll bar, minimap, inspector, and overlay adapts instantly to **six complete built-in themes** (`WHITE`, `DARK`, `NIGHT`, `DAY`, `VIBRANT`, `AESTHETIC`) or OS appearance.

![Visual Theme Selector (WHITE Theme)](docs/screenshots/03-theme-selector-white.png)

| **DAY** — Warm Daylight & Inspector | **NIGHT** — Low-Light Focus | **AESTHETIC** — Editorial Grid |
| :---: | :---: | :---: |
| ![DAY Theme Horizontal Canvas](docs/screenshots/04-theme-day-horizontal-canvas.png) | ![NIGHT Theme Wikipedia Focus](docs/screenshots/05-theme-night-wikipedia-focus.png) | ![AESTHETIC Theme Grid Canvas](docs/screenshots/06-theme-aesthetic-grid.png) |

---

## Complete Feature Tour

| Feature | Preview |
| --- | --- |
| **Visual Side-by-Side Comparison (`4/4` Live Views & Sync Scroll)** | ![Visual Side-by-Side Comparison](docs/screenshots/09-visual-compare-side-by-side.png) |
| **Traditional Multi-Tab Browser Mode & Tab ↔ Canvas Promotion** | ![Traditional Browser Tabs Mode](docs/screenshots/08-traditional-tabs-mode.png) |
| **Smart Web Scraping Engine (Auto-Detect Tables, Lists & Local Export)** | ![Smart Web Scraping Engine](docs/screenshots/10-smart-web-scraper.png) |
| **Visual Workflow Automation with Approval Checkpoints** | ![Visual Workflow Automation](docs/screenshots/11-automation-workflow-editor.png) |
| **Spotlight Command Palette (`Ctrl+K` / `Cmd+K`) with Live Previews** | ![Spotlight Command Palette](docs/screenshots/12-spotlight-command-palette.png) |
| **Optional Contextual AI Assistant Drawer (Ollama, OpenAI, Anthropic, Gemini)** | ![AI Assistant Drawer](docs/screenshots/13-ai-assistant-drawer.png) |
| **Settings, Theme Engine, Warm Night Filter & Privacy Dashboard** | ![Settings and Privacy Dashboard](docs/screenshots/14-settings-sync-and-privacy.png) |

---

## Core Capabilities

- **Infinite Spatial Canvas**: Pan, zoom toward cursor, multi-select, group, draw labeled connectors, attach notes, close/jump via the floating site dock, toggle full-page view (`Show Entire Page`), and run 7 non-overlapping auto-layouts.
- **Real Chromium `WebContentsView` Surfaces**: Live interactive websites with coordinate-synced 2D viewport cropping, isolated per-view zoom, LRU suspension, `capturePage()` snapshot fallback, and responsive device viewport modes.
- **Traditional Browser Mode**: Omnibox with multi-site spatial parsing & search navigation, tabs, pinned tabs, tab groups, private browsing, browser cookie/login import, bookmarks, history, downloads, and bidirectional Tab ↔ Canvas transfer.
- **Six Built-In Themes**: `WHITE`, `DARK`, `NIGHT`, `DAY`, `VIBRANT`, and `AESTHETIC`—powered by CSS design tokens with per-workspace overrides and NIGHT warm color temperature control.
- **Local-First SQLite Storage**: Versioned Drizzle ORM schema on Node's built-in `node:sqlite`, automatic backups, and portable JSON workspace import/export. Zero forced cloud accounts or subscriptions.
- **Optional Modular AI, Smart Scraping & Automation**: Provider-independent AI (OpenAI-compatible, Anthropic, Gemini, Ollama), guided Find Data extraction with CSV/JSON/XLSX/TXT/HTML export, side-by-side live comparison, and transparent workflow automation.

---

## Quick Start

```bash
npm install
npm run dev
```

On Windows, double-click [Launch-OpenVelocity.bat](Launch-OpenVelocity.bat) to install dependencies (if needed), build on first launch, and open OPENVELOCITY in one click (`Launch-OpenVelocity.bat --rebuild` forces a fresh build).

## Scripts

- `npm run dev` — Start OPENVELOCITY in development mode
- `npm run build` — Build main, preload, and renderer bundles
- `npm run typecheck` — Type-check Node, browser, and test TypeScript targets
- `npm run lint` — Run ESLint across `src` and `tests`
- `npm run test` — Run Vitest unit & integration test suite
- `npm run test:e2e` — Run Playwright Electron end-to-end tests
- `npm run dist:win` / `npm run dist:mac` / `npm run dist:linux` — Build platform installers

## License

Apache License 2.0 — see [LICENSE](LICENSE).
