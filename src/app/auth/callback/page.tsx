'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { authClient } from '@/lib/auth/client';

export default function AuthCallbackPage() {
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function completeAuth() {
      try {
        // Calling getSession() on the browser client automatically exchanges
        // ?neon_auth_session_verifier=... with /api/auth/get-session and sets the session cookie.
        const { data: session, error: sessionErr } = await authClient.getSession();
        if (!active) return;
        if (sessionErr || !session?.user?.email) {
          setError(sessionErr?.message || 'Sign-in session could not be verified. Please try again.');
          return;
        }

        const res = await fetch('/api/auth/oauth-complete', { method: 'POST' });
        const body = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok) {
          setError(body?.error?.message || 'Could not finish signing you in.');
          return;
        }
        window.location.replace('/app');
      } catch {
        if (active) setError('Something went wrong while completing sign-in.');
      }
    }

    completeAuth();
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="authpanel" style={{ minHeight: '100svh' }}>
      <div className="authcard" style={{ textAlign: 'center', gap: 16 }}>
        {error ? (
          <>
            <h2 className="authtitle">Sign-in couldn&apos;t finish</h2>
            <p className="err" role="alert" style={{ margin: 0 }}>{error}</p>
            <Link className="btn" href="/login">Back to login</Link>
          </>
        ) : (
          <>
            <div style={{ display: 'flex', justifyContent: 'center' }}><span className="spin" style={{ width: 28, height: 28, borderWidth: 3 }} /></div>
            <h2 className="authtitle">Signing you in…</h2>
            <p className="authsub" style={{ margin: 0 }}>Setting up your Twiggy Genie session.</p>
          </>
        )}
      </div>
    </main>
  );
}
