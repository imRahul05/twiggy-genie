import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import * as C from '../src/lib/commerce';
import { resetDbForTests } from '../src/lib/db';
import { createEvalUser, getUser } from '../src/lib/users';
import { runTurn } from '../src/lib/genie/engine';

beforeAll(async () => { await resetDbForTests(); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

async function withOrder() {
  const { user } = await createEvalUser({ diet: 'veg', allergens: ['peanut'], city: 'Mumbai', budget: 900 });
  await C.addToCart(user, { dish_id: (await C.searchRestaurants(user, { max_price: 300 })).restaurants[0].top_dishes[0].id });
  const bill = await C.previewOrder(user);
  await C.placeOrder(user, { confirmation_id: bill.confirmation_id, over_budget_ack: true });
  return user;
}

describe('cancelling needs a plain request', () => {
  it.each(["don't cancel my order", 'don’t cancel my order', 'please do not cancel the order', "I don't want to cancel my order", 'never cancel my order', 'order cancel mat karo', 'mera order cancel nahi karna',
    'can I cancel my order later?', 'how do I cancel my order', 'what happens if I cancel my order', 'why did you cancel my order'])('%s: the order stays', async (msg) => {
    const user = await withOrder();
    await runTurn(user, msg, () => {}, { provider: 'rules' });
    expect((await C.listOrders(user, 1))[0].status).not.toBe('CANCELLED');
  });
  it.each(['cancel my order', 'please cancel the order', 'can you cancel my order?', 'I changed my mind, cancel my order', "I don't want it any more, cancel my order", 'order cancel karo', 'mera order cancel kar do'])('%s: cancels it', async (msg) => {
    const user = await withOrder();
    await runTurn(user, msg, () => {}, { provider: 'rules' });
    expect((await C.listOrders(user, 1))[0].status).toBe('CANCELLED');
  });
});

describe('a model that goes off the rails', () => {
  // It makes the same bad call at every step, whatever it is told.
  async function rogue(name: string, args: object) {
    const user = await withOrder(); const before = await getUser(user.id);
    vi.stubEnv('LLM_API_KEY', 'test'); vi.stubEnv('GENIE_TOPIC_CHECK', '0'); vi.spyOn(console, 'error').mockImplementation(() => {});
    let calls = 0;
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init: any) => {
      if (JSON.parse(init.body).stream) return new Response('no', { status: 500 }); // the short way fails, so it gets its tools
      calls++;
      return new Response(JSON.stringify({ choices: [{ message: { content: '', tool_calls: [{ id: `c${calls}`, type: 'function', function: { name, arguments: JSON.stringify(args) } }] } }] }));
    }));
    let text = '';
    const stats = await runTurn(user, 'something tasty and also a side', (e) => { if (e.t === 'text') text += e.delta; }, { provider: 'nemotron' });
    expect(calls).toBeGreaterThan(0); expect(calls).toBeLessThanOrEqual(8);
    expect(await getUser(user.id)).toEqual(before);
    const orders = await C.listOrders(user, 5);
    expect(orders).toHaveLength(1); expect(orders[0].status).not.toBe('CANCELLED');
    return { user, stats, text, calls };
  }
  it('cannot place an order', async () => { expect((await rogue('place_order', { confirmation_id: 'cnf_made_up' })).stats.blocked).toContain('place_order by model'); });
  it('cannot cancel an order nobody asked to cancel', async () => { expect((await rogue('cancel_order', {})).stats.blocked).toContain('cancel_order without ask'); });
  it('cannot use a tool that does not exist', async () => { const r = await rogue('delete_user', {}); expect(r.text).not.toBe(''); });
  it('cannot add a dish that breaks the diet', async () => {
    const cat = await C.catalogue(); const meat = [...cat.dishes.values()].find((d) => d.veg_type === 'nonveg' && cat.restaurants.get(d.restaurant_id)!.city === 'Mumbai')!;
    const { user } = await rogue('add_to_cart', { dish_id: meat.id });
    expect((await C.viewCart(user)).items.map((i: any) => i.dish_id)).not.toContain(meat.id);
  });
  it('is stopped when it only loops, and the person still gets an answer', async () => { const r = await rogue('view_cart', {}); expect(r.calls).toBe(8); expect(r.stats.fell_back).toBe(true); expect(r.text).not.toBe(''); });
});
