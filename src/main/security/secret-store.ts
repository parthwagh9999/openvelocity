import { safeStorage } from 'electron';

export function encryptSecret(plainText: string): string {
  if (!plainText) return '';
  if (safeStorage.isEncryptionAvailable()) {
    const encrypted = safeStorage.encryptString(plainText);
    return `safe:${encrypted.toString('base64')}`;
  }
  throw new Error('OS credential encryption (safeStorage) is unavailable on this host.');
}

export function decryptSecret(cipherText: string | null | undefined): string {
  if (!cipherText) return '';
  if (cipherText.startsWith('safe:')) {
    if (!safeStorage.isEncryptionAvailable()) {
      throw new Error('OS credential decryption (safeStorage) is unavailable on this host.');
    }
    const buf = Buffer.from(cipherText.slice(5), 'base64');
    return safeStorage.decryptString(buf);
  }
  return '';
}
