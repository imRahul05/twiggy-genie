// How Genie listens and talks on this device. Kept in the browser, not in the account.
import type { Lang } from './speech';

export interface VoicePrefs { lang: Lang; aloud: boolean }
const KEY = 'twiggy-voice';
export const DEFAULT_VOICE: VoicePrefs = { lang: 'en-IN', aloud: true };

export function readVoicePrefs(): VoicePrefs {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return { lang: v.lang === 'hi-IN' ? 'hi-IN' : 'en-IN', aloud: v.aloud !== false };
  } catch { return DEFAULT_VOICE; }
}
export function saveVoicePrefs(p: VoicePrefs) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {} // private windows can refuse storage
}
