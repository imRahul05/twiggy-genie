'use client';
import { useState } from 'react';
import { KEY_PLACEHOLDER } from '@/lib/connect';
import { makeTestKey, savedKey } from './testKey';

/** Puts a test key into every code box on the page, so each one works as soon as it is copied. */
export default function FillKey() {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  async function fill() {
    setState('busy');
    try {
      const key = savedKey() ?? await makeTestKey();
      document.querySelectorAll('article .codebox code').forEach((c) => { c.textContent = c.textContent!.replaceAll(KEY_PLACEHOLDER, key); });
      setState('done');
    } catch { setState('error'); }
  }
  return (
    <div className="fill">
      <p aria-live="polite">{state === 'done' ? <><b>Done.</b> Every setup on this page now has a working test key. Copy one and paste it into your app.</> : state === 'error' ? "Couldn't make a test key. Please try again." : <><b>Just testing?</b> Fill in a test key and every setup below is ready to copy.</>}</p>
      {state !== 'done' && <button type="button" className="run" disabled={state === 'busy'} onClick={fill}>{state === 'busy' ? 'Making a key…' : 'Fill in a test key'}</button>}
    </div>
  );
}
