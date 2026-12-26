'use client';
// Twiggy's component library for OpenUI. src/lib/genie/ui.ts writes the programs that use it.
import Image from 'next/image';
import { createLibrary, defineComponent, useTriggerAction } from '@openuidev/react-lang';
import { z } from 'zod';
import { billSchema, dishSchema, noteSchema, orderSchema } from '@/lib/genie/ui';
import { inr } from '@/lib/ui';
import { dishArt } from './art';
import { useLive } from './live';
import OrderProgress from './OrderProgress';

export function DishArt({ name, size = 84 }: { name: string; size?: number }) {
  const a = dishArt(name);
  return (
    <span className="art" style={{ width: size, height: size, background: a.bg }} aria-hidden="true">
      {a.photo ? <Image src={a.photo} alt="" width={size * 2} height={size * 2} /> : <span style={{ fontSize: size * 0.46 }}>{a.emoji}</span>}
    </span>
  );
}

export function VegMark({ type }: { type: string }) {
  const label = type === 'veg' ? 'Veg' : type === 'egg' ? 'Contains egg' : 'Non-veg';
  return <span className={`vegm ${type}`} role="img" aria-label={label} title={label} />;
}

const Dish = defineComponent({
  name: 'Dish', props: dishSchema, description: 'One dish the user can add.',
  component: function DishRow({ props: d }) {
    const say = useTriggerAction();
    const { busy } = useLive();
    const [, name, size] = /^(.*?)(?: \((\w+)\))?$/.exec(d.name)!;
    return (
      <li className="dish">
        <DishArt name={d.name} size={56} />
        <div className="dish-t">
          <span className="dish-n"><VegMark type={d.veg_type} />{name}{size && size !== 'Regular' && <small> {size}</small>}{d.spice_level >= 3 && <small className="hot"> {d.spice_level >= 4 ? 'Very spicy' : 'Spicy'}</small>}</span>
          {d.note && <span className="dish-w">{d.note}</span>}
          <span className="dish-m">
            <span><i className="star" aria-hidden="true">★</i> {d.rating}</span>
            {d.eta_minutes > 0 && <span>{d.eta_minutes} min</span>}
            <span className="dish-r">{d.restaurant}</span>
          </span>
        </div>
        <div className="dish-b">
          <b>{inr(d.price)}</b>
          <button type="button" disabled={busy} aria-label={`Add ${d.name} from ${d.restaurant}`}
            onClick={() => say(`Add ${d.name}`, undefined, { type: 'continue_conversation', params: { dish_id: d.id } })}>
            Add
          </button>
        </div>
      </li>
    );
  },
});

const DishList = defineComponent({
  name: 'DishList', description: 'Dishes to choose from.',
  props: z.object({ title: z.string(), dishes: z.array(Dish.ref) }),
  // Under a bill the other dishes stay folded: one decision on screen at a time.
  component: ({ props, renderNode }) => (props.title === 'Other options' ? (
    <details className="dishes more">
      <summary>{props.title}</summary>
      <ul>{renderNode(props.dishes)}</ul>
    </details>
  ) : (
    <section className="dishes" aria-label={props.title}>
      <h3>{props.title}</h3>
      <ul>{renderNode(props.dishes)}</ul>
    </section>
  )),
});

const Bill = defineComponent({
  name: 'Bill', props: billSchema, description: 'The priced order, waiting for a yes.',
  component: function BillCard({ props: b }) {
    const say = useTriggerAction();
    const { busy, latest, pending } = useLive();
    const open = latest && pending === b.cart_hash;
    return (
      <section className={`bill${open ? '' : ' old'}`} aria-label="Your bill">
        <header>
          <div>
            <h3>{b.restaurant}</h3>
            <p>To {b.deliver_to}</p>
          </div>
          <span className="eta">{b.eta_minutes} min</span>
        </header>
        <dl>
          {(b.items ?? []).map((i, k) => (
            <div key={k}><dt><span className="n">{i.quantity} ×</span> {i.name}</dt><dd>{inr(i.line_total)}</dd></div>
          ))}
          <div className="fee"><dt>Delivery</dt><dd>{inr(b.delivery_fee)}</dd></div>
          <div className="fee"><dt>Taxes and platform fee</dt><dd>{inr(b.taxes_and_fees)}</dd></div>
          <div className="tot"><dt>To pay</dt><dd>{inr(b.total)}</dd></div>
        </dl>
        {b.budget > 0 && <p className="warn">{inr(b.total - b.budget)} over your {inr(b.budget)} budget</p>}
        {open && (
          <>
            {b.asks_twice && <p className="warn">This is a big order, so Genie will check with you once more.</p>}
            <div className="acts">
              <button type="button" className="btn" disabled={busy} onClick={() => say('Yes, order it')}>Place order · {inr(b.total)}</button>
              <button type="button" className="btn ghost" disabled={busy} onClick={() => say('Not now')}>Not now</button>
            </div>
          </>
        )}
      </section>
    );
  },
});

const OrderCard = defineComponent({
  name: 'OrderCard', props: orderSchema, description: 'A placed order. Follows the live status.',
  component: function Order({ props: o }) {
    const { order } = useLive();
    const live = order?.order_id === o.order_id ? order : null;
    return <OrderProgress code={o.code} restaurant={o.restaurant} total={o.total} status={live?.status ?? o.status} minutes={live?.minutes_left} known={!!live || ['DELIVERED', 'CANCELLED'].includes(o.status)} />;
  },
});

const SafetyNote = defineComponent({
  name: 'SafetyNote', props: noteSchema, description: "How many dishes were left out because they don't suit the user.",
  component: ({ props }) => (
    <p className="safe">Left out {props.hidden} {props.hidden === 1 ? "dish that doesn't" : "dishes that don't"} suit your diet or allergies</p>
  ),
});

const Reply = defineComponent({
  name: 'Reply', description: 'Everything under one Genie message.',
  props: z.object({ children: z.array(z.union([DishList.ref, Bill.ref, OrderCard.ref, SafetyNote.ref])) }),
  component: ({ props, renderNode }) => <div className="cards">{renderNode(props.children)}</div>,
});

export const twiggyLibrary = createLibrary({ root: 'Reply', components: [Reply, DishList, Dish, Bill, OrderCard, SafetyNote] });
