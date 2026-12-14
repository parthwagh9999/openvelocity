import crypto from 'node:crypto';
import type { AutomationLogEntry, AutomationWorkflow } from '@shared/types';
import type { SpatialViewManager } from '@main/browser/SpatialViewManager';
import type { WorkspaceRepository } from '@main/db';
import { isSafeNavigationUrl } from '@main/security/navigation-guard';

export async function executeWorkflow(params: {
  workflow: AutomationWorkflow;
  approved: boolean;
  repo: WorkspaceRepository;
  viewManager: SpatialViewManager;
  onLog: (entry: AutomationLogEntry) => void;
}): Promise<{ status: 'completed' | 'waiting_approval' | 'failed'; logs: AutomationLogEntry[] }> {
  const { workflow, approved, repo, viewManager, onLog } = params;
  const logs: AutomationLogEntry[] = [];

  const log = (status: AutomationLogEntry['status'], message: string) => {
    const entry: AutomationLogEntry = {
      id: crypto.randomUUID(),
      workflowId: workflow.id,
      status,
      message,
      timestamp: Date.now()
    };
    logs.push(entry);
    onLog(entry);
  };

  let targetCardId = repo
    .listObjects(workflow.workspaceId)
    .find((o) => o.type === 'website')?.id;

  try {
    for (const node of workflow.nodes) {
      if (node.type === 'approval' && !approved) {
        log('waiting_approval', `Paused at approval checkpoint: "${node.label}"`);
        return { status: 'waiting_approval', logs };
      }

      if (node.type === 'navigate') {
        const url = String(node.config.url ?? '').trim();
        if (!url || !isSafeNavigationUrl(url)) {
          throw new Error(`Unsafe or missing URL in node "${node.label}"`);
        }
        if (!targetCardId) {
          const created = repo.createObject({
            workspaceId: workflow.workspaceId,
            type: 'website',
            title: node.label,
            url,
            x: 120,
            y: 120,
            width: 720,
            height: 520
          });
          targetCardId = created.id;
        } else {
          await viewManager.navigateCard(targetCardId, url);
        }
        log('success', `Navigated card to ${url}`);
      } else if (node.type === 'wait') {
        const ms = Math.min(10_000, Math.max(200, Number(node.config.ms ?? 1000)));
        await new Promise((r) => setTimeout(r, ms));
        log('info', `Waited ${ms}ms`);
      } else if (node.type === 'search_input') {
        if (!targetCardId) throw new Error('No target website card available for search_input');
        const sel = String(node.config.selector ?? 'input[type="search"], input[name="q"]');
        const query = String(node.config.query ?? '');
        await viewManager.runCardScript(
          targetCardId,
          `(() => {
            const el = document.querySelector(${JSON.stringify(sel)});
            if (!el) return false;
            el.focus();
            el.value = ${JSON.stringify(query)};
            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.form?.submit?.();
            return true;
          })()`
        );
        log('success', `Entered query into ${sel}`);
      } else if (node.type === 'click') {
        if (!targetCardId) throw new Error('No target website card available for click');
        const selector = node.config.selector ? String(node.config.selector) : undefined;
        const textMatch = node.config.textMatch ? String(node.config.textMatch) : undefined;
        const res = await viewManager.clickInCard(targetCardId, { selector, textMatch });
        if (!res.clicked) {
          throw new Error(`Click target not found: ${res.label}`);
        }
        await new Promise((r) => setTimeout(r, Number(node.config.delayMs ?? 1500)));
        log('success', `Clicked "${res.label}" -> ${res.url}`);
      } else if (node.type === 'extract') {
        if (!targetCardId) throw new Error('No target website card available for extraction');
        const sel = String(node.config.selector ?? 'table, article');
        const extracted = await viewManager.extractBySelector(targetCardId, sel, []);
        repo.saveExtractionProject({
          workspaceId: workflow.workspaceId,
          name: `${workflow.name} — ${node.label}`,
          sourceUrl: extracted.sourceUrl,
          adapterId: 'workflow',
          columns: extracted.columns,
          records: extracted.records
        });
        log('success', `Extracted ${extracted.records.length} records using selector "${sel}"`);
      } else if (node.type === 'paginate') {
        if (!targetCardId) continue;
        const nextSel = String(node.config.nextSelector ?? 'a[rel="next"], .next a');
        const clicked = await viewManager.runCardScript(
          targetCardId,
          `(() => { const el = document.querySelector(${JSON.stringify(nextSel)}); if (el) { el.click(); return true; } return false; })()`
        );
        log(clicked ? 'success' : 'warning', clicked ? 'Navigated to next page' : 'Next page button not found');
      } else if (node.type === 'report') {
        const projects = repo.listExtractionProjects(workflow.workspaceId);
        const latest = projects[0];
        repo.createObject({
          workspaceId: workflow.workspaceId,
          type: 'summary',
          title: `Report: ${workflow.name}`,
          url: null,
          x: 200,
          y: 200,
          width: 440,
          height: 320,
          data: {
            content: latest
              ? `Workflow "${workflow.name}" captured ${latest.records.length} records from ${latest.sourceUrl}.`
              : `Workflow "${workflow.name}" completed.`
          }
        });
        log('success', 'Generated workspace summary card');
      }
    }
    log('success', `Workflow "${workflow.name}" finished.`);
    return { status: 'completed', logs };
  } catch (err) {
    log('error', err instanceof Error ? err.message : String(err));
    return { status: 'failed', logs };
  }
}
