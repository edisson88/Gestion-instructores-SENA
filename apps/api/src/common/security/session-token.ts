import { createHash, randomBytes } from 'node:crypto';

/** Token de sesión opaco de 256 bits (base64url). */
export function generateSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

/** Solo el hash SHA-256 del token se guarda en la base de datos. */
export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}
