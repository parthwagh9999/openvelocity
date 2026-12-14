import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { _electron as electron, expect, test } from '@playwright/test';

test('supports comprehensive keyboard shortcuts across canvas, views, navigation, and help overlay', async () => {
  const appPath = path.resolve(__dirname, '../..');
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ov-e2e-shortcuts-'));

  try {
    const electronApp = await electron.launch({
      args: [appPath, `--user-data-dir=${userDataDir}`]
    });
    const win = await electronApp.firstWindow();
    await win.waitForLoadState('domcontentloaded');

    const skipBtn = win.getByRole('button', { name: /Skip|Explore Sample Workspace/i }).first();
    await skipBtn.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
    if (await skipBtn.isVisible().catch(() => false)) {
      await skipBtn.click();
    }

    // 1. Toggle Keyboard Shortcuts modal via `?` and dismiss via Escape
    await win.keyboard.press('Shift+Slash');
    await expect(win.getByTestId('shortcuts-modal')).toBeVisible();
    await expect(win.getByText('Focus Address Bar')).toBeVisible();
    await win.keyboard.press('Escape');
    await expect(win.getByTestId('shortcuts-modal')).toBeHidden();

    // 2. Focus Omnibox with Ctrl+L
    await win.keyboard.press('Control+l');
    const isOmniboxFocused = await win.evaluate(
      () => document.activeElement?.getAttribute('data-testid') === 'omnibox-input'
    );
    expect(isOmniboxFocused).toBe(true);
    await win.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

    // 3. Create sticky note (`N`) and group (`G`), then close selected (`Control+w`) and reopen (`Control+Shift+T`)
    const initialCardCount = await win.locator('[data-testid^="website-card-"]').count();
    await win.keyboard.press('n');
    await expect(win.getByText('Quick Note').first()).toBeVisible({ timeout: 5000 });
    await win.keyboard.press('g');
    await expect(win.getByText('New Group').first()).toBeVisible({ timeout: 5000 });

    // Select a website card via Ctrl+Tab, close with Ctrl+W, reopen with Ctrl+Shift+T
    if (initialCardCount > 0) {
      await win.keyboard.press('Control+Tab');
      await win.keyboard.press('Control+w');
      await expect(win.locator('[data-testid^="website-card-"]')).toHaveCount(initialCardCount - 1);
      await win.keyboard.press('Control+Shift+T');
      await expect(win.locator('[data-testid^="website-card-"]')).toHaveCount(initialCardCount);
    }

    // 3b. Verify Copy & Paste in Omnibox AND Canvas card Copy/Paste + URL clipboard paste
    await win.keyboard.press('Control+l');
    await win.keyboard.type('https://example.org/copied-test');
    await win.keyboard.press('Control+a');
    await win.keyboard.press('Control+c');
    await win.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    const pastedCardBefore = await win.locator('[data-testid^="website-card-"]').count();
    await win.keyboard.press('Control+v');
    await expect(win.locator('[data-testid^="website-card-"]')).toHaveCount(pastedCardBefore + 1);

    // Select a card via Ctrl+Tab, copy it with Ctrl+C, paste duplicate with Ctrl+V
    await win.keyboard.press('Control+Tab');
    await win.keyboard.press('Control+c');
    await win.keyboard.press('Control+v');
    await expect(win.locator('[data-testid^="website-card-"]')).toHaveCount(pastedCardBefore + 2);

    // 4. Zoom In (`Control+=`), Reset (`Control+0`), and toggle Canvas <-> Tabs (`Control+Shift+M`)
    await win.keyboard.press('Control+Equal');
    await expect(win.getByTestId('reset-zoom-btn')).not.toHaveText('100%');
    await win.keyboard.press('Control+0');
    await expect(win.getByTestId('reset-zoom-btn')).toHaveText('100%');

    await win.keyboard.press('Control+Shift+m');
    await expect(win.getByTitle('New Standard Tab')).toBeVisible();
    await win.keyboard.press('Control+Shift+m');
    await expect(win.getByTestId('canvas-add-website-btn')).toBeVisible();

    // 4b. Verify Left Floating Card Dock, Focus Zoom toggle, Zen mode (`Ctrl+Shift+F`), and 2-column Spotlight Palette (`Ctrl+K`)
    await expect(win.getByTestId('canvas-card-dock')).toBeVisible();
    await win.keyboard.press('Control+Shift+f');
    await win.keyboard.press('Control+Shift+f');
    await win.keyboard.press('Control+k');
    await expect(win.getByText('Press Enter to open')).toBeVisible();
    await win.keyboard.press('Escape');

    // 5. Switch panels via shortcuts (`Control+h` -> History, `Control+,` -> Settings, `Control+/` -> Shortcuts modal)
    await win.keyboard.press('Control+h');
    await expect(win.getByText('Browsing History').first()).toBeVisible();
    await win.keyboard.press('Control+Comma');
    await expect(win.getByText('Settings & Privacy Dashboard').first()).toBeVisible();
    await win.keyboard.press('Control+Slash');
    await expect(win.getByTestId('shortcuts-modal')).toBeVisible();
    await win.keyboard.press('Escape');

    await electronApp.close();
  } finally {
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 250 });
    } catch {
      // Ignore transient lock
    }
  }
});
