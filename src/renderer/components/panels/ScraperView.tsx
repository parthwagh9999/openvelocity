import React, { useEffect, useState } from 'react';
import { Crosshair, DatabaseZap, Download, Play, Search } from 'lucide-react';
import type { ExtractionProject } from '@shared/types';
import { useAppStore } from '@renderer/store/useAppStore';

export const ScraperView: React.FC = () => {
  const { objects, extractions, refreshLibraryData, setViewMode, setSidebarSection } = useAppStore();
  const websiteCards = objects.filter((o) => o.type === 'website');
  const [targetId, setTargetId] = useState<string>(websiteCards[0]?.id ?? '');
  const [selector, setSelector] = useState('table');
  const [maxPages, setMaxPages] = useState(1);
  const [findDataActive, setFindDataActive] = useState(false);
  const [detected, setDetected] = useState<Awaited<ReturnType<typeof window.openvelocity.detectPageData>> | null>(null);
  const [activeProject, setActiveProject] = useState<ExtractionProject | null>(extractions[0] ?? null);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (!targetId && websiteCards[0]) setTargetId(websiteCards[0].id);
  }, [websiteCards, targetId]);

  useEffect(() => {
    const unsub = window.openvelocity.onFindDataPicked((picked) => {
      setSelector(picked.selector);
      setStatusMsg(`Picked <${picked.tagName}> (${picked.selector}): "${picked.sampleText}"`);
      setFindDataActive(false);
      void window.openvelocity.toggleFindData(picked.objectId, false);
    });
    return unsub;
  }, []);

  const handleAutoDetect = async () => {
    if (!targetId) return;
    setStatusMsg('Inspecting DOM tables, repeated records, and pagination...');
    const res = await window.openvelocity.detectPageData(targetId);
    setDetected(res);
    if (res.tables[0]) setSelector(res.tables[0].selector);
    else if (res.repeatedLists[0]) setSelector(res.repeatedLists[0].selector);
    setStatusMsg(
      `Detected ${res.tables.length} tables and ${res.repeatedLists.length} repeated lists.`
    );
  };

  const handleToggleFindData = async () => {
    if (!targetId) return;
    const next = !findDataActive;
    setFindDataActive(next);
    await window.openvelocity.toggleFindData(targetId, next);
    if (next) {
      setStatusMsg('Find Data active: switch to Canvas and click any element inside the website card.');
      setViewMode('canvas');
      setSidebarSection('canvas');
    }
  };

  const handleExtract = async () => {
    if (!targetId || !selector.trim()) return;
    setStatusMsg('Extracting structured records...');
    const proj = await window.openvelocity.extractWithSelector(targetId, selector.trim(), [], maxPages);
    setActiveProject(proj);
    await refreshLibraryData();
    setStatusMsg(`Extracted ${proj.records.length} deduplicated records.`);
  };

  const handleExport = async (format: 'csv' | 'json' | 'xlsx' | 'txt' | 'html') => {
    if (!activeProject) return;
    const res = await window.openvelocity.exportExtraction(activeProject.id, format);
    if (res.filePath) {
      setStatusMsg(`Exported XLSX to ${res.filePath}`);
    } else {
      const blob = new Blob([res.content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `openvelocity-export.${format}`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg(`Exported ${format.toUpperCase()} (${activeProject.records.length} records).`);
    }
  };

  return (
    <div className="flex-1 space-y-5 overflow-y-auto p-6" style={{ backgroundColor: 'var(--ov-bg-primary)' }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <DatabaseZap size={20} style={{ color: 'var(--ov-accent-primary)' }} /> Smart Web Scraping Engine
          </h2>
          <p className="text-xs" style={{ color: 'var(--ov-text-muted)' }}>
            Auto-detect tables & repeated records, run guided Find Data selection, and export clean datasets locally.
          </p>
        </div>
      </div>

      {/* Controls */}
      <div
        className="grid gap-3 rounded-2xl border p-4 md:grid-cols-4"
        style={{ backgroundColor: 'var(--ov-surface-primary)', borderColor: 'var(--ov-border-primary)' }}
      >
        <div>
          <label className="text-[11px] font-semibold" style={{ color: 'var(--ov-text-muted)' }}>
            Target Website Card
          </label>
          <select
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
            className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
            style={{ backgroundColor: 'var(--ov-bg-primary)', borderColor: 'var(--ov-border-primary)' }}
          >
            {websiteCards.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-[11px] font-semibold" style={{ color: 'var(--ov-text-muted)' }}>
            CSS Selector
          </label>
          <input
            data-testid="scraper-selector-input"
            value={selector}
            onChange={(e) => setSelector(e.target.value)}
            placeholder="e.g. table, .product-card, article"
            className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
            style={{ backgroundColor: 'var(--ov-bg-primary)', borderColor: 'var(--ov-border-primary)' }}
          />
        </div>

        <div>
          <label className="text-[11px] font-semibold" style={{ color: 'var(--ov-text-muted)' }}>
            Max Pages (1-10)
          </label>
          <input
            type="number"
            min={1}
            max={10}
            value={maxPages}
            onChange={(e) => setMaxPages(Math.min(10, Math.max(1, Number(e.target.value) || 1)))}
            className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
            style={{ backgroundColor: 'var(--ov-bg-primary)', borderColor: 'var(--ov-border-primary)' }}
          />
        </div>

        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={() => void handleAutoDetect()}
            className="flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-white/10"
            style={{ borderColor: 'var(--ov-border-primary)' }}
          >
            <Search size={13} /> Detect
          </button>
          <button
            type="button"
            onClick={() => void handleToggleFindData()}
            className="flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-white/10"
            style={{
              borderColor: findDataActive ? 'var(--ov-warning)' : 'var(--ov-border-primary)'
            }}
          >
            <Crosshair size={13} /> Find Data
          </button>
          <button
            type="button"
            onClick={() => void handleExtract()}
            className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold"
            style={{ backgroundColor: 'var(--ov-accent-primary)', color: 'var(--ov-accent-text)' }}
          >
            <Play size={13} /> Extract
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className="rounded-xl border px-3 py-2 text-xs"
          style={{
            backgroundColor: 'var(--ov-accent-secondary)',
            borderColor: 'var(--ov-accent-primary)',
            color: 'var(--ov-text-primary)'
          }}
        >
          {statusMsg}
        </div>
      )}

      {/* Auto-Detected Candidates */}
      {detected && (
        <div className="grid gap-3 md:grid-cols-2">
          <div
            className="rounded-xl border p-3 text-xs"
            style={{ backgroundColor: 'var(--ov-surface-primary)', borderColor: 'var(--ov-border-primary)' }}
          >
            <div className="mb-2 font-bold">Detected Tables ({detected.tables.length})</div>
            {detected.tables.map((t, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setSelector(t.selector)}
                className="mb-1.5 flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left hover:bg-white/10"
                style={{ borderColor: 'var(--ov-border-primary)' }}
              >
                <span className="font-mono text-[11px]">{t.selector}</span>
                <span style={{ color: 'var(--ov-text-muted)' }}>{t.rowCount} rows</span>
              </button>
            ))}
          </div>

          <div
            className="rounded-xl border p-3 text-xs"
            style={{ backgroundColor: 'var(--ov-surface-primary)', borderColor: 'var(--ov-border-primary)' }}
          >
            <div className="mb-2 font-bold">Repeated Lists ({detected.repeatedLists.length})</div>
            {detected.repeatedLists.map((l, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setSelector(l.selector)}
                className="mb-1.5 flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left hover:bg-white/10"
                style={{ borderColor: 'var(--ov-border-primary)' }}
              >
                <span className="truncate font-mono text-[11px]">{l.selector}</span>
                <span style={{ color: 'var(--ov-text-muted)' }}>{l.itemCount} items</span>
              </button>
            ))}
            {detected.pagination.nextSelector && (
              <div className="mt-2 text-[11px]" style={{ color: 'var(--ov-success)' }}>
                Pagination detected: <code>{detected.pagination.nextSelector}</code>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Preview Table & Export */}
      {activeProject && (
        <div
          className="space-y-3 rounded-2xl border p-4"
          style={{ backgroundColor: 'var(--ov-surface-primary)', borderColor: 'var(--ov-border-primary)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold">{activeProject.name}</div>
              <div className="text-[11px]" style={{ color: 'var(--ov-text-muted)' }}>
                {activeProject.records.length} records · {activeProject.sourceUrl}
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['csv', 'json', 'xlsx', 'txt', 'html'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => void handleExport(fmt)}
                  className="flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold uppercase hover:bg-white/10"
                  style={{ borderColor: 'var(--ov-border-primary)' }}
                >
                  <Download size={12} /> {fmt}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-72 overflow-auto rounded-xl border" style={{ borderColor: 'var(--ov-border-primary)' }}>
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr style={{ backgroundColor: 'var(--ov-bg-tertiary)' }}>
                  {activeProject.columns.map((col) => (
                    <th key={col} className="border-b px-3 py-2 font-semibold" style={{ borderColor: 'var(--ov-border-primary)' }}>
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {activeProject.records.slice(0, 50).map((row, idx) => (
                  <tr key={idx} className="border-b" style={{ borderColor: 'var(--ov-border-primary)' }}>
                    {activeProject.columns.map((col) => (
                      <td key={col} className="max-w-[260px] truncate px-3 py-1.5">
                        {row[col]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
