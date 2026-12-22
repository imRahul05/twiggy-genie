import { redirect } from 'next/navigation';
import Top from '@/components/Top';
import AuthForm from '@/components/AuthForm';
import { pageUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function Page() {
  if (await pageUser()) redirect('/app');
  return (
    <>
      <Top signedIn={false} />
      <main className="authwrap">
        <section className="authart" aria-hidden="true">
          <span className="authart-eyebrow">Twiggy Genie</span>
          <h1 className="d">
            Hungry?
            <br />
            Just say it.
          </h1>
          <p className="authart-sub">
            Voice and chat food ordering that remembers your diet, filters allergens automatically, and never orders without your yes.
          </p>
          <div className="ph">
            <img src="/img/dosa.jpg" alt="" />
          </div>
        </section>
        <AuthForm mode="login" />
      </main>
    </>
  );
}
