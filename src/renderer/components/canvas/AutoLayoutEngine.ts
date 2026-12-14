import type { AutoLayoutMode, CanvasObject } from '@shared/types';

export interface LayoutPosition {
  id: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
}

export function computeAutoLayout(
  objects: CanvasObject[],
  mode: AutoLayoutMode,
  gap = 44
): LayoutPosition[] {
  const movable = objects.filter((o) => o.type !== 'group' && !o.isLocked);
  if (movable.length === 0) return [];

  if (mode === 'horizontal') {
    let cursorX = 60;
    const baseY = 80;
    return movable.map((obj) => {
      const pos = { id: obj.id, x: cursorX, y: baseY };
      cursorX += obj.width + gap;
      return pos;
    });
  }

  if (mode === 'vertical') {
    const baseX = 80;
    let cursorY = 60;
    return movable.map((obj) => {
      const pos = { id: obj.id, x: baseX, y: cursorY };
      cursorY += obj.height + gap;
      return pos;
    });
  }

  if (mode === 'comparison') {
    const colWidth = 580;
    const colHeight = 620;
    let cursorX = 40;
    return movable.map((obj) => {
      const pos = { id: obj.id, x: cursorX, y: 60, width: colWidth, height: colHeight };
      cursorX += colWidth + 24;
      return pos;
    });
  }

  if (mode === 'timeline') {
    const sorted = [...movable].sort((a, b) => a.createdAt - b.createdAt);
    let cursorX = 60;
    return sorted.map((obj, idx) => {
      const staggerY = idx % 2 === 0 ? 60 : 380;
      const pos = { id: obj.id, x: cursorX, y: staggerY };
      cursorX += Math.max(360, obj.width * 0.72) + gap;
      return pos;
    });
  }

  if (mode === 'mindmap') {
    const center = movable[0];
    const rest = movable.slice(1);
    const centerX = 520;
    const centerY = 380;
    const radius = 640;
    const positions: LayoutPosition[] = [{ id: center.id, x: centerX, y: centerY }];
    rest.forEach((obj, idx) => {
      const angle = (idx / Math.max(1, rest.length)) * Math.PI * 2;
      positions.push({
        id: obj.id,
        x: Math.round(centerX + Math.cos(angle) * radius),
        y: Math.round(centerY + Math.sin(angle) * radius)
      });
    });
    return positions;
  }

  if (mode === 'hierarchical') {
    const root = movable[0];
    const children = movable.slice(1);
    const positions: LayoutPosition[] = [{ id: root.id, x: 460, y: 60 }];
    const rowY = root.height + 140;
    let cursorX = 60;
    for (const child of children) {
      positions.push({ id: child.id, x: cursorX, y: rowY });
      cursorX += child.width + gap;
    }
    return positions;
  }

  // Default: 'grid'
  const cols = Math.max(2, Math.ceil(Math.sqrt(movable.length)));
  const cellW = Math.max(...movable.map((o) => o.width)) + gap;
  const cellH = Math.max(...movable.map((o) => o.height)) + gap;
  return movable.map((obj, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    return {
      id: obj.id,
      x: 60 + col * cellW,
      y: 60 + row * cellH
    };
  });
}
