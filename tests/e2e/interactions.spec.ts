import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { _electron as electron, expect, test } from '@playwright/test';

let server: http.Server;
let baseUrl = '';

test.beforeAll(async () => {
  server = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`
      <html>
        <head><title>Interactive Test Site</title></head>
        <body style="margin:0;height:2400px;background:linear-gradient(#fff,#e2e8f0)">
          <h1>Hello Spatial Web</h1>
          <div style="margin-top:2100px">Bottom Footer Content</div>
        </body>
      </html>
    `);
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

test('verifies adding, dragging, 8-way resizing, minimize/maximize/pin/duplicate, undo/redo, closing, and tab<->canvas', async () => {
  const appPath = path.resolve(__dirname, '../..');
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ov-interact-'));
  const consoleErrors: string[] = [];

  try {
    const app = await electron.launch({
      args: [appPath, `--user-data-dir=${userDataDir}`]
    });
    const win = await app.firstWindow();
    win.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    win.on('pageerror', (e) => consoleErrors.push(e.message));

    await app.evaluate(({ BrowserWindow }) => {
      const bw = BrowserWindow.getAllWindows()[0];
      bw.setSize(1440, 900);
      bw.center();
    });
    await win.waitForLoadState('domcontentloaded');

    const skipBtn = win.getByRole('button', { name: /Skip|Explore Sample Workspace/i }).first();
    await skipBtn.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
    if (await skipBtn.isVisible().catch(() => false)) await skipBtn.click();

    // Create clean workspace for testing interactions
    await win.getByTestId('nav-workspaces').click();
    await win.getByPlaceholder(/New workspace name/i).fill('Interaction Lab');
    await win.getByRole('button', { name: /Create Workspace/i }).click();
    await win.waitForTimeout(250);
    await win.getByTestId('nav-canvas').click();
    await win.waitForTimeout(250);

    // 1. ADDING: Website card via Add Website modal, plus Note and Group
    await win.getByTestId('canvas-add-website-btn').click();
    await win.getByTestId('add-website-modal-input').fill(`${baseUrl}/`);
    await win.getByRole('button', { name: 'Open on Canvas' }).click();
    await win.waitForTimeout(800);

    const card = win.locator('[data-testid^="website-card-"]').first();
    await expect(card).toBeVisible();
    const cardTestId = await card.getAttribute('data-testid');
    const cardId = cardTestId!.replace('website-card-', '');

    // Add Sticky Note & Group
    await win.getByRole('button', { name: 'Note', exact: true }).click();
    await win.getByRole('button', { name: 'Group', exact: true }).click();
    await expect(win.getByTestId('spatial-canvas').getByText('Quick Note')).toBeVisible();
    await expect(win.getByTestId('spatial-canvas').getByText('New Group')).toBeVisible();

    // Reset zoom to 100% for exact pixel pointer verification
    await win.getByTitle('Reset Zoom (100%)').click();
    await win.waitForTimeout(200);

    // 2. RESIZING: Drag SE resize handle of the LIVE website card
    const beforeBox = await card.boundingBox();
    expect(beforeBox).toBeTruthy();

    const seHandle = win.getByTestId(`resize-se-${cardId}`);
    const seBox = await seHandle.boundingBox();
    expect(seBox).toBeTruthy();

    await win.mouse.move(seBox!.x + seBox!.width / 2, seBox!.y + seBox!.height / 2);
    await win.mouse.down();
    await win.mouse.move(seBox!.x - 120, seBox!.y - 80, { steps: 6 });
    await win.mouse.up();
    await win.waitForTimeout(300);

    const afterResizeBox = await card.boundingBox();
    expect(afterResizeBox!.width).toBeLessThan(beforeBox!.width - 80);
    expect(afterResizeBox!.height).toBeLessThan(beforeBox!.height - 50);

    // 3. DRAGGING / MOVING: Drag card header and verify position changes
    const headerDragBox = await card.boundingBox();
    await win.mouse.move(headerDragBox!.x + headerDragBox!.width / 2, headerDragBox!.y + 18);
    await win.mouse.down();
    await win.mouse.move(headerDragBox!.x + headerDragBox!.width / 2 + 80, headerDragBox!.y + 58, {
      steps: 6
    });
    await win.mouse.up();
    await win.waitForTimeout(300);

    const afterMoveBox = await card.boundingBox();
    expect(Math.abs(afterMoveBox!.x - headerDragBox!.x)).toBeGreaterThan(40);

    // 4. MINIMIZE / RESTORE / PIN / DUPLICATE
    await card.getByTitle('Minimize').click();
    await win.waitForTimeout(150);
    const minimizedBox = await card.boundingBox();
    expect(minimizedBox!.height).toBeLessThanOrEqual(42);

    await card.getByTitle('Restore').click();
    await win.waitForTimeout(150);
    const restoredBox = await card.boundingBox();
    expect(restoredBox!.height).toBeGreaterThan(200);

    // 4b. SHOW ENTIRE PAGE (NO SCROLL): expand tall 2400px page vertically, keep it LIVE (not snapshot) & toggle restore
    await card.getByTitle('Show Entire Page (No Scroll)').click();
    await expect(card.getByTitle('Restore Card Height')).toBeVisible({ timeout: 5000 });
    await expect(card).toContainText('Live', { timeout: 5000 });
    const fullPageObj = await win.evaluate(async () => {
      const ws = await window.openvelocity.listWorkspaces();
      const targetWs = ws.find((w) => w.name === 'Interaction Lab') ?? ws[0];
      const objs = await window.openvelocity.listObjects(targetWs.id);
      return objs.find((o) => o.type === 'website' && o.data?.fullPageView);
    });
    expect(fullPageObj).toBeTruthy();
    expect(fullPageObj!.height).toBeGreaterThanOrEqual(2200);
    await card.getByTitle('Restore Card Height').click();
    await expect(card.getByTitle('Show Entire Page (No Scroll)')).toBeVisible({ timeout: 5000 });
    await win.getByTitle('Reset Zoom (100%)').click();
    await win.waitForTimeout(200);

    await card.getByTitle('Pin').click();
    await win.waitForTimeout(150);
    await expect(card.getByTitle('Unpin')).toBeVisible();

    await card.getByTitle('Duplicate').click();
    await win.waitForTimeout(250);
    expect(await win.locator('[data-testid^="website-card-"]').count()).toBe(2);

    // 5. UNDO / REDO
    await win.getByTitle('Undo (Ctrl+Z)').click();
    await win.waitForTimeout(250);
    expect(await win.locator('[data-testid^="website-card-"]').count()).toBe(1);

    await win.getByTitle('Redo (Ctrl+Y)').click();
    await win.waitForTimeout(250);
    expect(await win.locator('[data-testid^="website-card-"]').count()).toBe(2);

    // 6. ZOOM CONTROLS
    await win.getByTitle('Zoom Out').click();
    await expect(win.getByTitle('Reset Zoom (100%)')).toHaveText('85%');
    await win.getByTitle('Zoom In').click();
    await expect(win.getByTitle('Reset Zoom (100%)')).toHaveText('98%');

    // 7. CLOSING CARDS (both via card header and Left Floating Card Dock)
    const cardsToClose = win.locator('[data-testid^="website-card-"]');
    const secondCardId = (await cardsToClose.last().getAttribute('data-testid'))!.replace('website-card-', '');
    await win.getByTestId(`dock-item-${secondCardId}`).hover();
    await win.getByTestId(`dock-close-${secondCardId}`).click();
    await win.waitForTimeout(250);
    expect(await cardsToClose.count()).toBe(1);
    await cardsToClose.first().getByTitle('Duplicate').click();
    await win.waitForTimeout(250);
    expect(await cardsToClose.count()).toBe(2);
    await cardsToClose.last().getByTitle('Close Card').click();
    await win.waitForTimeout(250);
    expect(await cardsToClose.count()).toBe(1);

    // 8. TAB <-> CANVAS BRIDGE + ISOLATED PER-VIEW ZOOM CHECK
    await cardsToClose.first().getByTitle('Open in Traditional Tab').click();
    await win.waitForTimeout(450);
    await expect(win.getByTitle('Send Tab to Spatial Canvas').first()).toBeVisible();
    const viewZooms = await app.evaluate(({ BrowserWindow }) => {
      const bw = BrowserWindow.getAllWindows()[0];
      return ((bw?.contentView.children || []) as Array<Electron.WebContentsView>)
        .filter((v) => v.webContents && !v.webContents.isDestroyed())
        .map((v) => ({
          visible: v.getVisible(),
          zoom: Number((v.webContents.getZoomFactor() || 1).toFixed(2))
        }));
    });
    const visibleTab = viewZooms.find((v) => v.visible);
    expect(visibleTab?.zoom).toBe(1);
    await win.getByTitle('Send Tab to Spatial Canvas').first().click();
    await win.waitForTimeout(300);
    expect(await win.locator('[data-testid^="website-card-"]').count()).toBe(2);

    // Close all remaining website cards to verify closing to 0 leaves empty canvas helper cleanly
    await win.locator('[data-testid^="website-card-"]').first().getByTitle('Close Card').click();
    await win.waitForTimeout(200);
    await win.locator('[data-testid^="website-card-"]').first().getByTitle('Close Card').click();
    await win.waitForTimeout(200);
    expect(await win.locator('[data-testid^="website-card-"]').count()).toBe(0);

    expect(consoleErrors).toEqual([]);
    await app.close();
  } finally {
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 250 });
    } catch {
      // ignore temp lock
    }
  }
});
