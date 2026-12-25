'use client';
import { useState } from 'react';

export default function LogoutButton({ className = 'btn ghost sm' }: { className?: string }) {
  const [busy, setBusy] = useState(false);
  async function logout() {
    setBusy(true);
    await Promise.allSettled([
      fetch('/api/auth/logout', { method: 'POST' }),
      // Loaded only here: the sign-in library is large and nothing else on these pages needs it.
      import('@/lib/auth/client').then((m) => m.authClient.signOut()),
    ]);
    location.href = '/';
  }
  return <button type="button" className={className} onClick={logout} disabled={busy}>{busy ? 'Logging out…' : 'Log out'}</button>;
}
