'use client';
import { useState } from 'react';
import { ALLERGENS } from './AuthForm';

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
const DIETS = [['veg', 'Veg'], ['jain', 'Jain'], ['eggetarian', 'Veg + egg'], ['nonveg', 'Veg + non-veg']];

export default function ProfileForm({ initial }: { initial: any }) {
  const [f, setF] = useState(initial);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: unknown) => { setMsg(''); setF((x: any) => ({ ...x, [k]: v })); };
  async function save(e: React.FormEvent) {
    e.preventDefault(); setMsg(''); setErr(''); setBusy(true);
    try {
      const r = await fetch('/api/me', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: f.name, city: f.city, address: f.address, diet: f.diet, allergens: f.allergens, budget: Number(f.budget) }) });
      const j = await r.json();
      if (!r.ok) setErr(j.error?.message ?? "That didn't save. Please try again.");
      else { setF(j.user); setMsg('Saved. Genie will use this from now on.'); }
    } catch { setErr('No connection. Check your internet and try again.'); }
    finally { setBusy(false); }
  }
  const allergic = (k: string) => f.allergens.includes(k);
  return (
    <form onSubmit={save} className="prof">
      <section className="panel">
        <h2>What you eat</h2>
        <p>Genie only suggests food that fits this.</p>
        <fieldset><legend>Diet</legend><div className="picks">{DIETS.map(([k, l]) => <button type="button" key={k} aria-pressed={f.diet === k} onClick={() => set('diet', k)}>{l}</button>)}</div></fieldset>
        <fieldset><legend>Allergies</legend><div className="picks">{ALLERGENS.map(([k, l]) => <button type="button" key={k} aria-pressed={allergic(k)} onClick={() => set('allergens', allergic(k) ? f.allergens.filter((x: string) => x !== k) : [...f.allergens, k])}>{l}</button>)}</div></fieldset>
        <label>Usual budget for an order, in rupees<input type="number" inputMode="numeric" min={50} required value={f.budget} onChange={(e) => set('budget', e.target.value)} /></label>
      </section>
      <section className="panel">
        <h2>Where to deliver</h2>
        <label>Name<input value={f.name} autoComplete="name" onChange={(e) => set('name', e.target.value)} /></label>
        <label>Address<input value={f.address} autoComplete="street-address" onChange={(e) => set('address', e.target.value)} /></label>
        <label>City<select value={f.city} onChange={(e) => set('city', e.target.value)}>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></label>
      </section>
      <div className="save">
        <button className="btn wide" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
        <div role="status">{err ? <p className="err">{err}</p> : msg && <p className="okmsg">{msg}</p>}</div>
      </div>
    </form>
  );
}
