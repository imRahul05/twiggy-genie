import type { Viewport } from 'next';
import { headers } from 'next/headers';
import Top from '@/components/Top';
import ConnectApps from '@/components/ConnectApps';
import DeleteAccount from '@/components/DeleteAccount';
import DeviceSettings from '@/components/DeviceSettings';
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
        <h1>{u.needs_setup ? 'Before your first order' : 'Your profile'}</h1>
        <p className="who">{u.needs_setup ? 'Tell Genie what you eat and where you are, so it never suggests the wrong food.' : <>Signed in as {u.email}</>}</p>
        <ProfileForm initial={u} />
        {!u.needs_setup && <><DeviceSettings /><ConnectApps mcpUrl={`${origin}/mcp`} /><DeleteAccount /></>}
        <LogoutButton className="btn ghost wide only-m" />
      </main>
    </>
  );
}
