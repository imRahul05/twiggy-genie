'use client';
// Live listening through our server (/api/voice/listen). Much better than the browser's own recogniser at Hinglish and dish names.
import type { Heard } from '@/lib/voice/listen';
import type { Lang } from './speech';

export interface Ears { hear(on: boolean): void; fresh(): void; done(): void; close(): void; readonly alive: boolean }
export class MicBlocked extends Error {}

export async function openEars(ctx: AudioContext, lang: Lang, on: { partial: (t: string) => void; said: (t: string) => void; level: (l: number) => void; lost: () => void }): Promise<Ears> {
  // Echo cancellation lets people talk over Genie without Genie hearing itself.
  const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } })
    .catch((e) => { throw e?.name === 'NotAllowedError' ? new MicBlocked() : e; });
  let ws: WebSocket | undefined; let node: AudioWorkletNode | undefined; let src: MediaStreamAudioSourceNode | undefined;
  let hearing = true; let closed = false; let ready = false;
  let queue: ArrayBuffer[] = [];
  const close = () => {
    if (closed) return;
    closed = true; queue = [];
    src?.disconnect(); node?.disconnect(); mic.getTracks().forEach((t) => t.stop());
    ws?.close();
  };
  try {
    await ctx.audioWorklet.addModule('/voice-worklet.js');
    src = ctx.createMediaStreamSource(mic); node = new AudioWorkletNode(ctx, 'mic', { numberOfOutputs: 0 });
    node.port.onmessage = ({ data }) => {
      if (closed || !hearing) return;
      on.level(data.level);
      // The first words are kept while the line is still opening.
      if (ready && ws!.readyState === WebSocket.OPEN) ws!.send(data.pcm); else if (queue.length < 75) queue.push(data.pcm);
    };
    src.connect(node);
    const line = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/voice/listen?lang=${lang}`);
    await new Promise<void>((ok, bad) => {
      const t = setTimeout(() => bad(new Error('slow')), 5000);
      line.onclose = () => { clearTimeout(t); bad(new Error('closed')); if (!closed && ready) { close(); on.lost(); } };
      line.onmessage = (e) => {
        const m = JSON.parse(e.data) as Heard;
        if (m.t === 'ready') { ready = true; for (const b of queue) line.send(b); queue = []; clearTimeout(t); ok(); }
        else if (m.t === 'partial') on.partial(m.text);
        else on.said(m.text);
      };
    });
  } catch (e) { close(); throw e; }
  const tell = (s: string) => { if (ws!.readyState === WebSocket.OPEN) ws!.send(s); };
  return { hear: (v) => { hearing = v; }, fresh: () => tell('fresh'), done: () => tell('done'), close, get alive() { return !closed; } };
}

const words = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
/** While Genie talks: is this a person cutting in, or Genie's own voice coming back through the speaker? */
export function cutsIn(heard: string, speaking: string) {
  const own = new Set(words(speaking));
  const other = words(heard).filter((w) => !own.has(w));
  return other.length >= 2 || other.some((w) => /^(yes|yeah|no|stop|wait|haan|nahi|ruko|हाँ|हां|नहीं|रुको)$/.test(w));
}
