import React, { useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FolderDown,
  Globe,
  Link2,
  Plus,
  Search,
  Sparkles,
  Trash2
} from 'lucide-react';
import type { ArrowMode, ConnectorStyle, ViewportPreset } from '@shared/types';
import { useAppStore } from '@renderer/store/useAppStore';

export const ContextualInspector: React.FC = () => {
  const {
    workspaces,
    activeWorkspaceId,
    objects,
    connections,
    screenshots,
    savedLogins,
    cardRuntime,
    selectedObjectIds,
    selectedConnectionId,
    inspectorCollapsed,
    toggleInspector,
    commitObjectPatch,
    createWebsiteCard,
    createCanvasNote,
    openCardInTab,
    deleteConnection,
    setAIDrawerOpen,
    toggleCompareId,
    compareIds,
    refreshLibraryData
  } = useAppStore();

  const [tagDraft, setTagDraft] = useState('');
  const [findQuery, setFindQuery] = useState('');
  const [fillStatus, setFillStatus] = useState('');

  if (inspectorCollapsed) {
    return (
      <div
        className="flex w-9 shrink-0 flex-col items-center border-l py-3"
        style={{
          backgroundColor: 'var(--ov-bg-secondary)',
          borderColor: 'var(--ov-border-primary)'
        }}
      >
        <button
          type="button"
          title="Expand Inspector"
          onClick={toggleInspector}
          className="rounded-lg p-1.5 hover:bg-white/10"
        >
          <ChevronLeft size={16} />
        </button>
      </div>
    );
  }

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId);
  const selectedObject =
    selectedObjectIds.length === 1 ? objects.find((o) => o.id === selectedObjectIds[0]) : null;
  const selectedConnection = selectedConnectionId
    ? connections.find((c) => c.id === selectedConnectionId)
    : null;

  const handleExportWorkspace = async () => {
    const json = await window.openvelocity.exportWorkspace(activeWorkspaceId);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeWorkspace?.name.replace(/\s+/g, '-').toLowerCase() || 'workspace'}.openvelocity.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <aside
      className="flex w-72 shrink-0 flex-col border-l"
      style={{
        backgroundColor: 'var(--ov-bg-secondary)',
        borderColor: 'var(--ov-border-primary)',
        color: 'var(--ov-text-primary)'
      }}
    >
      <div
        className="flex h-10 shrink-0 items-center justify-between border-b px-3"
        style={{ borderColor: 'var(--ov-border-primary)' }}
      >
        <span className="text-xs font-bold tracking-wider uppercase" style={{ color: 'var(--ov-text-muted)' }}>
          {selectedObject
            ? 'Object Inspector'
            : selectedConnection
              ? 'Connection'
              : 'Workspace Inspector'}
        </span>
        <button
          type="button"
          title="Collapse Inspector"
          onClick={toggleInspector}
          className="rounded p-1 opacity-70 hover:bg-white/10 hover:opacity-100"
        >
          <ChevronRight size={15} />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-3 text-xs">
        {selectedObject ? (
          <>
            {/* Identity */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                {selectedObject.faviconUrl ? (
                  <img src={selectedObject.faviconUrl} alt="" className="h-4 w-4 rounded-sm" />
                ) : (
                  <Globe size={15} style={{ color: 'var(--ov-accent-primary)' }} />
                )}
                <span className="font-semibold">{selectedObject.title}</span>
              </div>
              {selectedObject.url && (
                <div className="truncate text-[11px]" style={{ color: 'var(--ov-text-muted)' }}>
                  {cardRuntime[selectedObject.id]?.url || selectedObject.url}
                </div>
              )}
              <div className="flex flex-wrap gap-1.5 pt-1 text-[11px]" style={{ color: 'var(--ov-text-muted)' }}>
                <span>
                  Status: <strong style={{ color: 'var(--ov-text-primary)' }}>{cardRuntime[selectedObject.id]?.status || 'ready'}</strong>
                </span>
                {selectedObject.lastVisitedAt && (
                  <span>· Visited {new Date(selectedObject.lastVisitedAt).toLocaleTimeString()}</span>
                )}
              </div>
            </div>

            {selectedObject.type === 'website' && (
              <>
                {/* Find in Page */}
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold" style={{ color: 'var(--ov-text-muted)' }}>
                    Find in Page
                  </label>
                  <div className="flex gap-1">
                    <input
                      value={findQuery}
                      onChange={(e) => {
                        setFindQuery(e.target.value);
                        void window.openvelocity.findInCard(selectedObject.id, e.target.value, true);
                      }}
                      placeholder="Search text..."
                      className="flex-1 rounded-lg border px-2 py-1 text-xs outline-none"
                      style={{
                        backgroundColor: 'var(--ov-bg-primary)',
                        borderColor: 'var(--ov-border-primary)'
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => void window.openvelocity.findInCard(selectedObject.id, findQuery, true)}
                      className="rounded-lg border px-2 py-1"
                      style={{ borderColor: 'var(--ov-border-primary)' }}
                    >
                      <Search size={12} />
                    </button>
                  </div>
                </div>

                {/* Viewport Preset */}
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold" style={{ color: 'var(--ov-text-muted)' }}>
                    Viewport Dimensions
                  </label>
                  <div className="grid grid-cols-2 gap-1">
                    {(['desktop', 'laptop', 'tablet', 'mobile'] as ViewportPreset[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() =>
                          void window.openvelocity.setCardViewport(
                            selectedObject.id,
                            p,
                            p === 'tablet' || p === 'mobile'
                          )
                        }
                        className="rounded-lg border px-2 py-1 text-left capitalize"
                        style={{
                          borderColor:
                            selectedObject.viewportPreset === p
                              ? 'var(--ov-accent-primary)'
                              : 'var(--ov-border-primary)',
                          backgroundColor:
                            selectedObject.viewportPreset === p
                              ? 'var(--ov-accent-secondary)'
                              : 'var(--ov-surface-primary)'
                        }}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Saved Logins Matching Origin */}
                {(() => {
                  const activeUrl = cardRuntime[selectedObject.id]?.url || selectedObject.url || '';
                  let origin = '';
                  try {
                    origin = new URL(activeUrl).origin;
                  } catch {
                    origin = '';
                  }
                  const matchingLogins = origin
                    ? savedLogins.filter((l) => l.origin === origin)
                    : [];
                  if (matchingLogins.length === 0) return null;
                  return (
                    <div className="space-y-1.5 rounded-xl border p-2.5" style={{ borderColor: 'var(--ov-border-primary)', backgroundColor: 'var(--ov-surface-primary)' }}>
                      <div className="text-[11px] font-semibold" style={{ color: 'var(--ov-accent-primary)' }}>
                        Saved Logins ({origin})
                      </div>
                      {matchingLogins.map((login) => (
                        <button
                          key={login.id}
                          type="button"
                          onClick={async () => {
                            const res = await window.openvelocity.fillSavedLogin(
                              selectedObject.id,
                              login.id
                            );
                            setFillStatus(
                              res.filled
                                ? `Filled login for ${login.username}`
                                : res.reason || 'No login form inputs found on page'
                            );
                          }}
                          className="flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left hover:bg-white/10"
                          style={{ borderColor: 'var(--ov-border-primary)' }}
                        >
                          <span className="truncate font-medium">{login.username}</span>
                          <span className="text-[10px] font-semibold" style={{ color: 'var(--ov-accent-primary)' }}>
                            Fill
                          </span>
                        </button>
                      ))}
                      {fillStatus && (
                        <div className="text-[10px]" style={{ color: 'var(--ov-text-muted)' }}>
                          {fillStatus}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Quick Card Actions */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => void openCardInTab(selectedObject.id)}
                    className="flex items-center justify-center gap-1 rounded-lg border py-1.5 hover:bg-white/10"
                    style={{ borderColor: 'var(--ov-border-primary)' }}
                  >
                    <ExternalLink size={12} /> Open Tab
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void window.openvelocity
                        .captureCardScreenshot(selectedObject.id)
                        .then(() => refreshLibraryData());
                    }}
                    className="flex items-center justify-center gap-1 rounded-lg border py-1.5 hover:bg-white/10"
                    style={{ borderColor: 'var(--ov-border-primary)' }}
                  >
                    <Camera size={12} /> Screenshot
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleCompareId(selectedObject.id)}
                    className="flex items-center justify-center gap-1 rounded-lg border py-1.5 hover:bg-white/10"
                    style={{
                      borderColor: compareIds.includes(selectedObject.id)
                        ? 'var(--ov-accent-primary)'
                        : 'var(--ov-border-primary)'
                    }}
                  >
                    {compareIds.includes(selectedObject.id) ? 'In Compare' : '+ Compare'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAIDrawerOpen(true)}
                    className="flex items-center justify-center gap-1 rounded-lg border py-1.5 hover:bg-white/10"
                    style={{ borderColor: 'var(--ov-border-primary)', color: 'var(--ov-accent-primary)' }}
                  >
                    <Sparkles size={12} /> Ask AI
                  </button>
                </div>
              </>
            )}

            {/* Tags */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold" style={{ color: 'var(--ov-text-muted)' }}>
                Tags
              </label>
              <div className="flex flex-wrap gap-1">
                {(selectedObject.data.tags ?? []).map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px]"
                    style={{
                      backgroundColor: 'var(--ov-accent-secondary)',
                      color: 'var(--ov-accent-primary)'
                    }}
                  >
                    #{tag}
                  </span>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const t = tagDraft.trim();
                  if (!t) return;
                  const nextTags = Array.from(new Set([...(selectedObject.data.tags ?? []), t]));
                  setTagDraft('');
                  void commitObjectPatch(selectedObject.id, {
                    data: { ...selectedObject.data, tags: nextTags }
                  });
                }}
                className="flex gap-1"
              >
                <input
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  placeholder="Add tag..."
                  className="flex-1 rounded-lg border px-2 py-1 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--ov-bg-primary)',
                    borderColor: 'var(--ov-border-primary)'
                  }}
                />
                <button
                  type="submit"
                  className="rounded-lg border px-2 py-1"
                  style={{ borderColor: 'var(--ov-border-primary)' }}
                >
                  <Plus size={12} />
                </button>
              </form>
            </div>

            {/* Notes */}
            <div className="space-y-1">
              <label className="text-[11px] font-semibold" style={{ color: 'var(--ov-text-muted)' }}>
                Notes
              </label>
              <textarea
                rows={4}
                value={selectedObject.data.notes ?? ''}
                onChange={(e) =>
                  void commitObjectPatch(selectedObject.id, {
                    data: { ...selectedObject.data, notes: e.target.value }
                  })
                }
                placeholder="Attach research notes..."
                className="w-full rounded-lg border p-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--ov-bg-primary)',
                  borderColor: 'var(--ov-border-primary)'
                }}
              />
            </div>

            {/* Connections for this card */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold" style={{ color: 'var(--ov-text-muted)' }}>
                Connections
              </div>
              {connections
                .filter((c) => c.sourceId === selectedObject.id || c.targetId === selectedObject.id)
                .map((c) => {
                  const otherId = c.sourceId === selectedObject.id ? c.targetId : c.sourceId;
                  const other = objects.find((o) => o.id === otherId);
                  return (
                    <div
                      key={c.id}
                      className="flex items-center justify-between rounded-lg border px-2 py-1.5"
                      style={{
                        backgroundColor: 'var(--ov-surface-primary)',
                        borderColor: 'var(--ov-border-primary)'
                      }}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <Link2 size={12} style={{ color: 'var(--ov-connector)' }} />
                        <span className="truncate">{other?.title || 'Object'}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => void deleteConnection(c.id)}
                        className="opacity-60 hover:text-red-400 hover:opacity-100"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  );
                })}
            </div>

            {/* Screenshot History */}
            {screenshots.filter((s) => s.objectId === selectedObject.id).length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold" style={{ color: 'var(--ov-text-muted)' }}>
                  Screenshot History
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {screenshots
                    .filter((s) => s.objectId === selectedObject.id)
                    .slice(0, 4)
                    .map((shot) => (
                      <img
                        key={shot.id}
                        src={shot.dataUrl}
                        alt={shot.title}
                        className="h-16 w-full rounded border object-cover"
                        style={{ borderColor: 'var(--ov-border-primary)' }}
                      />
                    ))}
                </div>
              </div>
            )}
          </>
        ) : selectedConnection ? (
          <div className="space-y-3">
            <div>
              <label className="text-[11px] font-semibold" style={{ color: 'var(--ov-text-muted)' }}>
                Connector Label
              </label>
              <input
                value={selectedConnection.label}
                onChange={(e) => {
                  void window.openvelocity.updateConnection(selectedConnection.id, {
                    label: e.target.value
                  });
                  useAppStore.setState((s) => ({
                    connections: s.connections.map((c) =>
                      c.id === selectedConnection.id ? { ...c, label: e.target.value } : c
                    )
                  }));
                }}
                placeholder="e.g. Supports, Competes with..."
                className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--ov-bg-primary)',
                  borderColor: 'var(--ov-border-primary)'
                }}
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold" style={{ color: 'var(--ov-text-muted)' }}>
                Style & Arrows
              </label>
              <div className="mt-1 grid grid-cols-3 gap-1">
                {(['curved', 'straight', 'dashed'] as ConnectorStyle[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      void window.openvelocity.updateConnection(selectedConnection.id, { style: st });
                      useAppStore.setState((s) => ({
                        connections: s.connections.map((c) =>
                          c.id === selectedConnection.id ? { ...c, style: st } : c
                        )
                      }));
                    }}
                    className="rounded-lg border py-1 capitalize"
                    style={{
                      borderColor:
                        selectedConnection.style === st
                          ? 'var(--ov-accent-primary)'
                          : 'var(--ov-border-primary)'
                    }}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <div className="mt-1.5 grid grid-cols-3 gap-1">
                {(['forward', 'bidirectional', 'none'] as ArrowMode[]).map((am) => (
                  <button
                    key={am}
                    type="button"
                    onClick={() => {
                      void window.openvelocity.updateConnection(selectedConnection.id, { arrowMode: am });
                      useAppStore.setState((s) => ({
                        connections: s.connections.map((c) =>
                          c.id === selectedConnection.id ? { ...c, arrowMode: am } : c
                        )
                      }));
                    }}
                    className="rounded-lg border py-1 capitalize"
                    style={{
                      borderColor:
                        selectedConnection.arrowMode === am
                          ? 'var(--ov-accent-primary)'
                          : 'var(--ov-border-primary)'
                    }}
                  >
                    {am}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => void deleteConnection(selectedConnection.id)}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border py-1.5 text-red-400 hover:bg-red-500/10"
              style={{ borderColor: 'var(--ov-border-primary)' }}
            >
              <Trash2 size={13} /> Remove Connection
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div
              className="rounded-xl border p-3"
              style={{
                backgroundColor: 'var(--ov-surface-primary)',
                borderColor: 'var(--ov-border-primary)'
              }}
            >
              <div className="text-sm font-bold">{activeWorkspace?.name}</div>
              <div className="mt-1 text-[11px]" style={{ color: 'var(--ov-text-muted)' }}>
                {objects.filter((o) => o.type === 'website').length} live website cards ·{' '}
                {connections.length} connections
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold" style={{ color: 'var(--ov-text-muted)' }}>
                Quick Add to Canvas
              </div>
              <button
                type="button"
                onClick={() => void createWebsiteCard()}
                className="flex w-full items-center gap-2 rounded-lg border px-3 py-2 hover:bg-white/10"
                style={{ borderColor: 'var(--ov-border-primary)' }}
              >
                <Plus size={14} style={{ color: 'var(--ov-accent-primary)' }} /> New Website Card
              </button>
              <button
                type="button"
                onClick={() => void createCanvasNote('sticky')}
                className="flex w-full items-center gap-2 rounded-lg border px-3 py-2 hover:bg-white/10"
                style={{ borderColor: 'var(--ov-border-primary)' }}
              >
                <Plus size={14} /> Sticky Note
              </button>
              <button
                type="button"
                onClick={() => void createCanvasNote('group')}
                className="flex w-full items-center gap-2 rounded-lg border px-3 py-2 hover:bg-white/10"
                style={{ borderColor: 'var(--ov-border-primary)' }}
              >
                <Plus size={14} /> Visual Group
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold" style={{ color: 'var(--ov-text-muted)' }}>
                Portability & Backup
              </div>
              <button
                type="button"
                onClick={() => void handleExportWorkspace()}
                className="flex w-full items-center gap-2 rounded-lg border px-3 py-2 hover:bg-white/10"
                style={{ borderColor: 'var(--ov-border-primary)' }}
              >
                <Download size={14} /> Export Workspace JSON
              </button>
              <button
                type="button"
                onClick={() => void window.openvelocity.backupDatabase()}
                className="flex w-full items-center gap-2 rounded-lg border px-3 py-2 hover:bg-white/10"
                style={{ borderColor: 'var(--ov-border-primary)' }}
              >
                <FolderDown size={14} /> Backup SQLite Database
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
