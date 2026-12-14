import type { CameraState, CanvasObject, Rect } from './types';

export const CARD_HEADER_HEIGHT = 38;
export const CARD_FRAME_INSET = 5;
export const MIN_LIVE_ZOOM = 0.08;
export const MAX_LIVE_ZOOM = 3.0;

/**
 * Converts a canvas world coordinate rectangle into window-relative screen coordinates.
 */
export function worldRectToScreenRect(
  worldRect: Rect,
  camera: CameraState,
  viewportRect: Rect
): Rect {
  return {
    x: Math.round(viewportRect.x + camera.x + worldRect.x * camera.zoom),
    y: Math.round(viewportRect.y + camera.y + worldRect.y * camera.zoom),
    width: Math.round(worldRect.width * camera.zoom),
    height: Math.round(worldRect.height * camera.zoom)
  };
}

/**
 * Computes the screen-space bounds of the live Chromium WebContentsView body slot
 * inside a WebsiteCard (excluding the React-rendered header chrome).
 */
export function getCardContentScreenRect(
  card: Pick<CanvasObject, 'x' | 'y' | 'width' | 'height' | 'isMinimized'>,
  camera: CameraState,
  viewportRect: Rect
): Rect {
  const contentHeight = Math.max(0, card.height - CARD_HEADER_HEIGHT - CARD_FRAME_INSET);
  const contentWidth = Math.max(0, card.width - CARD_FRAME_INSET * 2);
  return worldRectToScreenRect(
    {
      x: card.x + CARD_FRAME_INSET,
      y: card.y + CARD_HEADER_HEIGHT,
      width: contentWidth,
      height: card.isMinimized ? 0 : contentHeight
    },
    camera,
    viewportRect
  );
}

/**
 * Computes a new camera state that zooms smoothly toward a pointer coordinate
 * relative to the canvas viewport top-left.
 */
export function zoomCameraAtPoint(
  camera: CameraState,
  nextZoomRaw: number,
  pointerInViewport: { x: number; y: number },
  minZoom = 0.08,
  maxZoom = 3.0
): CameraState {
  const nextZoom = Math.min(maxZoom, Math.max(minZoom, nextZoomRaw));
  const worldX = (pointerInViewport.x - camera.x) / camera.zoom;
  const worldY = (pointerInViewport.y - camera.y) / camera.zoom;
  return {
    x: pointerInViewport.x - worldX * nextZoom,
    y: pointerInViewport.y - worldY * nextZoom,
    zoom: nextZoom
  };
}

