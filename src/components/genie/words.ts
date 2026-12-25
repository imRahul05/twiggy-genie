// Plain words for codes the server uses.
const STATUS: Record<string, { short: string; long: string }> = {
  PLACED: { short: 'Order placed', long: 'Waiting for the restaurant to accept' },
  ACCEPTED: { short: 'Accepted', long: 'The restaurant accepted your order' },
  PREPARING: { short: 'Being cooked', long: 'Your food is being cooked' },
  OUT_FOR_DELIVERY: { short: 'On the way', long: 'Your food is on the way' },
  DELIVERED: { short: 'Delivered', long: 'Delivered. Enjoy your meal!' },
  CANCELLED: { short: 'Cancelled', long: 'This order was cancelled' },
};
export const STEP_WORDS = ['Placed', 'Accepted', 'Cooking', 'On the way', 'Delivered'];
export const STEPS = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'];
export const statusWords = (s: string) => STATUS[s] ?? { short: s, long: s };
export const isLive = (s: string) => !['DELIVERED', 'CANCELLED'].includes(s);

export const dietWord = (d: string) => ({ veg: 'Veg', jain: 'Jain', eggetarian: 'Veg + egg', nonveg: 'Veg + non-veg' })[d] ?? d;
export const allergenWord = (a: string) => a.replace('_', ' ');

export interface Step { id: string; name: string; ok?: boolean; summary?: string }
/** The tool-call trace, told as what Genie did. Steps that didn't work out are left out: Genie's reply already explains those. */
export function stepWords(steps: Step[]): string[] {
  const out = steps.filter((s) => s.ok).map(({ name, summary = '' }) => {
    if (name === 'search_restaurants') {
      const n = /^(\d+) places/.exec(summary)?.[1];
      const hid = /hid (\d+)/.exec(summary)?.[1];
      if (!Number(n)) return 'Searched open restaurants near you, and nothing matched';
      return `Found ${n} open ${n === '1' ? 'restaurant' : 'restaurants'} near you${hid ? `, and left out ${hid} dishes that don't suit you` : ''}`;
    }
    if (name === 'get_menu') return `Read the menu at ${summary.split(':')[0]}`;
    if (name === 'add_to_cart') return summary.split(' · ')[0].replace(/^Added/, 'Put').replace(/^(Put.*)$/, '$1 in your cart').replace(/^(Removed.*)$/, '$1 from your cart');
    return ({ preview_order: 'Added up the bill with delivery and tax', place_order: 'Placed the order after your yes', track_order: 'Checked where your order is', cancel_order: 'Cancelled the order', get_profile: 'Looked at what you usually order' } as Record<string, string>)[name] ?? '';
  });
  return [...new Set(out.filter(Boolean))];
}

const WORKING: Record<string, string> = {
  search_restaurants: 'Finding dishes near you', get_menu: 'Reading the menu', add_to_cart: 'Updating your cart', view_cart: 'Checking your cart',
  preview_order: 'Adding up your bill', place_order: 'Placing your order', track_order: 'Checking on your order', cancel_order: 'Cancelling your order',
  get_profile: 'Remembering what you like',
};
export const workingWords = (tool?: string) => (tool && WORKING[tool]) || 'Thinking';
