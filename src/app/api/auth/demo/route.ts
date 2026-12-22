import { randomBytes } from 'node:crypto';
import { createUser, issueToken } from '@/lib/users';
import { errorResponse, json, sessionCookie } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Instant 1-click demo account for trying Twiggy Genie without typing credentials. */
export async function POST() {
  try {
    const id = randomBytes(4).toString('hex');
    const user = await createUser(`demo+${id}@twiggy.demo`, null, {
      name: 'Demo Guest',
      city: 'Bengaluru',
      address: '100 Feet Road, Indiranagar, Bengaluru',
      diet: 'veg',
      allergens: ['peanut'],
      budget: 500,
    });
    const token = await issueToken(user.id, 'session', 'demo', 7);
    return json({ ok: true, user }, 201, { 'set-cookie': sessionCookie(token) });
  } catch (e) {
    return errorResponse(e);
  }
}