export function rectsIntersect(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

export function isRectFullyInside(inner: Rect, outer: Rect, tolerancePx = 2): boolean {
  return (
    inner.x >= outer.x - tolerancePx &&
    inner.y >= outer.y - tolerancePx &&
    inner.x + inner.width <= outer.x + outer.width + tolerancePx &&
    inner.y + inner.height <= outer.y + outer.height + tolerancePx
  );
}

export interface ViewPlacementDecision {
  objectId: string;
  screenRect: Rect;
  shouldShowLiveView: boolean;
  scrollOffsetXWorld?: number;
  scrollOffsetYWorld?: number;
  reason:
    | 'live'
    | 'minimized'
    | 'overlay_active'
    | 'interacting'
    | 'zoom_out_of_range'
    | 'offscreen'
    | 'clipped_edge'
    | 'occluded_by_card'
    | 'lru_suspended';
}

/**
 * Deterministic occlusion, clipping, and LRU live-view budget solver.
 * Guarantees native WebContentsViews never bleed over sidebars, modals, card headers,
 * or higher-zIndex cards while keeping unoccluded visible cards live.
 */
export function solveCanvasViewPlacements(params: {
  cards: CanvasObject[];
  camera: CameraState;
  viewportRect: Rect;
  overlayActive: boolean;
  interacting: boolean;
  maxLiveViews: number;
  activeCardId?: string | null;
}): ViewPlacementDecision[] {
  const { cards, camera, viewportRect, overlayActive, interacting, maxLiveViews, activeCardId } =
    params;

  const websiteCards = cards
    .filter((c) => c.type === 'website')
    .sort((a, b) => a.zIndex - b.zIndex);

  const cardScreenFrames = new Map<string, Rect>();
  for (const c of cards) {
    cardScreenFrames.set(
      c.id,
      worldRectToScreenRect({ x: c.x, y: c.y, width: c.width, height: c.height }, camera, viewportRect)
    );
  }

  const candidates: Array<{
    card: CanvasObject;
    contentRect: Rect;
    scrollOffsetXWorld: number;
    scrollOffsetYWorld: number;
    priority: number;
    blockedReason: ViewPlacementDecision['reason'] | null;
  }> = [];

  for (const card of websiteCards) {
    let contentRect = getCardContentScreenRect(card, camera, viewportRect);
    let scrollOffsetXWorld = 0;
    let scrollOffsetYWorld = 0;
    let blockedReason: ViewPlacementDecision['reason'] | null = null;
    const isFullPage = Boolean(card.data?.fullPageView);

    if (card.isMinimized || contentRect.width < 40 || contentRect.height < 40) {
      blockedReason = 'minimized';
    } else if (overlayActive) {
      blockedReason = 'overlay_active';
    } else if (interacting) {
      blockedReason = 'interacting';
    } else if (camera.zoom < MIN_LIVE_ZOOM || camera.zoom > MAX_LIVE_ZOOM) {
      blockedReason = 'zoom_out_of_range';
    } else if (!rectsIntersect(contentRect, viewportRect)) {
      blockedReason = 'offscreen';
    } else if (!isRectFullyInside(contentRect, viewportRect, 1)) {
      const left = Math.max(viewportRect.x, contentRect.x);
      const right = Math.min(viewportRect.x + viewportRect.width, contentRect.x + contentRect.width);
      const top = Math.max(viewportRect.y, contentRect.y);
      const bottom = Math.min(viewportRect.y + viewportRect.height, contentRect.y + contentRect.height);
      const visibleWidth = Math.max(0, right - left);
      const visibleHeight = Math.max(0, bottom - top);
      if (visibleWidth < 40 || visibleHeight < 40) {
        blockedReason = 'offscreen';
      } else if (isFullPage || contentRect.x >= viewportRect.x - 1 || visibleWidth / contentRect.width >= 0.5) {
        scrollOffsetXWorld = Math.max(0, Math.round((left - contentRect.x) / camera.zoom));
        scrollOffsetYWorld = Math.max(0, Math.round((top - contentRect.y) / camera.zoom));
        contentRect = {
          x: left,
          y: top,
          width: visibleWidth,
          height: visibleHeight
        };
      } else {
        blockedReason = 'clipped_edge';
      }
    }

    if (blockedReason === null) {
      // Only mark occluded when a higher-zIndex card covers a substantial (>=25%) portion of this card
      const fullFrame = cardScreenFrames.get(card.id)!;
      const frameArea = Math.max(1, fullFrame.width * fullFrame.height);
      const occluded = cards.some((other) => {
        if (other.id === card.id) return false;
        if (other.type === 'group') return false;
        if (other.isMinimized) return false;
        if (other.zIndex <= card.zIndex) return false;
        const otherFrame = cardScreenFrames.get(other.id);
        if (!otherFrame || !rectsIntersect(fullFrame, otherFrame)) return false;
        const ix = Math.max(0, Math.min(fullFrame.x + fullFrame.width, otherFrame.x + otherFrame.width) - Math.max(fullFrame.x, otherFrame.x));
        const iy = Math.max(0, Math.min(fullFrame.y + fullFrame.height, otherFrame.y + otherFrame.height) - Math.max(fullFrame.y, otherFrame.y));
        return (ix * iy) / frameArea >= 0.25;
      });
      if (occluded) {
        blockedReason = 'occluded_by_card';
      }
    }

    const priority =
      (card.id === activeCardId ? 1_000_000 : 0) +
      (card.isPinned ? 100_000 : 0) +
      card.zIndex;

    candidates.push({ card, contentRect, scrollOffsetXWorld, scrollOffsetYWorld, priority, blockedReason });
  }

  // Enforce LRU live view budget on unblocked candidates
  const eligible = candidates
    .filter((c) => c.blockedReason === null)
    .sort((a, b) => b.priority - a.priority);
  const allowedIds = new Set(eligible.slice(0, Math.max(1, maxLiveViews)).map((c) => c.card.id));

  return candidates.map((c) => {
    if (c.blockedReason !== null) {
      return {
        objectId: c.card.id,
        screenRect: c.contentRect,
        shouldShowLiveView: false,
        reason: c.blockedReason
      };
    }
    if (!allowedIds.has(c.card.id)) {
      return {
        objectId: c.card.id,
        screenRect: c.contentRect,
        shouldShowLiveView: false,
        reason: 'lru_suspended'
      };
    }
    return {
      objectId: c.card.id,
      screenRect: c.contentRect,
      shouldShowLiveView: true,
      scrollOffsetXWorld: c.scrollOffsetXWorld,
      scrollOffsetYWorld: c.scrollOffsetYWorld,
      reason: 'live'
    };
  });
}

/**
 * Normalizes user omnibox input into a valid URL or search query URL.
 */
export function resolveAddressInput(
  rawInput: string,
  searchEngine: 'duckduckgo' | 'google' | 'bing' | 'brave' = 'duckduckgo'
): string {
  const input = rawInput.trim();
  if (!input) return 'openvelocity://newtab';

  if (input.startsWith('openvelocity://')) {
    return input;
  }

  if (/^https?:\/\//i.test(input)) {
    return input;
  }

  // Localhost or IPv4/domain pattern without spaces
  if (
    !input.includes(' ') &&
    (/^localhost(:\d+)?(\/.*)?$/i.test(input) ||
      /^\d{1,3}(\.\d{1,3}){3}(:\d+)?(\/.*)?$/.test(input) ||
      /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/.*)?$/i.test(input))
  ) {
    const scheme = /^(localhost|127\.0\.0\.1)/i.test(input) ? 'http://' : 'https://';
    return `${scheme}${input}`;
  }

  const encoded = encodeURIComponent(input);
  switch (searchEngine) {
    case 'google':
      return `https://www.google.com/search?q=${encoded}`;
    case 'bing':
      return `https://www.bing.com/search?q=${encoded}`;
    case 'brave':
      return `https://search.brave.com/search?q=${encoded}`;
    case 'duckduckgo':
    default:
      return `https://duckduckgo.com/?q=${encoded}`;
  }
}
