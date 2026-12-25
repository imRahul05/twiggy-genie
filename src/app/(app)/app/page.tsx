import type { Viewport } from 'next';
import { redirect } from 'next/navigation';
import Genie from '@/components/Genie';
import { loadBoot } from '@/lib/genie/boot';
import { requirePageUser } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Genie · Twiggy' };
export const viewport: Viewport = { themeColor: '#FFFFFF', viewportFit: 'cover', interactiveWidget: 'resizes-content' };

function greeting() {
  const h = Number(new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', hourCycle: 'h23' }));
  return h >= 5 && h < 12 ? 'Good morning' : h >= 12 && h < 17 ? 'Good afternoon' : 'Good evening';
}

export default async function Page() {
  const user = await requirePageUser();
  // Google sign-in doesn't ask about diet or allergies, and Genie must not guess them.
  if (user.needs_setup) redirect('/profile');
  const boot = await loadBoot(user);
  return (
    <main>
      <Genie boot={boot} greeting={greeting()} />
    </main>
  );
}
