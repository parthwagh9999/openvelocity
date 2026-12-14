import { contextBridge, ipcRenderer } from 'electron';

// Hardened, minimal preload strictly for untrusted WebContentsView surfaces.
// Exposes zero Node.js or privileged filesystem/DB APIs.
contextBridge.exposeInMainWorld('__ovWebBridge', {
  notifyFindDataPick: (payload: {
    selector: string;
    tagName: string;
    sampleText: string;
  }) => {
    ipcRenderer.send('web:find-data-pick', payload);
  },
  notifyScrollRatio: (ratioY: number) => {
    ipcRenderer.send('web:scroll-ratio', ratioY);
  }
});

let lastMarkerEl: HTMLElement | null = null;

function highlightClickedLink(anchor: HTMLAnchorElement): void {
  try {
    if (lastMarkerEl) {
      lastMarkerEl.style.outline = '';
      lastMarkerEl.style.outlineOffset = '';
      lastMarkerEl.style.boxShadow = '';
    }
    anchor.style.outline = '2px solid #3b82f6';
    anchor.style.outlineOffset = '3px';
    anchor.style.boxShadow = '0 0 0 5px rgba(59, 130, 246, 0.28)';
    lastMarkerEl = anchor;

    const existingBadge = document.getElementById('__ov-link-origin-badge');
    if (existingBadge) existingBadge.remove();

    const r = anchor.getBoundingClientRect();
    const badge = document.createElement('div');
    badge.id = '__ov-link-origin-badge';
    badge.textContent = '↗ Opened';
    badge.style.cssText = [
      'position: fixed',
      `left: ${Math.max(6, Math.min(window.innerWidth - 78, Math.round(r.right - 10)))}px`,
      `top: ${Math.max(6, Math.round(r.top - 22))}px`,
      'z-index: 2147483647',
      'pointer-events: none',
      'padding: 2px 7px',
      'border-radius: 9999px',
      'background: #2563eb',
      'color: #ffffff',
      'font: 700 10px/1.3 system-ui, sans-serif',
      'box-shadow: 0 4px 12px rgba(37,99,235,0.45)'
    ].join(';');
    document.documentElement.appendChild(badge);
  } catch {
    // Ignore restricted DOM edge cases
  }
}

function handleLinkPointer(e: MouseEvent): void {
  const target = e.target as Element | null;
  const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null;
  if (!anchor) return;
  const href = anchor.href;
  if (!href || !/^https?:\/\//i.test(href)) return;

  // Ignore same-page hash jumps
  const baseHref = href.split('#')[0];
  const baseLoc = window.location.href.split('#')[0];
  if (href.includes('#') && baseHref === baseLoc) return;

  const rect = anchor.getBoundingClientRect();
  const vw = Math.max(1, window.innerWidth);
  const vh = Math.max(1, window.innerHeight);
  const xRatio = Math.min(1, Math.max(0, (rect.left + rect.width / 2) / vw));
  const yRatio = Math.min(1, Math.max(0, (rect.top + rect.height / 2) / vh));
  const label = (anchor.textContent || anchor.getAttribute('aria-label') || href)
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 48);

  highlightClickedLink(anchor);

  ipcRenderer.send('web:link-clicked', {
    href,
    label,
    xRatio,
    yRatio,
    newTabRequested: anchor.target === '_blank' || e.ctrlKey || e.metaKey || e.button === 1
  });
}

window.addEventListener('click', handleLinkPointer, true);
window.addEventListener('auxclick', handleLinkPointer, true);
window.addEventListener(
  'wheel',
  (e: WheelEvent) => {
    if (document.documentElement.dataset.ovFullPage !== '1') return;
    e.preventDefault();
    ipcRenderer.send('web:canvas-wheel', {
      deltaX: e.deltaX,
      deltaY: e.deltaY,
      ctrlKey: e.ctrlKey || e.metaKey
    });
  },
  { passive: false }
);
