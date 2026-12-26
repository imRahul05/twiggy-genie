import { toLatin } from './hinglish';
import { getDb } from '../db';
import { User } from '../users';
import { connectInProcess } from '../mcp/server';
import { HIGH_VALUE_LIMIT, catalogue, viewCart } from '../commerce';
import { isYes, isNo, parse, isHinglish, Parsed } from './nlu';
import { ChatLine, DishCard, GenieEvent, GenieState, TurnStats } from './types';
import { addAndPreview, offerMore, rulesPlanner, dishVocab, showPreview } from './rules';
import { isQuick } from './quick';
import { composeUi, UiParts } from './ui';
import { llmPlanner, pickProvider } from './llm';
import { answerPlace } from './place';
import { answerCheckIn, answerNotFood, inCrisis, type NotFood } from './care';

export interface ToolOutcome { ok: boolean; data: any; error?: { code: string; message: string; [k: string]: unknown } }
export interface TurnCtx {
  user: User;
  state: GenieState;
  msg: string;
  history: ChatLine[];
  parsed: Parsed;
  /** Dishes the tools returned this turn. All of them are safe for this user. */
  seen: Map<string, DishCard>;
  /** Everything this user could order right now, set before a model runs. */
  near?: DishCard[];
  /** Set when the model's question was shown while it was still writing the choices. */
  asked?: Promise<boolean>;
  /** Set for a message without any food word: what it is about instead, if not food. */
  notFood?: Promise<NotFood | undefined>;
  /** The food this turn is about, and what was already shown for it. */
  topic?: { words: string[]; cuisine?: string; shown: string[]; answering: boolean; /** The question still waits for its answer: no bill since. */ open: boolean; more: boolean };
  stats: TurnStats;
  emit: (e: GenieEvent) => void;
  call: (name: string, args?: Record<string, unknown>, opts?: { fromCode?: boolean }) => Promise<ToolOutcome>;
  say: (text: string) => void;
  options: (o: string[]) => void;
  dishes: (d: DishCard[]) => void;
  listTools: () => Promise<any[]>;
}

const inr = (n: number) => `₹${Number(n).toLocaleString('en-IN')}`;
const emptyState = (): GenieState => ({ turn: 0, constraints: { allergens: [] } });

export async function loadSession(userId: string): Promise<{ messages: ChatLine[]; state: GenieState }> {
  const db = await getDb();
  const r = (await db.query('select messages, state from genie_sessions where user_id = $1', [userId]))[0];
  if (!r) return { messages: [], state: emptyState() };
  const parseJ = (x: any) => (typeof x === 'string' ? JSON.parse(x) : x);
  return { messages: parseJ(r.messages) ?? [], state: { ...emptyState(), ...(parseJ(r.state) ?? {}) } };
}
async function saveSession(userId: string, messages: ChatLine[], state: GenieState) {
  const db = await getDb();
  await db.query(`insert into genie_sessions (user_id, messages, state, updated_at) values ($1,$2,$3,now())
    on conflict (user_id) do update set messages = excluded.messages, state = excluded.state, updated_at = now()`,
    [userId, JSON.stringify(messages.slice(-60)), JSON.stringify(state)]);
}
export async function resetSession(userId: string) {
  const db = await getDb();
  await db.query('delete from genie_sessions where user_id = $1', [userId]);
}

function summarise(name: string, o: ToolOutcome): string {
  if (!o.ok) return `${o.error?.code}: ${o.error?.message}`;
  const d = o.data;
  switch (name) {
    case 'search_restaurants': return `${d.count} places in ${d.city}${d.hidden_unsafe_dishes ? `, hid ${d.hidden_unsafe_dishes} unsafe dishes` : ''}`;
    case 'get_menu': return `${d.restaurant.name}: ${d.dishes.length} dishes${d.hidden_unsafe_dishes ? `, hid ${d.hidden_unsafe_dishes} unsafe` : ''}${d.orderable ? '' : ', closed'}`;
    case 'add_to_cart': return `${d.added.quantity === 0 ? 'Removed' : 'Added'} ${d.added.quantity || ''} ${d.added.name} · subtotal ₹${d.cart.subtotal}`.replace(/\s+/g, ' ');
    case 'view_cart': return `${d.item_count} items · ₹${d.subtotal}`;
    case 'preview_order': return `Total ₹${d.total} · code valid 10 min${d.needs_second_ok ? ' · needs a second yes' : ''}`;
    case 'place_order': return `Placed ${d.code} · ${d.status}`;
    case 'track_order': return `${d.code} · ${d.status}`;
    case 'cancel_order': return `${d.code} · ${d.status}`;
    case 'get_profile': return `${d.diet} · ${d.city}${d.usual ? ` · usual: ${d.usual.restaurant.name}` : ''}`;
    default: return 'done';
  }
}

