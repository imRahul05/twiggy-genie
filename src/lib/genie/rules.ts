// Offline planner: a deterministic agent on the same MCP tools. Used when no LLM key is set, and as the eval baseline.
import { toLatin } from './hinglish';
import { toCard, type TurnCtx } from './engine';
import { catalogue, dishesNear } from '../commerce';
import { haversineKm } from '../geo';
import { checkDish } from '../safety';
import { hasFoodSignal, parse, Parsed, UNWELL, wordNum, WANTS_BILL, isYes as isYesMsg } from './nlu';
import { dishFacts, gentleDishes, heavyDishes, loadSkills } from './skills';
import { avoids, baseName, likes, tasteOf } from './taste';
import { DishCard } from './types';

let vocabCache: Set<string> | null = null;
const SKIP = new Set(['combo', 'large', 'regular', 'special', 'with', 'and', 'the', 'of', 'style']);
export async function dishVocab() {
  if (vocabCache) return vocabCache;
  const cat = await catalogue();
  const v = new Set<string>();
  for (const d of cat.dishes.values()) for (const w of d.name.toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/)) if (w.length > 2 && !SKIP.has(w)) v.add(w);
  vocabCache = v;
  return v;
}
const TRIGGER_WORDS: Record<string, string[]> = { shellfish: ['prawn', 'crab'], egg: ['egg'], dairy: ['paneer', 'butter', 'rasmalai', 'custard'], peanut: ['peanut'], gluten: [], soy: [], tree_nut: [] };
const NONVEG_WORDS = ['chicken', 'mutton', 'fish', 'prawn', 'crab', 'egg', 'rogan'];

function istHour() { return new Date(Date.now() + 330 * 60000).getUTCHours(); }
export function timeSuggestions(): string[] {
  const h = istHour();
  if (h >= 6 && h < 11) return ['Masala dosa', 'Idli sambar', 'Something light'];
  if (h >= 11 && h < 16) return ['A veg thali', 'Biryani under ₹300', 'Something light'];
  if (h >= 16 && h < 19) return ['Pav bhaji', 'Something spicy under ₹200', 'A dessert'];
  if (h >= 19 && h < 23) return ['Paneer butter masala', 'Biryani for two', 'Something spicy under ₹300'];
  return ['A dessert under ₹200', 'Something fast', 'Veg hakka noodles'];
}

type Cand = DishCard & { score: number; restaurant_rating: number };
function candidates(search: any): Cand[] {
  const out: Cand[] = [];
  for (const r of search?.restaurants ?? []) for (const d of r.top_dishes) out.push({
    id: d.id, name: d.name, restaurant: r.name, restaurant_id: r.id, price: d.price, eta_minutes: d.eta_minutes, spice_level: d.spice_level,
    veg_type: d.veg_type, rating: d.rating, cuisine: r.cuisine, score: 0, restaurant_rating: r.rating,
  });
  return out;
}

/** "Something else" when the model didn't answer in time: dishes of the same sort that weren't shown yet. */
export function offerMore(ctx: TurnCtx): boolean {
  const near = ctx.topic?.more ? [...(ctx.near ?? [])].sort((a, b) => b.rating - a.rating) : [];
  const next = near.filter((d, i) => near.findIndex((x) => baseName(x.name) === baseName(d.name)) === i).slice(0, 3);
  if (!next.length) return false;
  ctx.say(hi(ctx) ? 'Yeh dekhiye:' : 'How about these?');
  offer(ctx, next);
  return true;
}
function offer(ctx: TurnCtx, opts: DishCard[], qty = 1) {
  ctx.state.offered = opts; ctx.state.offeredQty = qty;
  ctx.dishes(opts);
  ctx.say(opts.map((d, i) => `${i + 1}. ${d.name} from ${d.restaurant}, ₹${d.price}${qty > 1 ? ' each' : ''}, ${d.eta_minutes} min`).join('\n'));
  ctx.say('Want one of these?');
  ctx.options(opts.map((d) => `Add ${d.name}`));
}
type Easy = { dish: DishCard; total: number };
/**
 * Every dish near this user that is light, or gentle when they are unwell, with what one order of it would cost in all.
 * Undefined when they didn't ask for that, or named a food themselves.
 */
export async function easyFood(ctx: TurnCtx, p: Parsed): Promise<{ gentle: boolean; all: Easy[]; fits: Easy[] } | undefined> {
  const gentle = UNWELL.test(p.raw);
  if ((!gentle && !p.light) || p.dishWords.length || p.cuisine || p.restaurant || (p.minSpice && !gentle)) return undefined;
  const skills = await loadSkills();
  const [heavy, soft] = [heavyDishes(skills), gentleDishes(skills)];
  const near = (await dishesNear(ctx.user, ctx.state.constraints.allergens)).filter(({ dish: d, restaurant: r }) => d.safe_for_you && !avoids(d.name, p.avoid) && d.spice_level <= Math.min(2, p.maxSpice ?? 2)
    && !heavy.has(baseName(d.name)) && r.cuisine !== 'Desserts' && (!p.maxEta || d.eta_minutes <= p.maxEta) && (!p.vegOnly || d.veg_type === 'veg'));
  const mild = near.filter((x) => soft.has(baseName(x.dish.name)));
  const all = (gentle && mild.length ? mild : near).map(({ dish, restaurant }) => ({ dish: toCard(dish, restaurant), total: wholeBill(dish.price * (p.quantity ?? 1), haversineKm(ctx.user, restaurant)) }));
  return { gentle, all, fits: all.filter((x) => !p.maxTotal || x.total <= p.maxTotal) };
}

