// Someone names another city, or asks to change where food goes. The address is never changed from the chat: Genie points to the location panel, where the user decides.
import { CITIES, normaliseCity } from '../geo';
import type { TurnCtx } from './engine';

const NAMES = 'bengaluru|bangalore|mumbai|bombay|new delhi|delhi|hyderabad|chennai|madras|pune';
// "in Mumbai", "Pune mein", or only the name. Not "Bombay sandwich", "Hyderabadi biryani" or "in Delhi style".
const NAMED = new RegExp(`\\b(?:in|at|to|from|near|reached) (${NAMES})\\b(?! (?:style|type|special|wal[aei])\\b)|\\b(${NAMES}) (?:me|mein|main|mai)\\b|^(?:i'?m |i am )?(${NAMES})[.!]?$`, 'i');
const CHANGE = /\b(?:change|update|set|wrong|badlo|badal\w*|galat)\b.{0,20}\b(?:location|city|address|pata|shehar)\b|\b(?:location|city|address|pata|shehar)\b.{0,20}\b(?:change|wrong|badlo|badal\w*|galat)\b/i;

/** The other city a message names, 'change' for a wish to move, or null. */
export function otherPlace(msg: string, city: string): string | null {
  const m = NAMED.exec(msg.trim());
  const named = normaliseCity(m?.[1] ?? m?.[2] ?? m?.[3]);
  if (named && named !== city) return named;
  return CHANGE.test(msg) ? 'change' : null;
}

export function answerPlace(ctx: TurnCtx): boolean {
  const { user, state } = ctx; const to = otherPlace(ctx.msg, user.city);
  if (!to) return false;
  const hi = state.hinglish;
  state.awaiting = null;
  if (to === 'change') {
    ctx.say(hi ? `Abhi delivery ${user.address} par hai. Neeche tap karke badal sakte hain.` : `I'm delivering to ${user.address} right now. Tap below to change it.`);
    ctx.options(['Change location']);
  } else {
    ctx.say(hi ? `Abhi delivery ${user.city} mein set hai. ${to} mein mangwana hai to neeche tap karein.` : `You're set to get food in ${user.city}. To order in ${to}, tap below.`);
    ctx.options([`Deliver to ${to}`]);
  }
  return true;
}

/** The chips above, read back by the app: which city the panel should start with. Undefined when the text is an ordinary message. */
export function placeChip(text: string): { city?: string } | undefined {
  if (/^change location$/i.test(text)) return {};
  const m = /^deliver to (\w+)$/i.exec(text);
  const city = m && CITIES.find((c) => c.toLowerCase() === m[1].toLowerCase());
  return city ? { city } : undefined;
}
