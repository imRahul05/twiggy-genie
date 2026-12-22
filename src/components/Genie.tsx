'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Lang, makeRecognizer, micLevel, speak, speechSupported } from './speech';
import { Logo } from './Top';
import { authClient } from '@/lib/auth/client';
import { dishPhoto, inr } from '@/lib/ui';

const Orb = dynamic(() => import('./Orb'), { ssr: false });

type Tool = { id: string; name: string; args: any; ok?: boolean; summary?: string; ms?: number };
type GTurn = { role: 'genie'; text: string; tools: Tool[]; dishes?: any[]; preview?: any; order?: any; done: boolean; error?: string };
type UTurn = { role: 'user'; text: string };
type Turn = GTurn | UTurn;
type Boot = {
  messages: { role: string; text: string }[];
  cart: any;
  active_order: any;
  provider: { name: string; model: string };
  llm_available: boolean;
  user: any;
  pending: any;
};

const TOOL_LABEL: Record<string, string> = {
  search_restaurants: 'Searching restaurants',
  get_menu: 'Reading the menu',
  add_to_cart: 'Updating the cart',
  view_cart: 'Checking the cart',
  preview_order: 'Pricing the order',
  place_order: 'Placing the order',
  track_order: 'Tracking the order',
  cancel_order: 'Cancelling the order',
  get_profile: 'Checking your profile',
};

const STEPS = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'];
const GLOW: Record<number, [string, string]> = {
  0: ['rgba(242,92,42,.22)', '#F25C2A'],
  1: ['rgba(242,92,42,.38)', '#F25C2A'],
  2: ['rgba(31,138,91,.30)', '#34C782'],
  3: ['rgba(255,120,71,.40)', '#FF8A65'],
};

const STARTERS = [
  'Spicy veg under ₹300 in 30 min',
  'Paneer tikka & butter naan',
  'Kuch meetha ₹200 ke under',
];

const Ic = {
  mic: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>,
  send: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>,
  x: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>,
  kb: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round"><rect x="3" y="6" width="18" height="12" rx="3" /><path d="M7 10h.01M11 10h.01M15 10h.01M8 14h8" /></svg>,
  cart: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><path d="M3 4h2l2 11h11l2-8H7" /><circle cx="9" cy="19" r="1.5" /><circle cx="17" cy="19" r="1.5" /></svg>,
  spark: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3z" /></svg>,
  orders: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" /><rect x="9" y="3" width="6" height="4" rx="1" /><path d="M9 12h6M9 16h4" /></svg>,
  user: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4" /><path d="M5 20a7 7 0 0 1 14 0" /></svg>,
  logout: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5M21 12H9" /></svg>,
};

function formatDiet(diet?: string) {
  if (!diet) return 'Veg';
  const map: Record<string, string> = { veg: 'Veg', jain: 'Jain', eggetarian: 'Egg', nonveg: 'Non-veg' };
  return map[diet.toLowerCase()] ?? diet;
}

function formatModel(model?: string) {
  if (!model) return 'AI Model';
  if (/nemotron/i.test(model)) return 'Nemotron 3.5';
  const short = model.split('/').pop() ?? model;
  return short.length > 22 ? `${short.slice(0, 20)}…` : short;
}

function summarizeTrace(tools: Tool[], running: boolean): { text: string; hasErr: boolean } {
  const active = [...tools].reverse().find((t) => t.ok === undefined);
  if (running && active) {
    return { text: `${TOOL_LABEL[active.name] ?? active.name}…`, hasErr: false };
  }
  const parts: string[] = [];
  let hiddenUnsafe = 0;
  let hasErr = false;

  for (const t of tools) {
    if (t.ok === false) hasErr = true;
    const sum = t.summary ?? '';
    const hidMatch = sum.match(/hid\s+(\d+)\s+unsafe/i);
    if (hidMatch) hiddenUnsafe += Number(hidMatch[1]);

    if (t.name === 'search_restaurants') {
      const m = sum.match(/^(\d+)\s+places/i);
      parts.push(m ? `Checked ${m[1]} restaurants` : 'Checked restaurants');
    } else if (t.name === 'get_menu') {
      parts.push('Read menu');
    } else if (t.name === 'add_to_cart') {
      parts.push('Updated cart');
    } else if (t.name === 'view_cart') {
      parts.push('Checked cart');
    } else if (t.name === 'preview_order') {
      parts.push('Priced order');
    } else if (t.name === 'place_order') {
      parts.push(t.ok === false ? 'Order guard triggered' : 'Placed order');
    } else if (t.name === 'track_order') {
      parts.push('Checked order status');
    } else if (t.name === 'cancel_order') {
      parts.push('Cancelled order');
    } else if (t.name === 'get_profile') {
      parts.push('Checked profile');
    }
  }

  const deduped = Array.from(new Set(parts));
  if (hiddenUnsafe > 0) {
    const insertAt = deduped.findIndex((p) => p.startsWith('Checked ') || p === 'Read menu');
    const hidText = `Hid ${hiddenUnsafe} unsafe dish${hiddenUnsafe > 1 ? 'es' : ''}`;
    if (insertAt >= 0) deduped.splice(insertAt + 1, 0, hidText);
    else deduped.push(hidText);
  }

  return {
    text: deduped.length > 0 ? deduped.join(' · ') : `${tools.length} tool call${tools.length > 1 ? 's' : ''}`,
    hasErr,
  };
}