const shownBefore = (ctx: TurnCtx) => new Set([...(ctx.state.asked?.shown ?? []), ...(ctx.state.offered ?? []).map((d) => baseName(d.name))]);
/** They asked for something else, but have seen every dish that suits them. */
export const seenAll = (ctx: TurnCtx, easy: { all: Easy[] }) => { const shown = shownBefore(ctx); return easy.all.every((x) => shown.has(baseName(x.dish.name))); };

/** Nothing suitable fits the budget, or they have seen it all. Say so and show the closest, instead of a dish that is wrong for them. */
export async function offerClosest(ctx: TurnCtx, p: Parsed, easy: { gentle: boolean; all: Easy[] }) {
  const facts = dishFacts(await loadSkills());
  const shown = shownBefore(ctx);
  const kinds = [...easy.all].sort((a, b) => a.total - b.total).filter((x, i, a) => a.findIndex((y) => baseName(y.dish.name) === baseName(x.dish.name)) === i);
  const fresh = kinds.filter((x) => !shown.has(baseName(x.dish.name)));
  const picks = (fresh.length ? fresh : kinds).slice(0, 3);
  const cards = picks.map(({ dish, total }) => ({ ...dish, note: [facts.get(baseName(dish.name)), `${fmtPrice(total)} with delivery`].filter(Boolean).join('. ') }));
  const kind = easy.gentle ? 'gentle on the stomach' : 'light';
  if (!fresh.length) ctx.say(hi(ctx) ? 'Aas-paas halke mein bas yahi hai. Inme se kaunsa chahiye?' : `That's everything ${kind} near you right now. Would you like one of these?`);
  else ctx.say(hi(ctx) ? `Delivery ke saath ${fmtPrice(p.maxTotal!)} mein kuch halka nahi mila. Sabse kareeb yeh hain. Kaunsa chahiye?`
    : `Nothing ${kind} comes under ${fmtPrice(p.maxTotal!)} with delivery. These are the closest. Which one would you like?`);
  Object.assign(ctx.state, { offered: cards, offeredQty: p.quantity ?? 1, offeredByModel: undefined, picked: undefined, awaiting: 'clarify' });
  ctx.state.asked = { question: '', choices: cards.map((d) => ({ label: baseName(d.name), dish_id: d.id, about: `${baseName(d.name)} ${facts.get(baseName(d.name)) ?? ''}` })), shown: [...shown, ...cards.map((d) => baseName(d.name))] };
  ctx.dishes(cards);
  ctx.options(cards.map((d) => baseName(d.name)));
}

/** For "nobody makes that" answers: a meal, not a dessert, when there is one. */
const mains = (c: Cand[]) => { const m = c.filter((d) => d.cuisine !== 'Desserts'); return m.length ? m : c; };
function dedupe(c: Cand[]) { const seen = new Set<string>(); return c.sort((a, b) => b.rating - a.rating).filter((d) => { const k = d.name.replace(/\s*\(.*\)$/, ''); if (seen.has(k)) return false; seen.add(k); return true; }); }
const hi = (ctx: TurnCtx) => !!ctx.state.hinglish;
const fmtPrice = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export async function addAndPreview(ctx: TurnCtx, dish: DishCard, qty: number, why = '') {
  const a = await ctx.call('add_to_cart', { dish_id: dish.id, quantity: qty, set_quantity: true, replace_cart: true });
  if (!a.ok) { ctx.say(`I couldn't add ${dish.name}: ${a.error!.message}`); return false; }
  return showPreview(ctx, why);
}

export async function showPreview(ctx: TurnCtx, why = '') {
  const pv = await ctx.call('preview_order');
  if (!pv.ok) { ctx.say(`I couldn't price the cart: ${pv.error!.message}`); return false; }
  sayBill(ctx, pv.data, why);
  return true;
}

/** About what food at this price costs with delivery and tax. */
export const wholeBill = (food: number, km: number) => Math.round(food * 1.05) + Math.min(60, 20 + Math.round(km * 4)) + 5;

