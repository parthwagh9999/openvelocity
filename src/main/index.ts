import path from 'node:path';
import { app, BrowserWindow, Menu, protocol, session } from 'electron';
import { createDatabase, WorkspaceRepository, type DatabaseHandle } from './db';
import { SpatialViewManager } from './browser/SpatialViewManager';
import { renderInternalPageHtml } from './browser/internal-pages';
import { registerIpcHandlers } from './ipc/register-ipc';

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'openvelocity',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true
    }
  }
]);

let dbHandle: DatabaseHandle | null = null;
let viewManager: SpatialViewManager | null = null;
let sessionRepo: WorkspaceRepository | null = null;
let previousSessionUnclean = false;

function createMainWindow(repo: WorkspaceRepository): BrowserWindow {
  const isMac = process.platform === 'darwin';
  const win = new BrowserWindow({
    width: 1460,
    height: 920,
    minWidth: 1024,
    minHeight: 680,
    frame: isMac,
    titleBarStyle: isMac ? 'hiddenInset' : 'hidden',
    backgroundColor: '#141619',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '../preload/shell-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      zoomMode: 'isolated'
    }
  });
  win.webContents.setZoomMode('isolated');

  // Strict CSP for the trusted Application Shell renderer
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    if (details.webContentsId === win.webContents.id) {
      callback({
        responseHeaders: {
          ...details.responseHeaders,
          'Content-Security-Policy': [
            "default-src 'self' 'unsafe-inline' data: blob:; script-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https: http:; connect-src 'self' http://127.0.0.1:* http://localhost:* ws://localhost:*;"
          ]
        }
      });
      return;
    }
    callback({ responseHeaders: details.responseHeaders });
  });

  const webPreloadPath = path.join(__dirname, '../preload/web-preload.js');
  viewManager = new SpatialViewManager(win, repo, webPreloadPath);
  registerIpcHandlers(win, repo, viewManager, previousSessionUnclean);

  win.once('ready-to-show', () => {
    win.show();
  });
  if (!isMac) {
    win.setMenuBarVisibility(false);
  }

  win.on('closed', () => {
    viewManager?.destroyAll();
    viewManager = null;
  });

  if (process.env.ELECTRON_RENDERER_URL) {
    void win.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    void win.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  return win;
}

app.whenReady().then(() => {
  if (process.platform === 'darwin') {
    const editMenu = Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }]);
    Menu.setApplicationMenu(editMenu);
  } else {
    Menu.setApplicationMenu(null);
  }

  protocol.handle('openvelocity', (request) => {
    const html = renderInternalPageHtml(request.url);
    return new Response(html, {
      headers: { 'content-type': 'text/html; charset=utf-8' }
    });
  });

  const dbPath = path.join(app.getPath('userData'), 'openvelocity.db');
  const migrationsFolder = app.isPackaged
    ? path.join(process.resourcesPath, 'drizzle')
    : path.join(__dirname, '../../drizzle');

  dbHandle = createDatabase(dbPath, migrationsFolder);
  const repo = new WorkspaceRepository(dbHandle);
  sessionRepo = repo;
  repo.seedInitialDataIfEmpty();

  const bootPrefs = repo.getPreferences();
  previousSessionUnclean = !bootPrefs.cleanExit;
  repo.setPreferences({ cleanExit: false });

  createMainWindow(repo);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0 && dbHandle) {
      createMainWindow(new WorkspaceRepository(dbHandle));
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  viewManager?.destroyAll();
  viewManager = null;
});

app.on('will-quit', () => {
  try {
    sessionRepo?.setPreferences({ cleanExit: true });
  } catch {
    // ignore if DB already closed
  }
  dbHandle?.close();
  dbHandle = null;
});
