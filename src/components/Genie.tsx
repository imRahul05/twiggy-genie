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
  mic: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  ),
  send: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21.5 3.5L10.5 14.5" />
      <path d="M21.5 3.5l-7 18-4-7-7-4 18-7z" />
    </svg>
  ),
  x: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  ),
  kb: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <rect x="3" y="6" width="18" height="12" rx="3" />
      <path d="M7 10h.01M11 10h.01M15 10h.01M8 14h8" />
    </svg>
  ),
  bag: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 7h12l1 13H5L6 7z" />
      <path d="M9 7V6a3 3 0 0 1 6 0v1" />
    </svg>
  ),
  chat: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12a8 8 0 0 1-11.5 7.2L4 20l1.1-4.5A8 8 0 1 1 21 12z" />
    </svg>
  ),
  orders: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
      <rect x="9" y="3" width="6" height="4" rx="1" />
      <path d="M9 12h6M9 16h4" />
    </svg>
  ),
  user: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="4" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </svg>
  ),
  leaf: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z" />
      <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
    </svg>
  ),
  wrench: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
    </svg>
  ),
  logout: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="M16 17l5-5-5-5M21 12H9" />
    </svg>
  ),
};

function formatDiet(diet?: string) {
  if (!diet) return 'Veg';
  const map: Record<string, string> = { veg: 'Veg', jain: 'Jain', eggetarian: 'Egg', nonveg: 'Non-veg' };
  return map[diet.toLowerCase()] ?? diet;
}

