import { upgradeWebSocket } from '@vercel/functions';
import { catalogue } from '@/lib/commerce';
import { errorResponse, rateLimitShared, requireAuth } from '@/lib/http';
import { AppError } from '@/lib/users';
import { joinDeepgram, listenUrl } from '@/lib/voice/listen';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/** A live microphone line for voice chat. Only for a signed-in person on our own pages. */
export async function GET(req: Request) {
  try {
    const key = process.env.DEEPGRAM_API_KEY;
    if (!key) throw new AppError('NO_VOICE', 'Live listening is not set up.', 503);
    if (req.headers.get('upgrade')?.toLowerCase() !== 'websocket') throw new AppError('NOT_A_SOCKET', 'Open this address as a WebSocket.', 426);
    // Browsers don't apply the same-origin rule to sockets, so check it here.
    const origin = req.headers.get('origin');
    if (!origin || new URL(origin).host !== req.headers.get('host')) throw new AppError('BAD_ORIGIN', 'Not allowed from this site.', 403);
    const user = await requireAuth();
    await rateLimitShared(`listen:${user.id}`, 60, 3600);
    const cat = await catalogue();
    const dishes = [...new Set([...cat.dishes.values()].map((d) => d.name.replace(/\s*\(.*\)$/, '')))];
    const lang = new URL(req.url).searchParams.get('lang') === 'hi-IN' ? 'hi-IN' : 'en-IN';
    return await upgradeWebSocket((ws) => joinDeepgram(ws as any, listenUrl(lang, dishes), key), { maxPayload: 16_384 });
  } catch (e) { return errorResponse(e); }
}
