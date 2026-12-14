import { describe, expect, it } from 'vitest';
import { computeAutoLayout } from '@renderer/components/canvas/AutoLayoutEngine';
import {
  deduplicateRecords,
  exportRecordsToCsv,
  exportRecordsToHtml,
  exportRecordsToTxt,
  exportRecordsToXlsxBuffer,
  parseNetscapeBookmarksHtml
} from '@main/scraper/exporters';
import { matchAdapterForUrl } from '@main/scraper/adapters';
import { isSafeExternalProtocol, isSafeNavigationUrl } from '@main/security/navigation-guard';
import type { AutoLayoutMode, CanvasObject } from '@shared/types';

function makeObj(id: string, createdAt: number): CanvasObject {
  return {
    id,
    workspaceId: 'ws',
    type: 'website',
    title: id,
    url: 'https://example.com',
    faviconUrl: null,
    x: 0,
    y: 0,
    width: 400,
    height: 300,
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
    createdAt,
    updatedAt: createdAt
  };
}

describe('AutoLayoutEngine, Security Guards & Scraper Exporters', () => {
  it('computes non-empty positions for all 7 layout modes', () => {
    const objs = [makeObj('a', 1), makeObj('b', 2), makeObj('c', 3), makeObj('d', 4)];
    const modes: AutoLayoutMode[] = [
      'grid',
      'horizontal',
      'vertical',
      'mindmap',
      'hierarchical',
      'comparison',
      'timeline'
    ];
    for (const m of modes) {
      const positions = computeAutoLayout(objs, m);
      expect(positions).toHaveLength(4);
    }
  });

  it('computes non-overlapping positions across all 7 layout presets even with mixed/tall cards and locked obstacles', () => {
    const sized = (
      id: string,
      width: number,
      height: number,
      createdAt: number,
      opts?: { isMinimized?: boolean; isLocked?: boolean; x?: number; y?: number }
    ): CanvasObject => ({
      ...makeObj(id, createdAt),
      width,
      height,
      isMinimized: Boolean(opts?.isMinimized),
      isLocked: Boolean(opts?.isLocked),
      x: opts?.x ?? 0,
      y: opts?.y ?? 0
    });

    const objs = [
      sized('c1', 1180, 820, 1),
      sized('c2', 928, 3200, 2),
      sized('c3', 560, 520, 3),
      sized('c4', 840, 700, 4, { isMinimized: true }),
      sized('c5', 1040, 760, 5),
      sized('c6', 720, 640, 6),
      sized('locked', 500, 400, 7, { isLocked: true, x: 420, y: 120 })
    ];
    const modes: AutoLayoutMode[] = [
      'grid',
      'horizontal',
      'vertical',
      'mindmap',
      'hierarchical',
      'comparison',
      'timeline'
    ];

    for (const m of modes) {
      const positions = computeAutoLayout(objs, m);
      expect(positions).toHaveLength(6);

      const rectMap = new Map(
        objs.map((o) => {
          const p = positions.find((pos) => pos.id === o.id);
          return [
            o.id,
            {
              x: p ? p.x : o.x,
              y: p ? p.y : o.y,
              w: p?.width ?? o.width,
              h: o.isMinimized ? 40 : (p?.height ?? o.height)
            }
          ];
        })
      );

      const allIds = objs.map((o) => o.id);
      for (let i = 0; i < allIds.length; i++) {
        for (let j = i + 1; j < allIds.length; j++) {
          const a = rectMap.get(allIds[i])!;
          const b = rectMap.get(allIds[j])!;
          const overlaps =
            a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
          expect(overlaps, `Preset "${m}" overlapped ${allIds[i]} and ${allIds[j]}`).toBe(false);
        }
      }
    }
  });

  it('deduplicates and exports records across CSV, TXT, HTML, and XLSX', async () => {
    const raw = [
      { Name: 'OpenVelocity', Price: '$0' },
      { Name: 'OpenVelocity', Price: '$0' },
      { Name: 'Spatial, Browser', Price: 'Free' }
    ];
    const deduped = deduplicateRecords(raw);
    expect(deduped).toHaveLength(2);

    const csv = exportRecordsToCsv(['Name', 'Price'], deduped);
    expect(csv).toContain('"Spatial, Browser"');
    expect(exportRecordsToTxt(['Name', 'Price'], deduped)).toContain('Record 2');
    expect(exportRecordsToHtml('Test', ['Name', 'Price'], deduped)).toContain('<table>');

    const xlsx = await exportRecordsToXlsxBuffer('Sheet1', ['Name', 'Price'], deduped);
    expect(xlsx.byteLength).toBeGreaterThan(500);
  });

  it('parses Netscape HTML bookmarks and matches site adapters', () => {
    const html = `<DL><DT><A HREF="https://developer.mozilla.org">MDN</A></DT></DL>`;
    expect(parseNetscapeBookmarksHtml(html)).toEqual([
      { title: 'MDN', url: 'https://developer.mozilla.org', folder: 'Imported' }
    ]);
    expect(matchAdapterForUrl('https://en.wikipedia.org/wiki/Electron').id).toBe('wikipedia');
    expect(matchAdapterForUrl('https://example.com').id).toBe('generic');
  });

  it('enforces safe navigation and external protocol rules', () => {
    expect(isSafeNavigationUrl('https://example.com')).toBe(true);
    expect(isSafeNavigationUrl('openvelocity://newtab')).toBe(true);
    expect(isSafeNavigationUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeNavigationUrl('file:///etc/passwd')).toBe(false);
    expect(isSafeExternalProtocol('mailto:hello@example.com')).toBe(true);
    expect(isSafeExternalProtocol('javascript:void(0)')).toBe(false);
  });
});
