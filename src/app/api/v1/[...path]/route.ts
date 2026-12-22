import * as C from '@/lib/commerce';
import { AppError } from '@/lib/users';
import { errorResponse, json, readJson, requireAuth } from '@/lib/http';
export const runtime = 'nodejs';

// Twiggy Commerce API (REST). Same service functions and guardrails as the MCP tools.
//   GET    /api/v1/restaurants?query=&cuisine=&veg_only=&max_price=&min_rating=&max_eta_minutes=&min_spice=&max_spice=
//   GET    /api/v1/restaurants/:id/menu
//   GET    /api/v1/cart            POST /api/v1/cart/items {dish_id, quantity, set_quantity, replace_cart}      DELETE /api/v1/cart
//   POST   /api/v1/orders/preview  POST /api/v1/orders {confirmation_id, high_value_ack, over_budget_ack}
//   GET    /api/v1/orders          GET /api/v1/orders/:id        POST /api/v1/orders/:id/cancel
type Ctx = { params: Promise<{ path: string[] }> };
const num = (v: string | null) => (v === null || v === '' ? undefined : Number(v));

async function route(req: Request, ctx: Ctx) {
  const { path } = await ctx.params;
  const user = await requireAuth(req);
  const m = req.method;
  const p = path.join('/');
  const sp = new URL(req.url).searchParams;
  if (m === 'GET' && p === 'restaurants') {
    return C.searchRestaurants(user, {
      query: sp.get('query') ?? undefined, cuisine: sp.get('cuisine') ?? undefined, veg_only: sp.get('veg_only') === 'true',
      max_price: num(sp.get('max_price')), min_rating: num(sp.get('min_rating')), max_eta_minutes: num(sp.get('max_eta_minutes')),
      min_spice: num(sp.get('min_spice')), max_spice: num(sp.get('max_spice')), limit: num(sp.get('limit')), open_only: sp.get('open_only') !== 'false',
    });
  }
  if (m === 'GET' && path[0] === 'restaurants' && path[2] === 'menu' && path.length === 3) return C.getMenu(user, path[1], { include_unsafe: sp.get('include_unsafe') === 'true' });
  if (m === 'GET' && p === 'cart') return C.viewCart(user);
  if (m === 'DELETE' && p === 'cart') return C.clearCart(user);
  if (m === 'POST' && p === 'cart/items') return C.addToCart(user, await readJson(req));
  if (m === 'POST' && p === 'orders/preview') return C.previewOrder(user);
  if (m === 'POST' && p === 'orders') return C.placeOrder(user, await readJson(req));
  if (m === 'GET' && p === 'orders') return { orders: await C.listOrders(user) };
  if (m === 'GET' && path[0] === 'orders' && path.length === 2) return C.trackOrder(user, path[1]);
  if (m === 'POST' && path[0] === 'orders' && path[2] === 'cancel' && path.length === 3) { const b = await readJson(req).catch(() => ({})); return C.cancelOrder(user, path[1], b.reason); }
  throw new AppError('NOT_FOUND', `No route for ${m} /api/v1/${p}`, 404);
}
const h = async (req: Request, ctx: Ctx) => { try { return json(await route(req, ctx)); } catch (e) { return errorResponse(e); } };
export { h as GET, h as POST, h as DELETE };