export interface RunOptions { provider?: string; model?: string; /** The dish card the user tapped. */ dishId?: string }

export async function runTurn(user: User, message: string, emit: (e: GenieEvent) => void, opts: RunOptions = {}): Promise<TurnStats> {
  const started = Date.now();
  const typed = String(message ?? '').slice(0, 1000).trim();
  const msg = toLatin(typed); // every check below, yes and no included, reads English letters
  const [{ messages, state }, mcp, vocab] = await Promise.all([loadSession(user.id), connectInProcess(user), dishVocab()]);
  state.turn += 1;
  state.hinglish = isHinglish(msg) || (state.hinglish && msg.length < 12);
  const provider = pickProvider(opts.provider);
  const stats: TurnStats = { provider: provider.name, model: provider.model, tool_calls: 0, ms: 0, tokens_in: 0, tokens_out: 0, cost_usd: 0, asked_question: false, placed_order: false, blocked: [] };
  messages.push({ role: 'user', text: typed, at: new Date().toISOString() });
  let reply = '';
  const userParsed = parse(msg, vocab);
  // Kept in code, whichever planner runs: an allergen mentioned in the chat applies to every later search and add.
  if (userParsed.allergens.length) state.constraints.allergens = [...new Set([...state.constraints.allergens, ...userParsed.allergens])];
  let cartChanged = false;
  let cancelled: any = null;
  const ui: UiParts = {};
  let uiText = '';
  const showUi = (part: UiParts) => {
    Object.assign(ui, part);
    const next = composeUi(ui);
    if (next !== uiText) { uiText = next; emit({ t: 'ui', ui: next }); }
  };

  const ctx: TurnCtx = {
    user, state, msg, history: messages, parsed: userParsed, seen: new Map(), stats, emit,
    listTools: async () => (await mcp.client.listTools()).tools,
    say: (text) => {
      if (!text) return;
      const t = (reply ? '\n\n' : '') + text;
      reply += t;
      for (const chunk of t.match(/\S+\s*|\s+/g) ?? []) emit({ t: 'text', delta: chunk });
    },
    options: (o) => emit({ t: 'options', options: o }),
    dishes: (d) => { if (d.length) { emit({ t: 'dishes', dishes: d }); showUi({ dishes: d }); } },
    call: async (name, args = {}, o = {}) => {
      // ---- code guards around every tool call ----
      const block = (why: string, message: string): ToolOutcome => {
        stats.blocked.push(why);
        const id = `tc_${++stats.tool_calls}`;
        emit({ t: 'tool_call', id, name, args });
        emit({ t: 'tool_result', id, name, ok: false, summary: `Blocked by Genie's code: ${message}`, ms: 0 });
        return { ok: false, data: null, error: { code: 'BLOCKED', message } };
      };
      if (name === 'place_order' && !o.fromCode) return block('place_order by model', 'orders are placed only in code, after the user says yes to a preview. Show the preview and ask for a yes.');
      if (name === 'cancel_order' && !userParsed.cancelOrder && !o.fromCode) return block('cancel_order without ask', 'only cancel when the user asks to cancel.');
      const a: Record<string, unknown> = { ...args };
      if (name === 'add_to_cart') {
        a.exclude_allergens = [...new Set([...((args.exclude_allergens as string[]) ?? []), ...state.constraints.allergens])];
      }
      if (name === 'search_restaurants' && state.constraints.allergens.length) {
        a.exclude_allergens = [...new Set([...((args.exclude_allergens as string[]) ?? []), ...state.constraints.allergens])];
      }
      const id = `tc_${stats.tool_calls + 1}`;
      stats.tool_calls++;
      emit({ t: 'tool_call', id, name, args: a });
      const t0 = Date.now();
      let out: ToolOutcome;
      try {
        const r: any = await mcp.client.callTool({ name, arguments: a });
        if (r.isError) {
          let err: any = { code: 'ERROR', message: r.content?.[0]?.text ?? 'error' };
          try { err = JSON.parse(r.content?.[0]?.text).error ?? err; } catch {}
          out = { ok: false, data: null, error: err };
        } else out = { ok: true, data: r.structuredContent ?? JSON.parse(r.content?.[0]?.text ?? '{}') };
      } catch (e: any) {
        out = { ok: false, data: null, error: { code: 'TOOL_FAILED', message: String(e?.message ?? e) } };
      }
      emit({ t: 'tool_result', id, name, ok: out.ok, summary: summarise(name, out), ms: Date.now() - t0 });
      if (out.ok) {
        if (name === 'search_restaurants') for (const r of out.data.restaurants) for (const d of r.top_dishes) ctx.seen.set(d.id, toCard(d, r));
        if (name === 'get_menu' && out.data.orderable) for (const d of out.data.dishes) ctx.seen.set(d.id, toCard(d, out.data.restaurant));
        if (out.data.hidden_unsafe_dishes) showUi({ hidden: Math.max(ui.hidden ?? 0, out.data.hidden_unsafe_dishes) });
        if (name === 'add_to_cart') { cartChanged = true; state.pending = undefined; if (out.data.added.quantity > 0) state.lastAdded = out.data.added.dish_id; emit({ t: 'cart', cart: out.data.cart }); }
        if (name === 'view_cart') emit({ t: 'cart', cart: out.data });
        if (name === 'preview_order') {
          const p = out.data;
          state.pending = { confirmation_id: p.confirmation_id, total: p.total, subtotal: p.subtotal, needs_second_ok: p.needs_second_ok, over_budget: p.over_budget, shown_turn: state.turn, cart_hash: p.cart_hash, expires_at: p.expires_at };
          state.awaiting = 'confirm';
          emit({ t: 'preview', preview: p });
          showUi({ preview: p });
        }
        if (name === 'place_order') { state.pending = undefined; state.lastOrderId = out.data.order_id; stats.placed_order = true; emit({ t: 'order', order: out.data }); emit({ t: 'cart', cart: { items: [], item_count: 0, subtotal: 0, restaurant: null } }); }
        if (name === 'cancel_order') cancelled = out.data;
        if (['place_order', 'track_order', 'cancel_order'].includes(name)) showUi({ order: out.data });
        if (name === 'track_order' || name === 'cancel_order') emit({ t: 'order', order: out.data });
      }
      return out;
    },
  };

  try {
    emit({ t: 'status', state: 'thinking' });
    // A button from Genie's last question that stands for one dish works like a tap on that dish's card.
    const answer = answerTo(state.asked, msg, !!userParsed.cuisine);
    const tapId = opts.dishId ?? answer;
    const tapped = tapId ? (await dishCards([tapId]))[0] : undefined;
    // "The crunchy one" said about Genie's own pick means instead of it, not as well.
    if (tapped && !opts.dishId && state.picked && state.picked !== tapped.id) await ctx.call('add_to_cart', { dish_id: state.picked, quantity: 0, set_quantity: true }, { fromCode: true });
    const crisis = inCrisis(msg);
    if (crisis) answerNotFood(ctx, 'crisis');
    const handled = crisis || (!tapped && (answerCheckIn(ctx) || answerPlace(ctx))) || (tapped ? await addTapped(ctx, tapped) : await confirmationPath(ctx));
    if (!handled) {
      if (provider.name === 'rules' || (await isQuick(ctx, userParsed))) {
        // A new request with its own limits closes the last question, so a later "paneer" can't pick from that old list.
        if (userParsed.maxTotal || userParsed.maxEta || userParsed.restaurant) { state.asked = undefined; state.picked = undefined; }
        await rulesPlanner(ctx);
      }
      else {
        try {
          await llmPlanner(ctx, provider);
          // The model changed the cart but never priced it: always end on a bill the user can say yes to.
          if (cartChanged && !state.pending && (await viewCart(user)).items.length) await showPreview(ctx);
        } catch (e) {
          // Rate limit, timeout, outage or an empty answer: the offline planner finishes the turn on the same tools and rules.
          console.error('Genie model failed, using the offline planner:', e instanceof Error ? e.message : e);
          stats.fell_back = true;
          // If the model already cancelled or changed the cart, report that. Planning again would repeat it.
          if (cancelled) ctx.say(`Cancelled ${cancelled.code}. ${cancelled.refund ?? ''}`.trim());
          else if (cartChanged) await showPreview(ctx);
          else if (!offerMore(ctx)) await rulesPlanner(ctx);
        }
      }
    }
    if (!reply) ctx.say(state.hinglish ? 'Kuch aur chahiye?' : 'Anything else?');
  } catch (e) {
    console.error(e);
    const m = 'Something went wrong on my side. Please try again.';
    emit({ t: 'error', message: m });
    if (!reply) ctx.say(m);
  } finally {
    stats.ms = Date.now() - started;
    stats.asked_question = /\?\s*$/.test(reply.trim()) || state.awaiting === 'clarify';
    messages.push({ role: 'assistant', text: reply, at: new Date().toISOString(), ...(uiText ? { ui: uiText } : {}), meta: { ...(state.asked && state.awaiting === 'clarify' ? { choices: state.asked.choices.map((c) => c.label) } : {}), tools: stats.tool_calls, provider: stats.fell_back ? 'rules' : stats.provider } });
    await saveSession(user.id, messages, state);
    await mcp.close();
    emit({ t: 'done', stats, pending: state.pending?.cart_hash ?? null });
  }
  return stats;
}

