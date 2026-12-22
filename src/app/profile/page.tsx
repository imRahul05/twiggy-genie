import { headers } from 'next/headers';
import Top from '@/components/Top';
import ProfileForm from '@/components/ProfileForm';
import { requirePageUser } from '@/lib/session';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Profile · Twiggy' };
export default async function Page() {
  const u = await requirePageUser();
  const h = await headers();
  const origin = `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('x-forwarded-host') ?? h.get('host')}`;
  return (<><Top active="profile" /><main className="page"><h1 className="d">Your Genie</h1><ProfileForm initial={u} origin={origin} /></main></>);
}
