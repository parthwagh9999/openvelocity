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
      res.end('<html><head><title>Child Linked Page</title></head><body><h1>Child Page</h1></body></html>');
    } else {
      res.end(`
        <html>
          <head><title>Parent Recovery Page</title></head>
          <body>
            <h1>Parent Page</h1>
            <a id="open-child" href="${baseUrl}/child" target="_blank">Open Child</a>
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

test('restores accidentally closed website cards, full workspaces across restart, and unclean-exit sessions', async () => {
  const appPath = path.resolve(__dirname, '../..');
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ov-e2e-restore-'));

  try {
    // 1. Launch app and skip onboarding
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

    // 2. Create a dedicated workspace "Session Restore WS" and switch to Canvas
    await win1.getByTestId('nav-workspaces').click();
    await win1.getByPlaceholder(/New workspace name/i).fill('Session Restore WS');
    await win1.getByRole('button', { name: /Create Workspace/i }).click();
    await win1.getByTestId('nav-canvas').click();
    await expect(win1.getByTestId('workspace-switcher')).toContainText('Session Restore WS');

    // 3. Open two website cards (Parent + Child)
    await win1.getByTestId('canvas-add-website-btn').click();
    await win1.getByTestId('add-website-modal-input').fill(`${baseUrl}/`);
    await win1.getByRole('button', { name: 'Open on Canvas' }).click();

    await win1.getByTestId('canvas-add-website-btn').click();
    await win1.getByTestId('add-website-modal-input').fill(`${baseUrl}/child`);
    await win1.getByRole('button', { name: 'Open on Canvas' }).click();

    await expect(win1.locator('[data-testid^="website-card-"]')).toHaveCount(2, { timeout: 10_000 });
    await expect(win1.getByText('Parent Recovery Page').first()).toBeVisible({ timeout: 10_000 });
    await expect(win1.getByText('Child Linked Page').first()).toBeVisible({ timeout: 10_000 });

    // 4. Accidentally close both cards via X ("Close Card")
    await win1.locator('[data-testid^="website-card-"]').first().getByTitle('Close Card').click();
    await expect(win1.locator('[data-testid^="website-card-"]')).toHaveCount(1);
    await win1.locator('[data-testid^="website-card-"]').first().getByTitle('Close Card').click();
    await expect(win1.locator('[data-testid^="website-card-"]')).toHaveCount(0);

    // 5. Reopen one closed window via Top Bar "Reopen (2)" button, and restore the remaining one via Ctrl+Shift+T
    const reopenBtn = win1.getByTestId('reopen-closed-window-btn');
    await expect(reopenBtn).toBeVisible();
    await reopenBtn.click();
    await expect(win1.locator('[data-testid^="website-card-"]')).toHaveCount(1);

    await win1.keyboard.press('Control+Shift+T');
    await expect(win1.locator('[data-testid^="website-card-"]')).toHaveCount(2);

    // Simulate an accidental unclean close (mark cleanExit: false right before closing)
    await win1.evaluate(async () => {
      await window.openvelocity.updatePreferences({ cleanExit: false });
    });
    await app1.close();

    // Notice Electron's will-quit sets cleanExit: true on graceful close; confirm normal restart restores exact active workspace + cards
    const app2 = await electron.launch({
      args: [appPath, `--user-data-dir=${userDataDir}`]
    });
    const win2 = await app2.firstWindow();
    await win2.waitForLoadState('domcontentloaded');

    await expect(win2.getByTestId('workspace-switcher')).toContainText('Session Restore WS', {
      timeout: 10_000
    });
    await expect(win2.locator('[data-testid^="website-card-"]')).toHaveCount(2, { timeout: 10_000 });
    await expect(win2.getByText('Parent Recovery Page').first()).toBeVisible({ timeout: 10_000 });
    await expect(win2.getByText('Child Linked Page').first()).toBeVisible({ timeout: 10_000 });

    // 6. Test genuine unclean-exit detection (force kill process so will-quit doesn't run cleanExit = true)
    const pid = app2.process().pid;
    if (pid) {
      try {
        process.kill(pid, 'SIGKILL');
      } catch {
        await app2.close();
      }
    } else {
      await app2.close();
    }
    await new Promise((r) => setTimeout(r, 500));

    const app3 = await electron.launch({
      args: [appPath, `--user-data-dir=${userDataDir}`]
    });
    const win3 = await app3.firstWindow();
    await win3.waitForLoadState('domcontentloaded');

    await expect(win3.getByTestId('workspace-switcher')).toContainText('Session Restore WS', {
      timeout: 10_000
    });
    await expect(win3.locator('[data-testid^="website-card-"]')).toHaveCount(2, { timeout: 10_000 });
    await expect(win3.getByText(/Previous session & windows restored automatically/i)).toBeVisible({
      timeout: 10_000
    });

    await app3.close();
  } finally {
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 250 });
    } catch {
      // Ignore transient Windows lock
    }
  }
});
