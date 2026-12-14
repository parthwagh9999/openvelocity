import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FileText,
  FolderKanban,
  Link2,
  Lock,
  Sparkles,
  StickyNote,
  Table2,
  Unlock,
  X
} from 'lucide-react';
import type { CanvasObject } from '@shared/types';

interface CanvasObjectCardProps {
  obj: CanvasObject;
  isSelected: boolean;
  isConnectingSource: boolean;
  onSelect: (additive: boolean) => void;
  onStartDrag: (e: React.MouseEvent) => void;
  onStartResize: (e: React.MouseEvent, edge: string) => void;
  onUpdate: (patch: Partial<CanvasObject>) => void;
  onStartConnect: () => void;
  onDelete: () => void;
}

export const CanvasObjectCard: React.FC<CanvasObjectCardProps> = ({
  obj,
  isSelected,
  isConnectingSource,
  onSelect,
  onStartDrag,
  onStartResize,
  onUpdate,
  onStartConnect,
  onDelete
}) => {
  const [editing, setEditing] = useState(false);

  if (obj.type === 'group') {
    const collapsed = Boolean(obj.data.collapsed);
    const groupColor = obj.data.color || 'var(--ov-accent-primary)';
    return (
      <div
        onMouseDown={(e) => {
          e.stopPropagation();
          onSelect(e.shiftKey || e.ctrlKey || e.metaKey);
        }}
        className="absolute rounded-2xl border-2 border-dashed transition-colors"
        style={{
          left: obj.x,
          top: obj.y,
          width: obj.width,
          height: collapsed ? 46 : obj.height,
          zIndex: 0,
          borderColor: isSelected ? 'var(--ov-accent-primary)' : groupColor,
          backgroundColor: 'var(--ov-selection-bg)'
        }}
      >
        <div
          onMouseDown={onStartDrag}
          className="flex h-10 cursor-grab items-center justify-between px-3 active:cursor-grabbing"
          style={{ color: 'var(--ov-text-primary)' }}
        >
          <div className="flex items-center gap-2 text-xs font-semibold">
            <button
              type="button"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={() => onUpdate({ data: { ...obj.data, collapsed: !collapsed } })}
            >
              {collapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
            </button>
            <FolderKanban size={14} style={{ color: groupColor }} />
            <span>{obj.title}</span>
          </div>
          <div className="flex items-center gap-1" onMouseDown={(e) => e.stopPropagation()}>
            <button
              type="button"
              title={obj.isLocked ? 'Unlock Group' : 'Lock Group'}
              onClick={() => onUpdate({ isLocked: !obj.isLocked })}
              className="rounded p-1 opacity-70 hover:opacity-100"
            >
              {obj.isLocked ? <Lock size={12} /> : <Unlock size={12} />}
            </button>
            <button
              type="button"
              title="Delete Group"
              onClick={onDelete}
              className="rounded p-1 opacity-70 hover:text-red-400 hover:opacity-100"
            >
              <X size={12} />
            </button>
          </div>
        </div>
        {!collapsed && !obj.isLocked && (
          <div
            onMouseDown={(e) => onStartResize(e, 'se')}
            className="absolute right-0 bottom-0 h-4 w-4 cursor-nwse-resize"
          />
        )}
      </div>
    );
  }

  const icon =
    obj.type === 'sticky' ? (
      <StickyNote size={14} style={{ color: 'var(--ov-warning)' }} />
    ) : obj.type === 'summary' ? (
      <Sparkles size={14} style={{ color: 'var(--ov-accent-primary)' }} />
    ) : obj.type === 'extracted' ? (
      <Table2 size={14} style={{ color: 'var(--ov-success)' }} />
    ) : (
      <FileText size={14} style={{ color: 'var(--ov-accent-primary)' }} />
    );

  return (
    <div
      onMouseDown={(e) => {
        e.stopPropagation();
        onSelect(e.shiftKey || e.ctrlKey || e.metaKey);
      }}
      className="absolute flex flex-col overflow-hidden rounded-xl border"
      style={{
        left: obj.x,
        top: obj.y,
        width: obj.width,
        height: obj.height,
        zIndex: obj.zIndex,
        backgroundColor:
          obj.type === 'sticky' ? 'var(--ov-surface-elevated)' : 'var(--ov-card-bg)',
        borderColor: isConnectingSource
          ? 'var(--ov-warning)'
          : isSelected
            ? 'var(--ov-accent-primary)'
            : 'var(--ov-border-primary)',
        boxShadow: isSelected
          ? `0 0 0 2px var(--ov-focus-ring), var(--ov-shadow)`
          : 'var(--ov-shadow)'
      }}
    >
      <div
        onMouseDown={onStartDrag}
        className="flex h-9 shrink-0 cursor-grab items-center justify-between border-b px-3 active:cursor-grabbing"
        style={{
          backgroundColor: 'var(--ov-card-header)',
          borderColor: 'var(--ov-border-primary)',
          color: 'var(--ov-text-primary)'
        }}
      >
        <div className="flex min-w-0 items-center gap-1.5 text-xs font-semibold">
          {icon}
          <span className="truncate">{obj.title}</span>
        </div>
        <div className="flex items-center gap-0.5" onMouseDown={(e) => e.stopPropagation()}>
          <button
            type="button"
            title="Connect"
            onClick={onStartConnect}
            className="rounded p-1 opacity-70 hover:opacity-100"
          >
            <Link2 size={12} />
          </button>
          <button
            type="button"
            title="Delete"
            onClick={onDelete}
            className="rounded p-1 opacity-70 hover:text-red-400 hover:opacity-100"
          >
            <X size={12} />
          </button>
        </div>
      </div>

      <div
        className="flex-1 overflow-auto p-3 text-xs leading-relaxed"
        style={{ color: 'var(--ov-text-secondary)' }}
        onDoubleClick={() => setEditing(true)}
      >
        {obj.type === 'image' || obj.type === 'screenshot' ? (
          obj.data.imageSrc || obj.data.screenshotUrl ? (
            <img
              src={obj.data.imageSrc || obj.data.screenshotUrl}
              alt={obj.title}
              className="h-full w-full rounded object-contain"
            />
          ) : (
            <span>No image payload</span>
          )
        ) : obj.type === 'extracted' && Array.isArray(obj.data.extractedRows) ? (
          <div className="space-y-1">
            <div className="font-semibold" style={{ color: 'var(--ov-text-primary)' }}>
              {obj.data.extractedRows.length} extracted records
            </div>
            <pre className="whitespace-pre-wrap text-[11px] opacity-80">
              {JSON.stringify(obj.data.extractedRows.slice(0, 4), null, 2)}
            </pre>
          </div>
        ) : editing ? (
          <textarea
            autoFocus
            value={obj.data.content ?? ''}
            onChange={(e) => onUpdate({ data: { ...obj.data, content: e.target.value } })}
            onBlur={() => setEditing(false)}
            onMouseDown={(e) => e.stopPropagation()}
            className="h-full w-full resize-none rounded border p-2 text-xs outline-none"
            style={{
              backgroundColor: 'var(--ov-bg-primary)',
              borderColor: 'var(--ov-accent-primary)',
              color: 'var(--ov-text-primary)'
            }}
          />
        ) : (
          <div className="whitespace-pre-wrap">{obj.data.content || 'Double-click to edit...'}</div>
        )}
      </div>

      {!obj.isLocked && (
        <div
          onMouseDown={(e) => onStartResize(e, 'se')}
          className="absolute right-0 bottom-0 h-3.5 w-3.5 cursor-nwse-resize"
        />
      )}
    </div>
  );
};
