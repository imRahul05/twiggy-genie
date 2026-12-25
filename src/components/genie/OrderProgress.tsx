import Link from 'next/link';
import { inr } from '@/lib/ui';
import { isLive, statusWords, STEP_WORDS, STEPS } from './words';

export default function OrderProgress({ code, restaurant, total, status, minutes, known = true }: {
  code: string; restaurant: string; total: number; status: string; minutes?: number; known?: boolean;
}) {
  const at = STEPS.indexOf(status);
  return (
    <section className={`track${status === 'CANCELLED' ? ' off' : ''}`} aria-label={`Order ${code}`}>
      <h3>{known ? statusWords(status).long : `Order from ${restaurant}`}</h3>
      {known && isLive(status) && !!minutes && <p className="left">About {minutes} min to go</p>}
      {known && status !== 'CANCELLED' && (
        <ol aria-label="Progress">
          {STEPS.map((s, i) => (
            <li key={s} className={i <= at ? 'on' : ''} aria-current={i === at ? 'step' : undefined}><span>{STEP_WORDS[i]}</span></li>
          ))}
        </ol>
      )}
      <p className="meta">{known ? `${restaurant} · ` : ''}{inr(total)} · {code}{!known && <> · <Link href="/orders">See your orders</Link></>}</p>
    </section>
  );
}
