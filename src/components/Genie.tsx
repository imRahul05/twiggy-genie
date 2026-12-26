'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Boot } from '@/lib/genie/boot';
import { inr } from '@/lib/ui';
import { placeChip } from '@/lib/genie/place';
import { cutsIn, Ears, MicBlocked, openEars } from './ears';
import { Lang, makeRecognizer, micLevel, prime, say, speechSupported } from './speech';
import { readVoicePrefs, saveVoicePrefs } from './voicePrefs';
import { Logo, NavLinks, TabBar } from './Top';
import LogoutButton from './LogoutButton';
import Cards from './genie/Cards';
import Cart from './genie/Cart';
import { Icon } from './genie/icons';
import { LiveContext } from './genie/live';
import Place from './genie/Place';
import RichText from './genie/RichText';
import { allergenWord, dietWord, isLive, statusWords, Step, stepWords, workingWords } from './genie/words';

const Voice = dynamic(() => import('./genie/Voice'), { ssr: false });

type UTurn = { role: 'user'; text: string };
type GTurn = { role: 'genie'; text: string; ui: string; steps: Step[]; done: boolean; error?: string };
type Turn = UTurn | GTurn;

const IDEAS: [string, string, string][] = [
  ['🌶️', 'Something spicy', 'Something spicy'],
  ['🍛', 'Biryani', 'Biryani'],
  ['🥞', 'Masala dosa', 'Masala dosa'],
  ['🍮', 'Something sweet', 'Something sweet'],
  ['⚡', 'Quick, I’m hungry', 'Something tasty within 30 minutes'],
  ['🥗', 'Something light', 'Something light'],
];

