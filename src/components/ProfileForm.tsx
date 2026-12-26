'use client';
import { useState } from 'react';
import { CITIES, CITY_CENTRES, cityAt } from '@/lib/geo';
import { Icon } from './genie/icons';
import { askLocation } from './permissions';
import { ALLERGENS } from './AuthForm';

const DIETS = [['veg', 'Veg'], ['jain', 'Jain'], ['eggetarian', 'Veg + egg'], ['nonveg', 'Veg + non-veg']];

export default function ProfileForm({ initial }: { initial: any }) {
  const setup: boolean = initial.needs_setup;
  const [f, setF] = useState(setup ? { ...initial, address: '', city: '' } : initial);
  const [finding, setFinding] = useState(false);
  const [where, setWhere] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: unknown) => { setMsg(''); setF((x: any) => ({ ...x, [k]: v })); };
  const centre = CITY_CENTRES[f.city];
  const pinned = !!centre && (f.lat !== centre.lat || f.lng !== centre.lng);
  const move = (city: string, at: { lat: number; lng: number }) => { setMsg(''); setF((x: any) => ({ ...x, city, lat: at.lat, lng: at.lng })); };
  async function locate() {
    setWhere(''); setFinding(true);
    const r = await askLocation();
    setFinding(false);
    if ('error' in r) { setWhere(r.error); return; }
    const city = cityAt(r);
    if (!city) { setWhere(`Twiggy doesn't deliver where you are yet. You can still choose an address in ${CITIES.join(', ')}.`); return; }
    move(city, r);
    setWhere(`Found you in ${city}. Check that the address below is right, then save.`);
  }
  async function save(e: React.FormEvent) {
    e.preventDefault(); setMsg(''); setErr(''); setBusy(true);
    try {
      const r = await fetch('/api/me', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: f.name, city: f.city, address: f.address, diet: f.diet, allergens: f.allergens, budget: Number(f.budget), lat: pinned ? f.lat : null, lng: pinned ? f.lng : null }) });
      const j = await r.json();
      if (!r.ok) setErr(j.error?.message ?? "That didn't save. Please try again.");
      else if (setup) { location.assign('/app'); return; }
      else { setF(j.user); setWhere(''); setMsg('Saved. Genie will use this from now on.'); }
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
        <div className="loc">
          <button type="button" className="btn ghost" onClick={locate} disabled={finding}>{Icon.pin}{finding ? 'Finding you…' : 'Use my current location'}</button>
          <p role="status">{where || (pinned ? 'Times and delivery fees use your exact location.' : 'Gives you exact delivery times and fees. Without it, Genie measures from the middle of your city.')}</p>
          {pinned && <button type="button" className="link" onClick={() => { move(f.city, centre); setWhere('Exact location removed. Save to finish.'); }}>Remove my exact location</button>}
        </div>
        <label>Name<input value={f.name} autoComplete="name" onChange={(e) => set('name', e.target.value)} /></label>
        <label>Address<input required minLength={5} maxLength={200} placeholder="Flat, street and landmark" value={f.address} autoComplete="street-address" onChange={(e) => set('address', e.target.value)} /></label>
        <label>City<select required value={f.city} onChange={(e) => move(e.target.value, CITY_CENTRES[e.target.value])}>{setup && <option value="" disabled>Choose your city</option>}{CITIES.map((c) => <option key={c}>{c}</option>)}</select></label>
      </section>
      <div className="save">
        <button className="btn wide" disabled={busy}>{busy ? 'Saving…' : setup ? 'Save and start' : 'Save changes'}</button>
        <div role="status">{err ? <p className="err">{err}</p> : msg && <p className="okmsg">{msg}</p>}</div>
      </div>
    </form>
  );
}
