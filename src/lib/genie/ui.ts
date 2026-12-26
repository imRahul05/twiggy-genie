// The cards Genie shows, written in OpenUI Lang (https://www.openui.com/docs/openui-lang/syntax).
// The server writes these programs from checked tool data. The model never writes them, so it can't invent a price, a dish or a button.
// The browser renders them with the component library in src/components/genie/library.tsx, which uses the same schemas.
import { z } from 'zod';
import type { DishCard } from './types';

export const dishSchema = z.object({
  id: z.string(), name: z.string(), restaurant: z.string(), price: z.number(), eta_minutes: z.number(),
  spice_level: z.number(), rating: z.number(), veg_type: z.string(),
  note: z.string().optional(),
});
export const billSchema = z.object({
  cart_hash: z.string(), restaurant: z.string(), deliver_to: z.string(), eta_minutes: z.number(),
  items: z.array(z.object({ name: z.string(), quantity: z.number(), line_total: z.number() })),
  delivery_fee: z.number(), taxes_and_fees: z.number(), total: z.number(),
  budget: z.number().describe('The budget when the total is above it, otherwise 0'), asks_twice: z.boolean(),
});
export const orderSchema = z.object({ order_id: z.string(), code: z.string(), restaurant: z.string(), total: z.number(), status: z.string() });
export const noteSchema = z.object({ hidden: z.number() });

export interface UiParts { dishes?: DishCard[]; preview?: any; order?: any; hidden?: number }

/** One component call. Arguments are positional, in the schema's key order. */
const call = (name: string, schema: z.ZodObject, props: Record<string, unknown>) =>
  `${name}(${Object.keys(schema.shape).map((k) => JSON.stringify(props[k])).join(', ')})`;

/** The OpenUI Lang program for one reply, or '' when the reply is only text. */
export function composeUi({ dishes, preview, order, hidden }: UiParts): string {
  const root: string[] = [];
  const lines: string[] = [];
  if (order) {
    root.push('order');
    lines.push(`order = ${call('OrderCard', orderSchema, { ...order, restaurant: order.restaurant.name })}`);
  }
  if (preview && !order) {
    root.push('bill');
    lines.push(`bill = ${call('Bill', billSchema, {
      ...preview, restaurant: preview.restaurant.name, taxes_and_fees: preview.platform_fee + preview.taxes,
      items: preview.items.map((i: any) => ({ name: i.name, quantity: i.quantity, line_total: i.line_total })),
      budget: preview.over_budget ? preview.budget : 0, asks_twice: preview.needs_second_ok,
    })}`);
  }
  const inBill = new Set((preview?.items ?? []).map((i: any) => i.dish_id));
  const picks = order ? [] : (dishes ?? []).filter((d) => !inBill.has(d.id));
  if (picks.length) {
    root.push('picks');
    lines.push(`picks = DishList(${JSON.stringify(preview ? 'Other options' : 'Picked for you')}, [${picks.map((_, i) => `dish${i + 1}`).join(', ')}])`);
    picks.forEach((d, i) => lines.push(`dish${i + 1} = ${call('Dish', dishSchema, { ...d, note: d.note ?? '' })}`));
  }
  if (hidden && root.length && !order) {
    root.push('note');
    lines.push(`note = ${call('SafetyNote', noteSchema, { hidden })}`);
  }
  return root.length ? [`root = Reply([${root.join(', ')}])`, ...lines].join('\n') : '';
}
