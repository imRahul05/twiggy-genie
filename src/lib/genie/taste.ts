// What Genie knows about food: what kind of dish everything on the menus is, what people mean by a craving, and what this user tends to order.
// Every dish in the catalogue has an entry (a test checks this), so Genie can tell a syrupy sweet from a dry one without asking a model.
import { catalogue } from '../commerce';
import { getDb } from '../db';
import type { User } from '../users';

export type Kind = 'syrupy' | 'creamy' | 'drysweet' | 'choco' | 'gravy' | 'starter' | 'rice' | 'noodles' | 'dosa' | 'tiffin' | 'fried' | 'bread' | 'tangy' | 'pav' | 'roll' | 'salad' | 'bowl' | 'thali'
  | 'bir_veg' | 'bir_egg' | 'bir_chicken' | 'bir_mutton';

/** label: the button. say: how it reads inside a sentence. words: how people describe this kind once the craving is clear ("dry" means something else for sweets than for paneer). */
export const KINDS: Record<Kind, { label: string; say: string; words: RegExp }> = {
  syrupy: { label: 'Soft and syrupy', say: 'soft and syrupy', words: /\b(syrup\w*|wet|juicy|warm|hot|soaked|ras|chashni)\b/ },
  creamy: { label: 'Chilled and creamy', say: 'chilled and creamy', words: /\b(cream\w*|milky|cold|chilled|thand[ai]|fruity)\b/ },
  drysweet: { label: 'Dry and crunchy', say: 'dry and crunchy', words: /\b(dry|dried|sukh[ai]|crunchy|crispy)\b/ },
  choco: { label: 'Chocolatey', say: 'chocolatey', words: /\b(choco\w*|baked)\b/ },
  gravy: { label: 'In a rich gravy', say: 'a rich gravy', words: /\b(gravy|saucy|wet|rich|creamy|sabzi|curry)\b/ },
  starter: { label: 'A starter', say: 'a starter', words: /\b(starters?|dry|sukh[ai]|appetizers?|tossed)\b/ },
  rice: { label: 'With rice', say: 'a rice dish', words: /\b(rice|chawal)\b/ },
  noodles: { label: 'Noodles', say: 'noodles', words: /\bnoodles?\b/ },
  dosa: { label: 'Crispy dosa', say: 'a crispy dosa', words: /\b(crispy|crunchy|dosa)\b/ },
  tiffin: { label: 'Soft and steamed', say: 'something soft and steamed', words: /\b(soft|steamed|light|mild|idli)\b/ },
  fried: { label: 'Crispy and fried', say: 'something crispy', words: /\b(crispy|crunchy|fried)\b/ },
  bread: { label: 'With bread', say: 'something with bread', words: /\b(breads?|roti|rotis)\b/ },
  tangy: { label: 'Tangy chaat', say: 'a tangy chaat', words: /\b(tangy|khatt[ai]|sour|crunchy|crispy|chaat)\b/ },
  pav: { label: 'Buttery pav', say: 'a buttery pav', words: /\b(pav|buns?|soft|butter\w*)\b/ },
  roll: { label: 'A roll', say: 'a roll', words: /\b(rolls?|wraps?)\b/ },
  salad: { label: 'A fresh salad', say: 'a fresh salad', words: /\b(salads?|fresh|cold|raw)\b/ },
  bowl: { label: 'A warm bowl', say: 'a warm bowl', words: /\b(bowls?|warm|hot)\b/ },
  thali: { label: 'A full thali', say: 'a full thali', words: /\b(thali|full meal|filling)\b/ },
  bir_veg: { label: 'Veg biryani', say: 'veg', words: /\b(veg|veggie)\b/ },
  bir_egg: { label: 'Egg biryani', say: 'egg', words: /\b(egg|anda)\b/ },
  bir_chicken: { label: 'Chicken biryani', say: 'chicken', words: /\bchicken\b/ },
  bir_mutton: { label: 'Mutton biryani', say: 'mutton', words: /\bmutton\b/ },
};
export const BIRYANI: Kind[] = ['bir_veg', 'bir_egg', 'bir_chicken', 'bir_mutton'];
export const SWEET: Kind[] = ['syrupy', 'creamy', 'drysweet', 'choco'];

