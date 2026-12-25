import type { Viewport } from 'next';
import { headers } from 'next/headers';
import Top from '@/components/Top';
import ConnectApps from '@/components/ConnectApps';
import LogoutButton from '@/components/LogoutButton';
import ProfileForm from '@/components/ProfileForm';
import { requirePageUser } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Profile · Twiggy' };
export const viewport: Viewport = { themeColor: '#FFFFFF', viewportFit: 'cover' };

export default async function Page() {
  const u = await requirePageUser();
  const h = await headers();
  const origin = `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('x-forwarded-host') ?? h.get('host')}`;
  return (
    <>
      <Top active="profile" />
      <main className="page narrow">
        <h1>Your profile</h1>
        <ProfileForm initial={u} />
        <ConnectApps mcpUrl={`${origin}/mcp`} />
        <LogoutButton className="btn ghost wide only-m" />
      </main>
    </>
  );
}
