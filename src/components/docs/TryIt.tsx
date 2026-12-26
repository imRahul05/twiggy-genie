'use client';
import { useRef, useState } from 'react';
import { CITIES } from '@/lib/geo';
import { callTool, makeTestKey } from './testKey';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
type Known = { dish?: { id: string; name: string }; confirmation?: string };
interface Step { title: string; why: string; button: string; tool: string; args: (k: Known) => object; refused?: boolean; say: (d: any) => string; learn?: (d: any) => Known }

const STEPS: Step[] = [
  { title: 'Find dinner under ₹300', why: 'The assistant sends your words as filters. Diet, allergies and city come from your profile.', button: 'Search', tool: 'search_restaurants', args: () => ({ max_price: 300 }),
    say: (d) => { const r = d.restaurants[0]; const x = r?.top_dishes[0]; return x ? `Found ${x.name} at ${r.name}, ${inr(x.price)}, about ${x.eta_minutes} minutes away. All results are vegetarian and free of peanuts.` : ''; },
    learn: (d) => { const x = d.restaurants[0]?.top_dishes[0]; return x ? { dish: { id: x.id, name: x.name } } : {}; } },
  { title: 'Try a dish with peanuts', why: 'Suppose the assistant slips and picks lemon rice, which contains peanuts.', button: 'Add the lemon rice', tool: 'add_to_cart', args: () => ({ dish_id: 'D0010' }), refused: true, say: (d) => d.error.message },
  { title: 'Add the safe dish', why: 'The dish from step 1 is safe, so it goes in the cart.', button: 'Add it', tool: 'add_to_cart', args: (k) => ({ dish_id: k.dish?.id }), say: (d) => `${d.added.name} is in the cart. With fees it comes to ${inr(d.cart.total)}.` },
  { title: 'Order without showing a bill', why: 'Now the assistant skips you and makes up a confirmation.', button: 'Try to order', tool: 'place_order', args: () => ({ confirmation_id: 'cnf_madeup' }), refused: true, say: () => 'No bill has that confirmation id, so nothing was ordered.' },
  { title: 'Get the real bill', why: 'This returns the full price and a confirmation id that works once, for this cart.', button: 'Show the bill', tool: 'preview_order', args: () => ({}),
    say: (d) => `Dish ${inr(d.subtotal)}, delivery ${inr(d.delivery_fee)}, platform fee ${inr(d.platform_fee)}, GST ${inr(d.taxes)}. Total ${inr(d.total)}, in about ${d.eta_minutes} minutes.`, learn: (d) => ({ confirmation: d.confirmation_id }) },
  { title: 'Say yes', why: 'You have seen the bill. Only now can the order go through.', button: 'Yes, place the order', tool: 'place_order', args: (k) => ({ confirmation_id: k.confirmation }), say: (d) => `Order ${d.code} is placed with ${d.restaurant.name}.` },
  { title: 'Track it', why: 'Time runs faster in this demo, so you can press this again.', button: 'Where is it?', tool: 'track_order', args: () => ({}), say: (d) => `Status: ${d.status.toLowerCase().replace(/_/g, ' ')}. ${d.minutes_left > 0 ? `About ${Math.ceil(d.minutes_left)} minutes left on the demo clock.` : ''}`.trim() },
];
interface Done { text: string; ok: boolean; args: object; data: any; ms: number }

/** A whole order through the real MCP server, one call per button. */
export default function TryIt() {
  const [done, setDone] = useState<Done[]>([]);
  const [city, setCity] = useState('Bengaluru');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const key = useRef<string | null>(null);
  const known = useRef<Known>({});
  const last = STEPS.length - 1;

  async function run(i: number) {
    const s = STEPS[i];
    setBusy(true); setErr('');
    try {
      // A new test person each time, so an earlier try never leaves a cart behind.
      key.current ??= await makeTestKey(city);
      const args = s.args(known.current);
      const t0 = performance.now(); const { ok, data } = await callTool(key.current, s.tool, args); const ms = Math.round(performance.now() - t0);
      if (ok === !!s.refused) throw new Error(data?.error?.code === 'RESTAURANT_CLOSED' ? 'closed' : data?.error?.message ?? 'unexpected');
      const text = s.say(data);
      if (!text) throw new Error('closed');
      Object.assign(known.current, s.learn?.(data));
      setDone((d) => [...d.slice(0, i), { text, ok, args, data, ms }]);
    } catch (e) {
      setErr((e as Error).message === 'closed' ? 'No open kitchen has this dish right now. Please try again later.' : "That call didn't go through. Please try again.");
    } finally { setBusy(false); }
  }
  function restart() { key.current = null; known.current = {}; setDone([]); setErr(''); }

  return (
    <section className="try" aria-label="Live demo">
      <label className="city">Deliver in <select value={city} disabled={busy} onChange={(e) => { restart(); setCity(e.target.value); }}>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></label>
      <ol>
        {STEPS.map((s, i) => {
          const d = done[i]; const now = i === done.length; const again = i === last && !!d;
          return (
            <li key={s.title} data-state={d ? (d.ok ? 'ok' : 'refused') : now ? 'now' : 'later'}>
              <h2>{s.title}</h2>
              {(d || now) && <p className="why">{s.why}</p>}
              {d && <p className="said"><b>{d.ok ? 'Done' : 'Refused'}</b> {d.text}</p>}
              {d && <details><summary>See the call <span>{s.tool}, {d.ms} ms</span></summary><pre tabIndex={0}>{JSON.stringify({ name: s.tool, arguments: d.args }, null, 2)}</pre><pre tabIndex={0}>{JSON.stringify(d.data, null, 2)}</pre></details>}
              {(now || again) && <button type="button" className="run" disabled={busy} onClick={() => run(i)}>{busy ? 'Calling the server…' : again ? 'Check again' : s.button}</button>}
              {(now || again) && err && <p className="said err" role="alert">{err}</p>}
            </li>
          );
        })}
      </ol>
      {done.length > 0 && <button type="button" className="restart" disabled={busy} onClick={restart}>Start again</button>}
      <p className="sr" aria-live="polite">{done.at(-1)?.text}</p>
    </section>
  );
}
