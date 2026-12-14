import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { _electron as electron, expect, test } from '@playwright/test';

let server: http.Server;
let baseUrl = '';

test.beforeAll(async () => {
  server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    if (req.url === '/check-cookie') {
      const cookieHeader = req.headers.cookie || '';
      res.end(
        `<html><head><title>Cookie=${cookieHeader}</title></head><body><pre id="cookie">${cookieHeader}</pre></body></html>`
      );
    } else {
      res.end(`
        <html>
          <head><title>Sync Login Portal</title></head>
          <body>
            <form>
              <input id="u" type="email" name="username" />
              <input id="p" type="password" name="password" />
            </form>
          </body>
        </html>
      `);
    }
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test('syncs imported cookies across workspaces and fills encrypted saved logins by matching origin', async () => {
  const appPath = path.resolve(__dirname, '../..');
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ov-sync-e2e-'));

  try {
    const app = await electron.launch({
      args: [appPath, `--user-data-dir=${userDataDir}`]
    });
    const win = await app.firstWindow();
    await win.waitForLoadState('domcontentloaded');

    const skipBtn = win.getByRole('button', { name: /Skip|Explore Sample Workspace/i }).first();
    await skipBtn.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
    if (await skipBtn.isVisible().catch(() => false)) await skipBtn.click();

    // 1. Go to Settings -> Import Cookie JSON and Save Login
    await win.getByTestId('nav-settings').click();
    const cookieJson = JSON.stringify([
      {
        name: 'ov_auth_id',
        value: 'synced_user_42',
        domain: '127.0.0.1',
        path: '/',
        secure: false,
        httpOnly: false,
        url: `${baseUrl}/`
      }
    ]);
    await win.getByTestId('cookie-import-textarea').fill(cookieJson);
    await win.getByTestId('import-cookies-btn').click();
    await expect(win.getByText(/Imported 1 cookies/)).toBeVisible();

    await win.getByPlaceholder('Site Name').fill('Local Portal');
    await win.getByPlaceholder('https://example.com/login').fill(`${baseUrl}/login`);
    await win.getByPlaceholder('Username / Email').fill('parth@openvelocity.dev');
    await win.getByPlaceholder('Password').fill('SuperSecretPass!');
    await win.getByRole('button', { name: 'Save Login' }).click();
    await expect(win.getByText('parth@openvelocity.dev')).toBeVisible();

    // 2. Create a new Workspace (shared session mode by default) and open live cards
    await win.getByTestId('nav-workspaces').click();
    await win.getByPlaceholder(/New workspace name/i).fill('Synced Session WS');
    await win.getByRole('button', { name: /Create Workspace/i }).click();
    await win.waitForTimeout(250);
    await win.getByTestId('nav-canvas').click();

    // Open /check-cookie and verify Chromium sends the synced cookie via page title
    await win.getByTestId('canvas-add-website-btn').click();
    await win.getByTestId('add-website-modal-input').fill(`${baseUrl}/check-cookie`);
    await win.getByRole('button', { name: 'Open on Canvas' }).click();
    await expect(win.getByText(/Cookie=.*ov_auth_id=synced_user_42/).first()).toBeVisible({
      timeout: 10_000
    });

    // 3. Open /login card, click Fill in Inspector, and verify encrypted login autofill
    await win.getByTestId('canvas-add-website-btn').click();
    await win.getByTestId('add-website-modal-input').fill(`${baseUrl}/login`);
    await win.getByRole('button', { name: 'Open on Canvas' }).click();
    await expect(win.getByText('Sync Login Portal').first()).toBeVisible({ timeout: 10_000 });

    const fillBtn = win.getByRole('button', { name: /parth@openvelocity\.dev.*Fill/i });
    await expect(fillBtn).toBeVisible();
    await fillBtn.click();
    await expect(win.getByText('Filled login for parth@openvelocity.dev')).toBeVisible();

    await app.close();
  } finally {
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 250 });
    } catch {
      // ignore temp lock
    }
  }
});
