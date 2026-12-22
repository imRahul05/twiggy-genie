import { redirect } from 'next/navigation';
import Top from '@/components/Top';
import AuthForm from '@/components/AuthForm';
import { pageUser } from '@/lib/session';
export const dynamic = 'force-dynamic';
export default async function Page() {
  if (await pageUser()) redirect('/app');
  return (<>
    <Top signedIn={false} />
    <main className="authwrap">
      <section className="authart" aria-hidden="true"><h1 className="d">Hungry?<br />Just say it.</h1><div className="ph"><img src="/img/biryani.jpg" alt="" /></div></section>
      <AuthForm mode="signup" />
    </main>
  </>);
}
