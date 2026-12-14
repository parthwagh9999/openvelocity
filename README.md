# OPENVELOCITY

**The Web Without Limits.**

OPENVELOCITY (`com.openvelocity.browser`) is an open-source, local-first, cross-platform spatial desktop web browser powered by Electron and Chromium `WebContentsView`.

Instead of forcing research and multi-site workflows into narrow linear tabs, OPENVELOCITY turns every live website into a movable, resizable, connectable object on an infinite spatial canvas—while preserving traditional browser tabs, bookmarks, history, private sessions, and six cohesive visual themes.

## Core Capabilities

- **Infinite Spatial Canvas**: Pan, zoom toward cursor, multi-select, group, draw labeled connectors, attach notes, and run automatic layouts (Grid, Horizontal, Vertical, Mind Map, Hierarchical, Comparison, Timeline).
- **Real Chromium `WebContentsView` Surfaces**: Live interactive websites with coordinate-synced projection, LRU suspension, offscreen throttling, `capturePage()` snapshot handover, and responsive device viewport modes.
- **Traditional Browser Mode**: Omnibox with search & URL navigation, tabs, pinned tabs, tab groups, private browsing, bookmarks, history, downloads, permissions, and bidirectional Tab ↔ Canvas transfer.
- **Six Built-In Themes**: `WHITE`, `DARK`, `NIGHT`, `DAY`, `VIBRANT`, and `AESTHETIC`—powered by a centralized CSS token system with per-workspace overrides and an instant visual theme preview selector.
- **Local-First SQLite Storage**: Versioned Drizzle ORM schema on Node's built-in `node:sqlite`, automatic backups, and portable JSON workspace import/export. No cloud account or subscription required.
- **Optional Modular AI, Smart Scraping & Automation**: Provider-independent AI (OpenAI-compatible, Anthropic, Gemini, Ollama), guided Find Data extraction with CSV/JSON/XLSX/TXT/HTML export, side-by-side live comparison, and transparent workflow automation.

## Quick Start

```bash
npm install
npm run dev
```

On Windows, double-click [Launch-OpenVelocity.bat](Launch-OpenVelocity.bat) to install dependencies (if needed), build on first launch, and open OPENVELOCITY in one click (`Launch-OpenVelocity.bat --rebuild` forces a fresh build).

## Scripts

- `npm run dev` — Start OPENVELOCITY in development mode
- `npm run build` — Build main, preload, and renderer bundles
- `npm run typecheck` — Type-check Node and browser TypeScript targets
- `npm run lint` — Run ESLint across `src` and `tests`
- `npm run test` — Run Vitest unit & integration test suite
- `npm run test:e2e` — Run Playwright Electron end-to-end tests
- `npm run dist:win` / `dist:mac` / `dist:linux` — Build platform installers

## License

Apache License 2.0 — see [LICENSE](LICENSE).
