# OPENVELOCITY Spatial Canvas Status

**Last Verified:** 2026-12-14  
**Status:** Corrected & Verified (Three Independent Live `WebContentsView` Websites on Infinite Spatial Canvas)

---

## 1. What Was Wrong Previously

- Entering `"youtube, amazon, etsy"` in the omnibox fell back to a single DuckDuckGo search query inside one maximized card, resembling a conventional single-page browser instead of a spatial multi-website workspace.
- Transitioning a card between `live` and `snapshot` did not reliably capture `capturePage()` synchronously before hiding or re-emit `status: 'live'` back to the React card header.
- The Canvas lacked its own dedicated workspace top bar (Add Website modal, Snap-to-grid + Alignment guides, Minimap toggle, Center Selected, Zoom to Selection, drag-and-drop URLs, and card/canvas context menus).

## 2. Architecture & Behavior Changed

- **Intelligent Multi-Website Command Parser (`src/shared/command-parser.ts`):**
  - `parseSpatialCommand()` distinguishes natural-language multi-website lists (`"Open YouTube, Amazon and Etsy on the spatial canvas."`, `"youtube, amazon, etsy"`, `"github.com wikipedia.org mdn"`), layout commands (`"Arrange websites in a grid"`, `"Compare these websites"`), single sites (`"YouTube"`), and explicit search queries.
  - Multi-site inputs spawn independent `CanvasObject` records arranged horizontally with responsive viewport-fit camera projection—never collapsing multiple requested sites into a single search page.
- **Dedicated Spatial `WebContentsView` Lifecycle (`src/main/browser/SpatialViewManager.ts`):**
  - Each website card owns an independent Chromium `WebContentsView` (`persist:ws-<workspaceId>`) with normalized desktop Chromium User-Agent, independent navigation history (`back`/`forward`/`reload`/`stop`), world-to-screen `setBounds()` projection, `setZoomFactor(camera.zoom * card.pageZoom)`, z-order stacking, and synchronous `capturePage()` snapshot capture prior to hiding occluded/clipped/suspended views.
- **Infinite Spatial Canvas UI (`src/renderer/components/canvas/SpatialCanvas.tsx`):**
  - Dedicated Canvas Top Controls bar (`Add Website` modal, `Note`, `Group`, `Search`, `AI`, `Layout`, `Snap` toggle, `Minimap` toggle).
  - Snap-to-grid (`20px`) with dynamic alignment guide hairlines, 8-way card resizing, Shift+drag marquee multi-selection, group drag, drag-and-drop URL spawning, right-click card & canvas context menus, and bottom floating controls (Undo, Redo, Zoom `-`/`%`/`+`, Fit All, Center Selected, Zoom to Selection, Reset 100%).

## 3. Verified Functionality & Tests

| Verification | Result |
| --- | --- |
| `npm run typecheck` | Passed (0 errors across node, web, and test tsconfigs) |
| `npm run lint` | Passed (0 errors, 0 warnings) |
| `npm test` (Vitest) | Passed (**6/6 files, 22/22 tests** including `command-parser.test.ts`, `geometry.test.ts`, `themes.test.ts`, `layouts-and-scraper.test.ts`, `ai-and-automation.test.ts`, `database.test.ts`) |
| `npm run build` | Passed (`out/main/index.js`, `out/preload/*.js`, `out/renderer/*`) |
| `npm run test:e2e` (Playwright Electron) | Passed (all 6 themes, live `WebContentsView` HTML table extraction, traditional tabs, SQLite restart persistence) |
| Part 13 Mandatory Visual Acceptance Test | Passed: created `"Spatial Browser Test"`, opened `YouTube`, `Amazon`, and `Etsy` simultaneously as 3 independent live `WebContentsView` cards, repositioned & resized cards, zoomed out, panned, zoomed back in, verified `0` console errors, verified 3 cards restored after restart, and visually confirmed via composited screenshot (`shot-spatial-youtube-amazon-etsy.png`). |

## 4. Remaining Known Limitations

- Third-party websites that enforce IP/network-level bot restrictions (e.g., Etsy showing *"Access is temporarily restricted"* for automated or rapid headless/Electron traffic on the host IP) display the site's own restriction notice inside their `WebContentsView`; OPENVELOCITY intentionally does not implement CAPTCHA or anti-bot evasion.
- Packaged macOS (`.dmg`) and Linux (`AppImage`/`.deb`/`.rpm`) installers require running `electron-builder` on their respective native GitHub Actions runners configured in `.github/workflows/release.yml`.