/** Every dish, by its name without the size: its kind, and one plain line about it. */
export const DISHES: Record<string, { kind: Kind; about: string }> = {
  'Gulab Jamun': { kind: 'syrupy', about: 'Soft, warm and soaked in syrup' },
  'Rasmalai': { kind: 'creamy', about: 'Soft paneer discs in chilled, sweet milk' },
  'Fruit Custard': { kind: 'creamy', about: 'Cold, creamy and fruity' },
  'Peanut Chikki': { kind: 'drysweet', about: 'Dry and crunchy, peanut and jaggery' },
  'Chocolate Brownie': { kind: 'choco', about: 'Dense baked chocolate' },
  'Paneer Butter Masala': { kind: 'gravy', about: 'Paneer in a creamy tomato gravy' },
  'Kadai Paneer': { kind: 'gravy', about: 'Paneer and peppers in a spiced gravy' },
  'Dal Makhani': { kind: 'gravy', about: 'Slow-cooked black lentils, buttery and mild' },
  'Butter Chicken': { kind: 'gravy', about: 'Chicken in a creamy tomato gravy' },
  'Rogan Josh': { kind: 'gravy', about: 'Mutton in a deep red gravy' },
  'Chettinad Chicken': { kind: 'gravy', about: 'Peppery, fiery chicken curry' },
  'Prawn Curry': { kind: 'gravy', about: 'Prawns in a coastal curry' },
  'Crab Masala': { kind: 'gravy', about: 'Crab in a thick, spicy masala' },
  'Chilli Paneer': { kind: 'starter', about: 'Paneer tossed in chilli and soy' },
  'Veg Manchurian': { kind: 'starter', about: 'Fried veg balls in a tangy soy sauce' },
  'Kung Pao Chicken': { kind: 'starter', about: 'Chicken stir-fried with chilli and peanut' },
  'Fish Fry': { kind: 'starter', about: 'Crisp, masala-coated fish' },
  'Schezwan Fried Rice': { kind: 'rice', about: 'Fried rice with a fiery schezwan kick' },
  'Egg Fried Rice': { kind: 'rice', about: 'Fried rice with egg' },
  'Jeera Rice': { kind: 'rice', about: 'Plain, fragrant cumin rice' },
  'Lemon Rice': { kind: 'rice', about: 'Light, tangy rice with peanuts' },
  'Veg Hakka Noodles': { kind: 'noodles', about: 'Stir-fried noodles with vegetables' },
  'Masala Dosa': { kind: 'dosa', about: 'Crisp dosa with a soft potato filling' },
  'Mysore Masala Dosa': { kind: 'dosa', about: 'Crisp dosa with a spicy red chutney' },
  'Idli Sambar': { kind: 'tiffin', about: 'Soft steamed idlis with sambar' },
  'Rava Upma': { kind: 'tiffin', about: 'Soft, mild semolina, easy to eat' },
  'Medu Vada': { kind: 'fried', about: 'Crisp outside, fluffy inside' },
  'Aloo Paratha': { kind: 'bread', about: 'Flatbread stuffed with spiced potato' },
  'Chole Bhature': { kind: 'bread', about: 'Spicy chickpeas with puffy fried bread' },
  'Pani Puri': { kind: 'tangy', about: 'Crisp puris with tangy, spicy water' },
  'Bhel Puri': { kind: 'tangy', about: 'Crunchy puffed rice with tangy chutney' },
  'Pav Bhaji': { kind: 'pav', about: 'Buttery pav with spiced mashed veg' },
  'Vada Pav': { kind: 'pav', about: 'Fried potato vada in a soft bun' },
  'Dabeli': { kind: 'pav', about: 'Sweet, spicy potato in a toasted bun' },
  'Chicken Kathi Roll': { kind: 'roll', about: 'Spiced chicken wrapped in a paratha' },
  'Quinoa Salad': { kind: 'salad', about: 'Light, fresh and not spicy' },
  'Paneer Tikka Salad': { kind: 'salad', about: 'Grilled paneer over fresh veg' },
  'Sprouts Chaat': { kind: 'salad', about: 'Crunchy sprouts, lightly tangy' },
  'Millet Khichdi': { kind: 'bowl', about: 'Warm, soft and gentle' },
  'Grilled Chicken Bowl': { kind: 'bowl', about: 'Lean grilled chicken, not spicy' },
  'Veg Thali': { kind: 'thali', about: 'A bit of everything on one plate' },
  'Veg Dum Biryani': { kind: 'bir_veg', about: 'Slow-cooked rice with vegetables' },
  'Paneer Biryani': { kind: 'bir_veg', about: 'Fragrant rice layered with paneer' },
  'Egg Biryani': { kind: 'bir_egg', about: 'Fragrant rice with masala eggs' },
  'Hyderabadi Chicken Biryani': { kind: 'bir_chicken', about: 'Spicy layered rice with chicken' },
  'Mutton Biryani': { kind: 'bir_mutton', about: 'Rich, spicy rice with mutton' },
};
export const baseName = (n: string) => n.replace(/\s*\(.*\)$/, '');
export const dishInfo = (name: string) => DISHES[baseName(name)];
export const namesOf = (kinds: Kind[]) => Object.keys(DISHES).filter((n) => kinds.includes(DISHES[n].kind));

