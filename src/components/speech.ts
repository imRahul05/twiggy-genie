'use client';
// Browser speech: Web Speech API for speech-to-text and speechSynthesis for text-to-speech. Free, no keys.
import { isHinglish } from '@/lib/genie/hinglish';

export type Lang = 'en-IN' | 'hi-IN';
export function speechSupported() {
  if (typeof window === 'undefined') return false;
  return !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
}
export function makeRecognizer(lang: Lang, on: { interim: (t: string) => void; final: (t: string) => void; end: () => void; error: (e: string) => void }) {
  const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  const r = new SR();
  r.lang = lang; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
  let finalText = '';
  r.onresult = (e: any) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript;
      if (e.results[i].isFinal) finalText += t; else interim += t;
    }
    on.interim((finalText + ' ' + interim).trim());
  };
  r.onerror = (e: any) => on.error(e.error || 'speech error');
  r.onend = () => { if (finalText.trim()) on.final(finalText.trim()); on.end(); };
  return r;
}
/** What Genie says out loud. The screen shows every detail, so a list is read as names and prices only. Bills are never shortened. */
export function speakable(text: string) {
  return text
    .replace(/^\d+\. (.+?) from .+?, (₹[\d,]+)(?:, .*)?$/gm, '$1, $2.')
    .replace(/₹\s?([\d,]+)/g, (_, n) => `${n.replace(/,/g, '')} rupees`)
    .replace(/(\d)★/g, '$1 stars').replace(/\b(\d)\/5\b/g, '$1 out of 5').replace(/(\d) × /g, '$1 ').replace(/×/g, 'times')
    .replace(/TG-(\d+)/g, (_, d) => `T G ${d.split('').join(' ')}`)
    .replace(/\((\w+)\)/g, '$1').replace(/[*_#>]/g, '')
    .replace(/([.!?:।])?\s*\n+\s*/g, (_, end) => `${end ?? '.'} `).trim();
}
/** One sentence at a time: Chrome goes quiet in the middle of a long text. */
export const sentences = (text: string) => speakable(text).split(/(?<=[.!?।])\s+/).filter(Boolean);
/** Reads the text aloud. onEnd runs once when it finishes by itself, and never after the returned stop function was called. */
export function speak(text: string, lang: Lang, onEnd: () => void) {
  const s = window.speechSynthesis;
  const parts = sentences(text);
  if (!s || !parts.length) { onEnd(); return () => {}; }
  s.cancel();
  const voices = s.getVoices();
  const v = voices.find((x) => x.lang === lang) ?? voices.find((x) => x.lang.startsWith(lang.slice(0, 2)) && /India/i.test(x.name)) ?? voices.find((x) => x.lang.startsWith('en'));
  let over = false;
  const finish = () => { if (!over) { over = true; onEnd(); } };
  const say = (i: number) => {
    if (over) return;
    if (i >= parts.length) { finish(); return; }
    const u = new SpeechSynthesisUtterance(parts[i]);
    u.lang = lang; u.rate = 1.04;
    if (v) u.voice = v;
    u.onend = () => say(i + 1); u.onerror = finish;
    s.speak(u);
  };
  say(0);
  return () => { over = true; s.cancel(); };
}
const clips = new Map<string, Promise<AudioBuffer>>();
function clip(ctx: AudioContext, text: string) {
  let c = clips.get(text);
  if (!c) {
    c = fetch('/api/voice/speak', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }), signal: AbortSignal.timeout(6000) })
      .then((r) => { if (!r.ok) throw new Error(`speak ${r.status}`); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b));
    c.catch(() => clips.delete(text));
    if (clips.size > 60) clips.delete(clips.keys().next().value!);
    clips.set(text, c);
  }
  return c;
}
/** Deepgram has no Hindi or Indian voice, so Hindi and Hinglish stay with the browser's. */
const natural = (text: string, lang: Lang) => lang === 'en-IN' && !/[\u0900-\u097F]/.test(text) && !isHinglish(text);
/** Reads aloud in the natural voice when there is one, and finishes with the browser's voice if that fails. Same promise as speak(). */
export function say(ctx: AudioContext | null, text: string, lang: Lang, onEnd: () => void) {
  if (!ctx || !natural(text, lang)) return speak(text, lang, onEnd);
  const parts = sentences(text).map((p) => p.slice(0, 500));
  let over = false; let src: AudioBufferSourceNode | undefined; let stopSpeak = () => {};
  const play = async (i: number) => {
    if (over) return;
    if (i >= parts.length) { over = true; onEnd(); return; }
    for (const p of parts.slice(i + 1, i + 3)) clip(ctx, p).catch(() => {}); // the next two, so there is no gap
    try {
      const buffer = await clip(ctx, parts[i]);
      if (over) return;
      src = ctx.createBufferSource(); src.buffer = buffer; src.connect(ctx.destination);
      src.onended = () => play(i + 1);
      src.start();
    } catch { if (!over) stopSpeak = speak(parts.slice(i).join(' '), lang, onEnd); }
  };
  play(0);
  return () => { over = true; stopSpeak(); try { src?.stop(); } catch {} };
}
/** Live microphone level for the orb while listening. Not on phones: there the meter and the speech recogniser can compete for one microphone. */
export async function micLevel(cb: (l: number) => void): Promise<() => void> {
  if (window.matchMedia('(pointer: coarse)').matches) return () => {};
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const ctx = new AudioContext();
    const src = ctx.createMediaStreamSource(stream);
    const an = ctx.createAnalyser(); an.fftSize = 512; src.connect(an);
    const buf = new Uint8Array(an.fftSize);
    let raf = 0;
    const tick = () => { an.getByteTimeDomainData(buf); let s = 0; for (const v of buf) s += ((v - 128) / 128) ** 2; cb(Math.sqrt(s / buf.length)); raf = requestAnimationFrame(tick); };
    tick();
    return () => { cancelAnimationFrame(raf); stream.getTracks().forEach((t) => t.stop()); ctx.close(); };
  } catch { return () => {}; }
}
