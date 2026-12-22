import { loadSession, resetSession } from '@/lib/genie/engine';
import { pickProvider } from '@/lib/genie/llm';
import { viewCart, listOrders } from '@/lib/commerce';
import { errorResponse, json, requireAuth } from '@/lib/http';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(req: Request) {
  try {
    const u = await requireAuth(req);
    const s = await loadSession(u.id);
    const p = pickProvider();
    const orders = await listOrders(u, 1);
    return json({
      messages: s.messages.slice(-30), pending: s.state.pending ?? null, cart: await viewCart(u),
      active_order: orders[0] && !['DELIVERED', 'CANCELLED'].includes(orders[0].status) ? orders[0] : null,
      provider: { name: p.name, model: p.model }, llm_available: p.name !== 'rules',
      user: { name: u.name, city: u.city, diet: u.diet, allergens: u.allergens, budget: u.budget, address: u.address },
    });
  } catch (e) { return errorResponse(e); }
}
export async function DELETE(req: Request) {
  try { const u = await requireAuth(req); await resetSession(u.id); return json({ ok: true }); } catch (e) { return errorResponse(e); }
}
