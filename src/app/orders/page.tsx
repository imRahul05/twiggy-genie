import Link from 'next/link';
import Top from '@/components/Top';
import { requirePageUser } from '@/lib/session';
import { listOrders } from '@/lib/commerce';
import { inr } from '@/lib/ui';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Orders · Twiggy' };
export default async function Page() {
  const u = await requirePageUser();
  const orders = await listOrders(u, 50);
  return (<><Top active="orders" /><main className="page">
    <h1 className="d">Orders</h1>
    {orders.length === 0 ? <p className="muted">No orders yet. <Link href="/app">Ask Genie</Link> for something.</p> : (
      <div className="olist">{orders.map((o) => (
        <div className="card orow" key={o.order_id}>
          <span className={`badge ${o.status}`}>{o.status.replace(/_/g, ' ')}</span>
          <span><b>{o.code} · {o.restaurant.name}</b><br /><span className="muted">{o.items.map((i: any) => `${i.quantity} × ${i.name}`).join(', ')} · {new Date(o.placed_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</span></span>
          <b>{inr(o.total)}</b>
        </div>))}</div>
    )}
  </main></>);
}