function Plate({ name, cuisine, size = 44 }: { name: string; cuisine?: string; size?: number }) {
  const p = dishPhoto(name, cuisine);
  return (
    <span className="pl" style={{ width: size, height: size }}>
      {p ? <img src={p} alt="" /> : name.slice(0, 1)}
    </span>
  );
}

export default function Genie() {
  const [boot, setBoot] = useState<Boot | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [cart, setCart] = useState<any>(null);
  const [options, setOptions] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState('');
  const [order, setOrder] = useState<any>(null);
  const [provider, setProvider] = useState<'auto' | 'rules'>('auto');
  const [cartOpen, setCartOpen] = useState(false);
  // voice
  const [voice, setVoice] = useState(false);
  const [vState, setVState] = useState(0);
  const [heard, setHeard] = useState('');
  const [lang, setLang] = useState<Lang>('en-IN');
  const [paused, setPaused] = useState(false);
  const [vErr, setVErr] = useState('');
  const levelRef = useRef<number | null>(null);
  const recRef = useRef<any>(null);
  const stopMic = useRef<() => void>(() => {});
  const stopSpeak = useRef<() => void>(() => {});
  const voiceRef = useRef(false);
  voiceRef.current = voice;
  const pausedRef = useRef(false);
  pausedRef.current = paused;
  const msgsRef = useRef<HTMLDivElement>(null);
  const esRef = useRef<EventSource | null>(null);
  const [wave, setWave] = useState<number[]>(Array(28).fill(5));

  useEffect(() => {
    fetch('/api/genie/session')
      .then((r) => (r.status === 401 ? ((location.href = '/login'), null) : r.json()))
      .then((b: Boot | null) => {
        if (!b) return;
        setBoot(b);
        setCart(b.cart);
        setTurns(
          b.messages.map((m) =>
            m.role === 'user' ? { role: 'user', text: m.text } : { role: 'genie', text: m.text, tools: [], done: true },
          ),
        );
        if (b.active_order) {
          setOrder(b.active_order);
          follow(b.active_order.order_id);
        }
        if (b.pending) setOptions(['Yes, order it', 'No']);
      });
    return () => {
      esRef.current?.close();
      stopMic.current();
      stopSpeak.current();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    msgsRef.current?.scrollTo({ top: msgsRef.current.scrollHeight });
  }, [turns, options]);

  // live voice wave
  useEffect(() => {
    if (!voice) return;
    const id = setInterval(() => {
      setWave((w) =>
        w.map((_, i) => {
          const c = 1 - Math.abs(i - 13.5) / 14;
          if (vState === 2) return 5 + 6 * Math.abs(Math.sin(Date.now() / 200 + i * 0.6));
          const l = vState === 1 ? (levelRef.current ?? 0.15) * 2.5 : vState === 3 ? 0.5 + 0.5 * Math.random() : 0.05;
          return 5 + 30 * Math.min(1, l) * c * (0.4 + 0.6 * Math.random());
        }),
      );
    }, 90);
    return () => clearInterval(id);
  }, [voice, vState]);

  const follow = useCallback((orderId: string) => {
    esRef.current?.close();
    const es = new EventSource(`/api/orders/${encodeURIComponent(orderId)}/stream`);
    let lastStatus = '';
    es.addEventListener('order', (e: MessageEvent) => {
      const o = JSON.parse(e.data);
      setOrder(o);
      setTurns((ts) => ts.map((t) => (t.role === 'genie' && t.order?.order_id === o.order_id ? { ...t, order: o } : t)));
      if (lastStatus && o.status !== lastStatus) {
        const line =
          o.status === 'DELIVERED'
            ? `${o.code} was delivered. Enjoy your meal!`
            : `${o.code} is ${o.status.replace(/_/g, ' ').toLowerCase()}${o.minutes_left ? `, about ${o.minutes_left} minutes to go` : ''}.`;
        setTurns((ts) => [...ts, { role: 'genie', text: line, tools: [], done: true }]);
      }
      lastStatus = o.status;
      if (['DELIVERED', 'CANCELLED'].includes(o.status)) es.close();
    });
    esRef.current = es;
  }, []);

  const send = useCallback(
    async (text: string, fromVoice = false) => {
      const msg = text.trim();
      if (!msg || busy) return;
      setBusy(true);
      setOptions([]);
      setInput('');
      setTurns((ts) => [...ts, { role: 'user', text: msg }, { role: 'genie', text: '', tools: [], done: false }]);
      if (voiceRef.current) setVState(2);
      const patch = (fn: (g: GTurn) => GTurn) =>
        setTurns((ts) => {
          const c = ts.slice();
          const i = c.length - 1;
          c[i] = fn(c[i] as GTurn);
          return c;
        });
      let full = '';
      try {
        const r = await fetch('/api/genie/chat', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ message: msg, provider: provider === 'rules' ? 'rules' : undefined }),
        });
        if (r.status === 401) {
          location.href = '/login';
          return;
        }
        if (!r.ok || !r.body) {
          const j = await r.json().catch(() => ({}));
          throw new Error(j.error?.message ?? 'Genie is unavailable');
        }
        const reader = r.body.getReader();
        const dec = new TextDecoder();
        let buf = '';
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let i;
          while ((i = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, i);
            buf = buf.slice(i + 1);
            if (!line.trim()) continue;
            const e = JSON.parse(line);
            switch (e.t) {
              case 'text':
                full += e.delta;
                patch((g) => ({ ...g, text: g.text + e.delta }));
                break;
              case 'tool_call':
                patch((g) => ({ ...g, tools: [...g.tools, { id: e.id, name: e.name, args: e.args }] }));
                if (voiceRef.current) setVState(2);
                break;
              case 'tool_result':
                patch((g) => ({
                  ...g,
                  tools: g.tools.map((t) => (t.id === e.id ? { ...t, ok: e.ok, summary: e.summary, ms: e.ms } : t)),
                }));
                break;
              case 'cart':
                setCart(e.cart);
                break;
              case 'dishes':
                patch((g) => ({ ...g, dishes: e.dishes }));
                break;
              case 'preview':
                patch((g) => ({ ...g, preview: e.preview }));
                break;
              case 'order':
                patch((g) => ({ ...g, order: e.order }));
                setOrder(e.order);
                if (e.order.status !== 'CANCELLED') follow(e.order.order_id);
                break;
              case 'options':
                setOptions(e.options);
                break;
              case 'status':
                if (voiceRef.current && e.state === 'talking') setVState(3);
                break;
              case 'error':
                patch((g) => ({ ...g, error: e.message }));
                break;
              case 'done':
                patch((g) => ({ ...g, done: true }));
                break;
            }
          }
        }
      } catch (err: any) {
        patch((g) => ({ ...g, done: true, error: err.message || 'Something went wrong' }));
      } finally {
        setBusy(false);
        if (fromVoice || voiceRef.current) talkBack(full);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    },
    [busy, provider, follow],
  );

  // ---------- voice loop ----------
  const listen = useCallback(async () => {
    if (!speechSupported()) {
      setVErr("This browser can't do speech-to-text. Chrome, Edge and Safari can; you can type instead.");
      return;
    }
    stopSpeak.current();
    setVErr('');
    setHeard('');
    setVState(1);
    stopMic.current();
    stopMic.current = await micLevel((l) => {
      levelRef.current = l;
    });
    const rec = makeRecognizer(lang, {
      interim: (t) => setHeard(t),
      final: (t) => {
        setHeard(t);
        stopMic.current();
        levelRef.current = null;
        send(t, true);
      },
      end: () => {
        stopMic.current();
        levelRef.current = null;
        setVState((s) => (s === 1 ? 0 : s));
      },
      error: (e) => {
        if (e !== 'no-speech' && e !== 'aborted') {
          setVErr(
            e === 'not-allowed'
              ? 'Microphone access is blocked. Allow it in the browser to talk to Genie.'
              : `Speech error: ${e}`,
          );
        }
      },
    });
    recRef.current = rec;
    try {
      rec.start();
    } catch {}
  }, [lang, send]);

  const talkBack = useCallback(
    (text: string) => {
      if (!voiceRef.current || !text) {
        setVState(0);
        return;
      }
      setVState(3);
      stopSpeak.current = speak(text, lang, () => {
        setVState(0);
        if (voiceRef.current && !pausedRef.current) {
          setTimeout(() => {
            if (voiceRef.current && !pausedRef.current) listen();
          }, 350);
        }
      });
    },
    [lang, listen],
  );

  const openVoice = () => {
    setVoice(true);
    setPaused(false);
    setTimeout(() => listen(), 250);
  };
  const closeVoice = () => {
    setVoice(false);
    try {
      recRef.current?.abort();
    } catch {}
    stopMic.current();
    stopSpeak.current();
    setVState(0);
  };
  const toggleMic = () => {
    if (vState === 1) {
      try {
        recRef.current?.stop();
      } catch {}
      setPaused(true);
    } else {
      setPaused(false);
      listen();
    }
  };

  const setQty = async (dish_id: string, quantity: number) => {
    const r = await fetch('/api/v1/cart/items', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ dish_id, quantity, set_quantity: true }),
    });
    const j = await r.json();
    if (r.ok) setCart(j.cart);
  };

  const reset = async () => {
    await fetch('/api/genie/session', { method: 'DELETE' });
    setTurns([]);
    setOptions([]);
  };

  const handleLogout = async () => {
    await Promise.allSettled([fetch('/api/auth/logout', { method: 'POST' }), authClient.signOut()]);
    location.href = '/';
  };

  const lastGenie = [...turns].reverse().find((t) => t.role === 'genie') as GTurn | undefined;
  const lastUser = [...turns].reverse().find((t) => t.role === 'user') as UTurn | undefined;
  const runningTool =
    lastGenie?.tools.findLast?.((t) => t.ok === undefined) ?? lastGenie?.tools[lastGenie.tools.length - 1];
  const isOffline = provider === 'rules' || !boot?.llm_available;
  const engineLabel = isOffline ? 'Offline rules' : formatModel(boot?.provider?.model);
  const itemCount = cart?.item_count ?? cart?.items?.reduce((acc: number, i: any) => acc + i.quantity, 0) ?? 0;

  return (
    <div className="gl">
      {/* Mobile Header (< 980px) */}
      <header className="mhead">
        <Link href="/app" className="logo">
          <Logo />
          <span>twiggy</span>
        </Link>
        <nav aria-label="Main">
          <Link href="/app" aria-current="page">Genie</Link>
          <Link href="/orders">Orders</Link>
          <Link href="/profile">Profile</Link>
        </nav>
        <span className="sp" />
        <button
          type="button"
          className="cart-toggle-m"
          onClick={() => setCartOpen(true)}
          aria-label={`Open cart, ${itemCount} items`}
        >
          {Ic.cart}
          <span>{itemCount}</span>
        </button>
      </header>

      {/* Zone 1: Left Slim Nav Rail (228px on desktop) */}
      <aside className="rail" aria-label="Workspace navigation">
        <div className="rail-brand">
          <Link href="/app" className="logo">
            <Logo />
            <span>twiggy</span>
            <span className="logo-tag">genie</span>
          </Link>
        </div>

        <nav className="rail-nav" aria-label="Main">
          <Link href="/app" aria-current="page">
            {Ic.spark}
            <span>Genie</span>
          </Link>
          <Link href="/orders">
            {Ic.orders}
            <span>Orders</span>
          </Link>
          <Link href="/profile">
            {Ic.user}
            <span>Profile</span>
          </Link>
        </nav>

        <span className="rail-sp" />

        {boot?.user && (
          <div className="rail-card" aria-label="Your dining preferences">
            <div className="rail-card-head">
              <span>{boot.user.name ? boot.user.name.split(' ')[0] : 'Preferences'}</span>
              <Link href="/profile">Edit</Link>
            </div>
            <div className="rail-pills">
              <span className={`rail-pill${boot.user.diet === 'veg' || boot.user.diet === 'jain' ? ' veg' : ''}`}>
                {formatDiet(boot.user.diet)}
              </span>
              {boot.user.allergens?.map((a: string) => (
                <span key={a} className="rail-pill warn">
                  No {a.replace(/_/g, ' ')}
                </span>
              ))}
              {boot.user.city && <span className="rail-pill">{boot.user.city}</span>}
              {boot.user.budget ? <span className="rail-pill">{inr(boot.user.budget)}</span> : null}
            </div>
          </div>
        )}

        <div className="rail-engine" aria-label="Genie engine">
          <div className="engine-row" title={boot?.provider?.model ?? 'Offline rules'}>
            <span className={`engine-dot${isOffline ? ' off' : ''}`} />
            <span>{engineLabel}</span>
          </div>
          {boot?.llm_available && (
            <button
              type="button"
              className="engine-toggle"
              onClick={() => setProvider((p) => (p === 'rules' ? 'auto' : 'rules'))}
            >
              {provider === 'rules' ? 'Switch to AI model' : 'Switch to offline rules'}
            </button>
          )}
        </div>

        <button type="button" className="rail-logout" onClick={handleLogout}>
          {Ic.logout}
          <span>Log out</span>
        </button>
      </aside>

      {/* Zone 2: Center Spacious Chat Workspace */}
      <section className="chat" aria-label="Chat with Genie">
        <div className="chat-head">
          <div className="chat-title">
            <h2>Genie Assistant</h2>
            {boot?.user && (
              <span className="chat-sub">
                {formatDiet(boot.user.diet)} · {boot.user.city}
              </span>
            )}
          </div>
          <span className="sp" />
          <button type="button" className="btn ghost sm" onClick={reset}>
            New chat
          </button>
        </div>

        <div className="msgs" ref={msgsRef} aria-live="polite">
          {turns.length === 0 && (
            <div className="empty">
              <span className="empty-badge">Voice &amp; Chat Food Ordering</span>
              <h1 className="d">Hungry? Just say it.</h1>
              <p>
                Tell Genie your craving, budget, or time limit. It automatically filters for your diet and allergies, and
                never places an order without your explicit yes.
              </p>
              <div className="empty-starters">
                {STARTERS.map((s) => (
                  <button type="button" key={s} onClick={() => send(s)} disabled={busy}>
                    “{s}”
                  </button>
                ))}
              </div>
              <button type="button" className="btn" onClick={openVoice} style={{ marginTop: 4 }}>
                {Ic.mic} Talk to Genie
              </button>
            </div>
          )}
          {turns.map((t, i) =>
            t.role === 'user' ? (
              <div className="mu" key={i}>
                {t.text}
              </div>
            ) : (
              <GenieMsg key={i} t={t} busy={busy} onSay={(s) => send(s)} />
            ),
          )}
        </div>

        <div className="comp-wrap">
          {options.length > 0 && (
            <div className="qr">
              {options.map((o, i) => (
                <button
                  type="button"
                  key={o}
                  className={i === 0 && /^(yes|haan)/i.test(o) ? 'y' : ''}
                  onClick={() => send(o)}
                  disabled={busy}
                >
                  {o}
                </button>
              ))}
            </div>
          )}
          <form
            className="comp"
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
          >
            <button type="button" className="voice-btn" onClick={openVoice} aria-label="Voice Genie">
              {Ic.mic}
              <span>Voice Genie</span>
            </button>
            <input
              className="in"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Genie for anything on the menu…"
              aria-label="Message Genie"
              maxLength={1000}
            />
            <button className="circ solid" disabled={busy || !input.trim()} aria-label="Send">
              {busy ? <span className="spin" style={{ borderTopColor: '#FFFFFF' }} /> : Ic.send}
            </button>
          </form>
        </div>
      </section>

      {/* Zone 3: Right Live Cart Sidebar (340px desktop, slide-over drawer on mobile) */}
      <div className={`side-backdrop${cartOpen ? ' open' : ''}`} onClick={() => setCartOpen(false)} aria-hidden="true" />
      <aside className={`side${cartOpen ? ' open' : ''}`} aria-label="Live Cart">
        <div className="side-head">
          <h3>
            Live Cart
            {itemCount > 0 && <span className="side-count">{itemCount}</span>}
          </h3>
          {cartOpen && (
            <button type="button" className="circ" onClick={() => setCartOpen(false)} aria-label="Close cart">
              {Ic.x}
            </button>
          )}
        </div>

        {cart?.items?.length ? (
          <>
            {cart.restaurant?.name && (
              <div className="side-rest">
                <span>{cart.restaurant.name}</span>
                {cart.eta_minutes ? <span className="pv-eta">~{cart.eta_minutes} min</span> : null}
              </div>
            )}

            <div className="side-items">
              {cart.items.map((i: any) => (
                <div className="ci" key={i.dish_id}>
                  <Plate name={i.name} cuisine={cart.restaurant?.cuisine} />
                  <span>
                    <b>{i.name}</b>
                    <small>
                      {inr(i.unit_price)} · spice {i.spice_level}/5
                    </small>
                  </span>
                  <span className="qty">
                    <button
                      type="button"
                      aria-label={`One less ${i.name}`}
                      onClick={() => setQty(i.dish_id, i.quantity - 1)}
                    >
                      −
                    </button>
                    <b aria-live="polite">{i.quantity}</b>
                    <button
                      type="button"
                      aria-label={`One more ${i.name}`}
                      onClick={() => setQty(i.dish_id, i.quantity + 1)}
                    >
                      +
                    </button>
                  </span>
                </div>
              ))}
            </div>

            <div className="side-summary">
              <div className="sumr">
                <span>Subtotal</span>
                <span>{inr(cart.subtotal)}</span>
              </div>
              {cart.eta_minutes ? (
                <div className="sumr muted-row">
                  <span>Estimated delivery</span>
                  <span>~{cart.eta_minutes} min</span>
                </div>
              ) : null}
              {cart.budget ? (
                <div className={`budget-bar${cart.within_budget === false ? ' over' : ''}`}>
                  <span>{cart.within_budget === false ? 'Above budget' : 'Within budget'}</span>
                  <span>{inr(cart.budget)}</span>
                </div>
              ) : null}
              <button
                type="button"
                className="btn"
                style={{ width: '100%', marginTop: 4 }}
                onClick={() => {
                  setCartOpen(false);
                  send('Preview my order');
                }}
                disabled={busy}
              >
                Preview &amp; Order
              </button>
            </div>
          </>
        ) : (
          <div className="side-empty">
            <b>Your cart is empty</b>
            <p>Ask Genie what you&apos;re craving and dishes you pick will appear here in real time.</p>
          </div>
        )}

        {order && (
          <div className={`oc${order.status === 'CANCELLED' ? ' cancel' : ''}`} style={{ marginTop: 'auto' }}>
            <div className="oc-head">
              <h4>{order.code}</h4>
              <span className="oc-status">{order.status.replace(/_/g, ' ')}</span>
            </div>
            {order.status !== 'CANCELLED' && (
              <div className="tl">
                {STEPS.map((s) => (
                  <div key={s} className={STEPS.indexOf(s) <= STEPS.indexOf(order.status) ? 'on' : ''} />
                ))}
              </div>
            )}
            <small style={{ color: 'var(--muted)', fontWeight: 600 }}>
              {order.restaurant.name} · {inr(order.total)}
              {order.minutes_left && order.status !== 'DELIVERED' && order.status !== 'CANCELLED'
                ? ` · ~${order.minutes_left} min`
                : ''}
            </small>
          </div>
        )}
      </aside>

      {/* Immersive Voice Overlay (3D Orb preserved intact) */}
      {voice && (
        <div
          className="vo"
          role="dialog"
          aria-label="Voice mode"
          style={{ ['--gc' as any]: GLOW[vState][0], ['--hc' as any]: GLOW[vState][1] }}
        >
          <div className="glow" />
          <div className="vtop">
            <button type="button" className="circ" onClick={closeVoice} aria-label="Back to chat">
              {Ic.kb}
            </button>
            <span className="d">Genie</span>
            <button
              type="button"
              className="pill"
              style={{ background: 'rgba(255,255,255,0.08)', color: '#FAF8F5', borderColor: 'rgba(255,255,255,0.22)' }}
              onClick={() => setLang((l) => (l === 'en-IN' ? 'hi-IN' : 'en-IN'))}
              aria-label="Speech language"
            >
              {lang === 'en-IN' ? 'English + Hinglish' : 'हिंदी'}
            </button>
          </div>
          <div className="orbw">
            <span className={`halo${vState !== 2 && vState !== 0 ? ' on' : ''}`} />
            <span className={`halo h2${vState !== 2 && vState !== 0 ? ' on' : ''}`} />
            <Orb state={vState} levelRef={levelRef} onClick={toggleMic} label="Genie's voice orb. Tap to talk or stop." />
          </div>
          <div className="wave" aria-hidden="true">
            {wave.map((h, i) => (
              <i key={i} style={{ height: h }} />
            ))}
          </div>
          <div className="vst" role="status">
            <i />
            {['Tap the orb to talk', 'Listening', 'Working', 'Talking'][vState]}
          </div>
          <div className="vtx">
            <div className="prev">
              {vState === 1
                ? lastGenie?.text
                  ? `Genie: ${lastGenie.text.split('\n')[0].slice(0, 120)}`
                  : ''
                : lastUser
                  ? `You: ${lastUser.text}`
                  : ''}
            </div>
            <div className="now">
              {vState === 1 ? (
                <>
                  <small>You</small>
                  {heard || '…'}
                </>
              ) : lastGenie ? (
                <>
                  <small>Genie</small>
                  {(lastGenie.text || '…').split('\n\n').slice(-1)[0].slice(0, 220)}
                </>
              ) : (
                <>
                  <small>Genie</small>What are you in the mood for?
                </>
              )}
            </div>
          </div>
          {busy && runningTool && (
            <div className="vwork">
              <span className="spin" />
              <span>
                <code>{runningTool.name}</code> · {runningTool.summary ?? TOOL_LABEL[runningTool.name]}
              </span>
            </div>
          )}
          {cart?.items?.length > 0 && (
            <div className="vitems">
              {cart.items.map((i: any) => {
                const p = dishPhoto(i.name, cart.restaurant?.cuisine);
                return (
                  <div className="vi" key={i.dish_id}>
                    {p ? <img src={p} alt="" /> : <span className="pl">{i.name[0]}</span>}
                    <span>
                      <b>
                        {i.quantity} × {i.name}
                      </b>
                      <small>{inr(i.line_total)}</small>
                    </span>
                  </div>
                );
              })}
              <div className="vi tot">
                <small>Subtotal</small>
                <b>{inr(cart.subtotal)}</b>
              </div>
            </div>
          )}
          {options.length > 0 && !busy && (
            <div className="qr">
              {options.slice(0, 3).map((o, i) => (
                <button
                  type="button"
                  key={o}
                  className={i === 0 && /^(yes|haan)/i.test(o) ? 'y' : ''}
                  onClick={() => send(o, true)}
                >
                  {o}
                </button>
              ))}
            </div>
          )}
          {vErr && (
            <p className="vnote" role="alert">
              {vErr}
            </p>
          )}
          <div className="vctl">
            <button type="button" className="circ" onClick={closeVoice} aria-label="Switch to typing">
              {Ic.kb}
            </button>
            <button
              type="button"
              className={`bigmic${vState === 1 ? '' : ' off'}`}
              onClick={toggleMic}
              aria-label={vState === 1 ? 'Stop listening' : 'Start listening'}
            >
              {Ic.mic}
            </button>
            <button type="button" className="end" onClick={closeVoice} aria-label="End voice mode">
              {Ic.x}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function GenieMsg({ t, busy, onSay }: { t: GTurn; busy: boolean; onSay: (s: string) => void }) {
  const running = !t.done;
  const trace = t.tools.length > 0 ? summarizeTrace(t.tools, running) : null;

  return (
    <div className="mg">
      <span className="who">
        <i />
        Genie
      </span>

      {trace && (
        <details className="trace">
          <summary>
            {running ? (
              <span className="spin" />
            ) : (
              <span className={`trace-check${trace.hasErr ? ' bad' : ''}`}>{trace.hasErr ? '!' : '✓'}</span>
            )}
            <span className="trace-sum">{trace.text}</span>
            <span className="trace-badge">{t.tools.length} MCP</span>
            <span className="trace-chev" aria-hidden="true">▾</span>
          </summary>
          <ol>
            {t.tools.map((x) => (
              <li key={x.id}>
                <span className={`dot${x.ok === undefined ? ' run' : x.ok ? '' : ' bad'}`} />
                <span>
                  <code>{x.name}</code>
                </span>
                <span>
                  {x.summary ?? TOOL_LABEL[x.name]}
                  {x.ms != null ? <span className="muted"> · {x.ms} ms</span> : null}
                </span>
                {Object.keys(x.args ?? {}).length > 0 && <span className="args">{JSON.stringify(x.args)}</span>}
              </li>
            ))}
          </ol>
        </details>
      )}

      {(t.text || running) && <div className="bub">{t.text || <span className="spin" />}</div>}

      {t.error && (
        <div className="bub" style={{ borderColor: 'rgba(200,54,28,0.3)', background: 'var(--bad-soft)', color: 'var(--bad)' }}>
          {t.error}
        </div>
      )}

      {t.dishes && t.dishes.length > 0 && (
        <div className="dcs">
          {t.dishes.map((d) => {
            const p = dishPhoto(d.name, d.cuisine);
            const isNonVeg = d.veg_type === 'nonveg' || d.veg_type === 'egg';
            return (
              <div className="dc" key={d.id}>
                <div className="dc-img">
                  {p ? <img src={p} alt={d.name} /> : <span className="dc-mono">{d.name[0]}</span>}
                  <div className="dc-badges">
                    {d.eta_minutes ? <span className="dc-eta">{d.eta_minutes} min</span> : <span />}
                    {d.rating ? <span className="dc-rating">{d.rating} ★</span> : null}
                  </div>
                </div>
                <div className="dc-body">
                  <div className="dc-top">
                    <span
                      className={`veg-dot${isNonVeg ? ' nonveg' : ''}`}
                      title={isNonVeg ? 'Non-veg' : 'Veg'}
                      aria-label={isNonVeg ? 'Non-veg' : 'Veg'}
                    />
                    <span className="dc-name">{d.name}</span>
                  </div>
                  <span className="dc-rest">{d.restaurant}</span>
                  <span className="dc-spice">Spice {d.spice_level}/5</span>
                  <div className="dc-foot">
                    <span className="dc-price">{inr(d.price)}</span>
                    <button
                      type="button"
                      className="dc-add"
                      disabled={busy}
                      onClick={() => onSay(`Add ${d.name}`)}
                    >
                      + Add
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {t.preview && !t.order && (
        <div className="pv">
          <div className="pv-head">
            <h4>Order Preview</h4>
            <span className="pv-eta">~{t.preview.eta_minutes} min</span>
          </div>
          <div className="pv-meta">
            <strong>{t.preview.restaurant.name}</strong>
            <span>·</span>
            <span>Deliver to {t.preview.deliver_to}</span>
          </div>
          <table>
            <tbody>
              {t.preview.items.map((i: any) => (
                <tr key={i.dish_id}>
                  <td>
                    {i.quantity} × {i.name}
                  </td>
                  <td>{inr(i.line_total)}</td>
                </tr>
              ))}
              <tr className="subrow">
                <td>Delivery fee</td>
                <td>{inr(t.preview.delivery_fee)}</td>
              </tr>
              <tr className="subrow">
                <td>Platform fee + 5% GST</td>
                <td>{inr(t.preview.platform_fee + t.preview.taxes)}</td>
              </tr>
              <tr className="tot">
                <td>Total</td>
                <td>{inr(t.preview.total)}</td>
              </tr>
            </tbody>
          </table>
          {t.preview.over_budget && <div className="warn">Above your {inr(t.preview.budget)} budget.</div>}
          {t.preview.needs_second_ok && <div className="warn">Above ₹2,000, so Genie asks you twice before placing.</div>}
          <div className="acts">
            <button type="button" className="btn" disabled={busy} onClick={() => onSay('Yes, order it')}>
              Yes, place order
            </button>
            <button type="button" className="btn ghost" disabled={busy} onClick={() => onSay('No')}>
              Not now
            </button>
          </div>
          <small className="pv-note">Confirmation code works once and expires in 10 minutes.</small>
        </div>
      )}

      {t.order && (
        <div className={`oc${t.order.status === 'CANCELLED' ? ' cancel' : ''}`}>
          <div className="oc-head">
            <h4>{t.order.code}</h4>
            <span className="oc-status">{t.order.status.replace(/_/g, ' ')}</span>
          </div>
          {t.order.status !== 'CANCELLED' && (
            <>
              <div className="tl">
                {STEPS.map((s) => (
                  <div key={s} className={STEPS.indexOf(s) <= STEPS.indexOf(t.order.status) ? 'on' : ''} />
                ))}
              </div>
              <div className="tll">
                <span>Placed</span>
                <span>Accepted</span>
                <span>Preparing</span>
                <span>On the way</span>
                <span>Delivered</span>
              </div>
            </>
          )}
          <span style={{ fontWeight: 600, fontSize: 13.5 }}>
            {t.order.restaurant.name} · {inr(t.order.total)}
            {t.order.status !== 'DELIVERED' && t.order.status !== 'CANCELLED'
              ? ` · ~${t.order.minutes_left} min left`
              : ''}
          </span>
          {t.order.refund && <small className="muted">{t.order.refund}</small>}
        </div>
      )}
    </div>
  );
}
