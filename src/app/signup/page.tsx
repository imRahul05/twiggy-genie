import { redirect } from 'next/navigation';
import AuthForm from '@/components/AuthForm';
import MeadowFooter from '@/components/MeadowFooter';
import { pageUser } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Sign up · Twiggy Genie' };

export default async function Page() {
  if (await pageUser()) redirect('/app');
  return (
    <div className="cf-auth-shell">
      <main className="cf-auth-main">
        <AuthForm mode="signup" />
      </main>
      <MeadowFooter compact canvasColor="#F5F5F2" />
    </div>
  );
}
