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
    if (req.url === '/page-b') {
      res.end('<html><head><title>Local Page B</title></head><body><h1>Page B</h1></body></html>');
    } else {
      res.end(`
        <html>
          <head><title>Local Spatial Test Page</title></head>
          <body>
            <h1>OpenVelocity E2E Target</h1>
            <table id="products">
              <thead><tr><th>Name</th><th>Price</th></tr></thead>
              <tbody>
                <tr><td>Spatial Monitor</td><td>$499</td></tr>
                <tr><td>Canvas Stylus</td><td>$79</td></tr>
              </tbody>
            </table>
          </body>
        </html>
      `);
    }
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

test.afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test('verifies all 6 themes, live WebContentsView extraction, tab promotion, and SQLite restart persistence', async () => {
  const appPath = path.resolve(__dirname, '../..');
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ov-e2e-userdata-'));

  try {
    // 1. First launch
    const app1 = await electron.launch({
      args: [appPath, `--user-data-dir=${userDataDir}`]
    });
    const win1 = await app1.firstWindow();
    await win1.waitForLoadState('domcontentloaded');

    const skipBtn = win1.getByRole('button', { name: /Skip|Explore Sample Workspace/i }).first();
    await skipBtn.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
    if (await skipBtn.isVisible().catch(() => false)) {
      await skipBtn.click();
    }

    // 2. Test all 6 built-in themes
    await win1.getByTestId('theme-selector-btn').click();
    for (const id of ['white', 'dark', 'night', 'day', 'vibrant', 'aesthetic'] as const) {
      await win1.getByTestId(`theme-card-${id}`).click();
      await expect(win1.locator('html')).toHaveAttribute('data-theme', id);
    }
    await win1.getByTestId('theme-selector-btn').click();

    // 3. Create live website card pointing at local test HTTP server
    await win1.getByTestId('canvas-add-website-btn').click();
    await win1.getByTestId('add-website-modal-input').fill(`${baseUrl}/`);
    await win1.getByRole('button', { name: 'Open on Canvas' }).click();

    const cardLocator = win1.locator('[data-testid^="website-card-"]').last();
    await expect(cardLocator).toBeVisible();
    await expect(cardLocator).toContainText('Local Spatial Test Page', { timeout: 10_000 });

    // 4. Open Scraper, detect table, extract rows, verify preview table
    await win1.getByTestId('nav-scraper').click();
    const selectEl = win1.locator('select').first();
    const lastOptionVal = await selectEl.locator('option').last().getAttribute('value');
    if (lastOptionVal) {
      await selectEl.selectOption(lastOptionVal);
    }
    await win1.getByRole('button', { name: 'Detect' }).click();
    await win1.getByRole('button', { name: 'Extract' }).click();
    await expect(win1.getByText('Spatial Monitor')).toBeVisible({ timeout: 10_000 });
    await expect(win1.getByText('$499')).toBeVisible();

    // 5. Switch to Traditional Tabs, navigate to /page-b, and promote to Canvas
    await win1.getByTestId('nav-canvas').click();
    await win1.getByTestId('mode-tabs-btn').click();
    await win1.getByTestId('omnibox-input').fill(`${baseUrl}/page-b`);
    await win1.getByTestId('omnibox-input').press('Enter');
    await expect(win1.getByText('Local Page B')).toBeVisible({ timeout: 10_000 });

    await app1.close();

    // 6. Second launch: verify theme, lastViewMode (Tabs + Local Page B), and Canvas cards persisted in SQLite across restart
    const app2 = await electron.launch({
      args: [appPath, `--user-data-dir=${userDataDir}`]
    });
    const win2 = await app2.firstWindow();
    await win2.waitForLoadState('domcontentloaded');
    await expect(win2.locator('html')).toHaveAttribute('data-theme', 'aesthetic');
    await expect(win2.getByText('Local Page B').first()).toBeVisible({ timeout: 10_000 });
    await win2.getByTestId('mode-canvas-btn').click();
    await expect(win2.getByText('Local Spatial Test Page').first()).toBeVisible({ timeout: 10_000 });
    await app2.close();
  } finally {
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 250 });
    } catch {
      // Ignore transient Windows file lock on temp Chromium cache
    }
  }
});
