import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { CookiesSetDetails } from 'electron';
import type { DetectedBrowserProfile } from '@shared/types';
import { getOriginSafe, isSafeNavigationUrl } from '@main/security/navigation-guard';

export interface ParsedCookieImport {
  url: string;
  name: string;
  value: string;
  domain: string;
  path: string;
  secure: boolean;
  httpOnly: boolean;
  expirationDate?: number;
}

export interface ParsedLoginCsvRow {
  title: string;
  url: string;
  origin: string;
  username: string;
  password: string;
}

function getUserDataRoots(): Array<{
  browser: DetectedBrowserProfile['browser'];
  displayName: string;
  root: string;
  kind: 'chromium' | 'firefox';
}> {
  const home = os.homedir();
  if (process.platform === 'win32') {
    const local = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
    const roaming = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
    return [
      { browser: 'chrome', displayName: 'Google Chrome', root: path.join(local, 'Google', 'Chrome', 'User Data'), kind: 'chromium' },
      { browser: 'edge', displayName: 'Microsoft Edge', root: path.join(local, 'Microsoft', 'Edge', 'User Data'), kind: 'chromium' },
      { browser: 'brave', displayName: 'Brave Browser', root: path.join(local, 'BraveSoftware', 'Brave-Browser', 'User Data'), kind: 'chromium' },
      { browser: 'firefox', displayName: 'Mozilla Firefox', root: path.join(roaming, 'Mozilla', 'Firefox', 'Profiles'), kind: 'firefox' }
    ];
  }
  if (process.platform === 'darwin') {
    const appSupport = path.join(home, 'Library', 'Application Support');
    return [
      { browser: 'chrome', displayName: 'Google Chrome', root: path.join(appSupport, 'Google', 'Chrome'), kind: 'chromium' },
      { browser: 'edge', displayName: 'Microsoft Edge', root: path.join(appSupport, 'Microsoft Edge'), kind: 'chromium' },
      { browser: 'brave', displayName: 'Brave Browser', root: path.join(appSupport, 'BraveSoftware', 'Brave-Browser'), kind: 'chromium' },
      { browser: 'firefox', displayName: 'Mozilla Firefox', root: path.join(appSupport, 'Firefox', 'Profiles'), kind: 'firefox' }
    ];
  }
  const config = path.join(home, '.config');
  return [
    { browser: 'chrome', displayName: 'Google Chrome', root: path.join(config, 'google-chrome'), kind: 'chromium' },
    { browser: 'edge', displayName: 'Microsoft Edge', root: path.join(config, 'microsoft-edge'), kind: 'chromium' },
    { browser: 'brave', displayName: 'Brave Browser', root: path.join(config, 'BraveSoftware', 'Brave-Browser'), kind: 'chromium' },
    { browser: 'firefox', displayName: 'Mozilla Firefox', root: path.join(home, '.mozilla', 'firefox'), kind: 'firefox' }
  ];
}

export function detectInstalledBrowsers(): DetectedBrowserProfile[] {
  const results: DetectedBrowserProfile[] = [];
  for (const entry of getUserDataRoots()) {
    if (!fs.existsSync(entry.root)) continue;
    let subdirs: string[] = [];
    try {
      subdirs = fs
        .readdirSync(entry.root, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name);
    } catch {
      continue;
    }

    if (entry.kind === 'chromium') {
      const candidates = subdirs.filter((name) => name === 'Default' || name.startsWith('Profile '));
      for (const prof of candidates) {
        const profPath = path.join(entry.root, prof);
        const bookmarksAvailable = fs.existsSync(path.join(profPath, 'Bookmarks'));
        const historyAvailable = fs.existsSync(path.join(profPath, 'History'));
        if (!bookmarksAvailable && !historyAvailable) continue;
        results.push({
          browser: entry.browser,
          displayName: entry.displayName,
          profileName: prof,
          profilePath: profPath,
          bookmarksAvailable,
          historyAvailable,
          cookiesDirectlyReadable: false,
          note: 'Bookmarks & History import directly; live cookies/passwords are OS-encrypted by Chromium — use exported Passwords CSV or Cookies JSON/TXT.'
        });
      }
    } else {
      for (const prof of subdirs) {
        const profPath = path.join(entry.root, prof);
        const places = fs.existsSync(path.join(profPath, 'places.sqlite'));
        const cookies = fs.existsSync(path.join(profPath, 'cookies.sqlite'));
        if (!places && !cookies) continue;
        results.push({
          browser: 'firefox',
          displayName: entry.displayName,
          profileName: prof,
          profilePath: profPath,
          bookmarksAvailable: places,
          historyAvailable: places,
          cookiesDirectlyReadable: cookies,
          note: 'Firefox places.sqlite (bookmarks/history) and cookies.sqlite import directly; use exported Passwords CSV for saved logins.'
        });
      }
    }
  }
  return results;
}

