'use client';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { inr } from '@/lib/ui';
import Cards from './Cards';
import { Icon } from './icons';
import { DishArt } from './library';
import { LiveContext } from './live';

const Orb = dynamic(() => import('../Orb'), { ssr: false });
const GLOW: Record<number, [string, string]> = {
  0: ['rgba(242,92,42,.22)', '#F25C2A'], 1: ['rgba(242,92,42,.38)', '#F25C2A'], 2: ['rgba(31,138,91,.30)', '#34C782'], 3: ['rgba(255,120,71,.40)', '#FF8A65'],
};

/** Kept apart from the chat: it redraws eleven times a second, and the message list shouldn't. */
function Wave({ state, levelRef }: { state: number; levelRef: React.RefObject<number | null> }) {
  const [wave, setWave] = useState<number[]>(() => Array(28).fill(5));
  useEffect(() => {
    const id = setInterval(() => {
      setWave((w) => w.map((_, i) => {
        const c = 1 - Math.abs(i - 13.5) / 14;
        if (state === 2) return 5 + 6 * Math.abs(Math.sin(Date.now() / 200 + i * 0.6));
        const l = state === 1 ? (levelRef.current ?? 0.15) * 2.5 : state === 3 ? 0.5 + 0.5 * Math.random() : 0.05;
        return 5 + 30 * Math.min(1, l) * c * (0.4 + 0.6 * Math.random());
      }));
    }, 90);
    return () => clearInterval(id);
  }, [state, levelRef]);
  return <div className="wave" aria-hidden="true">{wave.map((h, i) => <i key={i} style={{ height: h }} />)}</div>;
}

const LOOK = { latest: true, busy: false, pending: null, order: null };

export interface VoiceProps {
  state: number; levelRef: React.RefObject<number | null>; hindi: boolean; heard: string; error: string;
  said: string; asked: string; working: string | null; cart: any; options: string[]; busy: boolean;
  onLang: () => void; onMic: () => void; onClose: () => void; onSay: (t: string) => void; ui: string; onDish: (t: string, dishId?: string) => void;
}

export default function Voice(p: VoiceProps) {
  const [glow, halo] = GLOW[p.state];
  const cards = !p.busy && /DishList\("Picked/.test(p.ui); // then the cards are the choices, and chips would only repeat them
  const on = p.state === 1 || p.state === 3 ? ' on' : '';
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') p.onClose(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [p]);
  return (
    <div className="vo" role="dialog" aria-modal="true" aria-label="Talk to Genie" style={{ ['--gc' as any]: glow, ['--hc' as any]: halo }}>
      <div className="glow" />
      <div className="vtop">
        <button type="button" className="circ" onClick={p.onClose} aria-label="Back to chat" autoFocus>{Icon.x}</button>
        <span className="d">Genie</span>
        <button type="button" className="pill vlang" onClick={p.onLang} aria-label="Change the language you speak">{p.hindi ? 'हिंदी' : 'English + Hinglish'}</button>
      </div>
      <div className="orbw">
        <span className={`halo${on}`} />
        <span className={`halo h2${on}`} />
        <Orb state={p.state} levelRef={p.levelRef} onClick={p.onMic} label="Tap to talk or stop" />
      </div>
      <Wave state={p.state} levelRef={p.levelRef} />
      <div className="vst" role="status"><i />{['Tap to talk', 'Listening', p.working ?? 'Thinking', 'Talking'][p.state]}</div>
      <div className="vtx">
        <div className="prev">{p.state === 1 ? p.said && `Genie: ${p.said.slice(0, 120)}` : p.asked && `You: ${p.asked}`}</div>
        <div className="now">{p.state === 1 ? <><small>You</small>{p.heard || '…'}</> : <><small>Genie</small>{p.said || 'What are you in the mood for?'}</>}</div>
      </div>
      {/* The same cards as in the chat, so a spoken choice can also be seen and tapped. */}
      {cards && <LiveContext.Provider value={LOOK}><div className="vcards"><Cards ui={p.ui} streaming={false} onSay={p.onDish} /></div></LiveContext.Provider>}
      {p.cart?.items?.length > 0 && (
        <div className="vitems">
          {p.cart.items.map((i: any) => (
            <div className="vi" key={i.dish_id}>
              <DishArt name={i.name} size={36} />
              <span><b>{i.quantity} × {i.name}</b><small>{inr(i.line_total)}</small></span>
            </div>
          ))}
          <div className="vi tot"><small>To pay</small><b>{inr(p.cart.total)}</b></div>
        </div>
      )}
      {p.options.length > 0 && !p.busy && !cards && (
        <div className="qr">{p.options.slice(0, 3).map((o, i) => <button type="button" key={o} className={i === 0 && /^(yes|haan)/i.test(o) ? 'y' : ''} onClick={() => p.onSay(o)}>{o}</button>)}</div>
      )}
      {p.error && <p className="vnote" role="alert">{p.error}</p>}
      <div className="vctl">
        <button type="button" className="circ" onClick={p.onClose} aria-label="Type instead">{Icon.kb}</button>
        <button type="button" className={`bigmic${p.state === 1 ? '' : ' off'}`} onClick={p.onMic} aria-label={p.state === 1 ? 'Stop listening' : 'Start listening'}>{Icon.mic}</button>
        <button type="button" className="end" onClick={p.onClose} aria-label="End voice chat">{Icon.x}</button>
      </div>
    </div>
  );
}
