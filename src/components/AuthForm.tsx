'use client';

import { useState } from 'react';
import Link from 'next/link';
import GoogleAuthButton from './GoogleAuthButton';
import DemoAuthButton from './DemoAuthButton';
import { authClient } from '@/lib/auth/client';

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
const DIETS = [
  ['veg', 'Veg'],
  ['jain', 'Jain'],
  ['eggetarian', 'Eggetarian'],
  ['nonveg', 'Non-veg'],
] as const;

export const ALLERGENS = [
  ['peanut', 'Peanut'],
  ['tree_nut', 'Tree nuts'],
  ['dairy', 'Dairy'],
  ['gluten', 'Gluten'],
  ['soy', 'Soy'],
  ['egg', 'Egg'],
  ['shellfish', 'Shellfish'],
] as const;

type EmailMethod = 'otp' | 'magic' | 'password';

function TwiggyMark() {
  return (
    <div className="cf-brand-icon" aria-hidden="true">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2L12 3z" />
      </svg>
    </div>
  );
}

export default function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const [step, setStep] = useState<'providers' | 'email'>('providers');
  const [method, setMethod] = useState<EmailMethod>('otp');
  const [passwordMode, setPasswordMode] = useState<'login' | 'signup'>(mode);
  const [f, setF] = useState({
    email: '',
    password: '',
    name: '',
    city: 'Bengaluru',
    diet: 'veg',
    allergens: [] as string[],
    budget: 400,
    address: '',
  });
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [notice, setNotice] = useState('');
  const [err, setErr] = useState(() =>
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('error') === 'google_auth_failed'
      ? 'Google sign-in did not complete. Please try again.'
      : '',
  );
  const [busy, setBusy] = useState(false);

  const set = (k: string, v: unknown) => setF((x) => ({ ...x, [k]: v }));

  function switchMethod(next: EmailMethod) {
    setMethod(next);
    setErr('');
    setNotice('');
    setOtpSent(false);
    setOtpCode('');
  }

  async function bridgeNeonSession() {
    const res = await fetch('/api/auth/oauth-complete', { method: 'POST' });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErr(body?.error?.message || 'Signed in, but could not start your Genie session.');
      return false;
    }
    window.location.href = '/app';
    return true;
  }

  async function submitPassword(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setNotice('');
    setBusy(true);
    const r = await fetch(`/api/auth/${passwordMode}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(f),
    });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) {
      setErr(j.error?.message ?? 'Something went wrong');
      return;
    }
    window.location.href = '/app';
  }

  async function submitMagicLink(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setNotice('');
    setBusy(true);
    try {
      const { error } = await authClient.signIn.magicLink({
        email: f.email.trim(),
        callbackURL: `${window.location.origin}/auth/callback`,
      });
      if (error) setErr(error.message || 'Could not send magic link.');
      else setNotice(`Magic link sent to ${f.email.trim()}. Check your inbox and click the link.`);
    } catch {
      setErr('Could not send magic link. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function submitOtp(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setNotice('');
    setBusy(true);
    try {
      if (!otpSent) {
        const { error } = await authClient.emailOtp.sendVerificationOtp({
          email: f.email.trim(),
          type: 'sign-in',
        });
        if (error) setErr(error.message || 'Could not send verification code.');
        else {
          setOtpSent(true);
          setNotice(`Verification code sent to ${f.email.trim()}. Enter the 6-digit code below.`);
        }
      } else {
        const { error } = await authClient.signIn.emailOtp({
          email: f.email.trim(),
          otp: otpCode.trim(),
        });
        if (error) setErr(error.message || 'Invalid or expired code.');
        else await bridgeNeonSession();
      }
    } catch {
      setErr('Verification failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (step === 'providers') {
    return (
      <div className="cf-auth-stack">
        <Link href="/" className="cf-brand-link" aria-label="Twiggy Genie home">
          <TwiggyMark />
          <h1 className="cf-wordmark">Twiggy</h1>
        </Link>
        <p className="cf-subtitle">Order food from any AI assistant</p>

        <div className="cf-pills">
          <GoogleAuthButton onError={setErr} />
          <button
            type="button"
            className="cf-pill-soft"
            onClick={() => {
              setErr('');
              setNotice('');
              setStep('email');
            }}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="2" y="4" width="20" height="16" rx="2" />
              <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
            </svg>
            <span>Continue with Email</span>
          </button>
          <DemoAuthButton onError={setErr} />
        </div>

        {err && <p className="errbox cf-alert" role="alert">{err}</p>}

        <p className="cf-legal">
          By continuing you agree to our<br />
          <Link href="/#guardrails">Privacy Policy</Link> and <Link href="/">Terms of Service</Link>.
        </p>
      </div>
    );
  }

  return (
    <div className="cf-auth-stack">
      <div className="cf-email-top">
        <button
          type="button"
          className="cf-back-btn"
          onClick={() => {
            setErr('');
            setNotice('');
            setOtpSent(false);
            setStep('providers');
          }}
        >
          &larr; Back
        </button>
        <Link href="/" className="cf-wordmark-sm">Twiggy</Link>
        <span className="cf-top-spacer" aria-hidden="true" />
      </div>

      <div className="cf-tabs" role="tablist" aria-label="Email sign-in method">
        <button type="button" role="tab" aria-selected={method === 'otp'} onClick={() => switchMethod('otp')}>
          Email code
        </button>
        <button type="button" role="tab" aria-selected={method === 'magic'} onClick={() => switchMethod('magic')}>
          Magic link
        </button>
        <button type="button" role="tab" aria-selected={method === 'password'} onClick={() => switchMethod('password')}>
          Password
        </button>
      </div>

      {method === 'otp' && (
        <form className="cf-form" onSubmit={submitOtp}>
          <input
            className="cf-input"
            type="email"
            required
            disabled={otpSent}
            placeholder="you@example.com"
            value={f.email}
            onChange={(e) => set('email', e.target.value)}
            autoComplete="email"
            aria-label="Email address"
          />
          {otpSent && (
            <input
              className="cf-input"
              type="text"
              inputMode="numeric"
              required
              placeholder="Enter 6-digit verification code"
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              autoComplete="one-time-code"
              aria-label="Verification code"
            />
          )}
          {notice && <p className="okbox" role="status">{notice}</p>}
          {err && <p className="errbox" role="alert">{err}</p>}
          <button type="submit" className="cf-pill-dark" disabled={busy}>
            {busy ? <span className="spin" /> : otpSent ? 'Verify & continue' : 'Send verification code'}
          </button>
          {otpSent ? (
            <button type="button" className="cf-text-btn" onClick={() => { setOtpSent(false); setOtpCode(''); setNotice(''); }}>
              Use a different email
            </button>
          ) : (
            <p className="cf-hint">Works automatically for both new and existing accounts.</p>
          )}
        </form>
      )}

      {method === 'magic' && (
        <form className="cf-form" onSubmit={submitMagicLink}>
          <input
            className="cf-input"
            type="email"
            required
            placeholder="you@example.com"
            value={f.email}
            onChange={(e) => set('email', e.target.value)}
            autoComplete="email"
            aria-label="Email address"
          />
          {notice && <p className="okbox" role="status">{notice}</p>}
          {err && <p className="errbox" role="alert">{err}</p>}
          <button type="submit" className="cf-pill-dark" disabled={busy}>
            {busy ? <span className="spin" /> : 'Send magic link'}
          </button>
          <p className="cf-hint">We&apos;ll email you a one-click sign-in link.</p>
        </form>
      )}

      {method === 'password' && (
        <form className="cf-form" onSubmit={submitPassword}>
          {passwordMode === 'signup' && (
            <input
              className="cf-input"
              placeholder="Full name"
              value={f.name}
              onChange={(e) => set('name', e.target.value)}
              autoComplete="name"
              aria-label="Full name"
            />
          )}
          <input
            className="cf-input"
            type="email"
            required
            placeholder="you@example.com"
            value={f.email}
            onChange={(e) => set('email', e.target.value)}
            autoComplete="email"
            aria-label="Email address"
          />
          <input
            className="cf-input"
            type="password"
            required
            minLength={passwordMode === 'signup' ? 8 : 1}
            placeholder={passwordMode === 'signup' ? 'Password (min 8 chars)' : 'Password'}
            value={f.password}
            onChange={(e) => set('password', e.target.value)}
            autoComplete={passwordMode === 'signup' ? 'new-password' : 'current-password'}
            aria-label="Password"
          />
          {passwordMode === 'signup' && (
            <div className="cf-extra-fields">
              <div className="row2">
                <select className="cf-input" value={f.city} onChange={(e) => set('city', e.target.value)} aria-label="City">
                  {CITIES.map((c) => <option key={c}>{c}</option>)}
                </select>
                <input
                  className="cf-input"
                  type="number"
                  min={50}
                  max={100000}
                  value={f.budget}
                  onChange={(e) => set('budget', +e.target.value)}
                  placeholder="Budget (₹)"
                  aria-label="Default budget"
                />
              </div>
              <div className="chips" role="group" aria-label="Diet">
                {DIETS.map(([k, l]) => (
                  <button type="button" key={k} className="chip" aria-pressed={f.diet === k} onClick={() => set('diet', k)}>
                    {l}
                  </button>
                ))}
              </div>
              <div className="chips" role="group" aria-label="Allergies">
                {ALLERGENS.map(([k, l]) => (
                  <button
                    type="button"
                    key={k}
                    className="chip"
                    aria-pressed={f.allergens.includes(k)}
                    onClick={() =>
                      set(
                        'allergens',
                        f.allergens.includes(k) ? f.allergens.filter((x) => x !== k) : [...f.allergens, k],
                      )
                    }
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
          )}
          {err && <p className="errbox" role="alert">{err}</p>}
          <button type="submit" className="cf-pill-dark" disabled={busy}>
            {busy ? <span className="spin" /> : passwordMode === 'signup' ? 'Create account' : 'Continue with password'}
          </button>
          <button
            type="button"
            className="cf-text-btn"
            onClick={() => {
              setErr('');
              setPasswordMode(passwordMode === 'login' ? 'signup' : 'login');
            }}
          >
            {passwordMode === 'login' ? 'New here? Create an account with password' : 'Already have a password account? Log in'}
          </button>
        </form>
      )}
    </div>
  );
}
