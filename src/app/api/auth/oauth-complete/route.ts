import { NextResponse } from 'next/server';
import { neonAuth } from '@/lib/auth/server';
import { findOrCreateOAuthUser, issueToken } from '@/lib/users';
import { json, sessionCookie } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Bridges a verified Neon Auth session (Google OAuth, Magic Link, or Email OTP) into a Twiggy Genie session cookie. */
export async function POST() {
  try {
    const { data: session } = (await neonAuth()?.getSession()) ?? { data: null };
    const email = session?.user?.email;
    if (!email) {
      return json({ error: { code: 'UNAUTHORIZED', message: 'No active Neon Auth session found.' } }, 401);
    }
    // Without this, anyone could register someone else's email and walk into their account.
    if (session.user.emailVerified !== true) {
      return json({ error: { code: 'EMAIL_NOT_VERIFIED', message: 'Confirm your email first, then sign in again.' } }, 403);
    }
    const user = await findOrCreateOAuthUser(email, session.user.name ?? '');
    const token = await issueToken(user.id, 'session', 'neon-auth', 30);
    return json({ ok: true, user }, 200, { 'set-cookie': sessionCookie(token) });
  } catch (err) {
    console.error('Neon Auth session bridge failed:', err);
    return json({ error: { code: 'OAUTH_BRIDGE_FAILED', message: 'Could not complete sign-in.' } }, 500);
  }
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  return NextResponse.redirect(`${url.origin}/auth/callback${url.search}`);
}
