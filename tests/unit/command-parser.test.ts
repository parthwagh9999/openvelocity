import { describe, expect, it } from 'vitest';
import { parseSpatialCommand } from '@shared/command-parser';

describe('Intelligent Multi-Website Spatial Command Parser', () => {
  it('opens YouTube, Amazon, and Etsy as three independent websites from natural language', () => {
    const res = parseSpatialCommand('Open YouTube, Amazon and Etsy on the spatial canvas.');
    expect(res).toEqual({
      kind: 'open_websites',
      sites: [
        { title: 'YouTube', url: 'https://www.youtube.com/' },
        { title: 'Amazon', url: 'https://www.amazon.com/' },
        { title: 'Etsy', url: 'https://www.etsy.com/' }
      ]
    });
  });

  it('opens comma-separated or space-separated site lists without searching', () => {
    const comma = parseSpatialCommand('youtube, amazon, etsy');
    expect(comma.kind).toBe('open_websites');
    if (comma.kind === 'open_websites') {
      expect(comma.sites).toHaveLength(3);
      expect(comma.sites.map((s) => s.url)).toEqual([
        'https://www.youtube.com/',
        'https://www.amazon.com/',
        'https://www.etsy.com/'
      ]);
    }

    const spaced = parseSpatialCommand('github.com wikipedia.org mdn');
    expect(spaced.kind).toBe('open_websites');
    if (spaced.kind === 'open_websites') {
      expect(spaced.sites.map((s) => s.title)).toEqual(['GitHub', 'Wikipedia', 'MDN Web Docs']);
    }
  });

  it('opens a single known site name directly instead of searching', () => {
    const res = parseSpatialCommand('YouTube');
    expect(res).toEqual({
      kind: 'open_websites',
      sites: [{ title: 'YouTube', url: 'https://www.youtube.com/' }]
    });
  });

  it('parses layout commands and explicit search queries accurately', () => {
    expect(parseSpatialCommand('Arrange websites in a grid')).toEqual({
      kind: 'layout',
      mode: 'grid'
    });
    expect(parseSpatialCommand('Compare these websites')).toEqual({
      kind: 'layout',
      mode: 'comparison'
    });
    const search = parseSpatialCommand('best spatial computing monitors 2026');
    expect(search.kind).toBe('search_or_url');
  });
});
