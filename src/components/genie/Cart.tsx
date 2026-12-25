'use client';
import { useState } from 'react';
import { inr } from '@/lib/ui';
import { Icon } from './icons';
import { VegMark } from './library';
import OrderProgress from './OrderProgress';

export default function Cart({ cart, order, pending, busy, open, onClose, onCart, onSay }: {
  cart: any; order: any; pending: boolean; busy: boolean; open: boolean;
  onClose: () => void; onCart: (c: any) => void; onSay: (t: string) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const setQty = async (dish_id: string, quantity: number) => {
    setSaving(true); setErr('');
    try {
      const r = await fetch('/api/v1/cart/items', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ dish_id, quantity, set_quantity: true }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error?.message);
      onCart(j.cart);
    } catch (e) { setErr((e instanceof Error && e.message) || "That didn't save. Please try again."); }
    finally { setSaving(false); }
  };
  const items: any[] = cart?.items ?? [];
  const over = items.length > 0 && cart.within_budget === false;
  return (
    <>
      <div className={`scrim${open ? ' open' : ''}`} onClick={onClose} aria-hidden="true" />
      <aside className={`cart${open ? ' open' : ''}`} aria-label="Your cart">
        <header>
          <h2>Your cart</h2>
          <button type="button" className="circ close" onClick={onClose} aria-label="Close cart">{Icon.x}</button>
        </header>
        <div className="cart-b">
          {items.length ? (
            <>
              <p className="from">From <b>{cart.restaurant?.name}</b>{cart.eta_minutes ? `, about ${cart.eta_minutes} min` : ''}</p>
              <ul className="items">
                {items.map((i) => (
                  <li key={i.dish_id}>
                    <VegMark type={i.veg_type} />
                    <span className="nm">{i.name}<small>{inr(i.line_total)}</small></span>
                    <span className="qty">
                      <button type="button" disabled={saving || busy} aria-label={i.quantity === 1 ? `Remove ${i.name}` : `One less ${i.name}`} onClick={() => setQty(i.dish_id, i.quantity - 1)}>−</button>
                      <b aria-live="polite">{i.quantity}</b>
                      <button type="button" disabled={saving || busy} aria-label={`One more ${i.name}`} onClick={() => setQty(i.dish_id, i.quantity + 1)}>+</button>
                    </span>
                  </li>
                ))}
              </ul>
              {err && <p className="err" role="alert">{err}</p>}
              <dl className="sums">
                <div><dt>Food</dt><dd>{inr(cart.subtotal)}</dd></div>
                <div><dt>Delivery</dt><dd>{inr(cart.delivery_fee)}</dd></div>
                <div><dt>Taxes and platform fee</dt><dd>{inr(cart.platform_fee + cart.taxes)}</dd></div>
                <div className="tot"><dt>To pay</dt><dd>{inr(cart.total)}</dd></div>
              </dl>
              {over && <p className="warn">{inr(cart.total - cart.budget)} over your {inr(cart.budget)} budget</p>}
            </>
          ) : (
            <div className="none"><span aria-hidden="true">{Icon.bag}</span><b>Nothing here yet</b><p>Tell Genie what you feel like, and your food shows up here.</p></div>
          )}
          {order && <OrderProgress code={order.code} restaurant={order.restaurant.name} total={order.total} status={order.status} minutes={order.minutes_left} />}
        </div>
        {items.length > 0 && (
          <footer>
            <button type="button" className="btn wide" disabled={busy || saving} onClick={() => { onClose(); onSay(pending ? 'Yes, order it' : 'Review my order'); }}>
              {pending ? `Place order · ${inr(cart.total)}` : `Review order · ${inr(cart.total)}`}
            </button>
          </footer>
        )}
      </aside>
    </>
  );
}
