import { resolveAddressInput } from './geometry';
import type { AutoLayoutMode } from './types';

export interface ParsedWebsiteTarget {
  title: string;
  url: string;
}

export type ParsedSpatialCommand =
  | { kind: 'open_websites'; sites: ParsedWebsiteTarget[] }
  | { kind: 'layout'; mode: AutoLayoutMode }
  | { kind: 'search_or_url'; title: string; url: string };

export const KNOWN_SITES: Record<string, ParsedWebsiteTarget> = {
  youtube: { title: 'YouTube', url: 'https://www.youtube.com/' },
  amazon: { title: 'Amazon', url: 'https://www.amazon.com/' },
  'amazon.in': { title: 'Amazon India', url: 'https://www.amazon.in/' },
  etsy: { title: 'Etsy', url: 'https://www.etsy.com/' },
  wikipedia: { title: 'Wikipedia', url: 'https://en.wikipedia.org/' },
  mdn: { title: 'MDN Web Docs', url: 'https://developer.mozilla.org/' },
  github: { title: 'GitHub', url: 'https://github.com/' },
  reddit: { title: 'Reddit', url: 'https://www.reddit.com/' },
  ebay: { title: 'eBay', url: 'https://www.ebay.com/' },
  walmart: { title: 'Walmart', url: 'https://www.walmart.com/' },
  shopify: { title: 'Shopify', url: 'https://www.shopify.com/' },
  aliexpress: { title: 'AliExpress', url: 'https://www.aliexpress.com/' },
  yelp: { title: 'Yelp', url: 'https://www.yelp.com/' },
  tripadvisor: { title: 'TripAdvisor', url: 'https://www.tripadvisor.com/' },
  booking: { title: 'Booking.com', url: 'https://www.booking.com/' },
  linkedin: { title: 'LinkedIn', url: 'https://www.linkedin.com/' },
  producthunt: { title: 'Product Hunt', url: 'https://www.producthunt.com/' },
  g2: { title: 'G2', url: 'https://www.g2.com/' },
  trustpilot: { title: 'Trustpilot', url: 'https://www.trustpilot.com/' },
  hackernews: { title: 'Hacker News', url: 'https://news.ycombinator.com/' },
  stackoverflow: { title: 'Stack Overflow', url: 'https://stackoverflow.com/' },
  figma: { title: 'Figma', url: 'https://www.figma.com/' },
  notion: { title: 'Notion', url: 'https://www.notion.so/' },
  google: { title: 'Google', url: 'https://www.google.com/' },
  nytimes: { title: 'NYTimes', url: 'https://www.nytimes.com/' },
  bbc: { title: 'BBC', url: 'https://www.bbc.com/' }
};

function looksLikeDomainOrUrl(token: string): boolean {
  if (/^https?:\/\//i.test(token) || token.startsWith('openvelocity://')) return true;
  if (/^localhost(:\d+)?(\/.*)?$/i.test(token)) return true;
  if (/^\d{1,3}(\.\d{1,3}){3}(:\d+)?(\/.*)?$/.test(token)) return true;
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/.*)?$/i.test(token);
}

function titleFromUrl(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '');
    const base = host.split('.')[0] || host;
    return base.charAt(0).toUpperCase() + base.slice(1);
  } catch {
    return url;
  }
}

export function resolveSiteToken(rawToken: string): ParsedWebsiteTarget | null {
  const cleaned = rawToken.trim().replace(/^[•\-*\s]+|[.;!?\s]+$/g, '');
  if (!cleaned) return null;

  const lower = cleaned.toLowerCase();
  if (KNOWN_SITES[lower]) {
    return { ...KNOWN_SITES[lower] };
  }

  // Handle "<name>.com" matching known site display name
  const withoutTld = lower.replace(/^https?:\/\/(www\.)?/, '').split(/[/.]/)[0];
  if (looksLikeDomainOrUrl(cleaned)) {
    const url = /^https?:\/\//i.test(cleaned) || cleaned.startsWith('openvelocity://')
      ? cleaned
      : /^(localhost|127\.0\.0\.1)/i.test(cleaned)
        ? `http://${cleaned}`
        : `https://${cleaned}`;
    return {
      title: KNOWN_SITES[withoutTld]?.title ?? titleFromUrl(url),
      url
    };
  }

  return null;
}

/**
 * Parses omnibox / Add-Website / canvas command inputs into one or more
 * independent spatial website targets, layout actions, or an explicit search.
 */
export function parseSpatialCommand(
  rawInput: string,
  searchEngine: 'duckduckgo' | 'google' | 'bing' | 'brave' = 'duckduckgo'
): ParsedSpatialCommand {
  const input = rawInput.trim();
  const lower = input.toLowerCase();

  // Explicit layout commands
  if (/^(arrange|layout)\b.*\bgrid\b/i.test(lower)) {
    return { kind: 'layout', mode: 'grid' };
  }
  if (/^compare\b/i.test(lower) || /\bside[- ]by[- ]side\b/i.test(lower)) {
    return { kind: 'layout', mode: 'comparison' };
  }
  if (/^(arrange|layout)\b.*\bhorizontal/i.test(lower)) {
    return { kind: 'layout', mode: 'horizontal' };
  }
  if (/^(arrange|layout)\b.*\bvertical/i.test(lower)) {
    return { kind: 'layout', mode: 'vertical' };
  }

  // Explicit search prefix always searches
  if (/^search:\s*/i.test(input)) {
    const q = input.replace(/^search:\s*/i, '').trim();
    return {
      kind: 'search_or_url',
      title: q,
      url: resolveAddressInput(q, searchEngine)
    };
  }

  // Strip natural-language command framing like "Open YouTube, Amazon and Etsy on the spatial canvas"
  const stripped = input
    .replace(/^(open|launch|load|show|add|visit|go to)\s+/i, '')
    .replace(/\s+(on|in|to)\s+(the\s+)?(spatial\s+)?(canvas|workspace|board)\.?$/i, '')
    .trim();

  // Split by commas, newlines, semicolons, or " and "
  const hasSeparators = /[,\n;]|(\s+and\s+)/i.test(stripped);
  if (hasSeparators) {
    const parts = stripped
      .split(/\s*(?:,|\n|;|\band\b)\s*/i)
      .map((p) => p.trim())
      .filter(Boolean);

    const resolvedSites: ParsedWebsiteTarget[] = [];
    for (const part of parts) {
      const site = resolveSiteToken(part);
      if (site) {
        resolvedSites.push(site);
      }
    }

    // If every meaningful part (or >= 2 parts) resolved to websites, open them independently!
    if (resolvedSites.length >= 2 || (parts.length > 0 && resolvedSites.length === parts.length)) {
      return { kind: 'open_websites', sites: resolvedSites };
    }
  }

  // Also handle space-separated list of known websites/domains (e.g. "youtube amazon etsy")
  const spaceTokens = stripped.split(/\s+/).filter(Boolean);
  if (spaceTokens.length >= 2) {
    const resolvedAll = spaceTokens.map(resolveSiteToken);
    if (resolvedAll.every((x) => x !== null)) {
      return {
        kind: 'open_websites',
        sites: resolvedAll as ParsedWebsiteTarget[]
      };
    }
  }

  // Single known site or direct URL
  const singleSite = resolveSiteToken(stripped);
  if (singleSite) {
    return { kind: 'open_websites', sites: [singleSite] };
  }

  // Fallback: single search query or URL
  return {
    kind: 'search_or_url',
    title: input,
    url: resolveAddressInput(input, searchEngine)
  };
}
