'use client';
// Browser speech: Web Speech API for speech-to-text and speechSynthesis for text-to-speech. Free, no keys.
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
export function speakable(text: string) {
  return text
    .replace(/₹\s?([\d,]+)/g, (_, n) => `${n.replace(/,/g, '')} rupees`)
    .replace(/(\d)★/g, '$1 stars').replace(/×/g, 'times').replace(/TG-(\d+)/g, (_, d) => `T G ${d.split('').join(' ')}`)
    .replace(/[*_#>]/g, '').replace(/\n+/g, '. ');
}
export function speak(text: string, lang: Lang, onEnd: () => void) {
  const s = window.speechSynthesis;
  if (!s) { onEnd(); return () => {}; }
  s.cancel();
  const u = new SpeechSynthesisUtterance(speakable(text).slice(0, 600));
  u.lang = lang; u.rate = 1.04;
  const voices = s.getVoices();
  const v = voices.find((x) => x.lang === lang) ?? voices.find((x) => x.lang.startsWith(lang.slice(0, 2)) && /India/i.test(x.name)) ?? voices.find((x) => x.lang.startsWith('en'));
  if (v) u.voice = v;
  u.onend = onEnd; u.onerror = onEnd;
  s.speak(u);
  return () => s.cancel();
}
/** Live microphone level for the orb while listening. */
export async function micLevel(cb: (l: number) => void): Promise<() => void> {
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
