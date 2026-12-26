// Everything the chat screen needs for its first paint.
import { listOrders, viewCart } from '../commerce';
import type { User } from '../users';
import { loadSession } from './engine';

export async function loadBoot(u: User) {
  const [s, cart, orders] = await Promise.all([loadSession(u.id), viewCart(u), listOrders(u, 1)]);
  return {
    messages: s.messages.slice(-30).map(({ role, text, ui }) => ({ role, text, ui })),
    pending: s.state.pending?.cart_hash ?? null, cart,
    active_order: orders[0] && !['DELIVERED', 'CANCELLED'].includes(orders[0].status) ? orders[0] : null,
    has_ordered: orders.length > 0,
    /** Deepgram is set up: live listening and a natural voice. Otherwise the browser does both. */
    voice: !!process.env.DEEPGRAM_API_KEY,
    user: { name: u.name, city: u.city, diet: u.diet, allergens: u.allergens, budget: u.budget, address: u.address, needs_location: u.needs_location },
  };
}
export type Boot = Awaited<ReturnType<typeof loadBoot>>;
