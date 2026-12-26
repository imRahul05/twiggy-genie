import { randomBytes } from 'node:crypto';
import { getDb } from '@/lib/db';
import { createUser, issueToken } from '@/lib/users';
import { clientIp, errorResponse, json, rateLimitShared, sessionCookie } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Instant 1-click demo account for trying Twiggy Genie without typing credentials. */
export async function POST(req: Request) {
  try {
    await rateLimitShared('demo:' + clientIp(req), 60, 3600);
    const id = randomBytes(4).toString('hex');
    const user = await createUser(`demo+${id}@twiggy.demo`, null, {
      name: 'Demo Guest',
      city: 'Bengaluru',
      address: '100 Feet Road, Indiranagar, Bengaluru',
      diet: 'veg',
      allergens: ['peanut'],
      budget: 500,
    });
    await (await getDb()).query('update users set needs_location = true where id = $1', [user.id]);
    const token = await issueToken(user.id, 'session', 'demo', 7);
    return json({ ok: true, user }, 201, { 'set-cookie': sessionCookie(token) });
  } catch (e) {
    return errorResponse(e);
  }
}
