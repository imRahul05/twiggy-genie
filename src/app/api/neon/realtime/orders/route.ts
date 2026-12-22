import { errorResponse, json, requireAuth } from '@/lib/http';
import { getRealtime, userOrdersLiveQuery } from '@/lib/neon/realtime';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const user = await requireAuth(req);
    const realtime = getRealtime();
    const query = userOrdersLiveQuery(user.id);
    const sealed = await realtime.seal({ query });
    const verify = new URL(req.url).searchParams.get('verify') === '1';

    if (!verify) {
      return json({ ok: true, url: process.env.NEON_REALTIME_URL, sealed });
    }

    const sub = await realtime.subscribe(query);
    try {
      const snapshot = await new Promise<unknown>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Realtime snapshot timeout')), 10_000);
        const snap = sub.getSnapshot();
        if (snap && snap.status === 'live') {
          clearTimeout(timer);
          resolve(snap);
          return;
        }
        const offChange = sub.onChange(() => {
          const next = sub.getSnapshot();
          if (next && next.status === 'live') {
            clearTimeout(timer);
            offChange();
            offState();
            resolve(next);
          }
        });
        const offState = sub.onStateChange((state) => {
          if (state.status === 'live') {
            clearTimeout(timer);
            offChange();
            offState();
            resolve(sub.getSnapshot());
          } else if (state.status === 'error') {
            clearTimeout(timer);
            offChange();
            offState();
            reject(new Error(state.error?.message || 'Realtime subscription error'));
          }
        });
      });
      return json({ ok: true, url: process.env.NEON_REALTIME_URL, sealed, live_snapshot: snapshot });
    } finally {
      sub.unsubscribe?.();
      realtime.close();
    }
  } catch (e) {
    return errorResponse(e);
  }
}
