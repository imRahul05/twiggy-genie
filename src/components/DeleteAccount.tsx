'use client';
import Link from 'next/link';
import { useState } from 'react';

export default function DeleteAccount() {
  const [typed, setTyped] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function remove(e: React.FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const r = await fetch('/api/me', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ confirm: typed }) });
      if (!r.ok) throw new Error();
      await import('@/lib/auth/client').then((m) => m.authClient.signOut()).catch(() => {});
      location.href = '/';
    } catch { setErr("Your account wasn't deleted. Check your internet and try again."); setBusy(false); }
  }
  return (
    <details className="panel connect">
      <summary>Privacy and account</summary>
      <p><Link href="/privacy">What Twiggy keeps and shares</Link></p>
      <form onSubmit={remove} className="prof">
        <label>To delete your account, orders and chat for good, type DELETE<input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="characters" /></label>
        <button className="btn ghost danger" disabled={busy || typed !== 'DELETE'}>{busy ? 'Deleting…' : 'Delete my account'}</button>
        {err && <p className="err" role="alert">{err}</p>}
      </form>
    </details>
  );
}
