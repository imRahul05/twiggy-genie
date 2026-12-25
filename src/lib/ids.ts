import { randomBytes, createHash, scryptSync, timingSafeEqual } from 'node:crypto';
export const rid = (prefix: string, bytes = 12) => `${prefix}_${randomBytes(bytes).toString('base64url')}`;
export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
export function hashPassword(pw: string) {
  const salt = randomBytes(16).toString('base64url');
  const h = scryptSync(pw, salt, 32, { N: 16384, r: 8, p: 1 }).toString('base64url');
  return `scrypt$${salt}$${h}`;
}
export function verifyPassword(pw: string, stored: string | null | undefined) {
  // Unknown accounts take as long as known ones, so the answer time doesn't reveal who has an account.
  if (!stored) { scryptSync(pw, 'no-such-user', 32, { N: 16384, r: 8, p: 1 }); return false; }
  const [kind, salt, h] = stored.split('$');
  if (kind !== 'scrypt' || !salt || !h) return false;
  const got = scryptSync(pw, salt, 32, { N: 16384, r: 8, p: 1 });
  const want = Buffer.from(h, 'base64url');
  return got.length === want.length && timingSafeEqual(got, want);
}
export function orderCode(id: string) {
  return 'TG-' + parseInt(sha256(id).slice(0, 8), 16).toString().slice(-6).padStart(6, '0');
}
