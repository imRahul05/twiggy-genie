import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_COOKIE } from './http';
import { userFromToken } from './users';
export async function pageUser() {
  const c = (await cookies()).get(SESSION_COOKIE)?.value;
  return c ? userFromToken(c, ['session']) : null;
}
export async function requirePageUser() {
  const u = await pageUser();
  if (!u) redirect('/login');
  return u;
}
