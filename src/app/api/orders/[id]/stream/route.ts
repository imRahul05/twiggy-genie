import { trackOrder } from '@/lib/commerce';
import { errorResponse, requireAuth } from '@/lib/http';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/** G3: live order tracking over Server-Sent Events. Sends the order whenever its status changes; closes when delivered or cancelled. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth(req);
    const { id } = await ctx.params;
    await trackOrder(user, id); // 404s before the stream opens
    const enc = new TextEncoder();
    let timer: ReturnType<typeof setInterval> | undefined;
    const stream = new ReadableStream({
      start(controller) {
        let last = '';
        const started = Date.now();
        const tick = async () => {
          try {
            const o = await trackOrder(user, id);
            const key = `${o.status}:${o.minutes_left}`;
            if (key !== last) { last = key; controller.enqueue(enc.encode(`event: order\ndata: ${JSON.stringify(o)}\n\n`)); }
            else controller.enqueue(enc.encode(': keep-alive\n\n'));
            if (['DELIVERED', 'CANCELLED'].includes(o.status) || Date.now() - started > 280_000) { clearInterval(timer); controller.close(); }
          } catch { clearInterval(timer); try { controller.close(); } catch {} }
        };
        tick();
        timer = setInterval(tick, 2000);
        req.signal.addEventListener('abort', () => { clearInterval(timer); try { controller.close(); } catch {} });
      },
      cancel() { clearInterval(timer); },
    });
    return new Response(stream, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive', 'x-accel-buffering': 'no' } });
  } catch (e) { return errorResponse(e); }
}