function formatAllergen(a: string) {
  const clean = a.replace(/_/g, ' ');
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

function formatModel(model?: string) {
  if (!model) return 'Nemotron 3.5';
  if (/nemotron/i.test(model)) return 'Nemotron 3.5';
  const short = model.split('/').pop() ?? model;
  return short.length > 22 ? `${short.slice(0, 20)}…` : short;
}

function formatStatusLabel(status: string) {
  const s = status.replace(/_/g, ' ').toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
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

  // Match active preview for the current cart (if previewed and not yet placed)
  const activePreviewTurn = [...turns]
    .reverse()
    .find((t): t is GTurn => t.role === 'genie' && Boolean(t.preview) && !t.order);
  const activePreview =
    activePreviewTurn?.preview &&
    (!cart?.cart_hash || !activePreviewTurn.preview.cart_hash || activePreviewTurn.preview.cart_hash === cart.cart_hash)
      ? activePreviewTurn.preview
      : null;
  const hasPendingPreview = Boolean(activePreview) || options.some((o) => /^(yes|haan)/i.test(o));

  const subtotal = cart?.subtotal ?? 0;
  const deliveryFee = activePreview ? activePreview.delivery_fee : subtotal > 0 ? 29 : 0;
  const gstFee = activePreview ? activePreview.platform_fee + activePreview.taxes : subtotal > 0 ? Math.round(subtotal * 0.05) : 0;
  const grandTotal = activePreview ? activePreview.total : subtotal + deliveryFee + gstFee;

  // Compact left-rail preference summary pill
  const prefParts: string[] = [];
  if (boot?.user) {
    prefParts.push(formatDiet(boot.user.diet));
    if (boot.user.allergens?.length) {
      prefParts.push(`No ${formatAllergen(boot.user.allergens[0])}${boot.user.allergens.length > 1 ? ` +${boot.user.allergens.length - 1}` : ''}`);
    }
    if (boot.user.city) prefParts.push(boot.user.city);
  }
  const userName = boot?.user?.name || boot?.user?.email?.split('@')[0] || 'Account';
  const userInitial = userName.trim().charAt(0).toUpperCase() || 'A';

  return (
    <div className="gl">
      {/* Mobile Header (< 980px) */}
      <header className="mhead">
        <Link href="/app" className="rail-brand-link">
          <Logo />
          <span className="rail-brand-name">Twiggy Genie</span>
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
          {Ic.bag}
          <span>{itemCount}</span>
        </button>
      </header>

      {/* Zone 1: Left Nav Rail (236px on desktop) */}
      <aside className="rail" aria-label="Workspace navigation">
        <div className="rail-brand">
          <Link href="/app" className="rail-brand-link">
            <span className="rail-brand-icon">
              <Logo />
            </span>
            <span className="rail-brand-text">
              <span className="rail-brand-name">Twiggy Genie</span>
              <span className="rail-brand-pill">MCP Powered</span>
            </span>
          </Link>
        </div>

        <nav className="rail-nav" aria-label="Main">
          <Link href="/app" aria-current="page">
            {Ic.chat}
            <span>Genie Chat</span>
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

        {prefParts.length > 0 && (
          <div className="rail-pref-wrap">
            <Link href="/profile" className="rail-pref-pill" title="Edit dining preferences">
              <span className="rail-pref-leaf" aria-hidden="true">
                {Ic.leaf}
              </span>
              <span className="rail-pref-text">{prefParts.join(' · ')}</span>
            </Link>
          </div>
        )}

        <div className="rail-user">
          <Link href="/profile" className="rail-user-info">
            <span className="rail-avatar" aria-hidden="true">
              {userInitial}
            </span>
            <span className="rail-user-name">{userName}</span>
          </Link>
          <button
            type="button"
            className="rail-logout-btn"
            onClick={handleLogout}
            aria-label="Log out"
            title="Log out"
          >
            {Ic.logout}
          </button>
        </div>
      </aside>

      {/* Zone 2: Center Chat Workspace */}
      <section className="chat" aria-label="Chat with Genie">
        <div className="chat-head">
          <div className="chat-crumb">
            <span className="chat-crumb-main">Genie Chat</span>
            {boot?.user?.city && (
              <>
                <span className="chat-crumb-sep" aria-hidden="true">/</span>
                <span className="chat-crumb-city">{boot.user.city}</span>
              </>
            )}
          </div>
          <span className="sp" />
          <div className="chat-head-right">
            {boot?.llm_available ? (
              <button
                type="button"
                className="engine-pill"
                onClick={() => setProvider((p) => (p === 'rules' ? 'auto' : 'rules'))}
                title={provider === 'rules' ? 'Switch to AI model' : 'Switch to offline rules'}
              >
                {engineLabel}
              </button>
            ) : (
              <span className="engine-pill">{engineLabel}</span>
            )}
            <span className={`status-ind${isOffline ? ' off' : ''}`}>
              <i />
              {isOffline ? 'Offline' : 'Active'}
            </span>
            <button type="button" className="new-chat-btn" onClick={reset}>
              New chat
            </button>
          </div>
        </div>

        <div className="msgs" ref={msgsRef} aria-live="polite">
          <div className="msgs-inner">
            {turns.length === 0 && (
              <div className="empty">
                <span className="empty-badge">Voice &amp; chat food ordering</span>
                <h1 className="d">Hungry? Just say it.</h1>
                <p>
                  Tell Genie your craving, budget, or time limit. It filters for your diet and allergies automatically, and
                  never places an order without your yes.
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
        </div>

        <div className="comp-wrap">
          <div className="comp-inner">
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
              <input
                className="in"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask Genie what you're craving..."
                aria-label="Message Genie"
                maxLength={1000}
              />
              <button type="button" className="comp-mic" onClick={openVoice} aria-label="Voice Genie" title="Talk to Genie">
                {Ic.mic}
              </button>
              <button className="comp-send" disabled={busy || !input.trim()} aria-label="Send">
                {busy ? <span className="spin" /> : Ic.send}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Zone 3: Right Cart Sidebar (324px desktop, slide-over drawer on mobile) */}
      <div className={`side-backdrop${cartOpen ? ' open' : ''}`} onClick={() => setCartOpen(false)} aria-hidden="true" />
      <aside className={`side${cartOpen ? ' open' : ''}`} aria-label="Your Cart">
        <div className="side-head">
          <h3>
            <span className="side-bag" aria-hidden="true">{Ic.bag}</span>
            <span>Your Cart</span>
            {itemCount > 0 && <span className="side-count">{itemCount}</span>}
          </h3>
          {cartOpen && (
            <button type="button" className="circ" onClick={() => setCartOpen(false)} aria-label="Close cart">
              {Ic.x}
            </button>
          )}
        </div>

        <div className="side-body">
          {cart?.items?.length ? (
            <>
              <div className="side-items">
                {cart.items.map((i: any) => {
                  const isNonVeg = i.veg_type === 'nonveg' || i.veg_type === 'egg';
                  return (
                    <div className="ci" key={i.dish_id}>
                      <span
                        className={`veg-dot${isNonVeg ? ' nonveg' : ''}`}
                        title={isNonVeg ? 'Non-veg' : 'Veg'}
                        aria-label={isNonVeg ? 'Non-veg' : 'Veg'}
                      />
                      <div className="ci-main">
                        <div className="ci-top">
                          <span className="ci-name">
                            {i.quantity}x {i.name}
                          </span>
                          <span className="ci-price">{inr(i.line_total)}</span>
                        </div>
                        <div className="ci-bottom">
                          <span className="ci-rest">{cart.restaurant?.name ?? ''}</span>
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
                      </div>
                    </div>
                  );
                })}
              </div>

              {(cart.eta_minutes || cart.budget) && (
                <div className={`side-eta-banner${cart.within_budget === false ? ' over' : ''}`}>
                  {cart.eta_minutes ? `ETA ${cart.eta_minutes} min` : ''}
                  {cart.eta_minutes && cart.budget ? ' · ' : ''}
                  {cart.budget ? (cart.within_budget === false ? 'Above budget' : 'Within budget') : ''}
                </div>
              )}

              <div className="side-totals">
                <div className="sumr">
                  <span>Subtotal</span>
                  <span>{inr(subtotal)}</span>
                </div>
                <div className="sumr">
                  <span>Delivery</span>
                  <span>{inr(deliveryFee)}</span>
                </div>
                <div className="sumr">
                  <span>GST</span>
                  <span>{inr(gstFee)}</span>
                </div>
                <div className="sumr total">
                  <span>Total</span>
                  <span>{inr(grandTotal)}</span>
                </div>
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
                <span className="oc-status">{formatStatusLabel(order.status)}</span>
              </div>
              {order.status !== 'CANCELLED' && (
                <div className="tl">
                  {STEPS.map((s) => (
                    <div key={s} className={STEPS.indexOf(s) <= STEPS.indexOf(order.status) ? 'on' : ''} />
                  ))}
                </div>
              )}
              <small style={{ color: 'var(--muted)', fontWeight: 500 }}>
                {order.restaurant.name} · {inr(order.total)}
                {order.minutes_left && order.status !== 'DELIVERED' && order.status !== 'CANCELLED'
                  ? ` · ~${order.minutes_left} min`
                  : ''}
              </small>
            </div>
          )}
        </div>

        {cart?.items?.length ? (
          <div className="side-foot">
            <button
              type="button"
              className="side-cta"
              onClick={() => {
                setCartOpen(false);
                send(hasPendingPreview ? 'Yes, order it' : 'Preview my order');
              }}
              disabled={busy}
            >
              {hasPendingPreview ? 'Confirm & Place Order' : 'Preview & Order'}
            </button>
          </div>
        ) : null}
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
      {trace && (
        <details className="trace">
          <summary>
            <span className="trace-icon" aria-hidden="true">
              {running ? <span className="spin" /> : Ic.wrench}
            </span>
            <span className={`trace-check${trace.hasErr ? ' bad' : ''}`}>{running ? '' : trace.hasErr ? '!' : '✓'}</span>
            <span className="trace-sum">{trace.text}</span>
            <span className="trace-chev" aria-hidden="true">▾</span>
          </summary>
          <ol>
            {t.tools.map((x) => {
              const details = [x.summary, x.ms != null ? `${x.ms}ms` : null].filter(Boolean).join(', ');
              return (
                <li key={x.id}>
                  <span className={`dot${x.ok === undefined ? ' run' : x.ok ? '' : ' bad'}`} />
                  <span className="trace-line">
                    <code>{x.name}</code>
                    {details ? <span className="trace-meta"> ({details})</span> : null}
                  </span>
                </li>
              );
            })}
          </ol>
        </details>
      )}

      {(t.text || running) && (
        <div className="genie-reply">
          <div className="who">Twiggy Genie</div>
          <div className="bub">{t.text || <span className="spin" />}</div>
        </div>
      )}

      {t.error && (
        <div className="bub-err" role="alert">
          {t.error}
        </div>
      )}

      {t.dishes && t.dishes.length > 0 && (
        <div className="dcs">
          {t.dishes.map((d) => {
            const p = dishPhoto(d.name, d.cuisine);
            const isNonVeg = d.veg_type === 'nonveg' || d.veg_type === 'egg';
            const isSpicy = typeof d.spice_level === 'number' && d.spice_level >= 3;
            return (
              <div className="dc" key={d.id}>
                <div className="dc-img">
                  {p ? <img src={p} alt={d.name} /> : <span className="dc-mono">{d.name[0]}</span>}
                </div>
                <div className="dc-body">
                  <div className="dc-meta">
                    <span className="dc-meta-left">
                      <span
                        className={`veg-dot${isNonVeg ? ' nonveg' : ''}`}
                        title={isNonVeg ? 'Non-veg' : 'Veg'}
                        aria-label={isNonVeg ? 'Non-veg' : 'Veg'}
                      />
                      {isSpicy && <span className="dc-spice-tag">Spicy</span>}
                    </span>
                    {d.eta_minutes ? <span className="dc-eta-tag">{d.eta_minutes} min</span> : null}
                  </div>
                  <span className="dc-rest">{d.restaurant}</span>
                  <span className="dc-name">{d.name}</span>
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
              Confirm &amp; Place Order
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
            <span className="oc-status">{formatStatusLabel(t.order.status)}</span>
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
          <span style={{ fontWeight: 500, fontSize: 13.5 }}>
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
