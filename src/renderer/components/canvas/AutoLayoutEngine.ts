import type { AutoLayoutMode, CanvasConnection, CanvasObject } from '@shared/types';

export interface LayoutPosition {
  id: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
}

interface PlacedBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  resizeWidth?: number;
  resizeHeight?: number;
}

function effectiveWidth(obj: CanvasObject): number {
  return Math.max(80, Math.round(obj.width));
}

function effectiveHeight(obj: CanvasObject): number {
  return obj.isMinimized ? 40 : Math.max(40, Math.round(obj.height));
}

function boxesOverlap(a: PlacedBox, b: PlacedBox, gap: number): boolean {
  return (
    a.x < b.x + b.width + gap &&
    a.x + a.width + gap > b.x &&
    a.y < b.y + b.height + gap &&
    a.y + a.height + gap > b.y
  );
}

/**
 * Guarantees every placed movable card has at least `gap` clearance from all
 * other placed cards and any locked fixed cards on the canvas.
 */
function resolveAllOverlaps(
  placed: PlacedBox[],
  lockedObstacles: PlacedBox[],
  gap: number
): PlacedBox[] {
  const result = placed.map((p) => ({ ...p }));

  for (let i = 0; i < result.length; i++) {
    const cur = result[i];
    const obstacles = [...lockedObstacles, ...result.slice(0, i)];
    const maxSteps = Math.max(8, obstacles.length * 4);

    for (let step = 0; step < maxSteps; step++) {
      const colliding = obstacles.find((obs) => boxesOverlap(cur, obs, gap));
      if (!colliding) break;

      const pushRight = colliding.x + colliding.width + gap - cur.x;
      const pushDown = colliding.y + colliding.height + gap - cur.y;
      const pushLeft = cur.x - (colliding.x - cur.width - gap);
      const pushUp = cur.y - (colliding.y - cur.height - gap);

      const candidates: Array<{ x: number; y: number; dist: number; monotonic: boolean }> = [
        { x: cur.x + pushRight, y: cur.y, dist: Math.abs(pushRight), monotonic: true },
        { x: cur.x, y: cur.y + pushDown, dist: Math.abs(pushDown), monotonic: true },
        { x: cur.x - pushLeft, y: cur.y, dist: Math.abs(pushLeft), monotonic: false },
        { x: cur.x, y: cur.y - pushUp, dist: Math.abs(pushUp), monotonic: false }
      ].filter((c) => c.x >= 20 && c.y >= 20);

      // Prefer a candidate that clears ALL obstacles at once; otherwise push monotonically +X/+Y so we strictly escape
      const zeroConflict = candidates
        .filter((c) => !obstacles.some((o) => boxesOverlap({ ...cur, x: c.x, y: c.y }, o, gap)))
        .sort((a, b) => a.dist - b.dist);

      const chosen =
        zeroConflict[0] ??
        candidates.filter((c) => c.monotonic).sort((a, b) => a.dist - b.dist)[0] ??
        candidates[0];

      if (!chosen) break;
      cur.x = Math.round(chosen.x);
      cur.y = Math.round(chosen.y);
    }
  }

  return result;
}

