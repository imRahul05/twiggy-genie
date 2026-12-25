import type { Viewport } from 'next';
import Link from 'next/link';
import Top from '@/components/Top';
import OrderProgress from '@/components/genie/OrderProgress';
import { isLive, statusWords } from '@/components/genie/words';
import { requirePageUser } from '@/lib/session';
import { listOrders } from '@/lib/commerce';
import { inr } from '@/lib/ui';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Orders · Twiggy' };
export const viewport: Viewport = { themeColor: '#FFFFFF', viewportFit: 'cover' };

const when = (d: string) => new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export default async function Page() {
  const orders = await listOrders(await requirePageUser(), 50);
  const live = orders.filter((o) => isLive(o.status));
  const past = orders.filter((o) => !isLive(o.status));
  return (
    <>
      <Top active="orders" />
      <main className="page">
        <h1>Your orders</h1>
        {orders.length === 0 && (
          <div className="panel none">
            <b>No orders yet</b>
            <p>Tell Genie what you feel like and it will find something that suits you.</p>
            <Link href="/app" className="btn">Find something to eat</Link>
          </div>
        )}
        {live.map((o) => (
          <Link href="/app" key={o.order_id} className="live"><OrderProgress code={o.code} restaurant={o.restaurant.name} total={o.total} status={o.status} minutes={o.minutes_left} /></Link>
        ))}
        {past.length > 0 && (
          <ul className="past">
            {past.map((o) => (
              <li key={o.order_id}>
                <div>
                  <b>{o.restaurant.name}</b>
                  <p>{o.items.map((i: any) => `${i.quantity} × ${i.name}`).join(', ')}</p>
                  <small>{when(o.placed_at)} · {o.code}</small>
                </div>
                <div className="r"><b>{inr(o.total)}</b><span className={o.status === 'CANCELLED' ? 'off' : ''}>{statusWords(o.status).short}</span></div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
