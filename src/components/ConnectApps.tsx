'use client';
import { useState } from 'react';

const date = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** Personal keys for using Twiggy from other assistants over MCP. Folded away: most people never need it. */
export default function ConnectApps({ mcpUrl }: { mcpUrl: string }) {
  const [keys, setKeys] = useState<any[]>([]);
  const [made, setMade] = useState('');
  const [err, setErr] = useState('');
  const load = () => fetch('/api/tokens').then((r) => r.json()).then((j) => setKeys(j.tokens ?? [])).catch(() => setErr("Couldn't load your keys."));
  async function run(url: string, init: RequestInit) {
    setErr('');
    try { const r = await fetch(url, init); const j = await r.json(); if (!r.ok) throw new Error(); if (j.token) setMade(j.token); await load(); }
    catch { setErr("That didn't work. Please try again."); }
  }
  return (
    <details className="panel connect" onToggle={(e) => { if (e.currentTarget.open) load(); }}>
      <summary>Use Twiggy in ChatGPT, Claude or another assistant</summary>
      <p>Make a personal key and paste the settings below into an assistant that supports MCP servers. Your diet, allergies and the final yes apply there too. <a href="/docs/connect">Step-by-step guide</a></p>
      <button type="button" className="btn ghost" onClick={() => run('/api/tokens', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ label: 'assistant' }) })}>Make a personal key</button>
      {made && <><p className="okmsg">Copy this key now. It won&apos;t be shown again.</p><pre className="code">{made}</pre></>}
      {err && <p className="err" role="alert">{err}</p>}
      <pre className="code">{JSON.stringify({ mcpServers: { twiggy: { url: mcpUrl, headers: { Authorization: `Bearer ${made || '<your key>'}` } } } }, null, 2)}</pre>
      {keys.map((k) => (
        <div key={k.id} className="key">
          <span>Made {date(k.created_at)}{k.last_used_at ? `, last used ${date(k.last_used_at)}` : ', never used'}</span>
          <button type="button" className="btn ghost sm" onClick={() => run(`/api/tokens?id=${encodeURIComponent(k.id)}`, { method: 'DELETE' })}>Remove</button>
        </div>
      ))}
    </details>
  );
}
