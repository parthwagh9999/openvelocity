import React from 'react';
import { CARD_HEADER_HEIGHT } from '@shared/geometry';
import type { CanvasConnection, CanvasObject } from '@shared/types';

interface ConnectorLayerProps {
  objects: CanvasObject[];
  connections: CanvasConnection[];
  selectedConnectionId: string | null;
  onSelectConnection: (id: string) => void;
}

export const ConnectorLayer: React.FC<ConnectorLayerProps> = ({
  objects,
  connections,
  selectedConnectionId,
  onSelectConnection
}) => {
  const objectMap = new Map(objects.map((o) => [o.id, o]));

  return (
    <svg
      className="pointer-events-none absolute inset-0 overflow-visible"
      style={{ zIndex: 25 }}
      width={1}
      height={1}
    >
      <defs>
        <marker
          id="ov-arrow-end"
          markerWidth="12"
          markerHeight="10"
          refX="10"
          refY="5"
          orient="auto"
        >
          <path d="M 0 0 L 12 5 L 0 10 z" fill="var(--ov-connector)" />
        </marker>
        <marker
          id="ov-arrow-start"
          markerWidth="12"
          markerHeight="10"
          refX="2"
          refY="5"
          orient="auto"
        >
          <path d="M 12 0 L 0 5 L 12 10 z" fill="var(--ov-connector)" />
        </marker>
      </defs>

      {connections.map((conn) => {
        const src = objectMap.get(conn.sourceId);
        const tgt = objectMap.get(conn.targetId);
        if (!src || !tgt) return null;

        const srcCenterX = src.x + src.width / 2;
        const tgtCenterX = tgt.x + tgt.width / 2;
        const targetIsRight = tgtCenterX >= srcCenterX;

        const bodyH = Math.max(60, src.height - CARD_HEADER_HEIGHT);
        const sy = conn.sourceAnchor
          ? src.y + CARD_HEADER_HEIGHT + bodyH * conn.sourceAnchor.yRatio
          : src.y + src.height / 2;
        const sx = targetIsRight ? src.x + src.width : src.x;

        const tx = targetIsRight ? tgt.x : tgt.x + tgt.width;
        const ty = conn.sourceAnchor ? tgt.y + CARD_HEADER_HEIGHT + 56 : tgt.y + tgt.height / 2;

        const ctrlOffset = Math.max(60, Math.abs(tx - sx) * 0.45);
        const c1x = targetIsRight ? sx + ctrlOffset : sx - ctrlOffset;
        const c2x = targetIsRight ? tx - ctrlOffset : tx + ctrlOffset;

        const d =
          conn.style === 'straight'
            ? `M ${sx} ${sy} L ${tx} ${ty}`
            : `M ${sx} ${sy} C ${c1x} ${sy}, ${c2x} ${ty}, ${tx} ${ty}`;

        const midX = (sx + tx) / 2;
        const midY = (sy + ty) / 2;
        const isSelected = conn.id === selectedConnectionId;
        const stroke = conn.color || 'var(--ov-connector)';

        return (
          <g
            key={conn.id}
            data-testid={`connection-${conn.id}`}
            className="pointer-events-auto cursor-pointer"
            onClick={(e) => {
              e.stopPropagation();
              onSelectConnection(conn.id);
            }}
          >
            <path d={d} fill="none" stroke="transparent" strokeWidth={16} />
            <path
              d={d}
              fill="none"
              stroke={stroke}
              strokeWidth={isSelected ? 4 : 2.6}
              strokeDasharray={conn.style === 'dashed' ? '7 6' : undefined}
              markerEnd={
                conn.arrowMode === 'forward' || conn.arrowMode === 'bidirectional'
                  ? 'url(#ov-arrow-end)'
                  : undefined
              }
              markerStart={
                conn.arrowMode === 'bidirectional' ? 'url(#ov-arrow-start)' : undefined
              }
            />
            {/* Origin anchor node on the source browser frame at the clicked link height */}
            <circle
              cx={sx}
              cy={sy}
              r={conn.sourceAnchor ? 6 : 4.5}
              fill={stroke}
              stroke="var(--ov-bg-primary)"
              strokeWidth={2}
            />
            {conn.label && (
              <g transform={`translate(${midX}, ${midY})`}>
                <rect
                  x={-Math.max(40, conn.label.length * 4.4)}
                  y={-13}
                  width={Math.max(80, conn.label.length * 8.8)}
                  height={26}
                  rx={8}
                  fill="var(--ov-surface-elevated)"
                  stroke={isSelected ? 'var(--ov-accent-primary)' : stroke}
                  strokeWidth={1.5}
                />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="var(--ov-text-primary)"
                  fontSize={11}
                  fontWeight={600}
                >
                  {conn.label}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
};