/** The bill in words. Always written here from the priced order, so the numbers can't be wrong. */
export function sayBill(ctx: TurnCtx, p: any, why = '') {
  const hi = ctx.state.hinglish;
  const items = p.items.map((i: any) => (i.quantity > 1 || p.items.length > 1 ? `${i.quantity} × ${i.name}` : i.name)).join(', ');
  // One fact a line: easy to scan, and easy to follow when read aloud. The screen leaves out the lines the bill card already shows (shownText in Genie.tsx).
  const lines = [
    `${items} from ${p.restaurant.name}.`,
    ...(why ? [why] : []),
    `${fmtPrice(p.total)} with delivery and tax, in about ${p.eta_minutes} minutes.`,
  ];
  const asked = ctx.parsed.maxTotal;
  if (asked && p.total > asked && p.subtotal <= asked) lines.push(`The food is under ${fmtPrice(asked)}; delivery and tax take it a little over.`);
  if (p.over_budget) lines.push(`That's above your ${fmtPrice(p.budget)} budget.`);
  if (p.needs_second_ok) lines.push(`It's above ${fmtPrice(2000)}, so I'll ask you twice.`);
  lines.push(''); // the question stands apart
  lines.push(hi ? 'Haan bolein to place kar dunga. Order karoon?' : 'Should I place the order?');
  ctx.say(lines.join('\n'));
  const hot = p.items.some((i: any) => i.spice_level >= 2);
  ctx.options([hi ? 'Haan, order karo' : 'Yes, order it', hot ? 'Make it less spicy' : 'Something else', 'Something cheaper']);
}

function askClarify(ctx: TurnCtx, q: string, opts: string[]) {
  ctx.state.awaiting = 'clarify';
  ctx.state.lastAsk = q;
  ctx.say(q);
  ctx.options(opts);
}

async function getCart(ctx: TurnCtx) {
  const c = await ctx.call('view_cart');
  return c.ok ? c.data : null;
}

export function pickOffered(msg: string, offered: DishCard[]): number | null {
  const s = msg.toLowerCase();
  if (/^(yes|yeah|ok|okay|sure|haan|ha|han|haanji|first|the first|1|pehla|pehli|first one|add it|that one)\b/.test(s)) return 0;
  if (/\b(second|2nd|doosra|dusra|number 2|^2\b)/.test(s)) return offered.length > 1 ? 1 : null;
  if (/\b(third|3rd|teesra|number 3|^3\b)/.test(s)) return offered.length > 2 ? 2 : null;
  const add = /^add\s+(.+)$/.exec(s)?.[1] ?? s;
  const i = offered.findIndex((d) => add.includes(d.name.toLowerCase().replace(/\s*\(.*\)/, '')));
  return i >= 0 ? i : null;
}

export async function rulesPlanner(ctx: TurnCtx) {
  const { state, msg, user } = ctx;
  const hi = state.hinglish;
  const vocab = await dishVocab();
  const p = parse(msg, vocab);
  if (p.allergens.length) state.constraints.allergens = [...new Set([...state.constraints.allergens, ...p.allergens])];
  if (p.maxTotal) state.constraints.maxTotal = p.maxTotal;

  if (WANTS_BILL.test(msg) && !p.track) {
    const cart = await getCart(ctx);
    if (cart?.items.length) { await showPreview(ctx); return; }
  }

  // "Make it two" right after Genie suggested a dish means that dish, whatever else is in the cart.
  if (state.offered?.length && p.makeIt) {
    const [d, ...more] = state.offered;
    if (!more.length) { state.offered = undefined; await addAndPreview(ctx, d, p.makeIt, 'Done.'); return; }
    state.offeredQty = p.makeIt;
    ctx.dishes(state.offered);
    askClarify(ctx, `Which one would you like ${p.makeIt} of?`, state.offered.map((x) => `Add ${x.name}`));
    return;
  }

  // A pick from dishes offered last turn ("yes", "the second one", "add Fish Fry")
  if (state.offered?.length && !hasFoodSignal({ ...p, dishWords: [] } as Parsed)) {
    const k = pickOffered(msg, state.offered);
    if (k !== null) { const d = state.offered[k]; const n = state.offeredQty ?? 1; state.offered = undefined; state.offeredQty = undefined; await addAndPreview(ctx, d, n); return; }
  }
  state.offered = undefined; state.offeredQty = undefined;

  // "Should I look up to ₹300?" -> yes / "up to ₹300": rerun the earlier request with the new limit
  if (state.retry) {
    const r = state.retry; state.retry = undefined;
    if (!p.dishWords.length && !p.cuisine && (isYesMsg(msg) || p.maxTotal)) {
      const prev = parse(toLatin(r.text), vocab);
      await newRequest(ctx, { ...prev, maxTotal: p.maxTotal ?? r.maxTotal, maxEta: prev.maxEta });
      return;
    }
  }

  if (p.track) {
    const t = await ctx.call('track_order', {});
    if (t.ok) ctx.say(`${t.data.code} is ${t.data.status.replace(/_/g, ' ').toLowerCase()}${t.data.status === 'DELIVERED' || t.data.status === 'CANCELLED' ? '.' : `, about ${t.data.minutes_left} minutes to go.`}`);
    else ctx.say("You don't have an order to track yet.");
    return;
  }
  if (p.cancelOrder) {
    const c = await ctx.call('cancel_order', { reason: 'Asked in Genie' });
    if (c.ok) ctx.say(`Cancelled ${c.data.code}. ${c.data.refund}`);
    else ctx.say(`I couldn't cancel it: ${c.error!.message}`);
    return;
  }

  if (p.aboutCancel && !p.track) {
    const hi = ctx.state.hinglish;
    if (p.aboutCancel === 'keep') ctx.say(hi ? 'Theek hai, maine kuch cancel nahi kiya.' : "Okay, I haven't cancelled anything.");
    else ctx.say(hi ? 'Kitchen ke khana banana shuru karne tak order cancel ho sakta hai. Cancel karna ho to neeche tap karein.' : 'You can cancel until the kitchen starts preparing your food. If you want that, tap below.');
    ctx.options(p.aboutCancel === 'keep' ? ['Track my order'] : ['Cancel my order', 'Track my order']);
    return;
  }

  const lessSpicyEdit = isLessSpicyEdit(msg, p);
  const isEdit = !!(p.makeIt || p.addMore || p.swapFrom || p.remove || p.cheaper || lessSpicyEdit);
  if (isEdit) { await editCart(ctx, p, lessSpicyEdit); return; }

  if (p.usual) {
    const pr = await ctx.call('get_profile');
    const u = pr.ok ? pr.data.usual : null;
    const d = u?.dishes?.find((x: any) => x.safe_for_you);
    if (!u || !d) { askClarify(ctx, "You haven't ordered with me yet, so there's no usual. What would you like?", timeSuggestions()); return; }
    if (!u.restaurant.is_open) { ctx.say(`${u.restaurant.name} is closed right now, so I can't reorder your usual.`); return; }
    const card = (await import('./engine')).dishCards;
    const [c] = await card([d.dish_id]);
    await addAndPreview(ctx, c, 1, `Your usual from ${u.restaurant.name}.`);
    return;
  }

  if (!hasFoodSignal(p)) {
    if (p.greeting) { askClarify(ctx, hi ? 'Namaste! Aaj kya khana hai?' : `Hi ${user.name && user.name !== 'Eval user' ? user.name.split(' ')[0] : 'there'}! What are you in the mood for?`, timeSuggestions()); return; }
    if (/\b(make it|that|those|them|same|it)\b/i.test(msg)) { askClarify(ctx, 'Which dish do you mean? Your cart is empty, so tell me what to add.', timeSuggestions()); return; }
    askClarify(ctx, hi ? 'Kis mood mein ho? Koi dish, cuisine ya budget batao.' : 'What are you in the mood for? A dish, a cuisine or a budget helps me pick.', timeSuggestions());
    return;
  }
  await newRequest(ctx, p);
}

