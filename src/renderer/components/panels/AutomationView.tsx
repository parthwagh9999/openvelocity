import React, { useState } from 'react';
import { Bot, CheckCircle2, Play, Plus, ShieldAlert } from 'lucide-react';
import type { AutomationNode, AutomationNodeType } from '@shared/types';
import { useAppStore } from '@renderer/store/useAppStore';

export const AutomationView: React.FC = () => {
  const { activeWorkspaceId, workflows, automationLogs, refreshLibraryData } = useAppStore();
  const [name, setName] = useState('Research & Extract Workflow');
  const [nodes, setNodes] = useState<AutomationNode[]>([
    {
      id: 'n1',
      type: 'navigate',
      label: 'Open Target Page',
      config: { url: 'https://en.wikipedia.org/wiki/List_of_programming_languages' },
      x: 40,
      y: 60
    },
    {
      id: 'n2',
      type: 'wait',
      label: 'Wait for Render',
      config: { ms: 1200 },
      x: 280,
      y: 60
    },
    {
      id: 'n3',
      type: 'approval',
      label: 'Confirm Extraction Checkpoint',
      config: {},
      x: 520,
      y: 60
    },
    {
      id: 'n4',
      type: 'extract',
      label: 'Extract Structured Data',
      config: { selector: 'table, .div-col' },
      x: 760,
      y: 60
    },
    {
      id: 'n5',
      type: 'report',
      label: 'Create Summary Card',
      config: {},
      x: 1000,
      y: 60
    }
  ]);
  const [pendingApprovalWfId, setPendingApprovalWfId] = useState<string | null>(null);

  const addNode = (type: AutomationNodeType) => {
    const idx = nodes.length;
    setNodes([
      ...nodes,
      {
        id: `n-${Date.now()}`,
        type,
        label: `${type} step ${idx + 1}`,
        config:
          type === 'navigate'
            ? { url: 'https://www.amazon.in/' }
            : type === 'click'
              ? { selector: '', textMatch: 'Mobiles', delayMs: 1800 }
              : type === 'wait'
                ? { ms: 1000 }
                : type === 'extract'
                  ? { selector: 'table' }
                  : {},
        x: 40 + idx * 240,
        y: 60
      }
    ]);
  };

  const handleSaveAndRun = async (approved = false) => {
    const saved = await window.openvelocity.saveWorkflow({
      workspaceId: activeWorkspaceId,
      name,
      nodes,
      edges: nodes.slice(0, -1).map((n, i) => ({
        id: `e-${i}`,
        source: n.id,
        target: nodes[i + 1].id
      }))
    });
    await refreshLibraryData();
    const res = await window.openvelocity.runWorkflow(saved.id, approved);
    if (res.status === 'waiting_approval') {
      setPendingApprovalWfId(saved.id);
    } else {
      setPendingApprovalWfId(null);
    }
  };

  return (
    <div className="flex-1 space-y-5 overflow-y-auto p-6" style={{ backgroundColor: 'var(--ov-bg-primary)' }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Bot size={20} style={{ color: 'var(--ov-accent-primary)' }} /> Visual Workflow Automation
          </h2>
          <p className="text-xs" style={{ color: 'var(--ov-text-muted)' }}>
            Transparent browser workflows with explicit approval checkpoints, configurable delays, and full execution logs.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-lg border px-3 py-1.5 text-xs outline-none"
            style={{ backgroundColor: 'var(--ov-surface-primary)', borderColor: 'var(--ov-border-primary)' }}
          />
          <button
            type="button"
            onClick={() => void handleSaveAndRun(false)}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
            style={{ backgroundColor: 'var(--ov-accent-primary)', color: 'var(--ov-accent-text)' }}
          >
            <Play size={13} /> Save & Run
          </button>
        </div>
      </div>

      {/* Add Node Toolbar */}
      <div className="flex flex-wrap gap-1.5">
        {(['navigate', 'search_input', 'click', 'wait', 'extract', 'paginate', 'approval', 'report'] as AutomationNodeType[]).map(
          (t) => (
            <button
              key={t}
              type="button"
              onClick={() => addNode(t)}
              className="flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs capitalize hover:bg-white/10"
              style={{ borderColor: 'var(--ov-border-primary)', backgroundColor: 'var(--ov-surface-primary)' }}
            >
              <Plus size={12} /> {t.replace('_', ' ')}
            </button>
          )
        )}
      </div>

      {/* Visual Node Pipeline */}
      <div
        className="flex items-center gap-3 overflow-x-auto rounded-2xl border p-5"
        style={{
          backgroundColor: 'var(--ov-canvas-bg)',
          borderColor: 'var(--ov-border-primary)',
          backgroundImage: 'radial-gradient(var(--ov-canvas-grid) 1px, transparent 1px)',
          backgroundSize: '20px 20px'
        }}
      >
        {nodes.map((node, i) => (
          <React.Fragment key={node.id}>
            <div
              className="w-56 shrink-0 rounded-xl border p-3"
              style={{
                backgroundColor: 'var(--ov-card-bg)',
                borderColor: 'var(--ov-border-primary)',
                boxShadow: 'var(--ov-shadow)'
              }}
            >
              <div className="flex items-center justify-between text-[10px] font-bold uppercase" style={{ color: 'var(--ov-accent-primary)' }}>
                <span>{node.type}</span>
                <button
                  type="button"
                  onClick={() => setNodes(nodes.filter((n) => n.id !== node.id))}
                  className="opacity-60 hover:text-red-400 hover:opacity-100"
                >
                  Remove
                </button>
              </div>
              <input
                value={node.label}
                onChange={(e) =>
                  setNodes(nodes.map((n) => (n.id === node.id ? { ...n, label: e.target.value } : n)))
                }
                className="mt-1 w-full bg-transparent text-xs font-semibold outline-none"
              />
              {Object.entries(node.config).map(([k, v]) => (
                <div key={k} className="mt-2">
                  <div className="text-[10px]" style={{ color: 'var(--ov-text-muted)' }}>
                    {k}
                  </div>
                  <input
                    value={String(v)}
                    onChange={(e) =>
                      setNodes(
                        nodes.map((n) =>
                          n.id === node.id ? { ...n, config: { ...n.config, [k]: e.target.value } } : n
                        )
                      )
                    }
                    className="mt-0.5 w-full rounded border px-2 py-1 text-[11px] outline-none"
                    style={{ backgroundColor: 'var(--ov-bg-primary)', borderColor: 'var(--ov-border-primary)' }}
                  />
                </div>
              ))}
            </div>
            {i < nodes.length - 1 && (
              <div className="h-0.5 w-8 shrink-0" style={{ backgroundColor: 'var(--ov-connector)' }} />
            )}
          </React.Fragment>
        ))}
      </div>

      {pendingApprovalWfId && (
        <div
          className="flex items-center justify-between rounded-xl border p-3 text-xs"
          style={{
            backgroundColor: 'var(--ov-surface-elevated)',
            borderColor: 'var(--ov-warning)'
          }}
        >
          <span className="flex items-center gap-2 font-medium">
            <ShieldAlert size={16} style={{ color: 'var(--ov-warning)' }} />
            Workflow paused at Approval Checkpoint. Review steps and approve to continue.
          </span>
          <button
            type="button"
            onClick={() => void handleSaveAndRun(true)}
            className="flex items-center gap-1 rounded-lg px-3 py-1.5 font-semibold"
            style={{ backgroundColor: 'var(--ov-success)', color: '#fff' }}
          >
            <CheckCircle2 size={14} /> Approve & Continue
          </button>
        </div>
      )}

      {/* Execution Logs & Saved Workflows */}
      <div className="grid gap-4 md:grid-cols-2">
        <div
          className="rounded-xl border p-4 text-xs"
          style={{ backgroundColor: 'var(--ov-surface-primary)', borderColor: 'var(--ov-border-primary)' }}
        >
          <div className="mb-2 font-bold">Execution Logs</div>
          <div className="max-h-52 space-y-1.5 overflow-y-auto">
            {automationLogs.length === 0 ? (
              <div style={{ color: 'var(--ov-text-muted)' }}>No workflow runs recorded yet.</div>
            ) : (
              automationLogs.map((l) => (
                <div key={l.id} className="flex items-start gap-2 border-b pb-1" style={{ borderColor: 'var(--ov-border-primary)' }}>
                  <span className="font-mono text-[10px] uppercase" style={{ color: 'var(--ov-accent-primary)' }}>
                    [{l.status}]
                  </span>
                  <span className="flex-1">{l.message}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div
          className="rounded-xl border p-4 text-xs"
          style={{ backgroundColor: 'var(--ov-surface-primary)', borderColor: 'var(--ov-border-primary)' }}
        >
          <div className="mb-2 font-bold">Saved Workflows ({workflows.length})</div>
          <div className="space-y-1.5">
            {workflows.map((wf) => (
              <div
                key={wf.id}
                className="flex items-center justify-between rounded-lg border px-3 py-2"
                style={{ borderColor: 'var(--ov-border-primary)' }}
              >
                <span className="font-medium">{wf.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    setName(wf.name);
                    setNodes(wf.nodes);
                  }}
                  className="text-[11px] font-semibold"
                  style={{ color: 'var(--ov-accent-primary)' }}
                >
                  Load
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