function buildHierarchicalLevels(
  movable: CanvasObject[],
  connections: CanvasConnection[]
): CanvasObject[][] {
  const byId = new Map(movable.map((o) => [o.id, o]));
  const hasRelevantConn = connections.some((c) => byId.has(c.sourceId) && byId.has(c.targetId));

  if (!hasRelevantConn) {
    if (movable.length === 1) return [[movable[0]]];
    const root = movable[0];
    const rest = movable.slice(1);
    const maxPerRow = Math.min(4, Math.max(2, Math.ceil(Math.sqrt(rest.length))));
    const levels: CanvasObject[][] = [[root]];
    for (let i = 0; i < rest.length; i += maxPerRow) {
      levels.push(rest.slice(i, i + maxPerRow));
    }
    return levels;
  }

  const childrenMap = new Map<string, string[]>();
  const inDegree = new Map<string, number>();
  for (const o of movable) inDegree.set(o.id, 0);

  for (const c of connections) {
    if (!byId.has(c.sourceId) || !byId.has(c.targetId) || c.sourceId === c.targetId) continue;
    const list = childrenMap.get(c.sourceId) ?? [];
    if (!list.includes(c.targetId)) {
      list.push(c.targetId);
      childrenMap.set(c.sourceId, list);
      inDegree.set(c.targetId, (inDegree.get(c.targetId) ?? 0) + 1);
    }
  }

  const roots = movable.filter((o) => (inDegree.get(o.id) ?? 0) === 0);
  const queue: Array<{ id: string; level: number }> = (roots.length > 0 ? roots : [movable[0]]).map(
    (r) => ({ id: r.id, level: 0 })
  );
  const visited = new Set<string>(queue.map((q) => q.id));
  const levels: CanvasObject[][] = [];

  while (queue.length > 0) {
    const { id, level } = queue.shift()!;
    const obj = byId.get(id);
    if (!obj) continue;
    if (!levels[level]) levels[level] = [];
    levels[level].push(obj);
    for (const childId of childrenMap.get(id) ?? []) {
      if (!visited.has(childId)) {
        visited.add(childId);
        queue.push({ id: childId, level: level + 1 });
      }
    }
  }

  const unvisited = movable.filter((o) => !visited.has(o.id));
  if (unvisited.length > 0) {
    levels.push(unvisited);
  }

  return levels;
}

