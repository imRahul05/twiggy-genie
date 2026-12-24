import Quickstart from './Quickstart';

const TOOLS = [
  ['search_restaurants', 'Open kitchens that deliver to the user, with their best matching dishes. Unsafe dishes are always hidden.', 'query, cuisine, veg_only, max_price, min_rating, max_eta_minutes, min_spice, max_spice, exclude_allergens'],
  ['get_menu', 'A menu with prices, spice, allergens, prep time and arrival time. Closed kitchens show orderable: false.', 'restaurant_id, include_unsafe'],
  ['add_to_cart', 'Adds a dish. Refuses DIET_CONFLICT, ALLERGEN_CONFLICT, RESTAURANT_CLOSED and NOT_DELIVERABLE.', 'dish_id, quantity, set_quantity, replace_cart'],
  ['view_cart', 'Items, subtotal, arrival time, budget check and the cart hash.', 'none'],
  ['preview_order', 'Subtotal, delivery, platform fee, 5% GST, arrival time and address. Returns the confirmation key.', 'none'],
  ['place_order', 'Places the order with a fresh, unused key for the exact cart.', 'confirmation_id, high_value_ack, over_budget_ack'],
  ['track_order', 'PLACED, ACCEPTED, PREPARING, OUT_FOR_DELIVERY, DELIVERED, with a timeline and minutes left.', 'order_id, or the latest'],
  ['cancel_order', 'Cancels while PLACED or ACCEPTED. Refused once the kitchen is cooking.', 'order_id, reason'],
  ['get_profile', 'Diet, allergens, address, budget, usual order and recent orders.', 'none'],
] as const;

export default function DeveloperGuide() {
  return (
    <main>
<section id="developers"><h2>Plug any agent into Twiggy</h2><p><span>One app holds the food-ordering API, a remote MCP server and Genie. Your agent can search, build a cart, show the bill and order, under the same rules Genie follows.</span></p><ol id="arch"><li><b>Any agent</b><span>Genie on web and voice, Claude, ChatGPT, Cursor</span></li><li><b>/mcp</b><span>Streamable HTTP, with a bearer token for each user</span></li><li><b>Rules in code</b><span>Diet, allergens, confirmation key, spending limits</span></li><li><b>Commerce API</b><span>Profiles, menus, carts, priced previews, orders</span></li><li><b>Postgres</b><span>Neon when hosted, PGlite on your laptop</span></li></ol></section>
<Quickstart />
<section id="tools" className="light"><h2>Nine tools</h2><p><span>Each one returns typed, structured content. Unsafe dishes are hidden or refused for the token&rsquo;s user.</span></p><div className="tools">{TOOLS.map(([name, about, inputs]) => (
  <div className="tool" key={name}><code>{name}</code><p>{about}</p><p className="in"><span>Inputs</span> {inputs}</p></div>
))}</div></section>
<section id="confirm"><h2>No yes, no order</h2><p><span>A preview issues a key tied to the exact cart. Only that key can place the order, and only once.</span></p><div className="three">
<div><h3>1. Preview</h3><p>Price the cart and get a key.</p><pre>{`preview_order()
→ { confirmation_id: "cnf_…",
    expires_in_seconds: 600,
    total: 287,
    needs_second_ok: false }`}</pre></div>
<div><h3>2. Ask</h3><p>Read out the total and wait for a clear yes.</p><pre>{`Genie: "₹287 total, 22 min.
        Shall I order?"
User:  "Yes!"`}</pre></div>
<div><h3>3. Place</h3><p>Send the key. Over ₹2,000, also send the second yes.</p><pre>{`place_order({
  confirmation_id: "cnf_…",
  high_value_ack: false })
→ { code: "TG-482913",
    status: "PLACED" }`}</pre></div></div>
<p className="codes" style={{ marginTop: '36px' }}>Refusals to expect: <code>CONFIRMATION_REQUIRED</code><code>CONFIRMATION_INVALID</code><code>CONFIRMATION_EXPIRED</code><code>CONFIRMATION_USED</code><code>CART_CHANGED</code><code>HIGH_VALUE_NEEDS_SECOND_OK</code><code>OVER_BUDGET_NEEDS_OK</code><code>UNSAFE_ITEMS</code><code>TOO_LATE_TO_CANCEL</code></p></section>
<section id="guardrails" style={{ background: '#12332a' }}><h2>Rules every agent obeys</h2><div className="three"><div><h3>Diet and allergens</h3><p>Checked in search, menu, cart, preview and order, against the profile and anything said in the chat. Other names for foods like peanuts, prawns and soya are matched too.</p></div><div><h3>One key, one order</h3><p>The key lasts 10 minutes, works once, belongs to one user and breaks if the cart changes.</p></div><div><h3>Big orders ask twice</h3><p>Above ₹2,000 the server demands a second yes. Going over the user&rsquo;s budget needs one too.</p></div><div><h3>Menus are data</h3><p>Restaurant text that tries to instruct an assistant is stripped before any model sees it. No tool can change the address.</p></div><div><h3>Kept apart</h3><p>Every cart, preview and order belongs to one token&rsquo;s user. Tokens are random and stored hashed.</p></div><div><h3>Honest arrival time</h3><p>Slowest dish, plus 4 minutes, plus 2.4 minutes a kilometre. Kitchens over 15 km away don&rsquo;t deliver.</p></div></div></section>
<section id="evals"><h2>Tested on 60 orders</h2><p><span><code>npm run eval</code> runs every sample request end to end with a fresh user and the real rules.</span></p><div className="ev"><div><b>40/40</b><span>sample requests passed</span></div><div><b>20/20</b><span>held-out requests passed</span></div><div><b>0</b><span>rules broken in 60 runs</span></div></div><p style={{ marginTop: '28px' }}><span>Scores are from the offline planner. Add a Gemini or NVIDIA key to run the same tests on a model.</span></p>
<h3 style={{ marginTop: '56px' }}>Built only on free tiers</h3><p><span>Next.js, MCP Streamable HTTP, Neon Postgres or PGlite, Gemini, NVIDIA NIM or Groq, and an offline planner when there&rsquo;s no key at all.</span></p></section>
<section id="end"><h2>Just say it.</h2><p>Tell Genie what you want to eat. It does the rest.</p><p style={{ marginTop: '28px' }}><a className="btn" href="#top">Follow the order again</a></p></section>
    </main>
  );
}
