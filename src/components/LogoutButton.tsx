'use client';
import { authClient } from '@/lib/auth/client';

export default function LogoutButton() {
  async function handleLogout() {
    await Promise.allSettled([
      fetch('/api/auth/logout', { method: 'POST' }),
      authClient.signOut(),
    ]);
    location.href = '/';
  }

  return (
    <button className="btn ghost sm hideM" onClick={handleLogout}>
      Log out
    </button>
  );
}