/** The cards already show the dishes, the price and the time, so the same facts in words are left out on screen. Voice still reads them. */
const shownText = (t: GTurn) => {
  let s = t.text;
  if (t.ui.includes('DishList(')) s = s.replace(/^\d+\. .*₹.*$/gm, '');
  if (/(Bill|OrderCard)\(/.test(t.ui)) s = s.replace(/^(₹|That's above your ₹|It's above ₹).*$/gm, '');
  return s.replace(/\n{3,}/g, '\n\n').trim();
};

export default function Genie({ boot, greeting }: { boot: Boot; greeting: string }) {
  const [turns, setTurns] = useState<Turn[]>(() =>
    boot.messages.map((m) => (m.role === 'user' ? { role: 'user', text: m.text } : { role: 'genie', text: m.text, ui: m.ui ?? '', steps: [], done: true })));
  const [cart, setCart] = useState<any>(boot.cart);
  const [pendingHash, setPendingHash] = useState<string | null>(boot.pending);
  const [options, setOptions] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState('');
  const [order, setOrder] = useState<any>(boot.active_order);
  const [cartOpen, setCartOpen] = useState(false);
  // Demo accounts are asked where they are before anything else.
  const [place, setPlace] = useState<{ city?: string } | null>(boot.user.needs_location ? {} : null);
  const [voice, setVoice] = useState(false);
  const [vState, setVNow] = useState(0);
  const [heard, setHeard] = useState('');
  const [lang, setLang] = useState<Lang>('en-IN');
  const [vErr, setVErr] = useState('');
  const levelRef = useRef<number | null>(null);
  const recRef = useRef<any>(null);
  const stopMic = useRef<() => void>(() => {});
  const stopSpeak = useRef<() => void>(() => {});
  const earsRef = useRef<Ears | null>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const noEars = useRef(false); // live listening failed in this voice chat: use the browser's
  const vNow = useRef(0);
  const speaking = useRef('');
  const langRef = useRef<Lang>('en-IN');
  /** 0 idle, 1 listening, 2 thinking, 3 talking. The microphone line is only fed while listening or talking. */
  const setVState = useCallback((n: number) => { vNow.current = n; setVNow(n); earsRef.current?.hear(n === 1 || n === 3); }, []);
  const listenSoon = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const voiceRef = useRef(false);
  const pausedRef = useRef(false);
  const busyRef = useRef(false);
  const msgsRef = useRef<HTMLDivElement>(null);
  const esRef = useRef<EventSource | null>(null);

  // A bill only counts while the cart is still the one it was made for.
  const pending = pendingHash && cart?.cart_hash === pendingHash ? pendingHash : null;

  const follow = useCallback((orderId: string) => {
    esRef.current?.close();
    const es = new EventSource(`/api/orders/${encodeURIComponent(orderId)}/stream`);
    es.addEventListener('order', (e: MessageEvent) => {
      const o = JSON.parse(e.data);
      setOrder(o);
      if (!isLive(o.status)) es.close();
    });
    esRef.current = es;
  }, []);

  useEffect(() => {
    if (boot.active_order) follow(boot.active_order.order_id);
    return () => { esRef.current?.close(); clearTimeout(listenSoon.current); stopMic.current(); stopSpeak.current(); earsRef.current?.close(); audioRef.current?.close(); };
  }, [boot, follow]);

  useEffect(() => {
    const box = msgsRef.current;
    if (!box) return;
    // Follow the newest reply, but never past the question it answers, so a long reply is read from its top.
    const asked = [...box.querySelectorAll<HTMLElement>('.me')].at(-1);
    const top = asked ? box.scrollTop + asked.getBoundingClientRect().top - box.getBoundingClientRect().top - 14 : box.scrollHeight;
    box.scrollTo({ top: Math.min(top, box.scrollHeight) });
  }, [turns, options]);

  useEffect(() => {
    if (!cartOpen) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setCartOpen(false); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [cartOpen]);

  useEffect(() => { langRef.current = readVoicePrefs().lang; setLang(langRef.current); }, []);

  // Silence sounds broken. When an answer takes a while, say so.
  useEffect(() => {
    if (!voice || vState !== 2 || !readVoicePrefs().aloud) return;
    const t = setTimeout(() => { stopSpeak.current = say(audioRef.current, lang === 'hi-IN' ? 'एक मिनट।' : 'One moment, checking.', lang, () => {}); }, 2500);
    return () => clearTimeout(t);
  }, [voice, vState, lang]);

  const talkBackRef = useRef<(text: string) => void>(() => {});

  const send = useCallback(async (text: string, dishId?: string) => {
    const msg = text.trim();
    if (!msg || busyRef.current) return;
    const goTo = placeChip(msg);
    if (goTo) { setPlace(goTo); return; }
    busyRef.current = true;
    setBusy(true); setOptions([]); setInput('');
    setTurns((ts) => [...ts, { role: 'user', text: msg }, { role: 'genie', text: '', ui: '', steps: [], done: false }]);
    if (voiceRef.current) setVState(2);
    const patch = (p: Partial<GTurn>) => setTurns((ts) => [...ts.slice(0, -1), { ...(ts.at(-1) as GTurn), ...p }]);
    let full = '';
    let failed = '';
    let steps: Step[] = [];
    let finished = false;
    try {
      const r = await fetch('/api/genie/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: msg, dish_id: dishId }) });
      if (r.status === 401) { location.href = '/login'; return; }
      if (!r.ok || !r.body) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j.error?.message ?? 'Genie is taking a break. Please try again.');
      }
      const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += value;
        const lines = buf.split('\n');
        buf = lines.pop()!;
        // Everything that arrived together is drawn together, instead of once per word.
        const next: Partial<GTurn> = {};
        for (const line of lines) {
          if (!line.trim()) continue;
          const e = JSON.parse(line);
          if (e.t === 'text') { full += e.delta; next.text = full; if (voiceRef.current && /[.!?]\s*$/.test(full)) prime(audioRef.current, full, langRef.current); }
          else if (e.t === 'tool_call') next.steps = steps = [...steps, { id: e.id, name: e.name }];
          else if (e.t === 'tool_result') next.steps = steps = steps.map((s) => (s.id === e.id ? { ...s, ok: e.ok, summary: e.summary } : s));
          else if (e.t === 'ui') next.ui = e.ui;
          else if (e.t === 'cart') setCart(e.cart);
          else if (e.t === 'options') setOptions(e.options);
          else if (e.t === 'order') { setOrder(e.order); if (isLive(e.order.status)) follow(e.order.order_id); }
          else if (e.t === 'error') next.error = failed = e.message;
          else if (e.t === 'done') { finished = true; next.done = true; setPendingHash(e.pending); }
        }
        if (Object.keys(next).length) patch(next);
      }
      if (!finished) throw new Error('The connection dropped. Check your cart, then try again.');
    } catch (e) {
      const m = e instanceof Error ? e.message : '';
      failed = /fetch|network/i.test(m) || !m ? 'No connection. Check your internet and try again.' : m;
      patch({ done: true, error: failed });
    } finally {
      busyRef.current = false;
      setBusy(false);
      if (voiceRef.current) talkBackRef.current(failed ? `${full}\n${failed}`.trim() : full);
    }
  }, [follow, setVState]);

  // ---------- voice ----------
  const sendRef = useRef(send);
  sendRef.current = send;
  const quietTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Opens the live line, or reuses it. False means the browser has to listen instead. */
  const liveEars = useCallback(async (relisten: () => void): Promise<boolean> => {
    if (earsRef.current?.alive) { earsRef.current.fresh(); return true; }
    const ctx = audioRef.current;
    if (!ctx || noEars.current) return false;
    // Someone cut in while Genie was talking: stop and listen.
    const mine = (t: string) => {
      if (vNow.current === 1) return true;
      if (vNow.current !== 3 || !cutsIn(t, speaking.current)) return false;
      stopSpeak.current(); clearTimeout(listenSoon.current); setVState(1);
      return true;
    };
    const asked = langRef.current;
    try {
      const ears = await openEars(ctx, asked, {
        partial: (t) => { if (mine(t)) { clearTimeout(quietTimer.current); setHeard(t); } },
        said: (t) => { if (mine(t)) { clearTimeout(quietTimer.current); setHeard(t); levelRef.current = null; sendRef.current(t); } },
        level: (l) => { levelRef.current = l; },
        lost: () => { earsRef.current = null; if (voiceRef.current && vNow.current === 1) relisten(); },
      });
      if (!voiceRef.current || asked !== langRef.current || earsRef.current?.alive) { ears.close(); return true; }
      earsRef.current = ears; ears.hear(vNow.current === 1 || vNow.current === 3);
      return true;
    } catch (e) {
      if (e instanceof MicBlocked) throw e;
      noEars.current = true;
      return false;
    }
  }, [setVState]);

  const listen = useCallback(async () => {
    clearTimeout(listenSoon.current); clearTimeout(quietTimer.current); // a tap beats the planned start, so it never starts twice
    stopSpeak.current(); stopMic.current();
    setVErr(''); setHeard(''); setVState(1);
    try {
      if (await liveEars(() => listenRef.current())) {
        // Nobody is talking: stop using the microphone until the next tap.
        quietTimer.current = setTimeout(() => { if (vNow.current === 1) { levelRef.current = null; setVState(0); } }, 20_000);
        return;
      }
    } catch { setVState(0); setVErr('Your microphone is blocked. Allow it in the browser to talk to Genie.'); return; }
    if (voiceRef.current && vNow.current === 1) browserListen();
  }, [liveEars, setVState]);
  const listenRef = useRef(listen);
  listenRef.current = listen;

  const browserListen = () => {
    if (!speechSupported()) { setVErr("This browser can't listen yet. Try Chrome, Edge or Safari, or type instead."); setVState(0); return; }
    // The meter is only decoration, so listening never waits for it: the first words were getting lost.
    let over = false;
    let stopLevel = () => {};
    const quiet = () => { over = true; stopLevel(); stopLevel = () => {}; levelRef.current = null; };
    stopMic.current = quiet;
    micLevel((l) => { if (!over) levelRef.current = l; }).then((stop) => { if (over) stop(); else stopLevel = stop; });
    const rec = makeRecognizer(langRef.current, {
      interim: setHeard,
      final: (t) => { setHeard(t); quiet(); send(t); },
      end: () => { quiet(); if (vNow.current === 1) setVState(0); },
      error: (e) => {
        if (e === 'no-speech' || e === 'aborted') return;
        setVErr(e === 'not-allowed' ? 'Your microphone is blocked. Allow it in the browser to talk to Genie.' : "I couldn't hear that. Tap to try again.");
      },
    });
    recRef.current = rec;
    try { rec.start(); } catch {}
  };

  talkBackRef.current = (text) => {
    if (!voiceRef.current || !text) { setVState(0); return; }
    const next = (wait: number) => { setVState(0); listenSoon.current = setTimeout(() => { if (voiceRef.current && !pausedRef.current) listenRef.current(); }, wait); };
    // Reading aloud is off: leave time to read the answer before listening again.
    if (!readVoicePrefs().aloud) { next(3000); return; }
    stopSpeak.current(); // the "one moment", if it is still being said
    speaking.current = text; setVState(3);
    stopSpeak.current = say(audioRef.current, text, langRef.current, () => next(earsRef.current ? 150 : 350));
  };
  const openVoice = () => {
    noEars.current = false;
    // Browsers only allow sound that starts from a tap, so the audio is set up here.
    if (boot.voice && typeof AudioWorkletNode !== 'undefined') { audioRef.current ??= new AudioContext(); audioRef.current.resume().catch(() => {}); }
    voiceRef.current = true; pausedRef.current = false; setVoice(true); listenSoon.current = setTimeout(() => listenRef.current(), 250);
  };
  const closeVoice = () => {
    voiceRef.current = false; setVoice(false);
    clearTimeout(listenSoon.current); clearTimeout(quietTimer.current);
    earsRef.current?.close(); earsRef.current = null;
    try { recRef.current?.abort(); } catch {}
    stopMic.current(); stopSpeak.current(); setVState(0);
  };
  const toggleMic = () => {
    pausedRef.current = vState === 1;
    if (busyRef.current) return; // still answering: anything said now would be lost
    if (vState !== 1) { listen(); return; }
    if (earsRef.current) {
      earsRef.current.done();
      setTimeout(() => { if (pausedRef.current && vNow.current === 1) setVState(0); }, 900); // nothing was said
      return;
    }
    try { recRef.current?.stop(); } catch {}
  };
  const changeLang = () => {
    const l: Lang = langRef.current === 'en-IN' ? 'hi-IN' : 'en-IN';
    langRef.current = l; setLang(l); saveVoicePrefs({ ...readVoicePrefs(), lang: l });
    earsRef.current?.close(); earsRef.current = null;
    if (vNow.current === 1) { try { recRef.current?.abort(); } catch {} listenRef.current(); }
  };

  const reset = async () => {
    if (busyRef.current) return;
    const r = await fetch('/api/genie/session', { method: 'DELETE' }).catch(() => null);
    if (r?.ok) { setTurns([]); setOptions([]); setPendingHash(null); }
  };

  const lastG = turns.findLast((t): t is GTurn => t.role === 'genie');
  const lastU = turns.findLast((t): t is UTurn => t.role === 'user');
  const count: number = cart?.item_count ?? 0;
  const billOpen = !!pending && !!lastG?.ui.includes('Bill(');
  const live = order && isLive(order.status) ? order : null;
  const tracking = !!live && !!lastG?.ui.includes('OrderCard(');
  // Leave out chips that repeat a button already on a card.
  const chips = options.filter((o) => !(billOpen && /^(yes|haan)/i.test(o)) && !(lastG?.ui.includes('DishList(') && /^add /i.test(o)) && !(tracking && /^track/i.test(o)));
  const u = boot.user;
  const keeps = [dietWord(u.diet), ...u.allergens.map((a) => `No ${allergenWord(a)}`), `Budget ${inr(u.budget)}`];

  return (
    <div className="gl">
      <aside className="rail">
        <Link href="/app" className="brand"><Logo /><span>Twiggy</span></Link>
        <nav aria-label="Main"><NavLinks active="app" /></nav>
        <div className="keeps">
          <b>Genie remembers</b>
          <ul>{keeps.map((k) => <li key={k}>{k}</li>)}</ul>
          <Link href="/profile">Change</Link>
        </div>
        <LogoutButton />
      </aside>

      <section className="chat" aria-label="Chat with Genie">
        <header className="chat-h">
          <span className="logo-m"><Logo /></span>
          <button type="button" className="to" aria-label={u.needs_location ? 'Choose your location' : `Delivering to ${u.address}. Change location`} onClick={() => setPlace({})}>
            {Icon.pin}<span><small>Deliver to</small><b>{u.needs_location ? 'Choose your location' : u.address}</b></span><em>{u.needs_location ? 'Set' : 'Change'}</em>
          </button>
          {turns.length > 0 && <button type="button" className="new" onClick={reset} disabled={busy}>{Icon.fresh}New chat</button>}
        </header>

        <div className="msgs" ref={msgsRef}>
          <div className="msgs-in">
            {turns.length === 0 && (
              <div className="hello">
                <h1>{greeting}{u.name && !/^demo\b/i.test(u.name) ? `, ${u.name.split(' ')[0]}` : ''}. <span>What are you craving?</span></h1>
                <div className="ideas">
                  {IDEAS.map(([e, label, say]) => <button type="button" key={label} onClick={() => send(say)} disabled={busy}><i aria-hidden="true">{e}</i>{label}</button>)}
                </div>
                {boot.has_ordered && <button type="button" className="again" onClick={() => send('My usual')} disabled={busy}>Order my usual again</button>}
                <p className="promise">Every dish is checked for your diet and allergies. Nothing is ordered until you say yes. <Link href="/privacy">Privacy and safety</Link></p>
              </div>
            )}
            {turns.map((t, i) => t.role === 'user'
              ? <p className="me" key={i}>{t.text}</p>
              : <GenieMsg key={i} t={t} latest={t === lastG} busy={busy} pending={pending} order={order} onSay={send} retry={t === lastG && t.error ? lastU?.text : undefined} />)}
          </div>
        </div>

        <div className="ask-w">
          <div className="ask-in">
            {chips.length > 0 && !busy && <div className="qr">{chips.map((o) => <button type="button" key={o} className={/^(yes|haan)/i.test(o) ? 'y' : ''} onClick={() => send(o)}>{o}</button>)}</div>}
            {!billOpen && count > 0 && (
              <button type="button" className="bar" onClick={() => setCartOpen(true)}><span>{count} {count === 1 ? 'item' : 'items'} · {inr(cart.total)}</span><b>View cart</b></button>
            )}
            {count === 0 && live && !tracking && (
              <button type="button" className="bar go" onClick={() => setCartOpen(true)}><span>{statusWords(live.status).short}{live.minutes_left ? ` · ${live.minutes_left} min` : ''}</span><b>Track</b></button>
            )}
            <form className="ask" onSubmit={(e) => { e.preventDefault(); send(input); }}>
              <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Tell Genie what you feel like" aria-label="Message Genie" maxLength={1000} enterKeyHint="send" autoComplete="off" />
              {input.trim()
                ? <button className="go-b" disabled={busy} aria-label="Send">{Icon.send}</button>
                : <button type="button" className="go-b" onClick={openVoice} disabled={busy} aria-label="Talk to Genie" title="Talk to Genie">{Icon.mic}</button>}
            </form>
          </div>
        </div>
      </section>

      <Cart cart={cart} order={order} pending={!!pending} busy={busy} open={cartOpen} onClose={() => setCartOpen(false)} onCart={setCart} onSay={send} />
      <TabBar active="app" />
      {place && <Place current={u.city} start={place.city} first={u.needs_location} losesCart={count > 0 || turns.length > 0} onClose={() => setPlace(null)} />}

      {voice && (
        <Voice state={vState} levelRef={levelRef} hindi={lang === 'hi-IN'} heard={heard} error={vErr} said={(lastG ? shownText(lastG) : '').replace(/\*\*/g, '')} ui={lastG?.ui ?? ''} onDish={send} asked={lastU?.text ?? ''}
          working={busy ? workingWords(lastG?.steps.at(-1)?.name) : null} cart={cart} options={options} busy={busy}
          onLang={changeLang} onMic={toggleMic} onClose={closeVoice} onSay={send} />
      )}
    </div>
  );
}

