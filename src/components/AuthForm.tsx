'use client';

import { useState } from 'react';
import Link from 'next/link';
import GoogleAuthButton from './GoogleAuthButton';
import DemoAuthButton from './DemoAuthButton';
import { authClient } from '@/lib/auth/client';

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
const DIETS = [['veg', 'Veg'], ['jain', 'Jain'], ['eggetarian', 'Eggetarian'], ['nonveg', 'Non-veg']] as const;
export const ALLERGENS = [
  ['peanut', 'Peanut'],
  ['tree_nut', 'Tree nuts'],
  ['dairy', 'Dairy'],
  ['gluten', 'Gluten'],
  ['soy', 'Soy'],
  ['egg', 'Egg'],
  ['shellfish', 'Shellfish'],
] as const;

type LoginMethod = 'password' | 'otp' | 'magic';

export default function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const [method, setMethod] = useState<LoginMethod>('password');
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

  function switchMethod(next: LoginMethod) {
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
    const r = await fetch(`/api/auth/${mode}`, {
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
      else setNotice(`Magic link sent to ${f.email.trim()}. Check your inbox and click the link to sign in.`);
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
        if (error) {
          setErr(error.message || 'Invalid or expired code.');
        } else {
          await bridgeNeonSession();
        }
      }
    } catch {
      setErr('Verification failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const isLogin = mode === 'login';

  return (
    <section className="authpanel">
      <div className="authcard">
        <div className="authhead">
          <h2 className="authtitle">{isLogin ? 'Welcome back' : 'Create your account'}</h2>
          <p className="authsub">
            {isLogin
              ? 'Sign in with Google, email code, magic link, or password.'
              : 'One click with Google, or customize your diet & allergies below.'}
          </p>
        </div>

        <div className="auth-quick">
          <GoogleAuthButton onError={setErr} />
          <DemoAuthButton onError={setErr} />
        </div>

        <div className="orline" aria-hidden="true"><span>or</span></div>

        {isLogin && (
          <div className="authtabs" role="tablist" aria-label="Sign-in method">
            <button type="button" role="tab" aria-selected={method === 'password'} onClick={() => switchMethod('password')}>
              Password
            </button>
            <button type="button" role="tab" aria-selected={method === 'otp'} onClick={() => switchMethod('otp')}>
              Email code
            </button>
            <button type="button" role="tab" aria-selected={method === 'magic'} onClick={() => switchMethod('magic')}>
              Magic link
            </button>
          </div>
        )}

        {isLogin && method === 'magic' ? (
          <form className="authfields" onSubmit={submitMagicLink}>
            <label className="f">
              Email address
              <input
                className="in"
                type="email"
                required
                placeholder="you@example.com"
                value={f.email}
                onChange={(e) => set('email', e.target.value)}
                autoComplete="email"
              />
            </label>
            {notice && <p className="okbox" role="status">{notice}</p>}
            {err && <p className="errbox" role="alert">{err}</p>}
            <button className="btn authsubmit" disabled={busy}>
              {busy ? <span className="spin" /> : 'Send magic link'}
            </button>
          </form>
        ) : isLogin && method === 'otp' ? (
          <form className="authfields" onSubmit={submitOtp}>
            <label className="f">
              Email address
              <input
                className="in"
                type="email"
                required
                disabled={otpSent}
                placeholder="you@example.com"
                value={f.email}
                onChange={(e) => set('email', e.target.value)}
                autoComplete="email"
              />
            </label>
            {otpSent && (
              <label className="f">
                Verification code
                <input
                  className="in"
                  type="text"
                  inputMode="numeric"
                  required
                  placeholder="Enter 6-digit code"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  autoComplete="one-time-code"
                />
              </label>
            )}
            {notice && <p className="okbox" role="status">{notice}</p>}
            {err && <p className="errbox" role="alert">{err}</p>}
            <button className="btn authsubmit" disabled={busy}>
              {busy ? <span className="spin" /> : otpSent ? 'Verify & sign in' : 'Send verification code'}
            </button>
            {otpSent && (
              <button type="button" className="authlinkbtn" onClick={() => { setOtpSent(false); setOtpCode(''); setNotice(''); }}>
                Use a different email
              </button>
            )}
          </form>
        ) : (
          <form className="authfields" onSubmit={submitPassword}>
            {!isLogin && (
              <label className="f">
                Full name
                <input
                  className="in"
                  placeholder="Rahul Kumar"
                  value={f.name}
                  onChange={(e) => set('name', e.target.value)}
                  autoComplete="name"
                />
              </label>
            )}
            <label className="f">
              Email address
              <input
                className="in"
                type="email"
                required
                placeholder="you@example.com"
                value={f.email}
                onChange={(e) => set('email', e.target.value)}
                autoComplete="email"
              />
            </label>
            <label className="f">
              Password
              <input
                className="in"
                type="password"
                required
                minLength={isLogin ? 1 : 8}
                placeholder={isLogin ? 'Enter your password' : 'At least 8 characters'}
                value={f.password}
                onChange={(e) => set('password', e.target.value)}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
              />
            </label>
            {!isLogin && (
              <>
                <div className="row2">
                  <label className="f">
                    City
                    <select className="in" value={f.city} onChange={(e) => set('city', e.target.value)}>
                      {CITIES.map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </label>
                  <label className="f">
                    Default budget (₹)
                    <input
                      className="in"
                      type="number"
                      min={50}
                      max={100000}
                      value={f.budget}
                      onChange={(e) => set('budget', +e.target.value)}
                    />
                  </label>
                </div>
                <label className="f">
                  Delivery address
                  <input
                    className="in"
                    value={f.address}
                    placeholder="Flat, street, area"
                    onChange={(e) => set('address', e.target.value)}
                    autoComplete="street-address"
                  />
                </label>
                <div className="f">
                  <span className="flabel">Diet</span>
                  <div className="chips" role="group" aria-label="Diet">
                    {DIETS.map(([k, l]) => (
                      <button
                        type="button"
                        key={k}
                        className="chip"
                        aria-pressed={f.diet === k}
                        onClick={() => set('diet', k)}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="f">
                  <span className="flabel">Allergies</span>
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
              </>
            )}
            {err && <p className="errbox" role="alert">{err}</p>}
            <button className="btn authsubmit" disabled={busy}>
              {busy ? <span className="spin" /> : isLogin ? 'Log in' : 'Create account'}
            </button>
          </form>
        )}

        <p className="authfoot">
          {isLogin ? (
            <>New here? <Link href="/signup">Create an account</Link></>
          ) : (
            <>Already have an account? <Link href="/login">Log in</Link></>
          )}
        </p>
      </div>
    </section>
  );
}
