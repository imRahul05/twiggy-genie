import { createUser, issueToken } from '@/lib/users';
import { clientIp, errorResponse, json, rateLimitShared, readJson, sessionCookie } from '@/lib/http';
export const runtime = 'nodejs';
export async function POST(req: Request) {
  try {
    await rateLimitShared('signup:' + clientIp(req), 20, 3600);
    const b = await readJson(req);
    const user = await createUser(String(b.email ?? ''), String(b.password ?? ''), { name: b.name, city: b.city, diet: b.diet, allergens: b.allergens ?? [], budget: b.budget ?? 500, address: b.address });
    const token = await issueToken(user.id, 'session', 'web', 30);
    return json({ user }, 201, { 'set-cookie': sessionCookie(token) });
  } catch (e) { return errorResponse(e); }
}
