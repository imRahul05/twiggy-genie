import { cookies } from 'next/headers';
import { AppError, User, userFromToken } from './users';

export const SESSION_COOKIE = 'tg_session';
export function json(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
}
export function errorResponse(e: unknown) {
  if (e instanceof AppError) return json({ error: { code: e.code, message: e.message, ...(e.details ?? {}) } }, e.status);
  console.error(e);
  return json({ error: { code: 'INTERNAL', message: 'Something went wrong.' } }, 500);
}
export function bearer(req: Request) {
  const h = req.headers.get('authorization') ?? '';
  const m = /^Bearer\s+(.+)$/i.exec(h);
  return m?.[1]?.trim() ?? null;
}
/** Browser session cookie, or a bearer token (MCP or eval) for API clients. */
export async function currentUser(req?: Request): Promise<User | null> {
  if (req) {
    const b = bearer(req);
    if (b) return userFromToken(b, ['mcp', 'eval', 'session']);
  }
  const c = (await cookies()).get(SESSION_COOKIE)?.value;
  return c ? userFromToken(c, ['session']) : null;
}
export async function requireAuth(req?: Request): Promise<User> {
  const u = await currentUser(req);
  if (!u) throw new AppError('UNAUTHORIZED', 'Log in first, or send Authorization: Bearer <token>.', 401);
  return u;
}
export async function readJson(req: Request): Promise<any> {
  try { return await req.json(); } catch { throw new AppError('BAD_JSON', 'Send a JSON body.'); }
}
export function sessionCookie(token: string) {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 86400}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`;
}
/** Simple in-memory rate limit per key (best effort on serverless). */
const buckets = new Map<string, { n: number; t: number }>();
export function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || now - b.t > windowMs) { buckets.set(key, { n: 1, t: now }); return; }
  if (++b.n > max) throw new AppError('RATE_LIMITED', 'Too many requests. Try again in a minute.', 429);
}
export const clientIp = (req: Request) => req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
