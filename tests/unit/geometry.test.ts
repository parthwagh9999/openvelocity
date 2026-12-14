import { describe, expect, it } from 'vitest';
import {
  CARD_FRAME_INSET,
  CARD_HEADER_HEIGHT,
  getCardContentScreenRect,
  resolveAddressInput,
  solveCanvasViewPlacements,
  worldRectToScreenRect,
  zoomCameraAtPoint
} from '@shared/geometry';
import type { CanvasObject } from '@shared/types';

function makeCard(overrides: Partial<CanvasObject> = {}): CanvasObject {
  return {
    id: 'c1',
    workspaceId: 'ws-1',
    type: 'website',
    title: 'Test',
    url: 'https://example.com',
    faviconUrl: null,
    x: 100,
    y: 100,
    width: 500,
    height: 400,
    zIndex: 1,
    viewportPreset: 'desktop',
    pageZoom: 1,
    isMinimized: false,
    isMaximized: false,
    isPinned: false,
    isLocked: false,
    parentGroupId: null,
    data: {},
    lastVisitedAt: null,
    createdAt: 1,
    updatedAt: 1,
    ...overrides
  };
}

describe('Spatial Geometry & View Placement Solver', () => {
  it('projects world coordinates to screen coordinates accurately', () => {
    const rect = worldRectToScreenRect(
      { x: 100, y: 50, width: 400, height: 300 },
      { x: 20, y: 10, zoom: 0.5 },
      { x: 200, y: 48, width: 1000, height: 700 }
    );
    expect(rect).toEqual({ x: 270, y: 83, width: 200, height: 150 });
  });

  it('excludes card header height and frame inset from live WebContentsView body slot', () => {
    const card = makeCard({ x: 0, y: 0, width: 600, height: 500 });
    const body = getCardContentScreenRect(card, { x: 0, y: 0, zoom: 1 }, { x: 0, y: 0, width: 1200, height: 800 });
    expect(body).toEqual({
      x: CARD_FRAME_INSET,
      y: CARD_HEADER_HEIGHT,
      width: 600 - CARD_FRAME_INSET * 2,
      height: 500 - CARD_HEADER_HEIGHT - CARD_FRAME_INSET
    });
  });

  it('zooms toward pointer coordinate keeping world point stationary', () => {
    const cam = { x: 0, y: 0, zoom: 1 };
    const pointer = { x: 400, y: 300 };
    const next = zoomCameraAtPoint(cam, 2, pointer);
    const worldBeforeX = (pointer.x - cam.x) / cam.zoom;
    const worldAfterX = (pointer.x - next.x) / next.zoom;
    expect(worldAfterX).toBeCloseTo(worldBeforeX, 5);
  });

  it('marks lower overlapping card as occluded_by_card while keeping top card live', () => {
    const bottom = makeCard({ id: 'bottom', x: 50, y: 50, width: 400, height: 300, zIndex: 1 });
    const top = makeCard({ id: 'top', x: 200, y: 100, width: 400, height: 300, zIndex: 2 });

    const decisions = solveCanvasViewPlacements({
      cards: [bottom, top],
      camera: { x: 0, y: 0, zoom: 1 },
      viewportRect: { x: 0, y: 0, width: 1200, height: 800 },
      overlayActive: false,
      interacting: false,
      maxLiveViews: 10
    });

    const dBottom = decisions.find((d) => d.objectId === 'bottom')!;
    const dTop = decisions.find((d) => d.objectId === 'top')!;
    expect(dBottom.shouldShowLiveView).toBe(false);
    expect(dBottom.reason).toBe('occluded_by_card');
    expect(dTop.shouldShowLiveView).toBe(true);
    expect(dTop.reason).toBe('live');
  });

  it('suspends native views when overlayActive or >50% clipped at left sidebar edge', () => {
    const clipped = makeCard({ id: 'c1', x: -440, y: 20, width: 400, height: 300 });
    const viewport = { x: 200, y: 48, width: 1000, height: 700 };

    const clippedRes = solveCanvasViewPlacements({
      cards: [clipped],
      camera: { x: 200, y: 0, zoom: 1 },
      viewportRect: viewport,
      overlayActive: false,
      interacting: false,
      maxLiveViews: 8
    });
    expect(clippedRes[0].shouldShowLiveView).toBe(false);
    expect(clippedRes[0].reason).toBe('clipped_edge');

    const visible = makeCard({ id: 'c2', x: 50, y: 50, width: 400, height: 300 });
    const overlayRes = solveCanvasViewPlacements({
      cards: [visible],
      camera: { x: 20, y: 20, zoom: 1 },
      viewportRect: viewport,
      overlayActive: true,
      interacting: false,
      maxLiveViews: 8
    });
    expect(overlayRes[0].shouldShowLiveView).toBe(false);
    expect(overlayRes[0].reason).toBe('overlay_active');
  });

  it('enforces LRU maxLiveViews budget', () => {
    const cards = [1, 2, 3].map((i) =>
      makeCard({ id: `c${i}`, x: (i - 1) * 320 + 20, y: 20, width: 280, height: 240, zIndex: i })
    );
    const res = solveCanvasViewPlacements({
      cards,
      camera: { x: 0, y: 0, zoom: 1 },
      viewportRect: { x: 0, y: 0, width: 1400, height: 800 },
      overlayActive: false,
      interacting: false,
      maxLiveViews: 2
    });
    expect(res.filter((d) => d.shouldShowLiveView)).toHaveLength(2);
    expect(res.find((d) => d.objectId === 'c1')?.reason).toBe('lru_suspended');
  });

  it('resolves URLs, localhost, and search queries correctly', () => {
    expect(resolveAddressInput('https://example.org')).toBe('https://example.org');
    expect(resolveAddressInput('wikipedia.org')).toBe('https://wikipedia.org');
    expect(resolveAddressInput('localhost:3000')).toBe('http://localhost:3000');
    expect(resolveAddressInput('spatial web browser', 'duckduckgo')).toBe(
      'https://duckduckgo.com/?q=spatial%20web%20browser'
    );
  });

  it('keeps fullPageView tall cards LIVE with 2D clipping and scroll offset instead of snapshot', () => {
    const tallCard = makeCard({
      id: 'tall',
      x: -100,
      y: -300,
      width: 600,
      height: 3000,
      data: { fullPageView: true }
    });
    const viewport = { x: 0, y: 0, width: 1200, height: 800 };
    const decisions = solveCanvasViewPlacements({
      cards: [tallCard],
      camera: { x: 0, y: 0, zoom: 1 },
      viewportRect: viewport,
      overlayActive: false,
      interacting: false,
      maxLiveViews: 8
    });
    expect(decisions[0].shouldShowLiveView).toBe(true);
    expect(decisions[0].reason).toBe('live');
    expect(decisions[0].screenRect).toEqual({ x: 0, y: 0, width: 495, height: 800 });
    expect(decisions[0].scrollOffsetXWorld).toBe(95);
    expect(decisions[0].scrollOffsetYWorld).toBe(262);
  });

  it('keeps cards live under minor (<25%) overlap and suspends only at >=25% overlap', () => {
    const base = makeCard({ id: 'base', x: 50, y: 50, width: 400, height: 300, zIndex: 1 });
    const slightOverlap = makeCard({ id: 'slight', x: 400, y: 50, width: 400, height: 300, zIndex: 2 });
    const viewport = { x: 0, y: 0, width: 1400, height: 900 };

    const minorRes = solveCanvasViewPlacements({
      cards: [base, slightOverlap],
      camera: { x: 0, y: 0, zoom: 1 },
      viewportRect: viewport,
      overlayActive: false,
      interacting: false,
      maxLiveViews: 8
    });
    expect(minorRes.find((d) => d.objectId === 'base')?.shouldShowLiveView).toBe(true);
    expect(minorRes.find((d) => d.objectId === 'base')?.reason).toBe('live');

    const majorOverlap = makeCard({ id: 'major', x: 250, y: 50, width: 400, height: 300, zIndex: 2 });
    const majorRes = solveCanvasViewPlacements({
      cards: [base, majorOverlap],
      camera: { x: 0, y: 0, zoom: 1 },
      viewportRect: viewport,
      overlayActive: false,
      interacting: false,
      maxLiveViews: 8
    });
    expect(majorRes.find((d) => d.objectId === 'base')?.shouldShowLiveView).toBe(false);
    expect(majorRes.find((d) => d.objectId === 'base')?.reason).toBe('occluded_by_card');
  });

  it('keeps normal zoomed/tall cards LIVE via 2D viewport cropping even when <65% fits in viewport', () => {
    const tallNormal = makeCard({
      id: 'tall-normal',
      x: 40,
      y: 20,
      width: 928,
      height: 7104,
      data: { fullPageView: false }
    });
    const viewport = { x: 0, y: 0, width: 1200, height: 800 };
    const res = solveCanvasViewPlacements({
      cards: [tallNormal],
      camera: { x: 0, y: 0, zoom: 1 },
      viewportRect: viewport,
      overlayActive: false,
      interacting: false,
      maxLiveViews: 8
    });
    expect(res[0].shouldShowLiveView).toBe(true);
    expect(res[0].reason).toBe('live');
    expect(res[0].screenRect).toEqual({ x: 45, y: 58, width: 918, height: 742 });
  });
});
