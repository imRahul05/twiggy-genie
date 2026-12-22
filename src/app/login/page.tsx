import { redirect } from 'next/navigation';
import Top from '@/components/Top';
import AuthForm from '@/components/AuthForm';
import MeadowFooter from '@/components/MeadowFooter';
import { pageUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function Page() {
  if (await pageUser()) redirect('/app');
  return (
    <>
      <Top signedIn={false} />
      <main className="authwrap">
        <section className="authart" aria-hidden="true">
          <img className="authart-bg" src="/img/hero-scene.jpg" alt="" />
          <div className="authart-scrim" />
          <div className="authart-copy">
            <h1>Hungry? Just say it.</h1>
            <p className="authart-sub">
              Voice and chat food ordering that respects your diet, filters allergens, and never orders without your yes.
            </p>
          </div>
        </section>
        <AuthForm mode="login" />
      </main>
      <MeadowFooter canvasColor="#FAF8F5" />
    </>
  );
}