function buildCookieUrl(domain: string, cookiePath: string, secure: boolean): string {
  const cleanDomain = domain.replace(/^\.+/, '');
  const cleanPath = cookiePath.startsWith('/') ? cookiePath : `/${cookiePath}`;
  return `${secure ? 'https' : 'http'}://${cleanDomain}${cleanPath}`;
}

export function parseCookiesTextOrJson(rawInput: string): ParsedCookieImport[] {
  const trimmed = rawInput.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed) as unknown;
    const arr = Array.isArray(parsed)
      ? parsed
      : Array.isArray((parsed as { cookies?: unknown[] }).cookies)
        ? (parsed as { cookies: unknown[] }).cookies
        : [];
    const out: ParsedCookieImport[] = [];
    for (const item of arr) {
      const c = item as Record<string, unknown>;
      const name = String(c.name ?? '').trim();
      const value = String(c.value ?? '');
      const domain = String(c.domain ?? '').trim();
      if (!name || !domain) continue;
      const cookiePath = String(c.path ?? '/') || '/';
      const secure = Boolean(c.secure);
      const httpOnly = Boolean(c.httpOnly);
      const expRaw = Number(c.expirationDate ?? c.expires ?? 0);
      const url =
        typeof c.url === 'string' && isSafeNavigationUrl(c.url)
          ? c.url
          : buildCookieUrl(domain, cookiePath, secure);
      out.push({
        url,
        name,
        value,
        domain,
        path: cookiePath,
        secure,
        httpOnly,
        ...(Number.isFinite(expRaw) && expRaw > 0 ? { expirationDate: expRaw } : {})
      });
    }
    return out;
  }

  // Netscape cookies.txt format
  const out: ParsedCookieImport[] = [];
  for (const rawLine of trimmed.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || (line.startsWith('#') && !line.startsWith('#HttpOnly_'))) continue;
    const httpOnly = line.startsWith('#HttpOnly_');
    const cleanLine = httpOnly ? line.slice('#HttpOnly_'.length) : line;
    const cols = cleanLine.split('\t');
    if (cols.length < 7) continue;
    const [domain, _flag, cookiePath, secureStr, expStr, name, value] = cols;
    if (!domain || !name) continue;
    const secure = secureStr.toUpperCase() === 'TRUE';
    const exp = Number(expStr);
    out.push({
      url: buildCookieUrl(domain, cookiePath || '/', secure),
      name,
      value: value ?? '',
      domain,
      path: cookiePath || '/',
      secure,
      httpOnly,
      ...(Number.isFinite(exp) && exp > 0 ? { expirationDate: exp } : {})
    });
  }
  return out;
}

export function toElectronCookieDetails(c: ParsedCookieImport): CookiesSetDetails {
  return {
    url: c.url,
    name: c.name,
    value: c.value,
    domain: c.domain,
    path: c.path,
    secure: c.secure,
    httpOnly: c.httpOnly,
    ...(c.expirationDate ? { expirationDate: c.expirationDate } : {})
  };
}

