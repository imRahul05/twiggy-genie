// Clear, small requests ("make it two", "track my order", a tapped dish) don't need a model: code answers them at once, and always the same way.
import type { TurnCtx } from './engine';
import { viewCart } from '../commerce';
import { isYes, Parsed, WANTS_BILL } from './nlu';
import { blockedAsk, isLessSpicyEdit, pickOffered } from './rules';

const COMPOUND = /,|\b(and|but|also|plus|with|aur|then)\b/i;

export const isCompound = (msg: string) => COMPOUND.test(msg);

/** True when the deterministic planner should take this turn even though a model is available. */
export async function isQuick(ctx: TurnCtx, p: Parsed): Promise<boolean> {
  const { msg, state, user } = ctx;
  // A dish that breaks the diet or allergies is refused in code, never left to the model's judgment.
  if (!p.allergens.length && blockedAsk(user, state.constraints.allergens, p)) return true;
  // "Order from Spice House 7, whatever they recommend": code finds the place and its best safe dish at once. A model needs three slow steps.
  if (p.restaurant && !p.swapFrom && !p.remove) return true;
  if (msg.length > 60 || isCompound(msg)) return false;
  if (p.track || p.cancelOrder || p.greeting || p.usual) return true;
  if (state.offered?.length) {
    const one = state.offered.length === 1;
    // "yes" to several dishes the model suggested could mean all of them, so the model reads that one.
    if (isYes(msg)) return one || !state.offeredByModel;
    if (p.makeIt) return one;
    if (pickOffered(msg, state.offered) !== null && !p.maxTotal && !p.minSpice && !p.maxSpice) return true;
  }
  // A stray "yes" with nothing to agree to. A model tends to answer it with "Order confirmed!".
  if (isYes(msg) && !ctx.history.findLast((m) => m.role === 'assistant')?.text.trim().endsWith('?')) return true;
  // With an empty cart the planner asks what to add. A model picks a random dish instead.
  if (p.makeIt || p.addMore || p.remove || p.cheaper || isLessSpicyEdit(msg, p)) return true;
  if (WANTS_BILL.test(msg)) return (await viewCart(user)).items.length > 0;
  return false;
}
