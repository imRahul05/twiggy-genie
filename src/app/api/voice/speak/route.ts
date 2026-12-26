import { z } from 'zod';
import { errorResponse, rateLimitShared, readJson, requireAuth } from '@/lib/http';
import { AppError } from '@/lib/users';

export const runtime = 'nodejs';
const body = z.object({ text: z.string().trim().min(1).max(500) });

/** One English sentence as speech. The browser asks for a sentence at a time, so the first words start sooner. */
export async function POST(req: Request) {
  try {
    const key = process.env.DEEPGRAM_API_KEY;
    if (!key) throw new AppError('NO_VOICE', 'Spoken answers are not set up.', 503);
    const user = await requireAuth();
    const b = body.safeParse(await readJson(req, 4000));
    if (!b.success) throw new AppError('BAD_TEXT', 'Send 1 to 500 characters of text.');
    await rateLimitShared(`speak:${user.id}`, 400, 3600);
    const q = new URLSearchParams({ model: process.env.DEEPGRAM_VOICE || 'aura-2-thalia-en', encoding: 'linear16', sample_rate: '24000', container: 'none', mip_opt_out: 'true' });
    const r = await fetch(`https://api.deepgram.com/v1/speak?${q}`, {
      method: 'POST', signal: AbortSignal.any([req.signal, AbortSignal.timeout(10_000)]),
      headers: { authorization: `Token ${key}`, 'content-type': 'application/json' }, body: JSON.stringify({ text: b.data.text }),
    });
    if (!r.ok || !r.body) { console.error('voice: speak', r.status); throw new AppError('VOICE_DOWN', 'The voice service did not answer.', 502); }
    return new Response(r.body, { headers: { 'content-type': 'audio/l16; rate=24000; channels=1', 'cache-control': 'no-store', 'x-accel-buffering': 'no' } });
  } catch (e) { return errorResponse(e); }
}
