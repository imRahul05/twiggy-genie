import { issueToken, login } from '@/lib/users';
import { clientIp, errorResponse, json, rateLimitShared, readJson, sessionCookie } from '@/lib/http';
export const runtime = 'nodejs';
export async function POST(req: Request) {
  try {
    const b = await readJson(req);
    const email = String(b.email ?? '').trim().toLowerCase();
    // Per person and place, so nobody can lock someone else out, and per account across all places.
    await rateLimitShared(`login:${clientIp(req)}:${email}`, 10, 600);
    await rateLimitShared(`login:${email}`, 100, 600);
    const user = await login(email, String(b.password ?? ''));
    const token = await issueToken(user.id, 'session', 'web', 30);
    return json({ user }, 200, { 'set-cookie': sessionCookie(token) });
  } catch (e) { return errorResponse(e); }
}