/** Kinds the message describes, among those that make sense for the craving. */
export const kindsIn = (msg: string, among: Kind[]) => among.filter((k) => KINDS[k].words.test(msg.toLowerCase()));

// ---------- foods people ask for that no menu here has ----------
const MISSING: [RegExp, Kind[]][] = [
  [/\b(jalebis?|rasgullas?|rosogollas?|imartis?|malpuas?|halwas?|cham ?cham)\b/, ['syrupy', 'creamy']],
  [/\b(so[ah]?n ?pap[dr]i|kaju (?:katli|barfi)|barfis?|burfis?|laddoos?|laddus?|ladoos?|ladd?u|pedas?|gajak)\b/, ['drysweet', 'syrupy', 'creamy']],
  [/\b(ice ?creams?|kulfis?|kheer|rabri|rabdi|phirni|shrikhand|puddings?|falooda|milk ?shakes?|smoothies?|lassi|cold coffee|cold drinks?)\b/, ['creamy']],
  [/\b(cakes?|pastr(?:y|ies)|cookies?|donuts?|doughnuts?|waffles?|tiramisu)\b/, ['choco', 'creamy']],
  [/\b(samosas?|kachoris?|pakoras?|pakodas?|bhajiyas?|fries|french fries)\b/, ['fried', 'pav', 'tangy']],
  [/\b(momos?|spring rolls?|dim ?sums?|tandoori|kebabs?|kababs?)\b/, ['starter', 'roll']],
  [/\b(pizzas?|burgers?|sandwich(?:es)?)\b/, ['pav', 'roll', 'bread']],
  [/\b(shawarmas?|frankies?|wraps?)\b/, ['roll', 'pav']],
  [/\b(pasta|maggi|ramen|chow ?mein|spaghetti)\b/, ['noodles']],
  [/\b(naans?|rotis?|kulchas?|puris? bhaji)\b/, ['bread']],
  [/\b(rajma|kadhi|korma|palak paneer|shahi paneer|malai kofta|kofta)\b/, ['gravy']],
  [/\b(poha|dhokla|appam)\b/, ['tiffin']],
  [/\buttapams?\b/, ['dosa', 'tiffin']],
  [/\b(pulao|pulav)\b/, ['rice', 'bir_veg']],
  [/\bsoups?\b/, ['bowl', 'tiffin']],
];

