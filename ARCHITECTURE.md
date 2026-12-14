# OPENVELOCITY Architecture

## Process Boundaries

1. **Main Process (`src/main/`)**
   - Manages `BrowserWindow`, SQLite (`node:sqlite` + Drizzle ORM), `SpatialViewManager`, OS `safeStorage` secrets, permission policies, AI adapters, scraping engine, and workflow runner.
2. **Preload Layer (`src/preload/`)**
   - `shell-preload.ts`: exposes strongly typed, Zod-validated IPC bridge (`window.openvelocity`) to the React app shell.
   - `web-preload.ts`: sandboxed minimal preload for untrusted `WebContentsView` surfaces; never exposes Node.js or privileged filesystem/DB APIs.
3. **App Shell Renderer (`src/renderer/`)**
   - React + TypeScript + Tailwind CSS + Zustand + Theme Engine + Spatial Canvas + Traditional Tabs + Inspector.
4. **Untrusted Website Renderers (`WebContentsView`)**
   - Isolated Chromium `session.fromPartition('persist:ws-<id>')` and non-persistent `incognito-<id>` partitions with `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`.

## Spatial Canvas ↔ WebContentsView Projection

Because Electron `WebContentsView` instances are native Chromium surfaces layered above the HTML renderer shell:

- World coordinates `(x, y, width, height)` are projected deterministically using the canvas camera `{ x, y, zoom }` and the unobstructed canvas viewport rectangle `viewportRect`.
- `SpatialViewManager` evaluates visibility, clipping against `viewportRect`, occlusion by higher-`zIndex` cards, modal/overlay state, and the LRU live-view budget (`maxLiveViews`).
- Unoccluded visible cards run live interactive `WebContentsView` instances with `setZoomFactor(zoom * pageZoom)`.
- Clipped, overlapped, zoomed-out, or suspended cards seamlessly display their captured `capturePage()` snapshot inside the React DOM, eliminating native view bleed-through over sidebars, modals, or higher cards.