/** The order is placed here, in code, never by a model: only after a preview was shown in an earlier turn and the user's new message is a yes. */
async function confirmationPath(ctx: TurnCtx): Promise<boolean> {
  const { state, msg } = ctx;
  const hi = state.hinglish;
  if (!state.pending) return false;
  if (isNo(msg)) {
    state.pending = undefined; state.awaiting = null;
    ctx.say(hi ? 'Theek hai, order nahi kiya. Kuch badalna hai?' : "Okay, I haven't placed it. Want to change something?");
    ctx.options(['Make it less spicy', 'Something cheaper']);
    return true;
  }
  if (!isYes(msg)) return false;
  const p = state.pending;
  if (p.shown_turn >= state.turn) return false;
  // A yes counts only for the bill just above it. If the chat went elsewhere since, show the bill again instead of ordering something they may have forgotten.
  if (Math.max(p.shown_turn, p.first_yes_turn ?? 0) < state.turn - 1) return showPreview(ctx, hi ? 'Yeh ab bhi cart mein hai.' : 'This is still in your cart.').then(() => true);
  if (Date.parse(p.expires_at) < Date.now()) {
    state.pending = undefined;
    const pv = await ctx.call('preview_order');
    if (pv.ok) { ctx.say(`That preview expired after 10 minutes, so here it is again: ${inr(pv.data.total)}, about ${pv.data.eta_minutes} minutes. Say yes to order.`); ctx.options(['Yes, order it', 'No']); }
    else ctx.say(`That preview expired and I couldn't refresh it: ${pv.error?.message}`);
    return true;
  }
  if (p.needs_second_ok && !(p.first_yes_turn && p.first_yes_turn < state.turn)) {
    p.first_yes_turn = state.turn; state.awaiting = 'second_confirm';
    ctx.say(hi ? `Ek baar aur confirm karein: total ${inr(p.total)} hai, ${inr(HIGH_VALUE_LIMIT)} se zyada. Pakka order karoon?`
      : `One more check, since ${inr(p.total)} is above ${inr(HIGH_VALUE_LIMIT)}. Should I really place this order?`);
    ctx.options(['Yes, place it', 'No']);
    return true;
  }
  ctx.emit({ t: 'status', state: 'working' });
  const r = await ctx.call('place_order', { confirmation_id: p.confirmation_id, high_value_ack: p.needs_second_ok, over_budget_ack: p.over_budget }, { fromCode: true });
  state.awaiting = null;
  if (r.ok) {
    const o = r.data;
    state.asked = undefined; state.picked = undefined; state.offered = undefined; // ordered: earlier choices are over
    ctx.say(hi ? `Order ho gaya!\n${inr(o.total)}, ${o.restaurant.name} se, lagbhag ${o.eta_minutes} minute mein.`
      : `Order placed!\n${inr(o.total)} from ${o.restaurant.name}, arriving in about ${o.eta_minutes} minutes.\nI'll keep you posted here.`);
    ctx.options(['Track my order', 'Cancel my order']);
  } else if (['CART_CHANGED', 'CONFIRMATION_EXPIRED', 'CONFIRMATION_USED'].includes(r.error!.code)) {
    state.pending = undefined;
    const pv = await ctx.call('preview_order');
    if (pv.ok) { ctx.say(`Your cart or your details changed after the last bill, so here's the new one: ${inr(pv.data.total)}. Say yes to order.`); ctx.options(['Yes, order it', 'No']); }
    else ctx.say(`I couldn't place it: ${pv.error!.message}`);
  } else {
    state.pending = undefined;
    ctx.say(`I couldn't place the order: ${r.error!.message}`);
  }
  return true;
}

