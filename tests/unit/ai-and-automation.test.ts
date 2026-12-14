import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { invokeAIProvider } from '@main/ai/provider-registry';
import { executeWorkflow } from '@main/automation/runner';
import { createDatabase, WorkspaceRepository } from '@main/db';
import type { SpatialViewManager } from '@main/browser/SpatialViewManager';

vi.mock('@main/security/secret-store', () => ({
  encryptSecret: (v: string) => `mock:${v}`,
  decryptSecret: (v: string | null | undefined) => (v ? v.replace(/^mock:/, '') : '')
}));

const tempDirs: string[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  while (tempDirs.length) {
    fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe('AI Provider Registry & Workflow Automation Runner', () => {
  it('dispatches formatted requests to OpenAI, Anthropic, Gemini, and Ollama', async () => {
    const fetchMock = vi.fn(async (url: string | URL) => {
      const u = String(url);
      if (u.includes('/v1/messages')) {
        return new Response(JSON.stringify({ content: [{ text: 'anthropic-ok' }] }), { status: 200 });
      }
      if (u.includes('generateContent')) {
        return new Response(
          JSON.stringify({ candidates: [{ content: { parts: [{ text: 'gemini-ok' }] } }] }),
          { status: 200 }
        );
      }
      if (u.includes('/api/chat')) {
        return new Response(JSON.stringify({ message: { content: 'ollama-ok' } }), { status: 200 });
      }
      return new Response(
        JSON.stringify({ choices: [{ message: { content: 'openai-ok' } }] }),
        { status: 200 }
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    const base = { id: 'p1', name: 'P', isDefault: true, hasApiKey: true, encryptedApiKey: 'mock:sk-1' };

    expect(
      await invokeAIProvider({
        provider: { ...base, providerType: 'openai', baseUrl: 'https://api.openai.com', model: 'gpt-4o-mini' },
        systemPrompt: 'sys',
        userPrompt: 'hi'
      })
    ).toBe('openai-ok');

    expect(
      await invokeAIProvider({
        provider: { ...base, providerType: 'anthropic', baseUrl: 'https://api.anthropic.com', model: 'claude' },
        systemPrompt: 'sys',
        userPrompt: 'hi'
      })
    ).toBe('anthropic-ok');

    expect(
      await invokeAIProvider({
        provider: {
          ...base,
          providerType: 'gemini',
          baseUrl: 'https://generativelanguage.googleapis.com',
          model: 'gemini-2.5-flash'
        },
        systemPrompt: 'sys',
        userPrompt: 'hi'
      })
    ).toBe('gemini-ok');

    expect(
      await invokeAIProvider({
        provider: { ...base, providerType: 'ollama', baseUrl: 'http://127.0.0.1:11434', model: 'llama3.2' },
        systemPrompt: 'sys',
        userPrompt: 'hi'
      })
    ).toBe('ollama-ok');
  });

  it('pauses workflow at approval checkpoint and completes once approved', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ov-wf-test-'));
    tempDirs.push(dir);
    const handle = createDatabase(path.join(dir, 'wf.db'));
    const repo = new WorkspaceRepository(handle);
    const ws = repo.seedInitialDataIfEmpty();

    const mockViewManager = {
      navigateCard: vi.fn(async () => {}),
      clickInCard: vi.fn(async () => ({ clicked: true, label: 'Mobiles', url: 'https://www.amazon.in/mobiles' })),
      extractBySelector: vi.fn(async () => ({
        sourceUrl: 'https://example.com',
        columns: ['Name'],
        records: [{ Name: 'Item 1' }]
      }))
    } as unknown as SpatialViewManager;

    const wf = repo.saveWorkflow({
      workspaceId: ws.id,
      name: 'Test Flow',
      nodes: [
        { id: '1', type: 'navigate', label: 'Nav', config: { url: 'https://example.com' }, x: 0, y: 0 },
        { id: '1b', type: 'click', label: 'Click 1', config: { textMatch: 'Mobiles', delayMs: 50 }, x: 50, y: 0 },
        { id: '1c', type: 'click', label: 'Click 2', config: { textMatch: 'Smartphones', delayMs: 50 }, x: 75, y: 0 },
        { id: '2', type: 'approval', label: 'Approve', config: {}, x: 100, y: 0 },
        { id: '3', type: 'extract', label: 'Extract', config: { selector: 'table' }, x: 200, y: 0 },
        { id: '4', type: 'report', label: 'Report', config: {}, x: 300, y: 0 }
      ],
      edges: []
    });

    const paused = await executeWorkflow({
      workflow: wf,
      approved: false,
      repo,
      viewManager: mockViewManager,
      onLog: () => {}
    });
    expect(paused.status).toBe('waiting_approval');

    const done = await executeWorkflow({
      workflow: wf,
      approved: true,
      repo,
      viewManager: mockViewManager,
      onLog: () => {}
    });
    expect(done.status).toBe('completed');
    expect(repo.listExtractionProjects(ws.id)).toHaveLength(1);
    handle.close();
  });
});