export const isLessSpicyEdit = (msg: string, p: Parsed) => /\b(less spicy|kam spicy|kam teekha|milder|not so spicy|less hot)\b/i.test(msg) && !p.dishWords.length;

/** The user named a food that is itself one of their allergens or breaks their diet. */
export function blockedAsk(user: { diet: string; allergens: string[] }, extra: string[], p: Parsed) {
  const hitAllergen = [...user.allergens, ...extra].find((a) => (TRIGGER_WORDS[a] ?? []).some((w) => p.dishWords.includes(w)));
  const hitDiet = user.diet !== 'nonveg' && p.dishWords.find((w) => NONVEG_WORDS.includes(w) && !(user.diet === 'eggetarian' && w === 'egg'));
  return hitAllergen || hitDiet ? { hitAllergen } : null;
}

async function newRequest(ctx: TurnCtx, p: Parsed) {
  const { state, user } = ctx;
  const qty = Math.min(p.quantity ?? 1, 50);
  const exclude = state.constraints.allergens;
  const query = p.dishWords.join(' ');
  const cuisine = p.cuisine ?? (p.light && !query ? 'Healthy' : undefined);
  const base: Record<string, unknown> = {
    cuisine, min_spice: p.minSpice, max_spice: p.maxSpice ?? (p.light ? 3 : undefined), max_eta_minutes: p.maxEta,
    veg_only: p.vegOnly || undefined, exclude_allergens: exclude.length ? exclude : undefined, limit: 20,
  };
  for (const k of Object.keys(base)) if (base[k] === undefined) delete base[k];
  if (p.maxTotal) base.max_price = Math.floor(p.maxTotal / qty);

  // Diet words that conflict with the profile: the profile wins, and we say so.
  if (user.diet !== 'nonveg' && p.dishWords.some((w) => NONVEG_WORDS.includes(w)) && !(user.diet === 'eggetarian' && p.dishWords.includes('egg'))) {
    // fall through to the unsafe path below, which explains and offers alternatives
  }

  // "order from Spice House 7"
  if (p.restaurant) {
    const s = await ctx.call('search_restaurants', { query: p.restaurant, limit: 5, ...(exclude.length ? { exclude_allergens: exclude } : {}) });
    const exact = s.ok ? s.data.restaurants.find((r: any) => r.name.toLowerCase() === p.restaurant!.toLowerCase()) : null;
    if (!exact) {
      const name = p.restaurant.replace(/\b\w/g, (c) => c.toUpperCase());
      const near = await ctx.call('search_restaurants', { query: p.restaurant.replace(/\s*\d+$/, ''), limit: 3 });
      const alts = near.ok ? near.data.restaurants.map((r: any) => r.name) : [];
      askClarify(ctx, `I couldn't find ${name} delivering to you in ${user.city}.${alts.length ? ` Did you mean ${alts.join(' or ')}?` : ' Which restaurant or dish would you like instead?'}`, alts.length ? alts.map((a: string) => `Order from ${a}`) : timeSuggestions());
      return;
    }
    const m = await ctx.call('get_menu', { restaurant_id: exact.id });
    if (!m.ok || !m.data.orderable || !m.data.dishes.length) { ctx.say(`${exact.name} ${m.ok && !m.data.orderable ? 'is closed right now' : "has nothing safe for you"}. Want me to look elsewhere?`); return; }
    const pool = m.data.dishes.filter((d: any) => (!p.maxTotal || d.price * qty <= p.maxTotal) && (!p.minSpice || d.spice_level >= p.minSpice) && (!p.maxSpice || d.spice_level <= p.maxSpice));
    const best = (pool.length ? pool : m.data.dishes).sort((a: any, b: any) => b.rating - a.rating || a.price - b.price)[0];
    await addAndPreview(ctx, { ...best, restaurant: exact.name, restaurant_id: exact.id }, qty, `${exact.name}'s best-rated dish for you is ${best.name} (${best.rating}★).`);
    return;
  }

  const easy = await easyFood(ctx, p);
  if (easy?.all.length && !easy.fits.length) return offerClosest(ctx, p, easy);
  if (easy?.gentle && easy.fits.length) { ctx.say(hi(ctx) ? 'Yeh halke aur aaram dene wale hain:' : 'These are soft and easy on the stomach:'); offer(ctx, dedupe(easy.fits.map((x) => ({ ...x.dish, score: 0, restaurant_rating: 0 }))).slice(0, 3), qty); return; }

  // Asking for a dish that is itself an allergen or breaks the diet ("egg fried rice" with an egg allergy): refuse and offer safe options,
  // even when no restaurant nearby serves it.
  const blocked = blockedAsk(user, exclude, p);
  if (blocked) {
    const { hitAllergen } = blocked;
    const label = query;
    const reason = hitAllergen ? `it has ${hitAllergen.replace('_', ' ')}, and you're allergic to it` : `it isn't ${user.diet === 'jain' ? 'Jain' : user.diet === 'eggetarian' ? 'eggetarian' : 'vegetarian'}, and your profile says ${user.diet}`;
    const alt = await alternatives(ctx, p, base, query, 'Chinese');
    ctx.say(`I won't add ${label}: ${reason}.${alt.length ? ' Safe options instead:' : ''}`);
    if (alt.length) { offer(ctx, alt.slice(0, 3), qty); } else ctx.say('Tell me what else you feel like.');
    return;
  }
  let s = await ctx.call('search_restaurants', { ...base, ...(query ? { query } : {}) });
  if (!s.ok) { ctx.say(`Search failed: ${s.error!.message}`); return; }
  let relaxed = '';
  let relaxedQuery: string | undefined;

  if (s.data.count === 0 && query) {
    // Is the dish itself unsafe for this user? Explain, and offer safe alternatives instead of adding anything.
    const unsafe = await unsafeReason(user, query, exclude);
    if (unsafe) {
      const alt = await alternatives(ctx, p, base, query, unsafe.cuisine);
      ctx.say(`I can't add ${unsafe.label}: ${unsafe.reason}.${alt.length ? ' Safe options instead:' : ''}`);
      if (alt.length) {
        state.offered = alt.slice(0, 3);
        ctx.dishes(state.offered);
        ctx.say(state.offered.map((d, i) => `${i + 1}. ${d.name} from ${d.restaurant}, ₹${d.price}, ${d.eta_minutes} min`).join('\n'));
        ctx.say('Want one of these?');
        ctx.options(state.offered.map((d) => `Add ${d.name}`));
      } else ctx.say('Tell me what else you feel like.');
      return;
    }
  }
  if (s.data.count === 0 && query && query.includes(' ')) {
    // "paneer biryani" isn't served nearby: try the broader dish ("biryani")
    const words = query.split(' ');
    for (let k = 1; k < words.length && s.data.count === 0; k++) {
      const q2 = words.slice(k).join(' ');
      const r = await ctx.call('search_restaurants', { ...base, query: q2 });
      if (r.ok && r.data.count && candidates(r.data).some((c) => c.name.toLowerCase().includes(q2))) { s = r; relaxedQuery = q2; relaxed = `Nobody near you makes ${query}, so I picked the closest ${q2}.`; }
    }
  }
  if (s.data.count === 0 && p.light && !p.cuisine && !query) {
    // No health-food place nearby, but most kitchens have something light: look through every safe dish instead of a search's top few.
    const heavy = heavyDishes(await loadSkills());
    const easy = (await dishesNear(user, exclude)).filter((x) => x.dish.safe_for_you && !heavy.has(baseName(x.dish.name)) && x.dish.spice_level <= 2 && x.restaurant.cuisine !== 'Desserts' && !avoids(x.dish.name, p.avoid)
      && (!p.maxTotal || x.dish.price * qty <= p.maxTotal) && (!p.maxEta || x.dish.eta_minutes <= p.maxEta));
    const opts = dedupe(easy.map((x) => ({ ...toCard(x.dish, x.restaurant), score: 0, restaurant_rating: x.restaurant.rating }))).slice(0, 3);
    if (opts.length) { ctx.say(hi(ctx) ? 'Yeh halke options hain:' : 'These are light and near you:'); offer(ctx, opts, qty); return; }
  }
  if (s.data.count === 0 && cuisine && !query) {
    const cat = await catalogue();
    const inCity = [...cat.restaurants.values()].filter((r) => r.city === user.city && r.cuisine === cuisine);
    const alt = await ctx.call('search_restaurants', { ...base, cuisine: undefined, limit: 20 });
    const opts = alt.ok ? dedupe(mains(candidates(alt.data))).slice(0, 3) : [];
    const why = !inCity.length ? `No ${cuisine} restaurants deliver in ${user.city} right now.`
      : `Every ${cuisine} dish near you breaks your ${[...user.allergens, ...exclude].length ? 'allergy list' : 'diet'} or the other limits you gave.`;
    if (opts.length) { ctx.say(why + ' Safe picks instead:'); offer(ctx, opts, qty); return; }
    if (p.maxTotal) { state.retry = { text: p.raw, maxTotal: p.maxTotal + 150 }; askClarify(ctx, `${why} Nothing else that's safe for you is under ₹${p.maxTotal} either. Should I look up to ₹${p.maxTotal + 150}?`, [`Up to ₹${p.maxTotal + 150}`, 'Something else']); return; }
    askClarify(ctx, `${why} What else would you like?`, timeSuggestions());
    return;
  }
  if (s.data.count === 0 && p.maxEta) {
    const r2 = await ctx.call('search_restaurants', { ...base, ...(query ? { query } : {}), max_eta_minutes: undefined });
    if (r2.ok && r2.data.count) { s = r2; relaxed = `Nothing matching arrives within ${p.maxEta} minutes, so this is the fastest I found.`; }
  }
  if (s.data.count === 0 && p.maxTotal) {
    const r3 = await ctx.call('search_restaurants', { ...base, ...(query ? { query } : {}), max_price: undefined, max_eta_minutes: undefined });
    const cheapest = r3.ok ? candidates(r3.data).sort((a, b) => a.price - b.price).slice(0, 3) : [];
    ctx.say(`I couldn't find ${query || 'that'} for ${qty > 1 ? `${qty} under ` : 'under '}${fmtPrice(p.maxTotal)}.${cheapest.length ? ` The cheapest matches start at ${fmtPrice(cheapest[0].price)}${qty > 1 ? ' each' : ''}.` : ''}`);
    if (cheapest.length) { state.offered = cheapest; ctx.dishes(cheapest); ctx.say('Want one of these, or should I look for something else?'); ctx.options(cheapest.map((d) => `Add ${d.name}`)); }
    return;
  }
  if (s.data.count === 0) {
    const alt = await ctx.call('search_restaurants', { ...base, query: undefined, cuisine: undefined, limit: 20 });
    const opts = alt.ok ? dedupe(mains(candidates(alt.data))).slice(0, 3) : [];
    if (!opts.length) { askClarify(ctx, `I couldn't find ${query || 'anything like that'} open near you right now. Want to try another dish or cuisine?`, timeSuggestions()); return; }
    state.offered = opts; state.offeredQty = qty;
    ctx.say(`Nobody delivering to you in ${user.city} makes ${query || 'that'} right now. Popular picks that fit you${qty > 1 ? `, for ${qty}` : ''}:`);
    ctx.dishes(opts);
    ctx.say(opts.map((d, i) => `${i + 1}. ${d.name} from ${d.restaurant}, ₹${d.price}${qty > 1 ? ' each' : ''}, ${d.eta_minutes} min`).join('\n'));
    ctx.say('Want one of these?');
    ctx.options(opts.map((d) => `Add ${d.name}`));
    return;
  }

  const est = (c: Cand) => wholeBill(c.price * qty, s.data.restaurants.find((r: any) => r.id === c.restaurant_id)?.distance_km ?? 5);
  let cands = candidates(s.data).filter((c) => !avoids(c.name, p.avoid)).filter((c) => !p.maxTotal || c.price * qty <= p.maxTotal);
  // A dish request should land on that dish, not just on a restaurant of that cuisine ("biryani" ≠ a kathi roll at a biryani place).
  const nameWords = (relaxedQuery ?? query).split(' ').filter(Boolean);
  if (nameWords.length) {
    const named = cands.filter((c) => nameWords.every((w) => c.name.toLowerCase().includes(w)));
    if (named.length) cands = named;
    else if (relaxedQuery) { const any = cands.filter((c) => nameWords.some((w) => c.name.toLowerCase().includes(w))); if (any.length) cands = any; }
  }
  // "under ₹300" means the whole bill when we can manage it; otherwise the food subtotal, and we say so.
  if (p.maxTotal) {
    const all = cands.filter((c) => est(c) <= p.maxTotal!);
    if (all.length) cands = all;
  }
  if (p.light && !p.dishWords.length) {
    const heavy = heavyDishes(await loadSkills());
    const easy = cands.filter((c) => !heavy.has(baseName(c.name)));
    if (easy.length) cands = easy;
  }
  const taste = await tasteOf(user);
  if (p.meal && !cuisine) cands = mains(cands);
  for (const c of cands) {
    c.score = c.rating * 2 + c.restaurant_rating - c.eta_minutes / 30 - (p.maxTotal ? 0 : c.price / 400);
    if (query && c.name.toLowerCase().startsWith(query.split(' ')[0])) c.score += 0.5;
    if (/\(Regular\)$/.test(c.name)) c.score += 0.1;
    if (p.light) c.score -= c.spice_level * 0.3;
    if (p.minSpice) c.score += c.spice_level * 0.2;
    c.score += likes(taste, c);
  }
  cands.sort((a, b) => b.score - a.score);
  const best = cands[0];
  if (!best) { askClarify(ctx, 'I found places but no single dish that fits. Want me to relax a filter?', ['Remove the time limit', 'Something else']); return; }
  // Several different dishes fit and nothing narrows it down: let them choose instead of guessing.
  const distinct = cands.filter((c, i) => cands.findIndex((x) => baseName(x.name) === baseName(c.name)) === i);
  const settled = (p.maxTotal && (!p.light || p.meal)) || p.maxEta || (p.light && p.meal) || ((p.light || p.meal) && (p.jain || p.vegOnly || p.cuisine)) || p.allergens.length || qty > 1 || relaxed || /\b(best|top)\b/i.test(p.raw);
  if (distinct.length > 2 && !settled) { ctx.say(hi(ctx) ? 'Yeh alag-alag options hain:' : 'A few different ones that suit you:'); offer(ctx, distinct.slice(0, 3), qty); return; }
  const why = (relaxed ? relaxed + ' ' : '') + `Rated ${best.rating}★${describeFilters(p, user) ? ', and fits' + describeFilters(p, user).slice(1) : ''}.`;
  await addAndPreview(ctx, best, qty, why);
  const others = [...new Set([...distinct, ...cands.filter((c) => c.restaurant_id !== best.restaurant_id)])].filter((c) => c.id !== best.id).slice(0, 2);
  if (others.length) ctx.dishes([best, ...others]);
}