/** Which of the dishes in Genie's last question a short answer like "dry" or "the cold one" means. Undefined unless exactly one fits. */
export function answerTo(asked: GenieState['asked'], msg: string, newTopic = false): string | undefined {
  const words = (t: string) => t.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const open = (asked?.choices ?? []).filter((c) => c.dish_id);
  const tapped = open.find((c) => c.label.toLowerCase() === msg.trim().toLowerCase());
  if (tapped) return tapped.dish_id;
  // "Sweet" or "Chinese" starts a new request. It isn't an answer to the last question.
  if (newTopic) return undefined;
  const said = words(msg).filter((w) => !/^(the|a|one|ones|wala|wali|please|and|i|want|some|something|give|me)$/.test(w));
  if (!said.length || said.length > 4) return undefined;
  const fits = open.filter((c) => { const has = new Set(words(`${c.label} ${c.about ?? ''}`)); return said.every((w) => has.has(w)); });
  return fits.length === 1 ? fits[0].dish_id : undefined;
}

export const toCard = (d: any, r: any): DishCard => ({
  id: d.id, name: d.name, restaurant: r.name, restaurant_id: r.id, price: d.price, eta_minutes: d.eta_minutes,
  spice_level: d.spice_level, veg_type: d.veg_type, rating: d.rating, cuisine: r.cuisine,
});

