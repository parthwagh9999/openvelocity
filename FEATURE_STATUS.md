# OPENVELOCITY Feature Status

Updated continuously based on verified implementation and test results.

| Feature Area | Status | Notes / Limitations |
| --- | --- | --- |
| Project Scaffold & Cross-Platform Config | Complete | `electron-vite` + `electron-builder` configs for Win/macOS/Linux; macOS & Linux installers require platform-native CI runners |
| SQLite Local-First DB & Migrations | Complete | `node:sqlite` + Drizzle ORM (`0000_short_the_spike.sql`), WAL mode, backup via `VACUUM INTO` |
| Six Built-In Themes + Previewer | Complete | WHITE, DARK, NIGHT (with warm filter), DAY, VIBRANT, AESTHETIC + System + Workspace override |
| Infinite Spatial Canvas & Live `WebContentsView` Cards | Complete | Hybrid live/snapshot compositing, zoom toward cursor, pan, 8-way resize, marquee select, LRU budget |
| Traditional Browser Tabs & Omnibox | Complete | Standard + private ephemeral tabs, pin, closed-tab reopen, bidirectional Tab <-> Canvas |
| Multi-Workspace Persistence | Complete | Create, rename, duplicate, delete, JSON export/import (incl. NEXORA compatibility) |
| Connectors, Groups, Minimap, Auto-Layouts, Undo/Redo | Complete | Straight/curved/dashed arrows, labels, collapsible/lockable groups, 7 auto-layouts |
| Bookmarks, History, Downloads, Permissions, Privacy | Complete | Netscape HTML bookmark import, per-origin permissions, site storage clear |
| Modular AI Assistant, Research, Knowledge Graph, Compare | Complete | OpenAI/Anthropic/Gemini/Ollama/Custom adapters, encrypted `safeStorage` keys, live side-by-side Compare |
| Smart Scraper, Guided Find Data, Adapters, Exports | Complete | Table/list detection, CSS selector + Find Data picker, bounded pagination, CSV/JSON/XLSX/TXT/HTML |
| Visual Workflow Automation Engine | Complete | Node pipeline, approval checkpoints, delays, logs; verified with unit tests |
| Optional Extension System | Partially implemented | Permissioned capability model & Resource Monitor UI present; third-party marketplace loader is planned |
| Automated Tests & Packaging | Complete | 18 Vitest unit/integration tests + Playwright Electron E2E verified on Windows |
