import { runTurn } from '@/lib/genie/engine';
import { errorResponse, rateLimit, readJson, requireAuth } from '@/lib/http';
import { AppError } from '@/lib/users';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** POST {message, dish_id?, provider?} -> NDJSON stream of Genie events (text deltas, tool calls, cart, preview, order, OpenUI cards, done). */
export async function POST(req: Request) {
  try {
    const user = await requireAuth(req);
    rateLimit('genie:' + user.id, 40, 60_000);
    const b = await readJson(req);
    const message = String(b.message ?? '').trim();
    if (!message) throw new AppError('EMPTY', 'Say something first.');
    const dishId = typeof b.dish_id === 'string' ? b.dish_id.slice(0, 40) : undefined;
    const enc = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (e: unknown) => { try { controller.enqueue(enc.encode(JSON.stringify(e) + '\n')); } catch {} };
        try { await runTurn(user, message, send, { provider: b.provider, dishId }); }
        catch (e) { console.error(e); send({ t: 'error', message: 'Genie hit an error. Please try again.' }); }
        finally { controller.close(); }
      },
    });
    return new Response(stream, { headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' } });
  } catch (e) { return errorResponse(e); }
}
