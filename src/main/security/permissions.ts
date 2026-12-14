import type { Session } from 'electron';
import type { WorkspaceRepository } from '@main/db';
import { getOriginSafe } from './navigation-guard';

const AUTO_DENY_PERMISSIONS = new Set(['midiSysex', 'openExternal', 'pointerLock']);

export function configureSessionPermissions(
  sess: Session,
  repo: WorkspaceRepository,
  onPermissionPrompt?: (origin: string, permission: string) => void
): void {
  sess.setPermissionCheckHandler((_webContents, permission, requestingOrigin) => {
    if (AUTO_DENY_PERMISSIONS.has(permission)) return false;
    const origin = getOriginSafe(requestingOrigin);
    const rules = repo.listPermissionRules();
    const match = rules.find((r) => r.origin === origin && r.permission === permission);
    if (match) return match.decision === 'allow';
    return false;
  });

  sess.setPermissionRequestHandler((webContents, permission, callback) => {
    if (AUTO_DENY_PERMISSIONS.has(permission)) {
      callback(false);
      return;
    }

    const origin = getOriginSafe(webContents.getURL());
    const rules = repo.listPermissionRules();
    const match = rules.find((r) => r.origin === origin && r.permission === permission);
    if (match) {
      callback(match.decision === 'allow');
      return;
    }

    // Default deny privacy-sensitive permissions until user allows in Privacy Dashboard
    if (
      ['media', 'geolocation', 'notifications', 'clipboard-read', 'display-capture'].includes(
        permission
      )
    ) {
      onPermissionPrompt?.(origin, permission);
      callback(false);
      return;
    }

    callback(true);
  });
}
