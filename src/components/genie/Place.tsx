'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { CITIES, cityAt } from '@/lib/geo';
import { askLocation } from '../permissions';
import { Icon } from './icons';

/** Where to deliver: the phone's location or one of our cities. Nothing is sent until "Deliver here" is tapped. */
export default function Place({ current, start, first, losesCart, onClose }: { current: string; start?: string; first: boolean; losesCart: boolean; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const [city, setCity] = useState<string | undefined>(start ?? (first ? undefined : current));
  const [at, setAt] = useState<{ lat: number; lng: number }>();
  const [finding, setFinding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => { const d = box.current; if (d && !d.open) d.showModal(); }, []);

  async function locate() {
    setNote(''); setFinding(true);
    const r = await askLocation();
    setFinding(false);
    if ('error' in r) { setNote(r.error.replace(/type your address/i, 'pick a city')); return; }
    const found = cityAt(r);
    if (!found) { setAt(undefined); setNote("We don't deliver where you are yet. Pick a city below to try Twiggy there."); return; }
    setAt(r); setCity(found); setNote(`Found you in ${found}. Times and fees will use your exact location.`);
  }
  async function save() {
    if (!city) return;
    // Nothing new was picked. The first time it is still saved, so we don't ask again.
    if (!at && city === current && !first) { onClose(); return; }
    setSaving(true); setNote('');
    try {
      const r = await fetch('/api/me', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(at ? { ...at, address: `${city}, current location` } : { city }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error?.message);
      location.assign('/app');
    } catch (e) { setNote((e instanceof Error && e.message) || "That didn't save. Please try again."); setSaving(false); }
  }
  return (
    <dialog ref={box} className="place" aria-labelledby="place-t" onClose={onClose} onClick={(e) => { if (e.target === box.current) box.current.close(); }}>
      <div>
        <header><h2 id="place-t">Where should we deliver?</h2><button type="button" className="circ" aria-label="Close" onClick={() => box.current?.close()}>{Icon.x}</button></header>
        <button type="button" className="btn ghost here" onClick={locate} disabled={finding || saving}>{Icon.pin}{finding ? 'Finding you…' : 'Use my current location'}</button>
        <p role="status">{note}</p>
        <fieldset disabled={saving}><legend>Or pick a city</legend><div className="picks">{CITIES.map((c) => <button type="button" key={c} aria-pressed={c === city} onClick={() => { setCity(c); setAt(undefined); setNote(''); }}>{c}</button>)}</div></fieldset>
        {losesCart && city && city !== current && <p className="warn">Restaurants in {current} can&apos;t deliver to {city}, so your cart and this chat will start fresh.</p>}
        <button type="button" className="btn wide" disabled={!city || saving || finding} onClick={save}>{saving ? 'Saving…' : city ? `Deliver to ${at ? 'my location' : city}` : 'Choose where you are'}</button>
        {!first && <Link href="/profile">Type a full address</Link>}
      </div>
    </dialog>
  );
}
