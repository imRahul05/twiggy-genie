import Link from 'next/link';
import Top from '@/components/Top';
import { requirePageUser } from '@/lib/session';
import { listOrders } from '@/lib/commerce';
import { inr } from '@/lib/ui';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Orders · Twiggy' };

function formatStatus(status: string) {
  const s = status.replace(/_/g, ' ').toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default async function Page() {
  const u = await requirePageUser();
  const orders = await listOrders(u, 50);

  return (
    <>
      <Top active="orders" />
      <main className="page">
        <div className="page-head">
          <div>
            <h1 className="d">Orders</h1>
            <p>
              {orders.length > 0
                ? `${orders.length} order${orders.length === 1 ? '' : 's'} placed with Twiggy Genie`
                : 'Your order history will appear here'}
            </p>
          </div>
          <Link href="/app" className="btn">
            Order with Genie
          </Link>
        </div>

        {orders.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '48px 24px', display: 'grid', gap: 12, justifyItems: 'center' }}>
            <b style={{ fontSize: 16, fontWeight: 600 }}>No orders yet</b>
            <p className="muted" style={{ margin: 0, maxWidth: 380 }}>
              Tell Genie what you&apos;re craving and it will find safe, delicious dishes within your budget.
            </p>
            <Link href="/app" className="btn" style={{ marginTop: 4 }}>
              Ask Genie
            </Link>
          </div>
        ) : (
          <div className="olist">
            {orders.map((o) => (
              <div className="card orow" key={o.order_id}>
                <span className={`badge ${o.status}`}>{formatStatus(o.status)}</span>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>
                    {o.code} · {o.restaurant.name}
                  </div>
                  <div className="muted" style={{ fontSize: 13.5, marginTop: 3 }}>
                    {o.items.map((i: any) => `${i.quantity} × ${i.name}`).join(', ')} ·{' '}
                    {new Date(o.placed_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                  </div>
                </div>
                <span className="order-total">{inr(o.total)}</span>
              </div>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
