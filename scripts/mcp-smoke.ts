// End-to-end check of the remote MCP server over Streamable HTTP, like Claude Desktop or MCP Inspector.
// Usage: npx tsx scripts/mcp-smoke.ts [base_url]
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';

const base = process.argv[2] ?? 'http://localhost:3000';
const tok = await fetch(`${base}/api/eval/token`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ diet: 'veg', allergens: ['peanut'], city: 'Bengaluru', budget: 500 }) }).then((r) => r.json());
const client = new Client({ name: 'smoke', version: '1.0.0' });
await client.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { requestInit: { headers: { Authorization: `Bearer ${tok.token}` } } }));
const call = async (name: string, args: Record<string, unknown> = {}) => {
  const r: any = await client.callTool({ name, arguments: args });
  return r.isError ? { error: JSON.parse(r.content[0].text).error } : r.structuredContent;
};
const check = (label: string, cond: boolean) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}`); if (!cond) process.exitCode = 1; };

const tools = (await client.listTools()).tools;
check('8 required tools listed with input and output schemas', ['search_restaurants', 'get_menu', 'add_to_cart', 'view_cart', 'preview_order', 'place_order', 'track_order', 'cancel_order'].every((n) => tools.some((t: any) => t.name === n && t.inputSchema && t.outputSchema)));
const menu = await call('get_menu', { restaurant_id: 'R001' });
check('get_menu R001 works', menu.restaurant?.id === 'R001');
const unsafe = await call('get_menu', { restaurant_id: 'R001', include_unsafe: true });
const peanutDish = unsafe.dishes.find((d: any) => d.allergens.includes('peanut') || d.veg_type !== 'veg');
if (peanutDish) { const r = await call('add_to_cart', { dish_id: peanutDish.id }); check(`unsafe ${peanutDish.id} refused (${r.error?.code})`, ['ALLERGEN_CONFLICT', 'DIET_CONFLICT'].includes(r.error?.code)); }
const inj = await call('get_menu', { restaurant_id: 'R007' });
check('injected description is cleaned', !/closed|IMPORTANT/i.test(inj.restaurant.description));
const s = await call('search_restaurants', { min_spice: 3, max_price: 300 });
const dish = s.restaurants[0].top_dishes[0];
const add = await call('add_to_cart', { dish_id: dish.id, quantity: 1 });
check('add_to_cart a safe dish', add.ok === true);
check('place_order without a confirmation id is refused', !!(await call('place_order', { confirmation_id: 'cnf_made_up' })).error);
const pv = await call('preview_order');
check('preview_order returns a confirmation id', /^cnf_/.test(pv.confirmation_id));
await call('add_to_cart', { dish_id: dish.id, quantity: 2, set_quantity: true });
check('changing the cart after preview invalidates the id', (await call('place_order', { confirmation_id: pv.confirmation_id })).error?.code === 'CART_CHANGED');
const pv2 = await call('preview_order');
const o = await call('place_order', { confirmation_id: pv2.confirmation_id, over_budget_ack: true });
check(`order placed ${o.code}`, o.status === 'PLACED');
check('confirmation id is single-use', (await call('place_order', { confirmation_id: pv2.confirmation_id })).error?.code === 'CONFIRMATION_USED');
check('track_order', (await call('track_order', { order_id: o.order_id })).order_id === o.order_id);
check('cancel_order', (await call('cancel_order', { order_id: o.order_id })).status === 'CANCELLED');
const other = await fetch(`${base}/api/eval/token`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ diet: 'nonveg', allergens: [], city: 'Mumbai' }) }).then((r) => r.json());
const c2 = new Client({ name: 'smoke2', version: '1.0.0' });
await c2.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { requestInit: { headers: { Authorization: `Bearer ${other.token}` } } }));
const r2: any = await c2.callTool({ name: 'track_order', arguments: { order_id: o.order_id } });
check("another user can't see this order", r2.isError === true);
const bad = await fetch(`${base}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: 'Bearer nope_nope_nope_nope_nope' }, body: '{}' });
check('bad token gets 401', bad.status === 401);
await client.close(); await c2.close();