/** The user tapped "Add" on a card: add exactly that dish. The cart tool still checks diet, allergens, opening hours and distance. */
async function addTapped(ctx: TurnCtx, dish: DishCard): Promise<boolean> {
  const { state } = ctx;
  const qty = state.offered?.some((d) => d.id === dish.id) ? state.offeredQty ?? 1 : 1;
  state.offered = undefined; state.offeredQty = undefined; state.offeredByModel = undefined; state.asked = undefined; state.asks = 0; state.picked = undefined;
  const before = await viewCart(ctx.user);
  const swapped = before.restaurant && before.restaurant.id !== dish.restaurant_id;
  await addAndPreview(ctx, dish, qty, swapped ? `One order comes from one restaurant, so I replaced your ${before.restaurant!.name} cart.` : '');
  return true;
}

export async function dishCards(ids: string[]): Promise<DishCard[]> {
  const cat = await catalogue();
  return ids.map((id) => cat.dishes.get(id)).filter(Boolean).map((d) => {
    const r = cat.restaurants.get(d!.restaurant_id)!;
    return { id: d!.id, name: d!.name, restaurant: r.name, restaurant_id: r.id, price: d!.price, eta_minutes: 0, spice_level: d!.spice_level, veg_type: d!.veg_type, rating: d!.rating, cuisine: r.cuisine };
  });
}
