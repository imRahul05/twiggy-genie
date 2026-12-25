// What this user tends to order, worked out from their past orders. It changes what Genie suggests first, never what is safe.
import { catalogue } from '../commerce';
import { getDb } from '../db';
import type { User } from '../users';

export const baseName = (n: string) => n.replace(/\s*\(.*\)$/, '');
export const avoids = (name: string, avoid: string[]) => avoid.some((w) => name.toLowerCase().split(/\W+/).includes(w));

export interface Taste { orders: number; dishes: Map<string, number>; cuisines: Map<string, number>; spice?: number }

export async function tasteOf(user: User): Promise<Taste> {
  const [db, cat] = await Promise.all([getDb(), catalogue()]);
  const rows = await db.query('select items from orders where user_id = $1 and cancelled_at is null order by placed_at desc limit 50', [user.id]);
  const t: Taste = { orders: rows.length, dishes: new Map(), cuisines: new Map() };
  const spice: number[] = [];
  const add = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
  for (const o of rows) for (const it of (typeof o.items === 'string' ? JSON.parse(o.items) : o.items)) {
    const d = cat.dishes.get(it.dish_id);
    if (!d) continue;
    // Counted once per order: ten biryanis for the office is one choice, not ten.
    add(t.dishes, baseName(d.name));
    add(t.cuisines, cat.restaurants.get(d.restaurant_id)!.cuisine);
    spice.push(d.spice_level);
  }
  if (spice.length) t.spice = spice.reduce((a, b) => a + b, 0) / spice.length;
  return t;
}

/** How well a dish fits their habits: 0 for a new user, at most 1.5. */
export const likes = (t: Taste, d: { name: string; cuisine?: string }) =>
  Math.min(t.dishes.get(baseName(d.name)) ?? 0, 3) * 0.35 + Math.min(t.cuisines.get(d.cuisine ?? '') ?? 0, 3) * 0.15;

export function tasteLine(t: Taste) {
  if (!t.orders) return 'a new user with no past orders';
  const top = [...t.dishes].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([n, c]) => `${n} (${c}x)`).join(', ');
  return `has ordered ${top}; usual spice about ${Math.round(t.spice ?? 0)} of 5`;
}