// ---------- moods and moments ----------
export const MOODS: Record<string, { re: RegExp; lead: string; names: string[] }> = {
  chai: { re: /\b(with|saath|ke saath)\b.{0,12}\b(chai|tea|coffee)\b|\b(chai|tea|coffee)\b.{0,6}\b(ke saath|time)\b|\bevening snacks?\b/, lead: 'Good with chai:', names: ['Vada Pav', 'Medu Vada', 'Bhel Puri', 'Dabeli', 'Pav Bhaji'] },
  gentle: { re: /\b(upset stomach|stomach (?:ache|is)|not feeling well|unwell|i'?m sick|feeling sick|fever|easy to digest|pet kharab|tabiyat)\b/, lead: 'Soft, mild food is easier when you feel low:', names: ['Millet Khichdi', 'Idli Sambar', 'Rava Upma', 'Jeera Rice'] },
  comfort: { re: /\b(comfort(?:ing)?(?: food)?|bad day|long day|feeling (?:low|sad|down)|homely|home ?style|ghar jaisa|ghar ka)\b/, lead: 'Something warm and comforting:', names: ['Dal Makhani', 'Millet Khichdi', 'Paneer Butter Masala', 'Butter Chicken', 'Idli Sambar', 'Pav Bhaji'] },
  protein: { re: /\b(protein|gym|post ?workout|after (?:a |my )?workout)\b/, lead: 'Good for protein:', names: ['Grilled Chicken Bowl', 'Paneer Tikka Salad', 'Sprouts Chaat', 'Chilli Paneer', 'Fish Fry'] },
  rainy: { re: /\b(rainy|raining|baarish|barish|monsoon)\b/, lead: 'Made for rain:', names: ['Vada Pav', 'Medu Vada', 'Pav Bhaji', 'Veg Manchurian', 'Masala Dosa'] },
  cooling: { re: /\b(cooling|refreshing|hot day|so hot (?:today|outside)|garmi)\b/, lead: 'Cool and light:', names: ['Fruit Custard', 'Rasmalai', 'Quinoa Salad', 'Sprouts Chaat'] },
  sharing: { re: /\b(finger ?food|to share|we can share|for sharing|party|(?:with|for) (?:my )?friends|match (?:tonight|night|time)|watching (?:the |a )?(?:\w+ )?match)\b/, lead: 'Easy to share:', names: ['Chilli Paneer', 'Veg Manchurian', 'Medu Vada', 'Pani Puri', 'Bhel Puri', 'Chicken Kathi Roll', 'Fish Fry', 'Vada Pav'] },
  filling: { re: /\b(filling|something heavy|heavy food|starving|very hungry|super hungry|bahut bhook|pet bhar\w*)\b/, lead: 'These will fill you up:', names: ['Veg Thali', 'Chole Bhature', 'Hyderabadi Chicken Biryani', 'Veg Dum Biryani', 'Paneer Biryani', 'Aloo Paratha', 'Pav Bhaji'] },
  crispy: { re: /\b(crispy|crunchy|kurkur[ai])\b/, lead: 'Crisp ones:', names: ['Masala Dosa', 'Medu Vada', 'Pani Puri', 'Fish Fry', 'Bhel Puri', 'Vada Pav'] },
  tangy: { re: /\b(tangy|khatt[ai]|sour)\b/, lead: 'Tangy ones:', names: ['Pani Puri', 'Bhel Puri', 'Lemon Rice', 'Veg Manchurian', 'Sprouts Chaat'] },
  kids: { re: /\b(for (?:my |the )?(?:kids?|child|children|son|daughter)|bachch?[oe]n?)\b/, lead: 'Mild ones kids usually like:', names: ['Veg Hakka Noodles', 'Masala Dosa', 'Idli Sambar', 'Aloo Paratha', 'Fruit Custard'] },
};
const MEALS: Record<string, Kind[]> = {
  breakfast: ['dosa', 'tiffin', 'fried', 'bread'],
  snack: ['fried', 'tangy', 'pav', 'roll', 'starter'],
  meal: ['gravy', 'rice', 'noodles', 'dosa', 'tiffin', 'bread', 'salad', 'bowl', 'thali', 'bir_veg', 'bir_egg', 'bir_chicken', 'bir_mutton', 'pav', 'roll'],
};
/** Kinds that make sense for a meal: nobody means a dessert when they ask for dinner. */
export const mealKinds = (meal: string) => MEALS[/breakfast|nashta|brunch/.test(meal) ? 'breakfast' : /snack/.test(meal) ? 'snack' : 'meal'];

export interface Craving { kinds?: Kind[]; /** A food no menu here has, as the user wrote it. */ missing?: string; mood?: string; /** "Surprise me", "you choose". */ surprise?: boolean }

/** What the user is after, beyond dish names. `sweet`: the message asks for a dessert. */
export function readCraving(s: string, sweet: boolean): Craving {
  const byLabel = (Object.keys(KINDS) as Kind[]).find((k) => !BIRYANI.includes(k) && KINDS[k].label.toLowerCase() === s.replace(/[.!?]+$/, ''));
  if (byLabel) return { kinds: [byLabel] };
  const surprise = /\b(surprise me|you (?:choose|pick|decide)|your choice|anything (?:is fine|works|good)|kuch bhi)\b/.test(s) || undefined;
  const mood = Object.keys(MOODS).find((m) => MOODS[m].re.test(s));
  if (mood && !sweet) return { mood, surprise };
  for (const [re, kinds] of MISSING) { const m = re.exec(s); if (m) return { missing: m[0], kinds }; }
  if (sweet) { const kinds = kindsIn(s, SWEET); if (kinds.length) return { kinds }; }
  return { surprise };
}

// ---------- what this user tends to order ----------
export interface Taste { orders: number; dishes: Map<string, number>; kinds: Map<Kind, number>; /** Average spice of what they order, sweets left out. */ spice?: number }

export async function tasteOf(user: User): Promise<Taste> {
  const [db, cat] = await Promise.all([getDb(), catalogue()]);
  const rows = await db.query('select items from orders where user_id = $1 and cancelled_at is null order by placed_at desc limit 50', [user.id]);
  const t: Taste = { orders: rows.length, dishes: new Map(), kinds: new Map() };
  const spice: number[] = [];
  for (const o of rows) for (const it of (typeof o.items === 'string' ? JSON.parse(o.items) : o.items)) {
    const d = cat.dishes.get(it.dish_id);
    const kind = d && dishInfo(d.name)?.kind;
    if (!d || !kind) continue;
    // Counted once per order: ten biryanis for the office is one choice, not ten.
    t.dishes.set(baseName(d.name), (t.dishes.get(baseName(d.name)) ?? 0) + 1);
    t.kinds.set(kind, (t.kinds.get(kind) ?? 0) + 1);
    if (!SWEET.includes(kind)) spice.push(d.spice_level);
  }
  if (spice.length) t.spice = spice.reduce((a, b) => a + b, 0) / spice.length;
  return t;
}

/** How well a dish fits what they usually order: 0 for a new user, up to about 1.5. Never decides safety. */
export function likes(t: Taste, d: { name: string; spice_level: number }) {
  const info = dishInfo(d.name);
  if (!t.orders || !info) return 0;
  const seen = Math.min(t.dishes.get(baseName(d.name)) ?? 0, 3) * 0.25 + Math.min(t.kinds.get(info.kind) ?? 0, 3) * 0.25;
  const spice = t.spice === undefined || SWEET.includes(info.kind) ? 0 : Math.abs(d.spice_level - t.spice) * 0.15;
  return seen - spice;
}

/** One line under a dish: that they had it before, or what it is like. */
export function noteFor(name: string, t?: Taste) {
  const about = dishInfo(name)?.about ?? '';
  return t?.dishes.get(baseName(name)) ? `You've had this before. ${about}` : about;
}

/** For the model's prompt. */
export function tasteLine(t: Taste) {
  if (!t.orders) return 'New user, no past orders.';
  const top = [...t.dishes].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n, c]) => `${n} (${c}x)`).join(', ');
  return `Has ordered: ${top}.${t.spice === undefined ? '' : ` Usual spice level about ${Math.round(t.spice)} of 5.`}`;
}
/** For the model's prompt: only dishes this user can eat and order now, so it has nothing unsafe to suggest. */
export const menuGuide = (near: { name: string }[]) => [...new Set(near.map((d) => baseName(d.name)))].map((n) => `${n}: ${DISHES[n]?.about.toLowerCase() ?? 'no description'}`).join('; ');
export const avoids = (name: string, avoid: string[]) => avoid.some((w) => name.toLowerCase().split(/\W+/).includes(w));