const GenieMsg = memo(function GenieMsg({ t, latest, busy, pending, order, onSay, retry }: {
  t: GTurn; latest: boolean; busy: boolean; pending: string | null; order: any; onSay: (s: string, dishId?: string) => void; retry?: string;
}) {
  const live = useMemo(() => ({ latest, busy, pending, order }), [latest, busy, pending, order]);
  const text = shownText(t);
  const how = t.done ? stepWords(t.steps) : [];
  return (
    <div className="genie" aria-live={latest ? 'polite' : undefined}>
      {text && <div className="says"><RichText text={text} /></div>}
      {!t.done && !text && <Working tool={t.steps.at(-1)?.name} />}
      {t.ui && <LiveContext.Provider value={live}><Cards ui={t.ui} streaming={!t.done} onSay={onSay} /></LiveContext.Provider>}
      {how.length > 1 && (
        <details className="how"><summary>How I picked this</summary><ol>{how.map((h) => <li key={h}>{h}</li>)}</ol></details>
      )}
      {t.error && (
        <div className="oops" role="alert">
          <span>{t.error}</span>
          {retry && <button type="button" className="btn ghost sm" onClick={() => onSay(retry)}>Try again</button>}
        </div>
      )}
    </div>
  );
});

function Working({ tool }: { tool?: string }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const id = setTimeout(() => setSlow(true), 6000); return () => clearTimeout(id); }, []);
  return <p className="working" role="status"><span aria-hidden="true"><i /><i /><i /></span>{slow ? 'Almost there' : workingWords(tool)}</p>;
}
