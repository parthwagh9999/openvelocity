import React, { useEffect, useState } from 'react';
import {
  Activity,
  Bookmark,
  Copy,
  Download,
  FileText,
  FolderHeart,
  History,
  Layers,
  Plus,
  Puzzle,
  Shield,
  Sparkles,
  Trash2,
  Upload
} from 'lucide-react';
import type { AIProviderType, DetectedBrowserProfile, SessionMode, ThemePreference } from '@shared/types';
import { useAppStore } from '@renderer/store/useAppStore';
import { ThemePreviewSelector } from '@renderer/themes/ThemePreviewSelector';

export const SecondaryViews: React.FC = () => {
  const {
    sidebarSection,
    preferences,
    workspaces,
    activeWorkspaceId,
    objects,
    connections,
    bookmarks,
    collections,
    history,
    downloads,
    permissions,
    savedLogins,
    aiProviders,
    setPreferences,
    switchWorkspace,
    setSidebarSection,
    setViewMode,
    createWebsiteCard,
    refreshLibraryData,
    setAIDrawerOpen
  } = useAppStore();

  const [newWsName, setNewWsName] = useState('');
  const [newColName, setNewColName] = useState('');
  const [aiForm, setAiForm] = useState({
    name: 'Local Ollama',
    providerType: 'ollama' as AIProviderType,
    baseUrl: 'http://127.0.0.1:11434',
    model: 'llama3.2',
    apiKey: '',
    isDefault: true
  });
  const [metrics, setMetrics] = useState<Awaited<ReturnType<typeof window.openvelocity.getResourceMetrics>> | null>(null);
  const [reportMd, setReportMd] = useState('');
  const [detectedBrowsers, setDetectedBrowsers] = useState<DetectedBrowserProfile[]>([]);
  const [cookieCount, setCookieCount] = useState(0);
  const [syncStatusMsg, setSyncStatusMsg] = useState('');
  const [cookieInput, setCookieInput] = useState('');
  const [loginForm, setLoginForm] = useState({ title: '', url: '', username: '', password: '' });
  const [syncTargetWsId, setSyncTargetWsId] = useState('');

  useEffect(() => {
    if (sidebarSection === 'extensions' || sidebarSection === 'settings') {
      void window.openvelocity.getResourceMetrics().then(setMetrics);
    }
    if (sidebarSection === 'settings') {
      void window.openvelocity.detectBrowsers().then(setDetectedBrowsers);
      if (activeWorkspaceId) {
        void window.openvelocity.listSessionCookies(activeWorkspaceId).then((c) => setCookieCount(c.length));
      }
    }
  }, [sidebarSection, activeWorkspaceId]);

  if (sidebarSection === 'home') {
    return (
      <div className="flex-1 overflow-y-auto p-8" style={{ backgroundColor: 'var(--ov-bg-primary)' }}>
        <div className="mx-auto max-w-4xl space-y-6">
          <div
            className="rounded-2xl border p-6"
            style={{
              backgroundColor: 'var(--ov-surface-primary)',
              borderColor: 'var(--ov-border-primary)',
              boxShadow: 'var(--ov-shadow)'
            }}
          >
            <div className="text-xs font-extrabold tracking-widest uppercase" style={{ color: 'var(--ov-accent-primary)' }}>
              OPENVELOCITY · THE WEB WITHOUT LIMITS
            </div>
            <h1 className="mt-2 text-2xl font-bold">Spatial Web Browser Home</h1>
            <p className="mt-1 text-sm" style={{ color: 'var(--ov-text-muted)' }}>
              Jump straight into your infinite workspace canvas, open a live website card, or customize one of six visual themes.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setViewMode('canvas');
                  setSidebarSection('canvas');
                }}
                className="rounded-xl px-4 py-2 text-xs font-semibold"
                style={{ backgroundColor: 'var(--ov-accent-primary)', color: 'var(--ov-accent-text)' }}
              >
                Open Spatial Canvas
              </button>
              <button
                type="button"
                onClick={() => void createWebsiteCard('https://en.wikipedia.org')}
                className="rounded-xl border px-4 py-2 text-xs font-semibold hover:bg-white/10"
                style={{ borderColor: 'var(--ov-border-primary)' }}
              >
                + Launch Website Card
              </button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {workspaces.map((ws) => (
              <button
                key={ws.id}
                type="button"
                onClick={() => {
                  void switchWorkspace(ws.id);
                  setViewMode('canvas');
                  setSidebarSection('canvas');
                }}
                className="rounded-xl border p-4 text-left transition-colors hover:opacity-90"
                style={{ backgroundColor: 'var(--ov-surface-primary)', borderColor: 'var(--ov-border-primary)' }}
              >
                <div className="flex items-center gap-2 text-sm font-bold">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: ws.color }} />
                  {ws.name}
                </div>
                <div className="mt-1 text-xs" style={{ color: 'var(--ov-text-muted)' }}>
                  Zoom {Math.round(ws.cameraZoom * 100)}% · Click to resume
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (sidebarSection === 'workspaces') {
    return (
      <div className="flex-1 space-y-5 overflow-y-auto p-6" style={{ backgroundColor: 'var(--ov-bg-primary)' }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Layers size={20} style={{ color: 'var(--ov-accent-primary)' }} /> Workspaces
            </h2>
            <p className="text-xs" style={{ color: 'var(--ov-text-muted)' }}>
              Independent spatial canvases with persistent sessions, layouts, and optional theme overrides.
            </p>
          </div>
          <label
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-white/10"
            style={{ borderColor: 'var(--ov-border-primary)' }}
          >
            <Upload size={13} /> Import JSON
            <input
              type="file"
              accept=".json"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const text = await file.text();
                const imported = await window.openvelocity.importWorkspace(JSON.parse(text));
                await refreshLibraryData();
                await switchWorkspace(imported.id);
              }}
            />
          </label>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newWsName.trim()) return;
            const created = await window.openvelocity.createWorkspace({ name: newWsName.trim() });
            setNewWsName('');
            await refreshLibraryData();
            await switchWorkspace(created.id);
          }}
          className="flex gap-2"
        >
          <input
            value={newWsName}
            onChange={(e) => setNewWsName(e.target.value)}
            placeholder="New workspace name (e.g. Competitor Analysis, Travel)..."
            className="flex-1 rounded-xl border px-3 py-2 text-xs outline-none"
            style={{ backgroundColor: 'var(--ov-surface-primary)', borderColor: 'var(--ov-border-primary)' }}
          />
          <button
            type="submit"
            className="flex items-center gap-1 rounded-xl px-4 py-2 text-xs font-semibold"
            style={{ backgroundColor: 'var(--ov-accent-primary)', color: 'var(--ov-accent-text)' }}
          >
            <Plus size={14} /> Create Workspace
          </button>
        </form>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {workspaces.map((ws) => (
            <div
              key={ws.id}
              className="flex flex-col justify-between rounded-xl border p-4"
              style={{
                backgroundColor: 'var(--ov-surface-primary)',
                borderColor: ws.id === activeWorkspaceId ? 'var(--ov-accent-primary)' : 'var(--ov-border-primary)'
              }}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold">{ws.name}</span>
                  {ws.id === activeWorkspaceId && (
                    <span className="rounded px-2 py-0.5 text-[10px] font-bold uppercase" style={{ backgroundColor: 'var(--ov-accent-secondary)', color: 'var(--ov-accent-primary)' }}>
                      Active
                    </span>
                  )}
                </div>
                <div className="mt-2">
                  <label className="text-[11px]" style={{ color: 'var(--ov-text-muted)' }}>
                    Workspace Theme Override
                  </label>
                  <select
                    value={ws.themeOverride ?? ''}
                    onChange={async (e) => {
                      const val = e.target.value ? (e.target.value as ThemePreference) : null;
                      await window.openvelocity.updateWorkspace({ id: ws.id, themeOverride: val });
                      await refreshLibraryData();
                    }}
                    className="mt-1 w-full rounded-lg border px-2 py-1 text-xs outline-none"
                    style={{ backgroundColor: 'var(--ov-bg-primary)', borderColor: 'var(--ov-border-primary)' }}
                  >
                    <option value="">Use Global Theme</option>
                    <option value="white">WHITE</option>
                    <option value="dark">DARK</option>
                    <option value="night">NIGHT</option>
                    <option value="day">DAY</option>
                    <option value="vibrant">VIBRANT</option>
                    <option value="aesthetic">AESTHETIC</option>
                  </select>
                </div>
                <div className="mt-2">
                  <label className="text-[11px]" style={{ color: 'var(--ov-text-muted)' }}>
                    Login & Cookie Session Mode
                  </label>
                  <select
                    value={ws.sessionMode}
                    onChange={async (e) => {
                      await window.openvelocity.updateWorkspace({
                        id: ws.id,
                        sessionMode: e.target.value as SessionMode
                      });
                      await refreshLibraryData();
                    }}
                    className="mt-1 w-full rounded-lg border px-2 py-1 text-xs outline-none"
                    style={{ backgroundColor: 'var(--ov-bg-primary)', borderColor: 'var(--ov-border-primary)' }}
                  >
                    <option value="shared">Shared Logins Across Workspaces</option>
                    <option value="isolated">Isolated Workspace Session</option>
                  </select>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    void switchWorkspace(ws.id);
                    setViewMode('canvas');
                    setSidebarSection('canvas');
                  }}
                  className="rounded-lg px-2.5 py-1 font-semibold"
                  style={{ backgroundColor: 'var(--ov-accent-primary)', color: 'var(--ov-accent-text)' }}
                >
                  Open
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await window.openvelocity.duplicateWorkspace(ws.id, `${ws.name} Copy`);
                    await refreshLibraryData();
                  }}
                  className="flex items-center gap-1 rounded-lg border px-2.5 py-1"
                  style={{ borderColor: 'var(--ov-border-primary)' }}
                >
                  <Copy size={12} /> Duplicate
                </button>
                {workspaces.length > 1 && (
                  <button
                    type="button"
                    onClick={async () => {
                      await window.openvelocity.deleteWorkspace(ws.id);
                      await refreshLibraryData();
                    }}
                    className="rounded-lg border px-2.5 py-1 text-red-400"
                    style={{ borderColor: 'var(--ov-border-primary)' }}
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (sidebarSection === 'collections') {
    const websiteItems = objects
      .filter((o) => o.type === 'website' && o.url)
      .map((o) => ({ title: o.title, url: o.url! }));

    return (
      <div className="flex-1 space-y-5 overflow-y-auto p-6" style={{ backgroundColor: 'var(--ov-bg-primary)' }}>
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <FolderHeart size={20} style={{ color: 'var(--ov-accent-primary)' }} /> Collections
          </h2>
          <p className="text-xs" style={{ color: 'var(--ov-text-muted)' }}>
            Group curated research links from your workspace into reusable, named collections.
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newColName.trim()) return;
            await window.openvelocity.saveCollection({
              workspaceId: activeWorkspaceId,
              name: newColName.trim(),
              description: `${websiteItems.length} snapshot items from current workspace`,
              items: websiteItems
            });
            setNewColName('');
            await refreshLibraryData();
          }}
          className="flex gap-2"
        >
          <input
            value={newColName}
            onChange={(e) => setNewColName(e.target.value)}
            placeholder="Collection name (snapshots active workspace websites)..."
            className="flex-1 rounded-xl border px-3 py-2 text-xs outline-none"
            style={{ backgroundColor: 'var(--ov-surface-primary)', borderColor: 'var(--ov-border-primary)' }}
          />
          <button
            type="submit"
            className="flex items-center gap-1 rounded-xl px-4 py-2 text-xs font-semibold"
            style={{ backgroundColor: 'var(--ov-accent-primary)', color: 'var(--ov-accent-text)' }}
          >
            <Plus size={14} /> Save Collection
          </button>
        </form>

        <div className="grid gap-3 md:grid-cols-2">
          {collections.map((col) => (
            <div
              key={col.id}
              className="rounded-xl border p-4 text-xs"
              style={{ backgroundColor: 'var(--ov-surface-primary)', borderColor: 'var(--ov-border-primary)' }}
            >
              <div className="flex items-center justify-between">
                <strong className="text-sm">{col.name}</strong>
                <button
                  type="button"
                  onClick={async () => {
                    await window.openvelocity.deleteCollection(col.id);
                    await refreshLibraryData();
                  }}
                  className="text-red-400"
                >
                  <Trash2 size={13} />
                </button>
              </div>
              <p className="mt-1 text-[11px]" style={{ color: 'var(--ov-text-muted)' }}>
                {col.description}
              </p>
              <div className="mt-3 space-y-1">
                {col.items.map((item, i) => (
                  <div key={i} className="flex items-center justify-between gap-2">
                    <span className="truncate">{item.title}</span>
                    <button
                      type="button"
                      onClick={() => void createWebsiteCard(item.url)}
                      className="shrink-0 font-semibold"
                      style={{ color: 'var(--ov-accent-primary)' }}
                    >
                      Open
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (sidebarSection === 'bookmarks') {
    return (
      <div className="flex-1 space-y-4 overflow-y-auto p-6" style={{ backgroundColor: 'var(--ov-bg-primary)' }}>
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Bookmark size={20} /> Bookmarks
          </h2>
          <label className="cursor-pointer rounded-lg border px-3 py-1.5 text-xs hover:bg-white/10" style={{ borderColor: 'var(--ov-border-primary)' }}>
            Import HTML Bookmarks
            <input
              type="file"
              accept=".html,.htm"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                await window.openvelocity.importBookmarksHtml(await f.text(), activeWorkspaceId);
                await refreshLibraryData();
              }}
            />
          </label>
        </div>

        <div className="space-y-2">
          {bookmarks.map((b) => (
            <div
              key={b.id}
              className="flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs"
              style={{ backgroundColor: 'var(--ov-surface-primary)', borderColor: 'var(--ov-border-primary)' }}
            >
              <div className="min-w-0">
                <div className="truncate font-semibold">{b.title}</div>
                <div className="truncate text-[11px]" style={{ color: 'var(--ov-text-muted)' }}>
                  {b.url} · {b.folder}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void createWebsiteCard(b.url)}
                  className="rounded-lg px-2.5 py-1 font-semibold"
                  style={{ backgroundColor: 'var(--ov-accent-primary)', color: 'var(--ov-accent-text)' }}
                >
                  Open on Canvas
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await window.openvelocity.deleteBookmark(b.id);
                    await refreshLibraryData();
                  }}
                  className="rounded p-1 opacity-60 hover:text-red-400 hover:opacity-100"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (sidebarSection === 'history') {
    return (
      <div className="flex-1 space-y-4 overflow-y-auto p-6" style={{ backgroundColor: 'var(--ov-bg-primary)' }}>
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <History size={20} /> Browsing History
          </h2>
          <button
            type="button"
            onClick={async () => {
              await window.openvelocity.clearHistory();
              await refreshLibraryData();
            }}
            className="rounded-lg border px-3 py-1.5 text-xs text-red-400"
            style={{ borderColor: 'var(--ov-border-primary)' }}
          >
            Clear History
          </button>
        </div>
        <div className="space-y-1.5">
          {history.map((h) => (
            <div
              key={h.id}
              className="flex items-center justify-between rounded-xl border px-4 py-2 text-xs"
              style={{ backgroundColor: 'var(--ov-surface-primary)', borderColor: 'var(--ov-border-primary)' }}
            >
              <div className="min-w-0">
                <div className="truncate font-medium">{h.title || h.url}</div>
                <div className="truncate text-[11px]" style={{ color: 'var(--ov-text-muted)' }}>
                  {h.url}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void createWebsiteCard(h.url)}
                className="rounded-lg border px-2.5 py-1 hover:bg-white/10"
                style={{ borderColor: 'var(--ov-border-primary)' }}
              >
                Open Card
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (sidebarSection === 'downloads') {
    return (
      <div className="flex-1 space-y-4 overflow-y-auto p-6" style={{ backgroundColor: 'var(--ov-bg-primary)' }}>
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Download size={20} /> Downloads
        </h2>
        {downloads.length === 0 ? (
          <div className="text-xs" style={{ color: 'var(--ov-text-muted)' }}>
            No downloads yet.
          </div>
        ) : (
          <div className="space-y-2">
            {downloads.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between rounded-xl border p-3 text-xs"
                style={{ backgroundColor: 'var(--ov-surface-primary)', borderColor: 'var(--ov-border-primary)' }}
              >
                <div>
                  <div className="font-semibold">{d.filename}</div>
                  <div className="text-[11px]" style={{ color: 'var(--ov-text-muted)' }}>
                    {d.savePath} · {d.state}
                  </div>
                </div>
                <span className="font-mono text-[11px]">
                  {Math.round(d.receivedBytes / 1024)} KB
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (sidebarSection === 'research') {
    const websiteSources = objects.filter((o) => o.type === 'website' && o.url);
    const generateLocalReport = () => {
      const wsName = workspaces.find((w) => w.id === activeWorkspaceId)?.name ?? 'Research Workspace';
      const lines = [
        `# ${wsName} — Research Report`,
        '',
        '## Executive Summary',
        `Compiled from ${websiteSources.length} verified website sources and ${connections.length} mapped relationships in OPENVELOCITY.`,
        '',
        '## Verified Sources & Notes',
        ...websiteSources.map(
          (s, idx) =>
            `${idx + 1}. **${s.title}** — ${s.url}\n   - Tags: ${(s.data.tags ?? []).join(', ') || 'None'}\n   - Notes: ${s.data.notes || 'No manual notes recorded.'}`
        ),
        '',
        '## Relationship Graph',
        ...connections.map((c) => {
          const src = objects.find((o) => o.id === c.sourceId)?.title ?? c.sourceId;
          const tgt = objects.find((o) => o.id === c.targetId)?.title ?? c.targetId;
          return `- ${src} → ${tgt}${c.label ? ` (${c.label})` : ''}`;
        }),
        '',
        '## Limitations',
        '- Only directly inspected local workspace sources are cited; no external claims were fabricated.'
      ];
      setReportMd(lines.join('\n'));
    };

    return (
      <div className="flex-1 space-y-5 overflow-y-auto p-6" style={{ backgroundColor: 'var(--ov-bg-primary)' }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Sparkles size={20} style={{ color: 'var(--ov-accent-primary)' }} /> Research & Knowledge Graph
            </h2>
            <p className="text-xs" style={{ color: 'var(--ov-text-muted)' }}>
              Generate grounded markdown research reports from your canvas cards, notes, and connections.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={generateLocalReport}
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
              style={{ backgroundColor: 'var(--ov-accent-primary)', color: 'var(--ov-accent-text)' }}
            >
              <FileText size={14} /> Generate Report
            </button>
            <button
              type="button"
              onClick={() => setAIDrawerOpen(true)}
              className="rounded-lg border px-3 py-1.5 text-xs font-medium"
              style={{ borderColor: 'var(--ov-border-primary)' }}
            >
              Open AI Synthesis
            </button>
          </div>
        </div>

        {/* Simple Knowledge Graph summary */}
        <div
          className="rounded-2xl border p-4 text-xs"
          style={{ backgroundColor: 'var(--ov-surface-primary)', borderColor: 'var(--ov-border-primary)' }}
        >
          <div className="mb-2 font-bold">Workspace Knowledge Graph ({websiteSources.length} entities, {connections.length} edges)</div>
          <div className="flex flex-wrap gap-2">
            {websiteSources.map((s) => (
              <span
                key={s.id}
                className="rounded-full border px-3 py-1"
                style={{ borderColor: 'var(--ov-accent-primary)', backgroundColor: 'var(--ov-accent-secondary)' }}
              >
                {s.title}
              </span>
            ))}
          </div>
        </div>

        {reportMd && (
          <textarea
            value={reportMd}
            onChange={(e) => setReportMd(e.target.value)}
            rows={16}
            className="w-full rounded-2xl border p-4 font-mono text-xs outline-none"
            style={{ backgroundColor: 'var(--ov-surface-primary)', borderColor: 'var(--ov-border-primary)' }}
          />
        )}
      </div>
    );
  }

  if (sidebarSection === 'extensions') {
    return (
      <div className="flex-1 space-y-5 overflow-y-auto p-6" style={{ backgroundColor: 'var(--ov-bg-primary)' }}>
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Puzzle size={20} style={{ color: 'var(--ov-accent-primary)' }} /> Extensions & Resource Monitor
        </h2>

        {metrics && (
          <div
            className="grid gap-3 rounded-2xl border p-4 md:grid-cols-3"
            style={{ backgroundColor: 'var(--ov-surface-primary)', borderColor: 'var(--ov-border-primary)' }}
          >
            <div>
              <div className="text-[11px]" style={{ color: 'var(--ov-text-muted)' }}>Active Live WebContentsViews</div>
              <div className="mt-1 flex items-center gap-1.5 text-xl font-bold">
                <Activity size={18} style={{ color: 'var(--ov-success)' }} /> {metrics.activeLiveViews}
              </div>
            </div>
            <div>
              <div className="text-[11px]" style={{ color: 'var(--ov-text-muted)' }}>Suspended / Snapshot Views</div>
              <div className="mt-1 text-xl font-bold">{metrics.suspendedViews}</div>
            </div>
            <div>
              <div className="text-[11px]" style={{ color: 'var(--ov-text-muted)' }}>Main Process RSS Memory</div>
              <div className="mt-1 text-xl font-bold">{metrics.totalMemoryMb} MB</div>
            </div>
          </div>
        )}

        <div
          className="rounded-2xl border p-4 text-xs"
          style={{ backgroundColor: 'var(--ov-surface-primary)', borderColor: 'var(--ov-border-primary)' }}
        >
          <div className="font-bold">Permissioned Plugin Architecture</div>
          <p className="mt-1" style={{ color: 'var(--ov-text-muted)' }}>
            Plugins declare explicit capabilities (`site-adapter`, `ai-provider`, `extractor`, `theme`, `workflow-action`) and never receive direct Node.js access inside untrusted website renderers.
          </p>
        </div>
      </div>
    );
  }

  // Settings & Privacy Dashboard
  return (
    <div className="flex-1 space-y-6 overflow-y-auto p-6" style={{ backgroundColor: 'var(--ov-bg-primary)' }}>
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h2 className="text-xl font-bold">Settings & Privacy Dashboard</h2>
          <p className="text-xs" style={{ color: 'var(--ov-text-muted)' }}>
            All browsing, workspace layout, and persistence operate 100% locally with zero forced cloud accounts.
          </p>
        </div>

        {/* Six Themes */}
        <section
          className="space-y-3 rounded-2xl border p-5"
          style={{ backgroundColor: 'var(--ov-surface-primary)', borderColor: 'var(--ov-border-primary)' }}
        >
          <h3 className="text-sm font-bold">Visual Theme (6 Built-In Identities)</h3>
          <ThemePreviewSelector
            selected={preferences.theme}
            onSelect={(theme) => void setPreferences({ theme })}
          />
          <div className="grid gap-4 pt-3 md:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs">
              <span>NIGHT Mode Warm Color Filter ({preferences.warmNightIntensity}%)</span>
              <input
                type="range"
                min={0}
                max={100}
                value={preferences.warmNightIntensity}
                onChange={(e) => void setPreferences({ warmNightIntensity: Number(e.target.value) })}
              />
            </label>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={preferences.reducedMotion}
                onChange={(e) => void setPreferences({ reducedMotion: e.target.checked })}
              />
              Reduce Motion (Accessibility)
            </label>
          </div>
        </section>

        {/* Browser & Performance */}
        <section
          className="grid gap-4 rounded-2xl border p-5 text-xs md:grid-cols-2"
          style={{ backgroundColor: 'var(--ov-surface-primary)', borderColor: 'var(--ov-border-primary)' }}
        >
          <div>
            <label className="font-semibold">Default Search Engine</label>
            <select
              value={preferences.searchEngine}
              onChange={(e) =>
                void setPreferences({
                  searchEngine: e.target.value as typeof preferences.searchEngine
                })
              }
              className="mt-1 w-full rounded-lg border px-2.5 py-1.5 outline-none"
              style={{ backgroundColor: 'var(--ov-bg-primary)', borderColor: 'var(--ov-border-primary)' }}
            >
              <option value="duckduckgo">DuckDuckGo</option>
              <option value="google">Google</option>
              <option value="bing">Bing</option>
              <option value="brave">Brave Search</option>
            </select>
          </div>
          <div>
            <label className="font-semibold">Max Concurrent Live WebContentsViews ({preferences.maxLiveViews})</label>
            <input
              type="range"
              min={2}
              max={24}
              value={preferences.maxLiveViews}
              onChange={(e) => void setPreferences({ maxLiveViews: Number(e.target.value) })}
              className="mt-2 w-full"
            />
          </div>
        </section>

        {/* AI Providers (Optional, Encrypted via OS safeStorage) */}
        <section
          className="space-y-3 rounded-2xl border p-5 text-xs"
          style={{ backgroundColor: 'var(--ov-surface-primary)', borderColor: 'var(--ov-border-primary)' }}
        >
          <h3 className="text-sm font-bold">Optional AI Providers (Encrypted via OS Credential Store)</h3>
          <div className="grid gap-2 md:grid-cols-5">
            <input
              value={aiForm.name}
              onChange={(e) => setAiForm({ ...aiForm, name: e.target.value })}
              placeholder="Name"
              className="rounded-lg border px-2.5 py-1.5 outline-none"
              style={{ backgroundColor: 'var(--ov-bg-primary)', borderColor: 'var(--ov-border-primary)' }}
            />
            <select
              value={aiForm.providerType}
              onChange={(e) => {
                const pt = e.target.value as AIProviderType;
                const defaultUrls: Record<AIProviderType, string> = {
                  ollama: 'http://127.0.0.1:11434',
                  openai: 'https://api.openai.com',
                  anthropic: 'https://api.anthropic.com',
                  gemini: 'https://generativelanguage.googleapis.com',
                  custom: 'http://127.0.0.1:8080'
                };
                setAiForm({ ...aiForm, providerType: pt, baseUrl: defaultUrls[pt] });
              }}
              className="rounded-lg border px-2 py-1.5 outline-none"
              style={{ backgroundColor: 'var(--ov-bg-primary)', borderColor: 'var(--ov-border-primary)' }}
            >
              <option value="ollama">Ollama (Local)</option>
              <option value="openai">OpenAI-Compatible</option>
              <option value="anthropic">Anthropic</option>
              <option value="gemini">Google Gemini</option>
              <option value="custom">Custom Endpoint</option>
            </select>
            <input
              value={aiForm.baseUrl}
              onChange={(e) => setAiForm({ ...aiForm, baseUrl: e.target.value })}
              placeholder="Base URL"
              className="rounded-lg border px-2.5 py-1.5 outline-none"
              style={{ backgroundColor: 'var(--ov-bg-primary)', borderColor: 'var(--ov-border-primary)' }}
            />
            <input
              value={aiForm.model}
              onChange={(e) => setAiForm({ ...aiForm, model: e.target.value })}
              placeholder="Model"
              className="rounded-lg border px-2.5 py-1.5 outline-none"
              style={{ backgroundColor: 'var(--ov-bg-primary)', borderColor: 'var(--ov-border-primary)' }}
            />
            <input
              type="password"
              value={aiForm.apiKey}
              onChange={(e) => setAiForm({ ...aiForm, apiKey: e.target.value })}
              placeholder="API Key (optional for Ollama)"
              className="rounded-lg border px-2.5 py-1.5 outline-none"
              style={{ backgroundColor: 'var(--ov-bg-primary)', borderColor: 'var(--ov-border-primary)' }}
            />
          </div>
          <button
            type="button"
            onClick={async () => {
              await window.openvelocity.saveAIProvider(aiForm);
              setAiForm({ ...aiForm, apiKey: '' });
              await refreshLibraryData();
            }}
            className="rounded-lg px-3 py-1.5 font-semibold"
            style={{ backgroundColor: 'var(--ov-accent-primary)', color: 'var(--ov-accent-text)' }}
          >
            Save AI Provider
          </button>

          {aiProviders.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between rounded-lg border px-3 py-2"
              style={{ borderColor: 'var(--ov-border-primary)' }}
            >
              <span>
                <strong>{p.name}</strong> ({p.providerType} · {p.model})
              </span>
              <button
                type="button"
                onClick={async () => {
                  await window.openvelocity.deleteAIProvider(p.id);
                  await refreshLibraryData();
                }}
                className="text-red-400"
              >
                Remove
              </button>
            </div>
          ))}
        </section>

        {/* Browser Sync, Cookies & Encrypted Credential Vault */}
        <section
          className="space-y-4 rounded-2xl border p-5 text-xs"
          style={{ backgroundColor: 'var(--ov-surface-primary)', borderColor: 'var(--ov-border-primary)' }}
        >
          <div>
            <h3 className="text-sm font-bold">Browser Sync, Cookies & Credential Vault</h3>
            <p className="mt-0.5 text-[11px]" style={{ color: 'var(--ov-text-muted)' }}>
              Import bookmarks/history directly from Chrome, Edge, Brave, or Firefox profiles (plus Firefox cookies), import exported Passwords CSV or Cookies JSON/TXT, and sync logins across workspaces. Credentials are encrypted locally with OS <code>safeStorage</code>.
            </p>
          </div>

          {syncStatusMsg && (
            <div
              className="rounded-lg border px-3 py-2 text-xs"
              style={{ borderColor: 'var(--ov-accent-primary)', backgroundColor: 'var(--ov-accent-secondary)' }}
            >
              {syncStatusMsg}
            </div>
          )}

          {/* Detected Browsers */}
          <div className="space-y-2">
            <div className="font-semibold">Detected Local Browsers ({detectedBrowsers.length} profiles)</div>
            {detectedBrowsers.length === 0 ? (
              <div style={{ color: 'var(--ov-text-muted)' }}>
                No local Chrome, Edge, Brave, or Firefox profiles detected on this host. Use CSV / Cookies import below.
              </div>
            ) : (
              <div className="grid gap-2 md:grid-cols-2">
                {detectedBrowsers.map((prof) => (
                  <div
                    key={prof.profilePath}
                    className="flex flex-col justify-between gap-2 rounded-xl border p-3"
                    style={{ borderColor: 'var(--ov-border-primary)', backgroundColor: 'var(--ov-bg-primary)' }}
                  >
                    <div>
                      <div className="font-bold">
                        {prof.displayName} ({prof.profileName})
                      </div>
                      <div className="mt-0.5 text-[11px]" style={{ color: 'var(--ov-text-muted)' }}>
                        {prof.note}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await window.openvelocity.importFromBrowserProfile({
                          browser: prof.browser,
                          profilePath: prof.profilePath,
                          workspaceId: activeWorkspaceId,
                          bookmarks: prof.bookmarksAvailable,
                          history: prof.historyAvailable,
                          cookies: prof.cookiesDirectlyReadable
                        });
                        await refreshLibraryData();
                        const c = await window.openvelocity.listSessionCookies(activeWorkspaceId);
                        setCookieCount(c.length);
                        setSyncStatusMsg(
                          `Imported from ${prof.displayName}: ${res.bookmarksImported} bookmarks, ${res.historyImported} history entries, ${res.cookiesImported} cookies.`
                        );
                      }}
                      className="self-start rounded-lg px-3 py-1.5 font-semibold"
                      style={{ backgroundColor: 'var(--ov-accent-primary)', color: 'var(--ov-accent-text)' }}
                    >
                      Import Profile Data
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Cookies Import & Cross-Workspace Sync */}
          <div className="space-y-2 border-t pt-3" style={{ borderColor: 'var(--ov-border-primary)' }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">Session Cookies ({cookieCount} active in current workspace session)</span>
              <label className="cursor-pointer rounded-lg border px-2.5 py-1 hover:bg-white/10" style={{ borderColor: 'var(--ov-border-primary)' }}>
                Upload Cookies JSON / cookies.txt
                <input
                  type="file"
                  accept=".json,.txt"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const res = await window.openvelocity.importCookies(await f.text(), activeWorkspaceId);
                    const c = await window.openvelocity.listSessionCookies(activeWorkspaceId);
                    setCookieCount(c.length);
                    setSyncStatusMsg(`Imported ${res.imported} cookies (${res.failed} skipped).`);
                  }}
                />
              </label>
            </div>
            <div className="flex gap-2">
              <textarea
                rows={2}
                data-testid="cookie-import-textarea"
                value={cookieInput}
                onChange={(e) => setCookieInput(e.target.value)}
                placeholder='Paste Cookies JSON array or Netscape cookies.txt lines...'
                className="flex-1 rounded-lg border p-2 font-mono text-[11px] outline-none"
                style={{ backgroundColor: 'var(--ov-bg-primary)', borderColor: 'var(--ov-border-primary)' }}
              />
              <button
                type="button"
                data-testid="import-cookies-btn"
                onClick={async () => {
                  if (!cookieInput.trim()) return;
                  const res = await window.openvelocity.importCookies(cookieInput, activeWorkspaceId);
                  setCookieInput('');
                  const c = await window.openvelocity.listSessionCookies(activeWorkspaceId);
                  setCookieCount(c.length);
                  setSyncStatusMsg(`Imported ${res.imported} cookies (${res.failed} skipped).`);
                }}
                className="self-start rounded-lg px-3 py-2 font-semibold"
                style={{ backgroundColor: 'var(--ov-accent-primary)', color: 'var(--ov-accent-text)' }}
              >
                Import Cookies
              </button>
            </div>

            {workspaces.length > 1 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span style={{ color: 'var(--ov-text-muted)' }}>Sync cookies from current workspace to:</span>
                <select
                  value={syncTargetWsId || workspaces.find((w) => w.id !== activeWorkspaceId)?.id || ''}
                  onChange={(e) => setSyncTargetWsId(e.target.value)}
                  className="rounded-lg border px-2 py-1 outline-none"
                  style={{ backgroundColor: 'var(--ov-bg-primary)', borderColor: 'var(--ov-border-primary)' }}
                >
                  {workspaces
                    .filter((w) => w.id !== activeWorkspaceId)
                    .map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({w.sessionMode})
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    const target =
                      syncTargetWsId || workspaces.find((w) => w.id !== activeWorkspaceId)?.id;
                    if (!target) return;
                    const res = await window.openvelocity.syncWorkspaceCookies(activeWorkspaceId, target);
                    setSyncStatusMsg(`Synced ${res.synced} cookies to target workspace.`);
                  }}
                  className="rounded-lg border px-2.5 py-1 hover:bg-white/10"
                  style={{ borderColor: 'var(--ov-border-primary)' }}
                >
                  Sync Session Cookies
                </button>
              </div>
            )}
          </div>

          {/* Saved Logins & Passwords CSV Import */}
          <div className="space-y-2 border-t pt-3" style={{ borderColor: 'var(--ov-border-primary)' }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">Encrypted Saved Logins ({savedLogins.length})</span>
              <label className="cursor-pointer rounded-lg border px-2.5 py-1 hover:bg-white/10" style={{ borderColor: 'var(--ov-border-primary)' }}>
                Import Passwords CSV (Chrome / Edge / Firefox)
                <input
                  type="file"
                  accept=".csv"
                  data-testid="passwords-csv-file-input"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const res = await window.openvelocity.importPasswordsCsv(
                      await f.text(),
                      'csv',
                      activeWorkspaceId
                    );
                    await refreshLibraryData();
                    setSyncStatusMsg(`Encrypted and imported ${res.imported} saved logins.`);
                  }}
                />
              </label>
            </div>

            <div className="grid gap-2 md:grid-cols-5">
              <input
                value={loginForm.title}
                onChange={(e) => setLoginForm({ ...loginForm, title: e.target.value })}
                placeholder="Site Name"
                className="rounded-lg border px-2 py-1.5 outline-none"
                style={{ backgroundColor: 'var(--ov-bg-primary)', borderColor: 'var(--ov-border-primary)' }}
              />
              <input
                value={loginForm.url}
                onChange={(e) => setLoginForm({ ...loginForm, url: e.target.value })}
                placeholder="https://example.com/login"
                className="rounded-lg border px-2 py-1.5 outline-none"
                style={{ backgroundColor: 'var(--ov-bg-primary)', borderColor: 'var(--ov-border-primary)' }}
              />
              <input
                value={loginForm.username}
                onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })}
                placeholder="Username / Email"
                className="rounded-lg border px-2 py-1.5 outline-none"
                style={{ backgroundColor: 'var(--ov-bg-primary)', borderColor: 'var(--ov-border-primary)' }}
              />
              <input
                type="password"
                value={loginForm.password}
                onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                placeholder="Password"
                className="rounded-lg border px-2 py-1.5 outline-none"
                style={{ backgroundColor: 'var(--ov-bg-primary)', borderColor: 'var(--ov-border-primary)' }}
              />
              <button
                type="button"
                onClick={async () => {
                  if (!loginForm.url || !loginForm.username || !loginForm.password) return;
                  await window.openvelocity.saveManualLogin({
                    workspaceId: activeWorkspaceId,
                    title: loginForm.title || loginForm.url,
                    url: loginForm.url,
                    username: loginForm.username,
                    password: loginForm.password
                  });
                  setLoginForm({ title: '', url: '', username: '', password: '' });
                  await refreshLibraryData();
                  setSyncStatusMsg('Saved encrypted login to local Credential Vault.');
                }}
                className="rounded-lg px-3 py-1.5 font-semibold"
                style={{ backgroundColor: 'var(--ov-accent-primary)', color: 'var(--ov-accent-text)' }}
              >
                Save Login
              </button>
            </div>

            {savedLogins.map((login) => (
              <div
                key={login.id}
                className="flex items-center justify-between rounded-lg border px-3 py-2"
                style={{ borderColor: 'var(--ov-border-primary)' }}
              >
                <span>
                  <strong>{login.title}</strong> ({login.origin}) — {login.username}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await window.openvelocity.deleteSavedLogin(login.id);
                    await refreshLibraryData();
                  }}
                  className="text-red-400"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Privacy Dashboard */}
        <section
          className="space-y-3 rounded-2xl border p-5 text-xs"
          style={{ backgroundColor: 'var(--ov-surface-primary)', borderColor: 'var(--ov-border-primary)' }}
        >
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <Shield size={16} style={{ color: 'var(--ov-success)' }} /> Privacy & Site Permissions
          </h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void window.openvelocity.clearSiteData(activeWorkspaceId)}
              className="rounded-lg border px-3 py-1.5 hover:bg-white/10"
              style={{ borderColor: 'var(--ov-border-primary)' }}
            >
              Clear Workspace Cookies & Storage
            </button>
            <button
              type="button"
              onClick={() => void window.openvelocity.backupDatabase()}
              className="rounded-lg border px-3 py-1.5 hover:bg-white/10"
              style={{ borderColor: 'var(--ov-border-primary)' }}
            >
              Backup SQLite Database Now
            </button>
          </div>
          {permissions.length > 0 && (
            <div className="space-y-1">
              {permissions.map((rule, i) => (
                <div key={i} className="flex items-center justify-between border-b py-1" style={{ borderColor: 'var(--ov-border-primary)' }}>
                  <span>
                    {rule.origin} — {rule.permission}
                  </span>
                  <span className="uppercase">{rule.decision}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
