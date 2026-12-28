// Small deterministic language layer used by the code guards (yes/no) and by the offline planner.
// Handles English and common Hinglish.
import { normaliseAllergen } from '../safety';
import { normaliseCuisine } from '../commerce';
import { isHinglish } from './hinglish';

export { isHinglish };

const clean = (s: string) => s.toLowerCase().replace(/[’']/g, "'").replace(/[^\p{L}\p{N}₹'\s.,?!-]/gu, ' ').replace(/\s+/g, ' ').trim();

const YES_START = /^(yes|yeah|yea|yep|yup|ya|yess+|sure|ok|okay|okk+|k|confirm|confirmed|go ahead|go for it|place it|place the order|place order|order it|order now|do it|book it|haan|haa|han|ha|haanji|haan ji|ji|ji haan|theek hai|thik hai|theek|kar do|kardo|order karo|order kar do|chalega|chalo|bilkul|done|sounds good|perfect|great|y|absolutely|of course|please do|yes please|हाँ|हां|जी)\b/;
const NEG_ANY = /\b(no|not|don't|dont|nahi|nahin|nai|mat|wait|ruko|ruk|cancel|change|but|instead|swap|remove|replace|less|more|add|make it|without|except)\b/;
const NO_START = /^(no|nope|nah|nahi|nahin|nai|mat|don't|do not|dont|stop|ruko|ruk jao|wait|not now|leave it|rehne do|cancel(?: it| that| this)?$|never ?mind|forget it|no thanks|nahi chahiye|नहीं)\b/;

export function isYes(msg: string) {
  const s = clean(msg).replace(/[.,!?]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s || s.length > 60) return false;
  if (!YES_START.test(s)) return false;
  const rest = s.replace(YES_START, '');
  return !NEG_ANY.test(rest);
}
export function isNo(msg: string) {
  const s = clean(msg).replace(/[.,!?]/g, ' ').trim();
  if (!s || s.length > 50) return false;
  if (!NO_START.test(s)) return false;
  const rest = s.replace(NO_START, '').trim();
  return !/\b(make|swap|change|add|remove|instead|less|more|cheaper|spicy)\b/.test(rest);
}

/** Unwell, or asking for plain food: only gentle dishes will do. */
export const UNWELL = /\b(unwell|sick(?! of)|ill|fever|bukhar|stomach|tummy|acidity|nausea|nauseous|vomit\w*|loose motions?|upset|digest|tabiyat|pet (?:kharab|dard|theek|thik|mein|me)|plain|bland|not (feeling )?(so |too |very )?(well|good))\b/i;

/** "Review my order", "show the bill", and the "Keep it" button after a failed swap. */
export const WANTS_BILL = /^(preview|review|show|see|what'?s)\b.{0,20}\b(order|bill|total|cart)\b|^(checkout|keep it)$/i;

const NUMS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, dozen: 12, couple: 2, ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, che: 6, saat: 7, aath: 8, nau: 9, das: 10, single: 1, double: 2 };
export function wordNum(w?: string): number | undefined {
  if (!w) return undefined;
  if (/^\d+$/.test(w)) return parseInt(w, 10);
  return NUMS[w];
}

const KEEP_ORDER = /\b(?:don[’']?t|do not|not|never|didn[’']?t|without)(?: \w+){0,2} cancel|\bcancel(?: \w+)? (?:mat|nahi|nahin|na|not)\b|\b(?:mat|nahi|nahin|na) cancel\b/;
const CANCEL_QUESTION = /\b(?:can i|could i|may i|should i|how|what|when|why|if|did|possible|kaise|kya)\b.*\bcancel\b/;

export interface Parsed {
  raw: string;
  dishWords: string[];
  /** Foods they don't want: "not custard", "bored of dal and paneer". */
  avoid: string[];
  cuisine?: string;
  maxTotal?: number;
  maxEta?: number;
  minSpice?: number;
  maxSpice?: number;
  vegOnly?: boolean;
  jain?: boolean;
  allergens: string[];
  quantity?: number;
  servesTwo?: boolean;
  restaurant?: string;
  light?: boolean;
  meal?: string;
  usual?: boolean;
  track?: boolean;
  cancelOrder?: boolean;
  /** Talks about cancelling without asking for it: "don't cancel my order" or "can I cancel my order later?". */
  aboutCancel?: 'keep' | 'question';
  greeting?: boolean;
  makeIt?: number;
  swapFrom?: string;
  swapTo?: string;
  remove?: string;
  cheaper?: boolean;
  addMore?: boolean;
  hinglish: boolean;
}

/** The food in "something dry like soan papdi" or "jalebi jaisa kuch", when no dish has any of those words. Small models often miss it. */
export function likeUnsold(msg: string, dishVocab: Set<string>): string | undefined {
  const s = msg.toLowerCase().trim();
  const m = /\blike (?:an? |some )?([a-z]+(?: [a-z]+)?)\s*[.!?]*$/.exec(s) ?? /(?:kuch |something )?([a-z]+(?: [a-z]+)?) jais[aei]\b/.exec(s);
  const food = m?.[1];
  if (!food || !/\b(something|anything|some|kuch|want|need|craving|chahiye)\b/.test(s)) return undefined;
  const words = food.split(' ');
  if (words.some((w) => w.length < 4 || dishVocab.has(w) || dishVocab.has(w.replace(/s$/, '')) || /^(this|that|these|those|what|last|time|usual|before|yesterday|home|homemade|mine|your|mother|street|restaurant|food|foods|dish|meal|snacks?|sweets?|desserts?|breakfast|lunch|dinner|always|kuch|something)$/.test(w))) return undefined;
  const p = parse(food, dishVocab);
  return p.cuisine || p.minSpice || p.maxSpice || p.light || p.meal || p.allergens.length ? undefined : food;
}

export function parse(msg: string, dishVocab: Set<string>): Parsed {
  const s = clean(msg);
  const p: Parsed = { raw: msg, dishWords: [], avoid: [], allergens: [], hinglish: isHinglish(msg) };

  // budget
  const price = /(?:under|below|less than|within|upto|up to|max(?:imum)?|budget(?: of| is)?|not more than|no more than|<=?)\s*(?:rs\.?|₹|inr|rupees)?\s*(\d{2,5})\b(?!\s*(?:min|hour|hr))/.exec(s)
    ?? /(?:rs\.?|₹|inr)?\s*(\d{2,5})\s*(?:rs|rupees|₹)?\s*(?:ke under|ke andar|se kam|tak|ke neeche|ke niche|or less|max)\b/.exec(s);
  if (price) p.maxTotal = parseInt(price[1], 10);
  // time
  const eta = /(?:in|within|under|before|less than)\s*(\d{1,3})\s*(?:min|mins|minute|minutes)\b/.exec(s) ?? /(\d{1,3})\s*(?:min|mins|minute|minutes)\s*(?:mein|me|ke andar)\b/.exec(s);
  if (eta) p.maxEta = parseInt(eta[1], 10);
  else if (/\b(jaldi|asap|quick(?:ly)?|fast|hurry|urgent|abhi)\b/.test(s)) p.maxEta = 35;
  // spice
  if (/\b(?:not|no|don'?t|doesn'?t|can'?t|cannot|without|avoid|never)\b(?: \w+){0,3} (?:spicy|spice|spices|teekha|tikha|mirch(?:i)?|chilli)\b|\b(less spicy|not spicy|non spicy|non-spicy|mild|kam spicy|kam teekha|kam tikha|no spice|bland)\b/.test(s)) p.maxSpice = 2;
  else if (/\b(very spicy|extra spicy|super spicy|bahut teekha|bahut spicy|fiery)\b/.test(s)) p.minSpice = 4;
  else if (/\b(spicy|teekha|tikha|hot|chatpata)\b/.test(s)) p.minSpice = 3;
  // diet words
  if (/\b(?<!non[ -])(veg|vegetarian|pure veg|shakahari)\b/.test(s) && !/\bnon[ -]?veg/.test(s)) p.vegOnly = true;
  if (/\bjain\b/.test(s)) p.jain = true;
  // allergens: "no peanuts", "without dairy", "allergic to soy", "gluten free", "nut-free"
  for (const m of s.matchAll(/\b(?:no|without|allergic to|allergy to|avoid|bina|free from|except)\s+((?:[a-z]+(?:\s+[a-z]+)?))/g)) {
    for (const w of [m[1], m[1].split(' ')[0]]) { const a = normaliseAllergen(w); if (a && !/\bspice/.test(m[1])) { p.allergens.push(a); break; } }
  }
  for (const m of s.matchAll(/\b([a-z]+)[ -]free\b/g)) { const a = normaliseAllergen(m[1]); if (a) p.allergens.push(a); }
  for (const m of s.matchAll(/\b([a-z]+) allergy\b/g)) { const a = normaliseAllergen(m[1]); if (a) p.allergens.push(a); }
  // Hindi puts the "no" after the food: "peanut se allergy hai", "doodh nahi chahiye"
  for (const m of s.matchAll(/\b([a-z]+) (?:(?:se|ki|ka) allergy|nahi|nahin|mat)\b/g)) { const a = normaliseAllergen(m[1]); if (a) p.allergens.push(a); }
  p.allergens = [...new Set(p.allergens)];
  // cuisine
  const noSweet = /\b(no|not|not too|less|without) (sweets?|dessert|desserts|meetha)\b/.test(s);
  for (const c of ['south indian', 'north indian', 'street food', 'chinese', 'indo chinese', 'healthy', 'seafood', 'sea food', 'dessert', 'desserts', 'sweets', 'sweet', 'mithai', 'meetha', 'chaat', 'punjabi', 'coastal', 'salad']) {
    if (noSweet && /sweet|dessert|mithai|meetha/.test(c)) continue;
    if (new RegExp(`\\b${c}\\b`).test(s)) { p.cuisine = normaliseCuisine(c === 'meetha' ? 'dessert' : c === 'indo chinese' ? 'chinese' : c) ?? undefined; break; }
  }
  if (/\b(light|halka|halki|healthy|not (?:too |very |so )?heavy|(?:had|ate) a (?:very |really |big )*(?:heavy|big) \w+)\b/.test(s)) p.light = true;
  const meal = /\b(breakfast|nashta|lunch|dinner|snack|snacks|brunch)\b/.exec(s); if (meal) p.meal = meal[1];
  // dish words (only words that exist in the catalogue's dish names), excluding allergen words that follow a "no/without"
  const negated = new Set<string>();
  for (const m of s.matchAll(/\b(?:no|without|allergic to|avoid|bina)\s+([a-z]+)/g)) negated.add(m[1]);
  for (const m of s.matchAll(/\b(?:not|no|without|except|avoid|bored of|tired of|sick of|had enough|don'?t want|do not want|bina)\s+(?:any |more |the |of )?([a-z]+)(?:\s+(?:and|or|aur|ya)\s+([a-z]+))?/g)) {
    for (const w of [m[1], m[2]]) if (w && w !== 'chilli' && dishVocab.has(w)) { p.avoid.push(w); negated.add(w); }
  }
  for (const w of s.replace(/[.,!?]/g, ' ').split(' ')) {
    const st = w.replace(/(ies)$/, 'y').replace(/(es|s)$/, (x) => (dishVocab.has(w.slice(0, -x.length)) ? '' : x));
    const word = dishVocab.has(w) ? w : dishVocab.has(st) ? st : dishVocab.has(w.replace(/s$/, '')) ? w.replace(/s$/, '') : null;
    if (word && !negated.has(w) && !p.dishWords.includes(word)) p.dishWords.push(word);
  }
  // quantity
  const q = /\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|ek|do|teen|char|chaar|paanch|das|a couple of|couple of)\s+(?:x\s+)?(?:plates? of\s+|portions? of\s+)?([a-z]+)/.exec(s);
  if (q) {
    const n = wordNum(q[1].replace(/^a couple of|^couple of/, 'couple'));
    const next = q[2];
    if (n && n <= 50 && (dishVocab.has(next) || dishVocab.has(next.replace(/s$/, '')) || /plate|portion/.test(q[0])) && !(q[1] === 'do' && !p.hinglish)) p.quantity = n;
  }
  if (/\bfor (two|2|do log|both of us|us two)\b/.test(s)) { p.servesTwo = true; p.quantity = p.quantity ?? 2; }
  // restaurant name: "from Spice House 7"
  const r = /\bfrom\s+([a-z]+(?:\s+[a-z]+)?\s+\d{1,3})\b/.exec(s); if (r) p.restaurant = r[1];
  // other intents
  if (/\b(usual|same as last time|same again|repeat (my )?(last )?order|phir se|dobara|wahi|my regular)\b/.test(s)) p.usual = true;
  if (/\b(where is|where's|track|status|kab aayega|kab ayega|kahan hai|how long|eta of my|is my order)\b/.test(s)) p.track = true;
  if (/\bcancel\b.*\border\b|\border\b.*\bcancel\b|^cancel( it| that| this)?( please)?$/.test(s)) {
    // Cancelling can't be undone, so only a plain request does it.
    if (KEEP_ORDER.test(s)) p.aboutCancel = 'keep';
    else if (CANCEL_QUESTION.test(s)) p.aboutCancel = 'question';
    else p.cancelOrder = true;
  }
  if (/^(hi|hello|hey|hii+|namaste|good (morning|afternoon|evening))\b/.test(s) && s.length < 25) p.greeting = true;
  const mk = /\bmake (?:it|that|them|this)\s+(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|ek|do|teen|char|paanch)\b/.exec(s)
    ?? /\b(\d{1,2}|two|three|four|five|do|teen|char)\s+(?:of them|of those|kar do|karo)\b/.exec(s);
  if (mk) p.makeIt = wordNum(mk[1]);
  if (/\b(one more|ek aur|add another|another one)\b/.test(s)) p.addMore = true;
  const sw = /\b(?:swap|replace|change)\s+(?:the\s+)?([a-z]+(?:\s+[a-z]+)?)\s+(?:for|with|to)\s+(.+)$/.exec(s);
  if (sw) { p.swapFrom = sw[1]; p.swapTo = sw[2]; }
  const rm = /\b(?:remove|delete|drop|hata do|hatao)\s+(?:the\s+)?([a-z]+(?:\s+[a-z]+)?)/.exec(s); if (rm) p.remove = rm[1];
  if (/\b(cheaper|less expensive|sasta|budget option)\b/.test(s)) p.cheaper = true;
  return p;
}

export function hasFoodSignal(p: Parsed) {
  return !!(p.dishWords.length || p.cuisine || p.minSpice || p.maxSpice || p.maxTotal || p.maxEta || p.allergens.length || p.restaurant || p.usual || p.light || p.jain || p.meal || p.vegOnly || UNWELL.test(p.raw));
}
