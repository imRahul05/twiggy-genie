'use client';
import { useEffect, useState } from 'react';
import { ALLERGENS } from './AuthForm';

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
const DIETS = [['veg', 'Veg'], ['jain', 'Jain'], ['eggetarian', 'Eggetarian'], ['nonveg', 'Non-veg']];

export default function ProfileForm({ initial, origin }: { initial: any; origin: string }) {
  const [f, setF] = useState(initial);
  const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const [tokens, setTokens] = useState<any[]>([]);
  const [newTok, setNewTok] = useState('');
  const set = (k: string, v: unknown) => setF((x: any) => ({ ...x, [k]: v }));
  const loadTokens = () => fetch('/api/tokens').then((r) => r.json()).then((j) => setTokens(j.tokens ?? []));
  useEffect(() => { loadTokens(); }, []);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setMsg(''); setErr('');
    const r = await fetch('/api/me', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: f.name, city: f.city, address: f.address, diet: f.diet, allergens: f.allergens, budget: f.budget }) });
    const j = await r.json();
    if (!r.ok) setErr(j.error?.message ?? 'Could not save'); else { setF(j.user); setMsg('Saved. Genie uses this from your next message.'); }
  }
  async function mint() {
    const r = await fetch('/api/tokens', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ label: 'assistant' }) });
    const j = await r.json(); setNewTok(j.token); loadTokens();
  }
  async function revoke(id: string) { await fetch(`/api/tokens?id=${encodeURIComponent(id)}`, { method: 'DELETE' }); loadTokens(); }
  const mcpUrl = `${origin}/mcp`;
  return (
    <div className="grid2">
      <form className="card" onSubmit={save} style={{ display: 'grid', gap: 14 }}>
        <h2 className="d" style={{ margin: 0, fontSize: 26 }}>Profile</h2>
        <div className="row2">
          <label className="f">Name<input className="in" value={f.name} onChange={(e) => set('name', e.target.value)} /></label>
          <label className="f">City<select className="in" value={f.city} onChange={(e) => set('city', e.target.value)}>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        </div>
        <label className="f">Delivery address<input className="in" value={f.address} onChange={(e) => set('address', e.target.value)} /></label>
        <label className="f">Default budget (₹)<input className="in" type="number" min={50} value={f.budget} onChange={(e) => set('budget', +e.target.value)} /></label>
        <div className="f"><b style={{ fontSize: 13.5 }}>Diet</b><div className="chips">{DIETS.map(([k, l]) => <button type="button" key={k} className="chip" aria-pressed={f.diet === k} onClick={() => set('diet', k)}>{l}</button>)}</div></div>
        <div className="f"><b style={{ fontSize: 13.5 }}>Allergies</b><div className="chips">{ALLERGENS.map(([k, l]) => <button type="button" key={k} className="chip" aria-pressed={f.allergens.includes(k)} onClick={() => set('allergens', f.allergens.includes(k) ? f.allergens.filter((x: string) => x !== k) : [...f.allergens, k])}>{l}</button>)}</div></div>
        {err && <p className="err">{err}</p>}{msg && <p className="okmsg">{msg}</p>}
        <button className="btn">Save</button>
      </form>
      <section className="card" style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
        <h2 className="d" style={{ margin: 0, fontSize: 26 }}>Use Twiggy in any assistant</h2>
        <p className="muted" style={{ margin: 0 }}>Make a personal key, then add Twiggy as a remote MCP server in Claude, ChatGPT, Gemini, Cursor or MCP Inspector. Your diet, allergens and the confirmation step apply there too.</p>
        <button className="btn tur" onClick={mint}>Make a personal key</button>
        {newTok && <><p className="okmsg" style={{ margin: 0 }}>Copy it now. It won't be shown again.</p><pre className="code">{newTok}</pre></>}
        <pre className="code">{`{
  "mcpServers": {
    "twiggy": {
      "url": "${mcpUrl}",
      "headers": { "Authorization": "Bearer ${newTok || '<your key>'}" }
    }
  }
}`}</pre>
        {tokens.length > 0 && <div style={{ display: 'grid', gap: 6 }}>{tokens.map((t) => <div key={t.id} className="orow" style={{ gridTemplateColumns: '1fr auto' }}><span className="muted">Key made {new Date(t.created_at).toLocaleString('en-IN')}{t.last_used_at ? ` · last used ${new Date(t.last_used_at).toLocaleString('en-IN')}` : ' · never used'}</span><button className="btn ghost sm" onClick={() => revoke(t.id)}>Revoke</button></div>)}</div>}
      </section>
    </div>
  );
}
