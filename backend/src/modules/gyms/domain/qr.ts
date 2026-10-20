import { randomBytes } from 'node:crypto';

export function newQrToken(): string {
  return randomBytes(24).toString('base64url');
}