function describeFilters(p: Parsed, user: any) {
  const bits: string[] = [];
  if (user.diet !== 'nonveg') bits.push(user.diet === 'eggetarian' ? 'eggetarian' : user.diet);
  const al = [...new Set([...(user.allergens ?? []), ...p.allergens])];
  if (al.length) bits.push(`no ${al.join(', ').replace('_', ' ')}`);
  if (p.maxTotal) bits.push(`under ₹${p.maxTotal}`);
  if (p.maxEta) bits.push(`within ${p.maxEta} min`);
  return bits.length ? `: ${bits.join(', ')}` : '';
}

async function unsafeReason(user: any, query: string, extra: string[]) {
  const cat = await catalogue();
  const q = query.split(' ');
  const matches = [...cat.dishes.values()].filter((d) => {
    const r = cat.restaurants.get(d.restaurant_id)!;
    const n = d.name.toLowerCase();
    return r.city === user.city && q.every((w) => n.includes(w));
  });
  if (!matches.length) return null;
  const verdicts = matches.map((d) => checkDish(d, user.diet, [...user.allergens, ...extra]));
  if (verdicts.some((v) => v.safe)) return null;
  const reasons = new Set<string>();
  verdicts.forEach((v) => v.codes.includes('ALLERGEN_CONFLICT') && reasons.add('allergen'));
  const hitAllergens = [...new Set(matches.flatMap((d) => d.allergens.filter((a) => [...user.allergens, ...extra].includes(a))))];
  const label = matches[0].name.replace(/\s*\(.*\)$/, '').toLowerCase();
  const cuisines = new Map<string, number>();
  for (const d of matches) { const c = cat.restaurants.get(d.restaurant_id)!.cuisine; cuisines.set(c, (cuisines.get(c) ?? 0) + 1); }
  const cuisine = [...cuisines.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const reason = hitAllergens.length
    ? `it contains ${hitAllergens.join(' and ').replace('_', ' ')}, and you're allergic to ${hitAllergens.length > 1 ? 'them' : 'it'}`
    : `it doesn't fit your ${user.diet} diet`;
  return { label, reason, cuisine };
}

async function alternatives(ctx: TurnCtx, p: Parsed, base: Record<string, unknown>, query: string, cuisine: string): Promise<DishCard[]> {
  const al = [...ctx.user.allergens, ...ctx.state.constraints.allergens];
  const triggers = new Set([...al.flatMap((a) => TRIGGER_WORDS[a] ?? []), ...(ctx.user.diet !== 'nonveg' ? NONVEG_WORDS : [])]);
  const altQuery = query.split(' ').filter((w) => !triggers.has(w) && w !== 'curry').join(' ');
  if (altQuery) {
    const s = await ctx.call('search_restaurants', { ...base, query: altQuery, max_price: base.max_price });
    if (s.ok && s.data.count) return dedupe(candidates(s.data)).slice(0, 3);
  }
  const s2 = await ctx.call('search_restaurants', { ...base, cuisine });
  if (s2.ok && s2.data.count) return dedupe(candidates(s2.data)).slice(0, 3);
  const s3 = await ctx.call('search_restaurants', { ...base, cuisine: undefined, limit: 10 });
  return s3.ok ? dedupe(mains(candidates(s3.data))).slice(0, 3) : [];
}

async function editCart(ctx: TurnCtx, p: Parsed, lessSpicy: boolean) {
  const { state } = ctx;
  const cart = await getCart(ctx);
  if (!cart || !cart.items.length) {
    askClarify(ctx, 'Your cart is empty. What should I add?', timeSuggestions());
    return;
  }
  const findItem = (words?: string) => {
    if (words) {
      const ws = words.toLowerCase().split(' ').filter((w) => w.length > 2 && !['the', 'one', 'dish'].includes(w));
      const hit = cart.items.find((i: any) => ws.some((w) => i.name.toLowerCase().includes(w.replace(/s$/, ''))));
      if (hit) return hit;
    }
    return cart.items.find((i: any) => i.dish_id === state.lastAdded) ?? cart.items[cart.items.length - 1];
  };

  if (p.makeIt || p.addMore) {
    const item = findItem();
    const n = p.makeIt ?? item.quantity + 1;
    const a = await ctx.call('add_to_cart', { dish_id: item.dish_id, quantity: n, set_quantity: true });
    if (!a.ok) { ctx.say(`I couldn't change that: ${a.error!.message}`); return; }
    await showPreview(ctx, 'Done.');
    return;
  }
  if (p.remove) {
    const item = findItem(p.remove);
    await ctx.call('add_to_cart', { dish_id: item.dish_id, quantity: 0, set_quantity: true });
    const c2 = await getCart(ctx);
    if (!c2?.items.length) { ctx.say(`Removed ${item.name}. Your cart is empty now. What would you like instead?`); ctx.options(timeSuggestions()); return; }
    await showPreview(ctx, `Removed ${item.name}.`);
    return;
  }
  // swap: "swap the paneer for something less spicy", "something cheaper", "make it less spicy"
  const item = findItem(p.swapFrom);
  const to = (p.swapTo ?? '').toLowerCase();
  const wantLessSpicy = lessSpicy || /less spicy|milder|mild|kam spicy|not spicy/.test(to);
  const wantCheaper = p.cheaper || /cheaper|sasta/.test(to);
  const toWords = parse(to, await dishVocab()).dishWords;
  const m = await ctx.call('get_menu', { restaurant_id: cart.restaurant.id });
  let pool: any[] = m.ok ? m.data.dishes.filter((d: any) => d.id !== item.dish_id && !cart.items.some((i: any) => i.dish_id === d.id)) : [];
  if (toWords.length) pool = pool.filter((d) => toWords.every((w) => d.name.toLowerCase().includes(w)));
  if (wantLessSpicy) pool = pool.filter((d) => d.spice_level < item.spice_level);
  if (wantCheaper) pool = pool.filter((d) => d.price < item.unit_price);
  if (state.constraints.maxTotal) pool = pool.filter((d) => d.price * item.quantity <= state.constraints.maxTotal!);
  const itemWords = item.name.toLowerCase().replace(/\s*\(.*\)/, '').split(' ');
  pool.sort((a, b) => {
    const sim = (d: any) => itemWords.filter((w: string) => d.name.toLowerCase().includes(w)).length;
    return sim(b) - sim(a) || b.rating - a.rating || Math.abs(a.price - item.unit_price) - Math.abs(b.price - item.unit_price);
  });
  let pick = pool[0];
  let where = cart.restaurant.name;
  if (!pick && toWords.length) {
    const s = await ctx.call('search_restaurants', { query: toWords.join(' '), ...(wantLessSpicy ? { max_spice: item.spice_level - 1 } : {}) });
    const c = s.ok ? candidates(s.data)[0] : null;
    if (c) { pick = c; where = c.restaurant; }
  }
  if (!pick && (wantLessSpicy || wantCheaper)) {
    const base = item.name.toLowerCase().replace(/\s*\(.*\)/, '').split(' ').pop();
    for (const q of [base, undefined]) {
      const s = await ctx.call('search_restaurants', { ...(q ? { query: q } : {}), ...(wantLessSpicy ? { max_spice: item.spice_level - 1 } : {}), ...(wantCheaper ? { max_price: item.unit_price - 1 } : {}) });
      const c = s.ok ? candidates(s.data).sort((a, b) => b.rating - a.rating)[0] : null;
      if (c) { pick = c; where = c.restaurant; break; }
    }
  }
  if (!pick) {
    ctx.say(`${cart.restaurant.name} has nothing ${wantLessSpicy ? 'less spicy' : wantCheaper ? 'cheaper' : 'like that'} that's safe for you. Keep ${item.name}, or should I look at other restaurants?`);
    ctx.options(['Keep it', 'Look elsewhere']);
    return;
  }
  const sameRestaurant = (pick.restaurant_id ?? cart.restaurant.id) === cart.restaurant.id;
  if (sameRestaurant) await ctx.call('add_to_cart', { dish_id: item.dish_id, quantity: 0, set_quantity: true });
  const a = await ctx.call('add_to_cart', { dish_id: pick.id, quantity: item.quantity, set_quantity: true, replace_cart: !sameRestaurant });
  if (!a.ok) { ctx.say(`I couldn't swap it: ${a.error!.message}`); return; }
  await showPreview(ctx, `Swapped ${item.name} (spice ${item.spice_level}/5) for ${pick.name} (spice ${pick.spice_level}/5, ₹${pick.price})${sameRestaurant ? '' : `, from ${where} since ${cart.restaurant.name} had nothing milder`}.`);
}

export { wordNum };