function parseCsvMatrix(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    if (inQuotes) {
      if (ch === '"' && csvText[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && csvText[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

export function parsePasswordsCsv(csvText: string): ParsedLoginCsvRow[] {
  const matrix = parseCsvMatrix(csvText.trim());
  if (matrix.length < 2) return [];
  const headers = matrix[0].map((h) => h.trim().toLowerCase());
  const urlIdx = headers.findIndex((h) => h === 'url' || h === 'origin' || h === 'website');
  const userIdx = headers.findIndex((h) => h === 'username' || h === 'user' || h === 'email');
  const passIdx = headers.findIndex((h) => h === 'password' || h === 'pass');
  const nameIdx = headers.findIndex((h) => h === 'name' || h === 'title');

  if (urlIdx === -1 || userIdx === -1 || passIdx === -1) {
    throw new Error('CSV must include url, username, and password columns.');
  }

  const out: ParsedLoginCsvRow[] = [];
  for (const r of matrix.slice(1)) {
    const rawUrl = (r[urlIdx] ?? '').trim();
    const username = (r[userIdx] ?? '').trim();
    const password = r[passIdx] ?? '';
    if (!rawUrl || !username || !password) continue;
    const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    if (!isSafeNavigationUrl(normalizedUrl)) continue;
    const origin = getOriginSafe(normalizedUrl);
    if (origin === 'unknown') continue;
    const title = (nameIdx >= 0 ? r[nameIdx] : '')?.trim() || new URL(normalizedUrl).hostname;
    out.push({ title, url: normalizedUrl, origin, username, password });
  }
  return out;
}

function readSqliteCopy<T>(dbFilePath: string, queryFn: (db: DatabaseSync) => T): T {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ov-import-'));
  const tmpDb = path.join(tmpDir, 'copy.sqlite');
  try {
    fs.copyFileSync(dbFilePath, tmpDb);
    for (const suffix of ['-wal', '-shm']) {
      if (fs.existsSync(dbFilePath + suffix)) {
        fs.copyFileSync(dbFilePath + suffix, tmpDb + suffix);
      }
    }
    const db = new DatabaseSync(tmpDb, { readOnly: true });
    try {
      return queryFn(db);
    } finally {
      db.close();
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

export function extractChromiumBookmarks(bookmarksFilePath: string): Array<{
  title: string;
  url: string;
  folder: string;
}> {
  if (!fs.existsSync(bookmarksFilePath)) return [];
  const raw = JSON.parse(fs.readFileSync(bookmarksFilePath, 'utf-8')) as {
    roots?: Record<string, unknown>;
  };
  const out: Array<{ title: string; url: string; folder: string }> = [];

  const walk = (node: unknown, folder: string) => {
    if (!node || typeof node !== 'object') return;
    const n = node as {
      type?: string;
      name?: string;
      url?: string;
      children?: unknown[];
    };
    if (n.type === 'url' && typeof n.url === 'string' && isSafeNavigationUrl(n.url)) {
      out.push({ title: n.name || n.url, url: n.url, folder });
    } else if (Array.isArray(n.children)) {
      const nextFolder = n.name || folder;
      for (const child of n.children) walk(child, nextFolder);
    }
  };

  if (raw.roots) {
    for (const rootNode of Object.values(raw.roots)) {
      walk(rootNode, 'Imported');
    }
  }
  return out;
}

export function extractChromiumHistory(
  historyDbPath: string,
  limit = 250
): Array<{ title: string; url: string }> {
  if (!fs.existsSync(historyDbPath)) return [];
  return readSqliteCopy(historyDbPath, (db) => {
    const rows = db
      .prepare('SELECT title, url FROM urls ORDER BY last_visit_time DESC LIMIT ?')
      .all(limit) as Array<{ title?: string; url?: string }>;
    return rows
      .filter((r) => typeof r.url === 'string' && isSafeNavigationUrl(r.url))
      .map((r) => ({ title: r.title || r.url!, url: r.url! }));
  });
}

export function extractFirefoxPlaces(
  placesDbPath: string,
  limit = 250
): {
  bookmarks: Array<{ title: string; url: string; folder: string }>;
  history: Array<{ title: string; url: string }>;
} {
  if (!fs.existsSync(placesDbPath)) return { bookmarks: [], history: [] };
  return readSqliteCopy(placesDbPath, (db) => {
    const bRows = db
      .prepare(
        `SELECT b.title AS title, p.url AS url FROM moz_bookmarks b JOIN moz_places p ON b.fk = p.id WHERE b.type = 1 LIMIT ?`
      )
      .all(limit) as Array<{ title?: string; url?: string }>;
    const hRows = db
      .prepare(
        `SELECT title, url FROM moz_places WHERE visit_count > 0 ORDER BY last_visit_date DESC LIMIT ?`
      )
      .all(limit) as Array<{ title?: string; url?: string }>;

    return {
      bookmarks: bRows
        .filter((r) => typeof r.url === 'string' && isSafeNavigationUrl(r.url))
        .map((r) => ({ title: r.title || r.url!, url: r.url!, folder: 'Firefox' })),
      history: hRows
        .filter((r) => typeof r.url === 'string' && isSafeNavigationUrl(r.url))
        .map((r) => ({ title: r.title || r.url!, url: r.url! }))
    };
  });
}

export function extractFirefoxCookies(cookiesDbPath: string): ParsedCookieImport[] {
  if (!fs.existsSync(cookiesDbPath)) return [];
  return readSqliteCopy(cookiesDbPath, (db) => {
    const rows = db
      .prepare(
        'SELECT host, path, isSecure, isHttpOnly, expiry, name, value FROM moz_cookies LIMIT 5000'
      )
      .all() as Array<{
      host: string;
      path: string;
      isSecure: number;
      isHttpOnly: number;
      expiry: number;
      name: string;
      value: string;
    }>;

    return rows
      .filter((r) => r.host && r.name)
      .map((r) => ({
        url: buildCookieUrl(r.host, r.path || '/', Boolean(r.isSecure)),
        name: r.name,
        value: r.value ?? '',
        domain: r.host,
        path: r.path || '/',
        secure: Boolean(r.isSecure),
        httpOnly: Boolean(r.isHttpOnly),
        ...(r.expiry > 0 ? { expirationDate: r.expiry } : {})
      }));
  });
}
