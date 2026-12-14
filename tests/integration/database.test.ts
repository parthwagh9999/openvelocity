import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createDatabase, WorkspaceRepository } from '@main/db';

const tempDirs: string[] = [];

function makeTempDbPath(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ov-db-test-'));
  tempDirs.push(dir);
  return path.join(dir, 'test.db');
}

afterEach(() => {
  while (tempDirs.length) {
    const d = tempDirs.pop()!;
    fs.rmSync(d, { recursive: true, force: true });
  }
});

describe('SQLite Database & Workspace Persistence', () => {
  it('seeds initial workspace and persists modifications across reopen', () => {
    const dbPath = makeTempDbPath();
    const h1 = createDatabase(dbPath);
    const repo1 = new WorkspaceRepository(h1);
    const seeded = repo1.seedInitialDataIfEmpty();
    expect(seeded.name).toBe('Welcome Spatial Workspace');

    const ws2 = repo1.createWorkspace({ name: 'Research Lab' });
    const card = repo1.createObject({
      workspaceId: ws2.id,
      type: 'website',
      title: 'Example',
      url: 'https://example.com',
      x: 320,
      y: 240,
      width: 640,
      height: 480
    });
    repo1.setPreferences({ theme: 'aesthetic' });
    h1.close();

    // Reopen fresh handle and confirm persistence
    const h2 = createDatabase(dbPath);
    const repo2 = new WorkspaceRepository(h2);
    expect(repo2.getPreferences().theme).toBe('aesthetic');
    const loadedObjects = repo2.listObjects(ws2.id);
    expect(loadedObjects.some((o) => o.id === card.id && o.x === 320)).toBe(true);

    // Export & Import bundle (including NEXORA backup compatibility)
    const exported = repo2.exportWorkspaceBundle(ws2.id);
    const imported = repo2.importWorkspaceBundle(exported);
    expect(repo2.listObjects(imported.id)).toHaveLength(1);

    const nexoraImported = repo2.importWorkspaceBundle({
      name: 'Legacy Nexora',
      cards: [{ id: 'x1', title: 'MDN', url: 'https://developer.mozilla.org', x: 10, y: 20 }]
    });
    expect(repo2.listObjects(nexoraImported.id)[0].title).toBe('MDN');

    const backupPath = path.join(path.dirname(dbPath), 'backup.db');
    repo2.backupDatabase(backupPath);
    expect(fs.existsSync(backupPath)).toBe(true);
    h2.close();
  });

  it('archives deleted cards + connections and restores them individually or all at once across restart', () => {
    const dbPath = makeTempDbPath();
    const h1 = createDatabase(dbPath);
    const repo1 = new WorkspaceRepository(h1);
    repo1.seedInitialDataIfEmpty();

    const ws = repo1.createWorkspace({ name: 'Recovery Test WS', icon: 'compass', color: '#3b82f6' });
    const c1 = repo1.createObject({
      workspaceId: ws.id,
      type: 'website',
      title: 'Card One',
      url: 'https://example.com/1',
      x: 100,
      y: 120,
      width: 600,
      height: 500
    });
    const c2 = repo1.createObject({
      workspaceId: ws.id,
      type: 'website',
      title: 'Card Two',
      url: 'https://example.com/2',
      x: 800,
      y: 120,
      width: 600,
      height: 500
    });
    repo1.createConnection({
      workspaceId: ws.id,
      sourceId: c1.id,
      targetId: c2.id,
      style: 'curved',
      arrowMode: 'forward',
      label: 'Opened Link',
      notes: '',
      color: '#3b82f6'
    });

    repo1.setPreferences({ lastActiveWorkspaceId: ws.id, lastViewMode: 'canvas', cleanExit: false });

    // Close both cards and verify they are stored in persistent closed-window history
    repo1.deleteObject(c2.id);
    repo1.deleteObject(c1.id);
    expect(repo1.listObjects(ws.id)).toHaveLength(0);
    expect(repo1.listClosedWindows(ws.id)).toHaveLength(2);
    h1.close();

    // Simulate full browser restart
    const h2 = createDatabase(dbPath);
    const repo2 = new WorkspaceRepository(h2);
    expect(repo2.getPreferences().lastActiveWorkspaceId).toBe(ws.id);
    expect(repo2.getPreferences().cleanExit).toBe(false);
    expect(repo2.listClosedWindows(ws.id)).toHaveLength(2);

    // Reopen last closed window (c1)
    const reopened = repo2.reopenLastClosedWindow(ws.id);
    expect(reopened?.card.id).toBe(c1.id);
    expect(repo2.listObjects(ws.id)).toHaveLength(1);
    expect(repo2.listClosedWindows(ws.id)).toHaveLength(1);

    // Restore remaining closed window (c2) and verify its arrow connection to c1 returns
    const restoredAll = repo2.restoreAllClosedWindows(ws.id);
    expect(restoredAll).toHaveLength(1);
    expect(repo2.listObjects(ws.id)).toHaveLength(2);
    expect(repo2.listClosedWindows(ws.id)).toHaveLength(0);
    expect(repo2.listConnections(ws.id)).toHaveLength(1);
    h2.close();
  });
});
