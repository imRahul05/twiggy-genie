import { loadBoot } from '@/lib/genie/boot';
import { resetSession } from '@/lib/genie/engine';
import { pickProvider } from '@/lib/genie/llm';
import { errorResponse, json, requireAuth } from '@/lib/http';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(req: Request) {
  try {
    const u = await requireAuth(req);
    const p = pickProvider();
    return json({ ...(await loadBoot(u)), provider: { name: p.name, model: p.model }, llm_available: p.name !== 'rules' });
  } catch (e) { return errorResponse(e); }
}
export async function DELETE(req: Request) {
  try { const u = await requireAuth(req); await resetSession(u.id); return json({ ok: true }); } catch (e) { return errorResponse(e); }
}
