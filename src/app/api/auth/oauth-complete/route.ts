import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth/server';
import { findOrCreateOAuthUser, issueToken } from '@/lib/users';
import { sessionCookie } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Bridges a verified Neon Auth (Google OAuth) session into a Twiggy Genie user + session cookie. */
export async function GET(req: Request) {
  const origin = new URL(req.url).origin;
  try {
    const { data: session } = await auth.getSession();
    const email = session?.user?.email;
    if (!email) {
      return NextResponse.redirect(`${origin}/login?error=google_auth_failed`);
    }
    const user = await findOrCreateOAuthUser(email, session.user.name ?? '');
    const token = await issueToken(user.id, 'session', 'google', 30);
    const res = NextResponse.redirect(`${origin}/app`);
    res.headers.append('set-cookie', sessionCookie(token));
    return res;
  } catch (err) {
    console.error('Google OAuth session bridge failed:', err);
    return NextResponse.redirect(`${origin}/login?error=google_auth_failed`);
  }
}