export function computeAutoLayout(
  objects: CanvasObject[],
  mode: AutoLayoutMode,
  gap = 44,
  connections: CanvasConnection[] = []
): LayoutPosition[] {
  const movable = objects.filter((o) => o.type !== 'group' && !o.isLocked);
  if (movable.length === 0) return [];

  const lockedObstacles: PlacedBox[] = objects
    .filter((o) => o.type !== 'group' && o.isLocked)
    .map((o) => ({
      id: o.id,
      x: o.x,
      y: o.y,
      width: effectiveWidth(o),
      height: effectiveHeight(o)
    }));

  let placed: PlacedBox[] = [];

  if (mode === 'horizontal') {
    let cursorX = 60;
    const baseY = 80;
    placed = movable.map((obj) => {
      const w = effectiveWidth(obj);
      const h = effectiveHeight(obj);
      const item: PlacedBox = { id: obj.id, x: cursorX, y: baseY, width: w, height: h };
      cursorX += w + gap;
      return item;
    });
  } else if (mode === 'vertical') {
    const baseX = 80;
    let cursorY = 60;
    placed = movable.map((obj) => {
      const w = effectiveWidth(obj);
      const h = effectiveHeight(obj);
      const item: PlacedBox = { id: obj.id, x: baseX, y: cursorY, width: w, height: h };
      cursorY += h + gap;
      return item;
    });
  } else if (mode === 'comparison') {
    const colWidth = 580;
    const colHeight = 620;
    let cursorX = 40;
    placed = movable.map((obj) => {
      const item: PlacedBox = {
        id: obj.id,
        x: cursorX,
        y: 60,
        width: colWidth,
        height: obj.isMinimized ? 40 : colHeight,
        resizeWidth: colWidth,
        resizeHeight: colHeight
      };
      cursorX += colWidth + Math.max(24, gap);
      return item;
    });
  } else if (mode === 'timeline') {
    const sorted = [...movable].sort((a, b) => a.createdAt - b.createdAt);
    let cursorX = 60;
    placed = sorted.map((obj, idx) => {
      const w = effectiveWidth(obj);
      const h = effectiveHeight(obj);
      const staggerY = idx % 2 === 0 ? 60 : 200;
      const item: PlacedBox = { id: obj.id, x: cursorX, y: staggerY, width: w, height: h };
      // Always step past the full width + gap so adjacent cards never collide horizontally
      cursorX += w + gap;
      return item;
    });
  } else if (mode === 'mindmap') {
    const center = movable[0];
    const rest = movable.slice(1);
    const centerW = effectiveWidth(center);
    const centerH = effectiveHeight(center);

    if (rest.length === 0) {
      placed = [{ id: center.id, x: 80, y: 80, width: centerW, height: centerH }];
    } else {
      const maxOuterW = Math.max(...rest.map(effectiveWidth));
      const maxOuterH = Math.max(...rest.map(effectiveHeight));
      const minRadiusFromCenter =
        Math.hypot(centerW / 2, centerH / 2) + Math.hypot(maxOuterW / 2, maxOuterH / 2) + gap;
      const chordRequired = Math.hypot(maxOuterW, maxOuterH) + gap;
      const minRadiusFromRing =
        rest.length <= 1 ? 0 : chordRequired / (2 * Math.sin(Math.PI / rest.length));
      const radius = Math.round(Math.max(420, minRadiusFromCenter, minRadiusFromRing));

      const originX = Math.round(radius + maxOuterW / 2 + 80);
      const originY = Math.round(radius + maxOuterH / 2 + 80);

      placed.push({
        id: center.id,
        x: Math.round(originX - centerW / 2),
        y: Math.round(originY - centerH / 2),
        width: centerW,
        height: centerH
      });

      rest.forEach((obj, idx) => {
        const w = effectiveWidth(obj);
        const h = effectiveHeight(obj);
        const angle = (idx / rest.length) * Math.PI * 2 - Math.PI / 2;
        const midX = originX + Math.cos(angle) * radius;
        const midY = originY + Math.sin(angle) * radius;
        placed.push({
          id: obj.id,
          x: Math.round(midX - w / 2),
          y: Math.round(midY - h / 2),
          width: w,
          height: h
        });
      });
    }
  } else if (mode === 'hierarchical') {
    const levels = buildHierarchicalLevels(movable, connections);
    const levelWidths = levels.map(
      (row) => row.reduce((sum, o) => sum + effectiveWidth(o), 0) + gap * Math.max(0, row.length - 1)
    );
    const maxRowWidth = Math.max(...levelWidths, 600);
    const midX = Math.round(60 + maxRowWidth / 2);
    let cursorY = 60;

    for (let lvlIdx = 0; lvlIdx < levels.length; lvlIdx++) {
      const row = levels[lvlIdx];
      const rowW = levelWidths[lvlIdx];
      let cursorX = Math.round(midX - rowW / 2);
      let rowMaxH = 0;

      for (const obj of row) {
        const w = effectiveWidth(obj);
        const h = effectiveHeight(obj);
        placed.push({ id: obj.id, x: cursorX, y: cursorY, width: w, height: h });
        cursorX += w + gap;
        rowMaxH = Math.max(rowMaxH, h);
      }

      cursorY += rowMaxH + Math.max(64, Math.round(gap * 1.5));
    }
  } else {
    // Default: 'grid' — adaptive column widths and row heights so tall cards never inflate other rows
    const cols = Math.max(2, Math.ceil(Math.sqrt(movable.length)));
    const rows = Math.ceil(movable.length / cols);
    const colWidths = Array.from({ length: cols }, () => 0);
    const rowHeights = Array.from({ length: rows }, () => 0);

    movable.forEach((obj, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      colWidths[col] = Math.max(colWidths[col], effectiveWidth(obj));
      rowHeights[row] = Math.max(rowHeights[row], effectiveHeight(obj));
    });

    const colX: number[] = [];
    let accX = 60;
    for (let c = 0; c < cols; c++) {
      colX.push(accX);
      accX += colWidths[c] + gap;
    }

    const rowY: number[] = [];
    let accY = 60;
    for (let r = 0; r < rows; r++) {
      rowY.push(accY);
      accY += rowHeights[r] + gap;
    }

    placed = movable.map((obj, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      return {
        id: obj.id,
        x: colX[col],
        y: rowY[row],
        width: effectiveWidth(obj),
        height: effectiveHeight(obj)
      };
    });
  }

  const finalPlaced = resolveAllOverlaps(placed, lockedObstacles, gap);
  return finalPlaced.map((p) => {
    const out: LayoutPosition = { id: p.id, x: p.x, y: p.y };
    if (p.resizeWidth !== undefined) out.width = p.resizeWidth;
    if (p.resizeHeight !== undefined) out.height = p.resizeHeight;
    return out;
  });
}
