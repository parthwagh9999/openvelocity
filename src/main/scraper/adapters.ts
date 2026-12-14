export interface SiteAdapter {
  id: string;
  name: string;
  domains: string[];
  containerSelector: string;
  fields: Array<{ name: string; subSelector: string }>;
  notes: string;
}

export const SITE_ADAPTERS: SiteAdapter[] = [
  {
    id: 'generic',
    name: 'Generic Structured Page',
    domains: ['*'],
    containerSelector: 'table, article, [role="listitem"]',
    fields: [
      { name: 'title', subSelector: 'h1, h2, h3, a' },
      { name: 'summary', subSelector: 'p' },
      { name: 'link', subSelector: 'a' }
    ],
    notes: 'Fallback semantic extraction for any public webpage.'
  },
  {
    id: 'wikipedia',
    name: 'Wikipedia',
    domains: ['wikipedia.org'],
    containerSelector: 'table.wikitable, .mw-parser-output > ul > li',
    fields: [
      { name: 'text', subSelector: '' },
      { name: 'link', subSelector: 'a' }
    ],
    notes: 'Extracts wikitables, infobox rows, and reference lists.'
  },
  {
    id: 'shopify',
    name: 'Shopify Storefronts',
    domains: ['myshopify.com'],
    containerSelector: '.product-card, .grid__item, [data-product-card]',
    fields: [
      { name: 'product', subSelector: '.card__heading, h2, h3, a' },
      { name: 'price', subSelector: '.price, .money, [class*="price"]' },
      { name: 'link', subSelector: 'a' }
    ],
    notes: 'Extracts public catalog product titles and prices.'
  },
  {
    id: 'reddit',
    name: 'Reddit Public Listings',
    domains: ['reddit.com'],
    containerSelector: 'shreddit-post, [data-testid="post-container"]',
    fields: [
      { name: 'title', subSelector: 'h1, h2, h3, [slot="title"]' },
      { name: 'author', subSelector: 'a[href*="/user/"]' },
      { name: 'score', subSelector: '[score]' }
    ],
    notes: 'Extracts visible public post titles and metadata.'
  },
  {
    id: 'youtube',
    name: 'YouTube Public Results',
    domains: ['youtube.com'],
    containerSelector: 'ytd-video-renderer, ytd-rich-item-renderer',
    fields: [
      { name: 'title', subSelector: '#video-title' },
      { name: 'channel', subSelector: '#channel-name a, ytd-channel-name a' },
      { name: 'meta', subSelector: '#metadata-line' }
    ],
    notes: 'Extracts visible video titles and channel metadata.'
  },
  {
    id: 'news',
    name: 'News & Articles',
    domains: ['*'],
    containerSelector: 'article, .story, .post',
    fields: [
      { name: 'headline', subSelector: 'h1, h2, h3' },
      { name: 'author', subSelector: '[rel="author"], .author, .byline' },
      { name: 'date', subSelector: 'time' }
    ],
    notes: 'Extracts headlines, bylines, and publication timestamps.'
  },
  {
    id: 'ecommerce_catalog',
    name: 'Public Product Catalogs (Amazon / eBay / Walmart / Etsy / G2)',
    domains: ['amazon.', 'ebay.', 'walmart.', 'etsy.', 'g2.com', 'trustpilot.com', 'producthunt.com'],
    containerSelector: '[data-component-type="s-search-result"], .s-item, [data-item-id], article',
    fields: [
      { name: 'name', subSelector: 'h2, h3, .s-item__title' },
      { name: 'price', subSelector: '.a-price .a-offscreen, .s-item__price, [class*="price"]' },
      { name: 'rating', subSelector: '[aria-label*="stars" i], [class*="rating"]' }
    ],
    notes: 'Respects site access controls; never bypasses anti-bot or CAPTCHA gates.'
  },
  {
    id: 'directory_listings',
    name: 'Public Business Directories (Yelp / TripAdvisor / Booking)',
    domains: ['yelp.', 'tripadvisor.', 'booking.'],
    containerSelector: '[data-testid="serp-ia-card"], [data-testid="property-card"], article',
    fields: [
      { name: 'name', subSelector: 'h2, h3, h4, a' },
      { name: 'rating', subSelector: '[aria-label*="rating" i], [class*="rating"]' },
      { name: 'details', subSelector: 'p, address' }
    ],
    notes: 'Extracts visible public directory listings within rate limits.'
  }
];

export function matchAdapterForUrl(url: string): SiteAdapter {
  const lower = url.toLowerCase();
  for (const adapter of SITE_ADAPTERS) {
    if (adapter.id === 'generic') continue;
    if (adapter.domains.some((d) => d !== '*' && lower.includes(d))) {
      return adapter;
    }
  }
  return SITE_ADAPTERS[0];
}
