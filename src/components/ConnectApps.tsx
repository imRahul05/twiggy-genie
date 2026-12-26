'use client';
import { useState } from 'react';
import { setups } from '@/lib/connect';

const date = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** Personal keys for using Twiggy from other assistants over MCP. Folded away: most people never need it. */
export default function ConnectApps({ mcpUrl }: { mcpUrl: string }) {
  const [keys, setKeys] = useState<any[]>([]);
  const [made, setMade] = useState('');
  const [app, setApp] = useState('claude-code');
  const [copied, setCopied] = useState('');
  const [err, setErr] = useState('');
  const all = setups(mcpUrl, made || undefined);
  const setup = all.find((s) => s.id === app)!;
  async function copy(what: string, text: string) {
    try { await navigator.clipboard.writeText(text); setCopied(what); setTimeout(() => setCopied(''), 1800); } catch { setErr("Couldn't copy. Select the text and copy it."); }
  }
  const load = () => fetch('/api/tokens').then((r) => r.json()).then((j) => setKeys(j.tokens ?? [])).catch(() => setErr("Couldn't load your keys."));
  async function run(url: string, init: RequestInit) {
    setErr('');
    try { const r = await fetch(url, init); const j = await r.json(); if (!r.ok) throw new Error(); if (j.token) setMade(j.token); await load(); }
    catch { setErr("That didn't work. Please try again."); }
  }
  return (
    <details className="panel connect" onToggle={(e) => { if (e.currentTarget.open) load(); }}>
      <summary>Use Twiggy in Claude, Cursor or another assistant</summary>
      <p>Make a personal key, choose your app, and copy the setup. The key is already in it. Your diet, allergies and the final yes apply there too. <a href="/docs/connect">Guide</a> <a href="/docs/try">Try it first</a></p>
      <button type="button" className="btn ghost" onClick={() => run('/api/tokens', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ label: 'assistant' }) })}>Make a personal key</button>
      {made && (
        <div className="setup">
          <p className="okmsg">Your key is ready. Copy the setup now, because the key won&apos;t be shown again.</p>
          <div className="apps" role="group" aria-label="Your app">{all.map((s) => <button key={s.id} type="button" aria-pressed={s.id === app} onClick={() => setApp(s.id)}>{s.app}</button>)}</div>
          <p>{setup.where.replaceAll('`', '')}</p>
          <pre className="code" tabIndex={0}>{setup.code}</pre>
          <div className="copies">
            <button type="button" className="btn" onClick={() => copy('setup', setup.code)}>{copied === 'setup' ? 'Copied' : `Copy setup for ${setup.app}`}</button>
            <button type="button" className="btn ghost" onClick={() => copy('key', made)}>{copied === 'key' ? 'Copied' : 'Copy key only'}</button>
          </div>
          <p>To check it, ask your assistant: &ldquo;What does Twiggy know about me?&rdquo;</p>
        </div>
      )}
      {err && <p className="err" role="alert">{err}</p>}
      {keys.map((k) => (
        <div key={k.id} className="key">
          <span>Made {date(k.created_at)}{k.last_used_at ? `, last used ${date(k.last_used_at)}` : ', never used'}</span>
          <button type="button" className="btn ghost sm" onClick={() => run(`/api/tokens?id=${encodeURIComponent(k.id)}`, { method: 'DELETE' })}>Remove</button>
        </div>
      ))}
    </details>
  );
}
