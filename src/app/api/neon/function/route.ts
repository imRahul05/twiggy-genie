import { errorResponse, json, requireAuth } from '@/lib/http';
import { invokeHelloFunction } from '@/lib/neon/functions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    await requireAuth(req);
    const result = await invokeHelloFunction();
    return json({ ok: result.status >= 200 && result.status < 300, ...result });
  } catch (e) {
    return errorResponse(e);
  }
}
