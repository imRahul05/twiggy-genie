'use client';
import { useState } from 'react';
import Link from 'next/link';
import GoogleAuthButton from './GoogleAuthButton';

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
const DIETS = [['veg', 'Veg'], ['jain', 'Jain'], ['eggetarian', 'Eggetarian'], ['nonveg', 'Non-veg']];
export const ALLERGENS = [['peanut', 'Peanut'], ['tree_nut', 'Tree nuts'], ['dairy', 'Dairy'], ['gluten', 'Gluten'], ['soy', 'Soy'], ['egg', 'Egg'], ['shellfish', 'Shellfish']];

export default function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const [f, setF] = useState({ email: '', password: '', name: '', city: 'Bengaluru', diet: 'veg', allergens: [] as string[], budget: 400, address: '' });
  const [err, setErr] = useState(() =>
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('error') === 'google_auth_failed'
      ? 'Google sign-in did not complete. Please try again.'
      : '',
  );
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: unknown) => setF((x) => ({ ...x, [k]: v }));
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true);
    const r = await fetch(`/api/auth/${mode}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(f) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setErr(j.error?.message ?? 'Something went wrong'); return; }
    location.href = '/app';
  }
  return (
    <form className="form" onSubmit={submit}>
      <h2 className="d">{mode === 'login' ? 'Welcome back' : 'Make your Genie'}</h2>
      <GoogleAuthButton onError={setErr} />
      <div className="orline" aria-hidden="true"><span>or continue with email</span></div>
      {mode === 'signup' && <label className="f">Name<input className="in" value={f.name} onChange={(e) => set('name', e.target.value)} autoComplete="name" /></label>}
      <label className="f">Email<input className="in" type="email" required value={f.email} onChange={(e) => set('email', e.target.value)} autoComplete="email" /></label>
      <label className="f">Password<input className="in" type="password" required minLength={mode === 'signup' ? 8 : 1} value={f.password} onChange={(e) => set('password', e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>
      {mode === 'signup' && (<>
        <div className="row2">
          <label className="f">City<select className="in" value={f.city} onChange={(e) => set('city', e.target.value)}>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="f">Default budget (₹)<input className="in" type="number" min={50} max={100000} value={f.budget} onChange={(e) => set('budget', +e.target.value)} /></label>
        </div>
        <label className="f">Delivery address<input className="in" value={f.address} placeholder="Flat, street, area" onChange={(e) => set('address', e.target.value)} autoComplete="street-address" /></label>
        <div className="f"><b style={{ fontSize: 13.5 }}>Diet</b><div className="chips" role="group" aria-label="Diet">{DIETS.map(([k, l]) => <button type="button" key={k} className="chip" aria-pressed={f.diet === k} onClick={() => set('diet', k)}>{l}</button>)}</div></div>
        <div className="f"><b style={{ fontSize: 13.5 }}>Allergies</b><div className="chips" role="group" aria-label="Allergies">{ALLERGENS.map(([k, l]) => <button type="button" key={k} className="chip" aria-pressed={f.allergens.includes(k)} onClick={() => set('allergens', f.allergens.includes(k) ? f.allergens.filter((x) => x !== k) : [...f.allergens, k])}>{l}</button>)}</div></div>
      </>)}
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn" disabled={busy}>{busy ? <span className="spin" /> : mode === 'login' ? 'Log in' : 'Create account'}</button>
      <p className="muted" style={{ margin: 0 }}>{mode === 'login' ? <>New here? <Link href="/signup">Create an account</Link></> : <>Have an account? <Link href="/login">Log in</Link></>}</p>
    </form>
  );
}
