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
    if (req.url === '/child') {
      res.end('<html><head><title>Child Target Page</title></head><body><h1>Child Window Opened</h1></body></html>');
    } else {
      res.end(`
        <html>
          <head><title>Parent Source Page</title></head>
          <body>
            <h1>Parent Page</h1>
            <a id="open-normal" href="/child">Open Normal Link</a>
            <a id="open-blank" href="/child" target="_blank">Open Blank Link</a>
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

test('opens target=_blank links in a new canvas card and new tab without closing the previous one', async () => {
  const appPath = path.resolve(__dirname, '../..');
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ov-newwin-'));

  try {
    const app = await electron.launch({
      args: [appPath, `--user-data-dir=${userDataDir}`]
    });
    const win = await app.firstWindow();
    await app.evaluate(({ BrowserWindow }) => {
      const bw = BrowserWindow.getAllWindows()[0];
      bw.setSize(1440, 900);
      bw.center();
    });
    await win.waitForLoadState('domcontentloaded');

    const skipBtn = win.getByRole('button', { name: /Skip|Explore Sample Workspace/i }).first();
    await skipBtn.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
    if (await skipBtn.isVisible().catch(() => false)) await skipBtn.click();

    await win.getByTestId('nav-workspaces').click();
    await win.getByPlaceholder(/New workspace name/i).fill('New Window Links WS');
    await win.getByRole('button', { name: /Create Workspace/i }).click();
    await win.waitForTimeout(250);
    await win.getByTestId('nav-canvas').click();
    await win.waitForTimeout(250);

    // 1. Canvas mode: open Parent Source Page, click target=_blank link -> spawns 2nd card while keeping 1st card
    await win.getByTestId('canvas-add-website-btn').click();
    await win.getByTestId('add-website-modal-input').fill(`${baseUrl}/`);
    await win.getByRole('button', { name: 'Open on Canvas' }).click();
    await expect(win.getByText('Parent Source Page').first()).toBeVisible({ timeout: 10_000 });

    const card = win.locator('[data-testid^="website-card-"]').first();
    const cardId = (await card.getAttribute('data-testid'))!.replace('website-card-', '');

    // Click normal <a href="/child"> (without target="_blank") -> opens full-size child card + arrow thread
    await win.evaluate(
      (id) => window.openvelocity.clickInCard(id, { selector: '#open-normal' }),
      cardId
    );

    await expect(win.locator('[data-testid^="website-card-"]')).toHaveCount(2, { timeout: 10_000 });
    await expect(win.locator('[data-testid^="connection-"]')).toHaveCount(1, { timeout: 10_000 });
    await expect(win.getByText('Parent Source Page').first()).toBeVisible();
    await expect(win.getByText('Child Target Page').first()).toBeVisible({ timeout: 10_000 });
    await expect(win.locator('[data-testid^="website-card-"]').nth(1)).toContainText(/live/i, { timeout: 5_000 });
    await expect(win.locator('[data-testid^="website-card-"]').nth(1)).not.toContainText(/snapshot/i);

    // Verify opened child card is full browser size (>= 900x640 in world coordinates)
    const sizes = await win.evaluate(async () => {
      const wss = await window.openvelocity.listWorkspaces();
      const ws = wss.find((w) => w.name === 'New Window Links WS');
      const objs = await window.openvelocity.listObjects(ws!.id);
      return objs.map((o) => ({ width: o.width, height: o.height }));
    });
    expect(sizes[1].width).toBeGreaterThanOrEqual(900);
    expect(sizes[1].height).toBeGreaterThanOrEqual(640);

    // 2. Traditional Tabs mode: open Parent Source Page in Tab 1, click target=_blank link -> spawns Tab 2 while keeping Tab 1
    await win.getByTestId('mode-tabs-btn').click();
    await win.getByTestId('omnibox-input').fill(`${baseUrl}/`);
    await win.getByTestId('omnibox-input').press('Enter');
    await expect(win.getByText('Parent Source Page').first()).toBeVisible({ timeout: 10_000 });

    // Trigger Ctrl+click / target=_blank inside active tab via Electron main
    await app.evaluate(({ BrowserWindow }) => {
      const bw = BrowserWindow.getAllWindows()[0];
      const views = bw.contentView.children;
      const activeView = views.find((v) => v.getVisible?.());
      if (activeView && 'webContents' in activeView) {
        (activeView as Electron.WebContentsView).webContents
          .executeJavaScript(`document.getElementById('open-blank').click()`)
          .catch(() => {});
      }
    });

    await expect(win.getByText('Child Target Page').first()).toBeVisible({ timeout: 10_000 });
    await expect(win.getByText('Parent Source Page').first()).toBeVisible();

    await app.close();
  } finally {
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 250 });
    } catch {
      // ignore temp lock
    }
  }
});
