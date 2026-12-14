import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it } from 'vitest';
import {
  extractChromiumBookmarks,
  extractChromiumHistory,
  extractFirefoxCookies,
  extractFirefoxPlaces,
  parseCookiesTextOrJson,
  parsePasswordsCsv
} from '@main/browser/browser-importer';

const tempDirs: string[] = [];
afterEach(() => {
  while (tempDirs.length) {
    fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

function makeTmpDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ov-sync-unit-'));
  tempDirs.push(dir);
  return dir;
}

describe('Browser Importer (Cookies, Passwords CSV, Bookmarks, History)', () => {
  it('parses JSON cookie arrays and Netscape cookies.txt formats', () => {
    const jsonCookies = parseCookiesTextOrJson(
      JSON.stringify([
        { name: 'sid', value: 'abc123', domain: '.example.com', path: '/', secure: true, httpOnly: true }
      ])
    );
    expect(jsonCookies).toHaveLength(1);
    expect(jsonCookies[0].url).toBe('https://example.com/');
    expect(jsonCookies[0].httpOnly).toBe(true);

    const netscape = parseCookiesTextOrJson(
      '# Netscape HTTP Cookie File\n#HttpOnly_.github.com\tTRUE\t/\tTRUE\t1893456000\tuser_session\txyz\n'
    );
    expect(netscape).toHaveLength(1);
    expect(netscape[0].name).toBe('user_session');
    expect(netscape[0].httpOnly).toBe(true);
    expect(netscape[0].secure).toBe(true);
  });

  it('parses Chrome/Edge/Firefox exported passwords CSV safely', () => {
    const csv = `name,url,username,password
"GitHub, Inc.",https://github.com/login,alice@example.com,"pa""ss,123"
Example,http://127.0.0.1:8080/login,bob,secret`;
    const rows = parsePasswordsCsv(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0].title).toBe('GitHub, Inc.');
    expect(rows[0].origin).toBe('https://github.com');
    expect(rows[0].password).toBe('pa"ss,123');
    expect(rows[1].origin).toBe('http://127.0.0.1:8080');
  });

  it('extracts Chromium Bookmarks JSON and History SQLite copy', () => {
    const dir = makeTmpDir();
    const bmPath = path.join(dir, 'Bookmarks');
    fs.writeFileSync(
      bmPath,
      JSON.stringify({
        roots: {
          bookmark_bar: {
            type: 'folder',
            name: 'Bookmarks Bar',
            children: [{ type: 'url', name: 'MDN', url: 'https://developer.mozilla.org/' }]
          }
        }
      })
    );
    expect(extractChromiumBookmarks(bmPath)).toEqual([
      { title: 'MDN', url: 'https://developer.mozilla.org/', folder: 'Bookmarks Bar' }
    ]);

    const histPath = path.join(dir, 'History');
    const db = new DatabaseSync(histPath);
    db.exec('CREATE TABLE urls (id INTEGER PRIMARY KEY, url TEXT, title TEXT, last_visit_time INTEGER)');
    db.prepare('INSERT INTO urls (url, title, last_visit_time) VALUES (?, ?, ?)').run(
      'https://en.wikipedia.org/',
      'Wikipedia',
      100
    );
    db.close();
    expect(extractChromiumHistory(histPath)).toEqual([
      { title: 'Wikipedia', url: 'https://en.wikipedia.org/' }
    ]);
  });

  it('extracts Firefox places.sqlite and cookies.sqlite copies', () => {
    const dir = makeTmpDir();
    const placesPath = path.join(dir, 'places.sqlite');
    const pDb = new DatabaseSync(placesPath);
    pDb.exec(
      'CREATE TABLE moz_places (id INTEGER PRIMARY KEY, url TEXT, title TEXT, visit_count INTEGER, last_visit_date INTEGER);' +
        'CREATE TABLE moz_bookmarks (id INTEGER PRIMARY KEY, type INTEGER, fk INTEGER, title TEXT);'
    );
    pDb.prepare('INSERT INTO moz_places (id, url, title, visit_count, last_visit_date) VALUES (1, ?, ?, 2, 50)').run(
      'https://news.ycombinator.com/',
      'Hacker News'
    );
    pDb.prepare('INSERT INTO moz_bookmarks (id, type, fk, title) VALUES (1, 1, 1, ?)').run('HN');
    pDb.close();

    const places = extractFirefoxPlaces(placesPath);
    expect(places.bookmarks[0].title).toBe('HN');
    expect(places.history[0].url).toBe('https://news.ycombinator.com/');

    const cookiesPath = path.join(dir, 'cookies.sqlite');
    const cDb = new DatabaseSync(cookiesPath);
    cDb.exec(
      'CREATE TABLE moz_cookies (host TEXT, path TEXT, isSecure INTEGER, isHttpOnly INTEGER, expiry INTEGER, name TEXT, value TEXT);'
    );
    cDb.prepare('INSERT INTO moz_cookies VALUES (?, ?, ?, ?, ?, ?, ?)').run(
      '.mozilla.org',
      '/',
      1,
      1,
      1893456000,
      'ff_sid',
      'token99'
    );
    cDb.close();

    const ffCookies = extractFirefoxCookies(cookiesPath);
    expect(ffCookies).toHaveLength(1);
    expect(ffCookies[0].name).toBe('ff_sid');
    expect(ffCookies[0].url).toBe('https://mozilla.org/');
  });
});
