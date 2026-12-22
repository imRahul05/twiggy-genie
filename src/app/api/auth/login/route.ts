import { issueToken, login } from '@/lib/users';
import { clientIp, errorResponse, json, rateLimit, readJson, sessionCookie } from '@/lib/http';
export const runtime = 'nodejs';
export async function POST(req: Request) {
  try {
    rateLimit('login:' + clientIp(req), 20, 60_000);
    const b = await readJson(req);
    const user = await login(String(b.email ?? ''), String(b.password ?? ''));
    const token = await issueToken(user.id, 'session', 'web', 30);
    return json({ user }, 200, { 'set-cookie': sessionCookie(token) });
  } catch (e) { return errorResponse(e); }
}
