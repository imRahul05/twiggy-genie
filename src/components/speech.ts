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
const RATE = 24_000; // what /api/voice/speak sends: 16-bit samples, one channel
/** A sentence of speech that can start playing before all of it has arrived. */
interface Clip { parts: AudioBuffer[]; done: boolean; failed: boolean; news: () => void }
const clips = new Map<string, Clip>();
function clip(ctx: AudioContext, text: string): Clip {
  const old = clips.get(text);
  if (old) return old;
  const c: Clip = { parts: [], done: false, failed: false, news: () => {} };
  if (clips.size > 60) clips.delete(clips.keys().next().value!);
  clips.set(text, c);
  (async () => {
    const r = await fetch('/api/voice/speak', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }), signal: AbortSignal.timeout(10_000) });
    if (!r.ok || !r.body) throw new Error(`speak ${r.status}`);
    let rest = new Uint8Array(0);
    const push = (min: number) => {
      const n = rest.length & ~1;
      if (!n || n < min) return;
      const pcm = new Int16Array(rest.slice(0, n).buffer); rest = rest.slice(n);
      const b = ctx.createBuffer(1, pcm.length, RATE); const out = b.getChannelData(0);
      for (let k = 0; k < pcm.length; k++) out[k] = pcm[k] / 32768;
      c.parts.push(b); c.news();
    };
    const reader = r.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const both = new Uint8Array(rest.length + value.length); both.set(rest); both.set(value, rest.length); rest = both;
      push(RATE / 5 * 2); // a fifth of a second at a time, so it doesn't stutter
    }
    push(0);
    if (!c.parts.length) throw new Error('no sound');
    c.done = true; c.news();
  })().catch(() => { c.failed = true; clips.delete(text); c.news(); });
  return c;
}
/** Deepgram has no Hindi or Indian voice, so Hindi and Hinglish stay with the browser's. */
const natural = (text: string, lang: Lang) => lang === 'en-IN' && !/[\u0900-\u097F]/.test(text) && !isHinglish(text);
const pieces = (text: string) => sentences(text).map((p) => p.slice(0, 500));
/** Fetches the first sentences while the rest of the answer is still on its way. */
export function prime(ctx: AudioContext | null, text: string, lang: Lang) {
  if (ctx && natural(text, lang)) for (const p of pieces(text).slice(0, 2)) clip(ctx, p);
}
/** Reads aloud in the natural voice when there is one, and finishes with the browser's voice if that fails. Same promise as speak(). */
export function say(ctx: AudioContext | null, text: string, lang: Lang, onEnd: () => void) {
  if (!ctx || !natural(text, lang)) return speak(text, lang, onEnd);
  const parts = pieces(text);
  let over = false; let stopSpeak = () => {}; let at = 0;
  const playing = new Set<AudioBufferSourceNode>();
  const play = (i: number) => {
    if (over) return;
    if (i >= parts.length) { over = true; onEnd(); return; }
    for (const p of parts.slice(i + 1, i + 3)) clip(ctx, p); // the next two, so there is no gap
    const c = clip(ctx, parts[i]);
    let n = 0; let moved = false;
    const step = () => {
      if (over || moved) return;
      for (; n < c.parts.length; n++) {
        const src = ctx.createBufferSource(); src.buffer = c.parts[n]; src.connect(ctx.destination);
        at = Math.max(at, ctx.currentTime + 0.03); src.start(at); at += c.parts[n].duration;
        playing.add(src); src.onended = () => { playing.delete(src); step(); };
      }
      if (playing.size) return;
      if (c.done) { moved = true; play(i + 1); }
      else if (c.failed) { moved = true; stopSpeak = speak(parts.slice(n ? i + 1 : i).join(' '), lang, onEnd); }
    };
    c.news = step; step();
  };
  play(0);
  return () => { over = true; stopSpeak(); for (const s of playing) { try { s.stop(); } catch {} } };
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
