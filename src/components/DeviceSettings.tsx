'use client';
import { useEffect, useState } from 'react';
import { Permission, usePermission } from './permissions';
import { DEFAULT_VOICE, readVoicePrefs, saveVoicePrefs, VoicePrefs } from './voicePrefs';

const WORDS: Record<Permission, string> = { granted: 'Allowed', denied: 'Blocked', prompt: 'Asks first', unknown: 'Asks first' };
const LANGS = [['en-IN', 'English + Hinglish'], ['hi-IN', 'हिंदी']] as const;

/** Voice and permissions for this phone or computer. Changes apply at once. */
export default function DeviceSettings() {
  const [v, setV] = useState<VoicePrefs>(DEFAULT_VOICE);
  const place = usePermission('geolocation');
  const mic = usePermission('microphone');
  useEffect(() => setV(readVoicePrefs()), []);
  const change = (p: Partial<VoicePrefs>) => { const next = { ...v, ...p }; setV(next); saveVoicePrefs(next); };
  return (
    <section className="panel prof device">
      <h2>Voice and permissions</h2>
      <p>These apply to this device only.</p>
      <fieldset><legend>Language you speak</legend><div className="picks">{LANGS.map(([k, l]) => <button type="button" key={k} aria-pressed={v.lang === k} onClick={() => change({ lang: k })}>{l}</button>)}</div></fieldset>
      <label className="tick"><input type="checkbox" checked={v.aloud} onChange={(e) => change({ aloud: e.target.checked })} />Read answers aloud in voice chat</label>
      <dl>
        <div><dt>Location</dt><dd data-state={place}>{WORDS[place]}</dd></div>
        <div><dt>Microphone</dt><dd data-state={mic}>{WORDS[mic]}</dd></div>
      </dl>
      {(place === 'denied' || mic === 'denied') && <p>To allow it again, open the site settings from the icon next to the web address, then reload this page.</p>}
    </section>
  );
}
