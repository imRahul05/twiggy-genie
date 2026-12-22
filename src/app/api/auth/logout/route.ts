import { cookies } from 'next/headers';
import { revokeToken } from '@/lib/users';
import { json, SESSION_COOKIE } from '@/lib/http';
export const runtime = 'nodejs';
export async function POST() {
  const c = (await cookies()).get(SESSION_COOKIE)?.value;
  if (c) await revokeToken(c);
  return json({ ok: true }, 200, { 'set-cookie': `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0` });
}
