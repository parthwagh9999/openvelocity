const ALLOWED_PROTOCOLS = new Set(['http:', 'https:', 'openvelocity:']);
const BLOCKED_EXTERNAL_PROTOCOLS = new Set(['javascript:', 'vbscript:', 'data:', 'file:']);

export function isSafeNavigationUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return ALLOWED_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

export function isSafeExternalProtocol(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (BLOCKED_EXTERNAL_PROTOCOLS.has(parsed.protocol)) return false;
    return ['mailto:', 'tel:'].includes(parsed.protocol);
  } catch {
    return false;
  }
}

export function getOriginSafe(rawUrl: string): string {
  try {
    return new URL(rawUrl).origin;
  } catch {
    return 'unknown';
  }
}
