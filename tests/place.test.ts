import { beforeAll, describe, expect, it } from 'vitest';
import * as C from '../src/lib/commerce';
import { getDb, resetDbForTests } from '../src/lib/db';
import { createUser, getUser, updateProfile } from '../src/lib/users';
import { otherPlace, placeChip } from '../src/lib/genie/place';
import { runTurn } from '../src/lib/genie/engine';
import { CITIES } from '../src/lib/geo';

beforeAll(async () => { process.env.GENIE_PROVIDER = 'rules'; await resetDbForTests(); });
const make = (n: string) => createUser(`${n}@place.test`, null, { city: 'Bengaluru', diet: 'veg', allergens: ['peanut'], budget: 500 });

describe('where food goes', () => {
  it('every city has safe food to order, delivered by restaurants in that city', async () => {
    const u = await make('all');
    for (const city of CITIES) {
      const r = await C.searchRestaurants(await updateProfile(u.id, { city }), { max_price: 300 });
      expect(r.count, city).toBeGreaterThan(0); expect(r.restaurants.every((x: any) => x.city === city), city).toBe(true);
    }
  });
  it('a shared location sets the city and the address, and starts the cart and chat fresh', async () => {
    const u = await make('move'); const db = await getDb();
    await db.query('update users set needs_location = true where id = $1', [u.id]);
    const dish = (await C.searchRestaurants(u, { query: 'dosa' })).restaurants[0].top_dishes[0].id;
    await C.addToCart(u, { dish_id: dish }); await C.previewOrder(u);
    const pune = await updateProfile(u.id, { lat: 18.53, lng: 73.85 });
    expect(pune).toMatchObject({ city: 'Pune', address: 'Pune, current location', lat: 18.53, needs_location: false });
    expect((await C.viewCart(pune)).items).toHaveLength(0);
    // Staying in the same city keeps the cart.
    const d2 = (await C.searchRestaurants(pune, {})).restaurants[0].top_dishes[0].id; await C.addToCart(pune, { dish_id: d2 });
    await updateProfile(u.id, { city: 'Pune' }); expect((await C.viewCart((await getUser(u.id))!)).items).toHaveLength(1);
  });
  it('knows a place from a dish with a city in its name', () => {
    for (const [m, to] of [["I'm in Mumbai", 'Mumbai'], ['biryani in hyderabad', 'Hyderabad'], ['Pune mein kuch teekha', 'Pune'], ['deliver to bangalore', null], ['Chennai', 'Chennai'], ['change my location', 'change'], ['mera address badlo', 'change'], ['hyderabadi biryani', null], ['bombay sandwich', null], ['chaat in delhi style', null], ['something spicy', null], ['no change, go ahead', null]] as const)
      expect(otherPlace(m, 'Bengaluru'), m).toBe(to);
    expect(placeChip('Deliver to Pune')).toEqual({ city: 'Pune' }); expect(placeChip('Change location')).toEqual({}); expect(placeChip('deliver to my home')).toBeUndefined();
  });
  it('naming another city never moves the address or places a waiting order', async () => {
    const u = await make('chat'); let chips: string[] = [];
    const say = (m: string) => runTurn(u, m, (e: any) => { if (e.t === 'options') chips = e.options; });
    await say('masala dosa under 400'); await say('yes, deliver to Mumbai');
    expect(chips).toEqual(['Deliver to Mumbai']); expect((await getUser(u.id))!.city).toBe('Bengaluru'); expect(await C.listOrders(u, 5)).toHaveLength(0);
  });
});
