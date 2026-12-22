'use client';
export default function LogoutButton() {
  return (
    <button className="btn ghost sm hideM" onClick={async () => { await fetch('/api/auth/logout', { method: 'POST' }); location.href = '/'; }}>
      Log out
    </button>
  );
}
