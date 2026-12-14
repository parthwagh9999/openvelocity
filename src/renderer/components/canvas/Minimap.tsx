import React from 'react';
import type { CameraState, CanvasObject, Rect } from '@shared/types';

interface MinimapProps {
  objects: CanvasObject[];
  camera: CameraState;
  viewportRect: Rect;
  onNavigateCamera: (camera: CameraState) => void;
}

export const Minimap: React.FC<MinimapProps> = ({
  objects,
  camera,
  viewportRect,
  onNavigateCamera
}) => {
  const mapW = 192;
  const mapH = 124;

  // Compute world bounding box
  let minX = -400;
  let minY = -300;
  let maxX = 1800;
  let maxY = 1200;
  for (const o of objects) {
    minX = Math.min(minX, o.x - 100);
    minY = Math.min(minY, o.y - 100);
    maxX = Math.max(maxX, o.x + o.width + 100);
    maxY = Math.max(maxY, o.y + o.height + 100);
  }
  const worldW = Math.max(1, maxX - minX);
  const worldH = Math.max(1, maxY - minY);
  const scale = Math.min(mapW / worldW, mapH / worldH);

  const viewWorldX = -camera.x / camera.zoom;
  const viewWorldY = -camera.y / camera.zoom;
  const viewWorldW = viewportRect.width / camera.zoom;
  const viewWorldH = viewportRect.height / camera.zoom;

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const targetWorldX = minX + clickX / scale;
    const targetWorldY = minY + clickY / scale;
    onNavigateCamera({
      ...camera,
      x: viewportRect.width / 2 - targetWorldX * camera.zoom,
      y: viewportRect.height / 2 - targetWorldY * camera.zoom
    });
  };

  return (
    <div
      onClick={handleClick}
      onMouseDown={(e) => e.stopPropagation()}
      title="Minimap — Click to jump"
      className="absolute right-4 bottom-4 z-30 cursor-pointer overflow-hidden rounded-xl border backdrop-blur-md"
      style={{
        width: mapW,
        height: mapH,
        backgroundColor: 'var(--ov-surface-elevated)',
        borderColor: 'var(--ov-border-primary)',
        boxShadow: 'var(--ov-shadow)',
        opacity: 0.94
      }}
    >
      {objects.map((o) => (
        <div
          key={o.id}
          className="absolute rounded-[2px]"
          style={{
            left: (o.x - minX) * scale,
            top: (o.y - minY) * scale,
            width: Math.max(4, o.width * scale),
            height: Math.max(3, o.height * scale),
            backgroundColor:
              o.type === 'group'
                ? 'var(--ov-selection-bg)'
                : o.type === 'website'
                  ? 'var(--ov-accent-primary)'
                  : 'var(--ov-text-muted)',
            opacity: o.type === 'group' ? 0.5 : 0.85
          }}
        />
      ))}

      {/* Active Viewport Rectangle */}
      <div
        className="pointer-events-none absolute border-2"
        style={{
          left: (viewWorldX - minX) * scale,
          top: (viewWorldY - minY) * scale,
          width: Math.max(10, viewWorldW * scale),
          height: Math.max(8, viewWorldH * scale),
          borderColor: 'var(--ov-accent-hover)',
          backgroundColor: 'var(--ov-selection-bg)'
        }}
      />
    </div>
  );
};
