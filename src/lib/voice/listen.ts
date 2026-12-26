// Joins a browser's microphone to Deepgram. The API key stays here; the browser only ever gets words back.
import { WebSocket } from 'ws';
import { z } from 'zod';
import { HINDI_DISHES } from '../genie/hinglish';

export type VoiceLang = 'en-IN' | 'hi-IN';
/** What the browser receives. */
export type Heard = { t: 'ready' } | { t: 'partial'; text: string } | { t: 'said'; text: string };
const result = z.object({
  type: z.literal('Results'), start: z.number(), duration: z.number(), is_final: z.boolean(), speech_final: z.boolean().optional(),
  channel: z.object({ alternatives: z.array(z.object({ transcript: z.string() })).min(1) }),
});
const UNFINISHED = /(?:^|\s)(and|or|but|with|without|under|below|for|from|the|a|an|to|in|no|not|like|want|need|something|some|please add|और|या|के|से|में|बिना|मुझे|कुछ|aur|ya|ke|mujhe|kuch|bina)$/i;
const BYTES_PER_SEC = 32_000; // 16 kHz, 16 bit, one channel
const MAX_MS = 280_000; // just under the function's own limit, so we close cleanly and the browser reconnects

export function listenUrl(lang: VoiceLang, dishes: string[]) {
  // Tested on spoken food orders: Nova-3 heard Hindi and Hinglish better than Flux. "hi" also handles English words in Hindi.
  const q = new URLSearchParams({ model: 'nova-3', language: lang === 'hi-IN' ? 'hi' : 'multi', encoding: 'linear16', sample_rate: '16000', channels: '1', interim_results: 'true', numerals: 'true', endpointing: '300', utterance_end_ms: '1200', mip_opt_out: 'true' });
  // Words to expect. Deepgram refuses the whole connection above 500 tokens, and Hindi script uses more of them, so each list stays short.
  const hints = lang === 'hi-IN' ? [...Object.keys(HINDI_DISHES), 'ऑर्डर कर दो', 'हां', 'तीखा', 'मीठा', 'paneer', 'biryani', 'butter naan'] : [...dishes.slice(0, 46), 'soan papdi', 'सोन पापड़ी', 'मीठा', 'order कर दो'];
  for (const t of hints) q.append('keyterm', t);
  return `${process.env.DEEPGRAM_WS_URL || 'wss://api.deepgram.com'}/v1/listen?${q}`;
}

export function joinDeepgram(browser: WebSocket, url: string, key: string) {
  const up = new WebSocket(url, { headers: { Authorization: `Token ${key}` }, handshakeTimeout: 5000 });
  let early: Buffer[] = []; // spoken before Deepgram answered
  let sent = 0; let from = 0; let lastAudio = Date.now(); let said = '';
  const tell = (m: Heard) => { if (browser.readyState === WebSocket.OPEN) browser.send(JSON.stringify(m)); };
  const flush = () => { const text = said.trim(); said = ''; if (text) tell({ t: 'said', text }); };
  const audio = (b: Buffer) => { sent += b.length; lastAudio = Date.now(); up.send(b); };
  const end = (code = 1000) => {
    clearInterval(alive); clearTimeout(limit);
    if (up.readyState === WebSocket.CONNECTING) up.terminate(); else up.close();
    if (browser.readyState === WebSocket.OPEN) browser.close(code);
  };
  const alive = setInterval(() => { if (up.readyState === WebSocket.OPEN && Date.now() - lastAudio > 3500) up.send('{"type":"KeepAlive"}'); }, 3500);
  const limit = setTimeout(() => end(), MAX_MS);

  browser.on('message', (data, binary) => {
    if (binary) {
      const b = data as Buffer;
      if (b.length > 16_000) { end(1009); return; }
      if (up.readyState === WebSocket.OPEN) audio(b);
      else if (early.length < 100) early.push(b);
      return;
    }
    const cmd = String(data);
    // A new turn: forget whatever was heard while Genie was talking.
    if (cmd === 'fresh') { said = ''; from = sent / BYTES_PER_SEC; }
    // Tapped to finish: don't wait for silence.
    if (cmd === 'done' && up.readyState === WebSocket.OPEN) up.send('{"type":"Finalize"}');
  });
  browser.on('close', () => end()); browser.on('error', () => end());

  up.on('open', () => { for (const b of early) audio(b); early = []; tell({ t: 'ready' }); });
  up.on('message', (raw) => {
    let j: any; try { j = JSON.parse(String(raw)); } catch { return; }
    if (j.type === 'UtteranceEnd') { flush(); return; }
    const r = result.safeParse(j);
    if (!r.success || r.data.start + r.data.duration <= from) return;
    const text = r.data.channel.alternatives[0].transcript.trim();
    if (r.data.is_final) said = `${said} ${text}`.trim();
    const now = r.data.is_final ? said : `${said} ${text}`.trim();
    if (now) tell({ t: 'partial', text: now });
    // A short pause ends the turn, unless the sentence clearly goes on ("something spicy under ..."). Then the longer silence decides.
    if ((r.data.speech_final && !UNFINISHED.test(said)) || j.from_finalize) flush();
  });
  up.on('error', (e) => { console.error('voice: Deepgram', e.message); end(1011); });
  up.on('close', () => end(1011));
}
