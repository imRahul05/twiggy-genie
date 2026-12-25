import { neonAuth } from '@/lib/auth/server';
import { json } from '@/lib/http';

type Handlers = ReturnType<NonNullable<ReturnType<typeof neonAuth>>['handler']>;
const run = <M extends keyof Handlers>(method: M) => (async (...args: Parameters<Handlers[M]>) => {
  const auth = neonAuth();
  if (!auth) return json({ error: { code: 'AUTH_NOT_SET_UP', message: "This way of signing in isn't set up here. Use a password or the demo account." } }, 503);
  return (auth.handler()[method] as (...a: Parameters<Handlers[M]>) => Promise<Response>)(...args);
});

export const GET = run('GET');
export const POST = run('POST');
export const PUT = run('PUT');
export const PATCH = run('PATCH');
export const DELETE = run('DELETE');
