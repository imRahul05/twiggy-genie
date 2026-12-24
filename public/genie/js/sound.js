// Voices and background sound. Everything is a small file in audio/pack.txt; nothing is sent anywhere.
// Each line: who, and the caption.
export const LINES = {
  her1: ['You', 'Something veg, under ₹300. And quick!'],
  g1: ['Genie', 'Got it. Veg, under ₹300, and fast. Leave it with me.'],
  g2: ['Genie', 'First, I check your diet and your allergies.'],
  g3: ['Genie', 'Then, the kitchens near you.'],
  g4: ['Genie', 'Not veg? That’s out. Over budget? That’s out, too.'],
  g5: ['Genie', 'One masala dosa, one filter coffee. That’s ₹287, everything included, at your door in 22 minutes. Shall I order it?'],
  her2: ['You', 'Yes! Go ahead.'],
  g6: ['Genie', 'The kitchen has your order. Your dosa’s on the tawa.'],
  her3: ['You', 'How much longer?'],
  g7: ['Genie', 'Just a few minutes. Your rider’s on the way.'],
  r1: ['Rider', 'Hi there! Here’s your order.'],
  her4: ['You', 'Oh, thank you!'],
  g8: ['Genie', 'One server, and the same rules for everyone. Just tell me what you’re craving. I’ll take care of the rest.'],
};
// When each part speaks: camera position at its first word and at its last.
export const CUES = [
  [0, .95, ['her1', 'g1']], [2.85, 3.12, ['g2']], [3.6, 3.75, ['g3']], [4.35, 5.3, ['g4']], [6.45, 6.72, ['g5']], [6.76, 7.35, ['her2']],
  [9.35, 9.75, ['g6']], [10.65, 11.25, ['her3', 'g7']], [13.3, 13.95, ['r1', 'her4']], [16.1, 16.75, ['g8']]];
const HITS = [['orb', 1.55], ['stop', 4.3], ['ding', 6.55], ['door', 12.75], ['orb', 14.9]];
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const BEDS = { street: u => .10 * ss(7.2, 8.4, u) * (1 - .5 * ss(14.2, 15.5, u)) + .22 * ss(8.6, 10.6, u) * (1 - ss(12.4, 15, u)), sizzle: u => .55 * ss(8.0, 9.5, u) * (1 - ss(9.9, 10.6, u)), scooter: u => .38 * ss(9.85, 10.3, u) * (1 - ss(11.7, 12.0, u)) };

export async function makeSound(ctx, base) {
  const d = await fetch(base + 'audio/pack.txt').then(r => { if (!r.ok) throw Error('sound ' + r.status); return r.json(); }), buf = {};
  await Promise.all(Object.entries(d).map(async ([k, v]) => { const b = Uint8Array.from(atob(v), c => c.charCodeAt(0)); buf[k] = await new Promise((y, n) => ctx.decodeAudioData(b.buffer, y, n)); }));
  const out = ctx.createGain(), an = ctx.createAnalyser(), talk = ctx.createGain(), beds = {}, wave = new Uint8Array(512); out.connect(ctx.destination); an.fftSize = 512; talk.connect(an); an.connect(out);
  for (const k in BEDS) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[k]; s.loop = true; s.loopStart = .3; s.loopEnd = 8.3; g.gain.value = 0; s.connect(g).connect(out); s.start(0, .3); beds[k] = g; }
  let now = null, last = 0, lvl = 0;
  const play = (k, to, vol) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[k]; g.gain.value = vol; s.connect(g).connect(to); s.start(); return s; };
  const S = {
    dur: k => buf[k].duration, get line() { return now && now.k; },
    speak(k) { const s = play(k, talk, 1); now = { k, s }; s.onended = () => { if (now && now.s === s) now = null; }; },
    hush() { if (now) { const s = now.s; now = null; try { s.stop(); } catch {} } },
    volume(v) { out.gain.setTargetAtTime(v, ctx.currentTime, .08); },
    // background follows the camera, and dips under a voice; pass null when the story is off screen
    follow(u) { const duck = now ? .5 : 1; for (const k in beds) beds[k].gain.setTargetAtTime(u === null ? 0 : BEDS[k](u) * duck, ctx.currentTime, .25); if (u === null) return; if (u > last && u - last < .5) for (const [k, a] of HITS) if (last < a && u >= a) play(k, out, .55); last = u; },
    // how loudly Genie is speaking, 0 to 1: the orb moves with it
    genie() { let x = 0; if (now && now.k[0] === 'g') { an.getByteTimeDomainData(wave); for (const v of wave) x += (v - 128) ** 2; x = Math.min(1, Math.sqrt(x / 512) / 26); } lvl += (x - lvl) * .25; return lvl; },
  };
  return S;
}

// Story mode: a clock that moves the camera and speaks each line on time.
export function plan(S) {
  const K = [[0, 0]], E = []; let t = .8;
  CUES.forEach(([a, b, L], i) => { if (i) { const du = a - CUES[i - 1][1]; t += Math.max(.12, du * 1.3); K.push([t, a]); } else K.push([t, a + .001]); L.forEach((k, j) => { if (j) t += .3; E.push({ t, k, cue: i }); t += S.dur(k); }); K.push([t + .15, b]); t += .15; });
  const n = K.length, D = K.map((k, i) => { if (!i || i === n - 1) return 0; const h0 = k[0] - K[i - 1][0], h1 = K[i + 1][0] - k[0], d0 = (k[1] - K[i - 1][1]) / h0, d1 = (K[i + 1][1] - k[1]) / h1; if (d0 * d1 <= 0) return 0; const w0 = 2 * h1 + h0, w1 = h1 + 2 * h0; return (w0 + w1) / (w0 / d0 + w1 / d1); });
  const at = x => { x = Math.min(K[n - 1][0], Math.max(0, x)); let i = 0; while (i < n - 2 && x > K[i + 1][0]) i++; const [a, p] = K[i], [b, q] = K[i + 1], h = b - a, s = (x - a) / h, s2 = s * s, s3 = s2 * s; return (2 * s3 - 3 * s2 + 1) * p + (s3 - 2 * s2 + s) * h * D[i] + (3 * s2 - 2 * s3) * q + (s3 - s2) * h * D[i + 1]; };
  const find = u => { let a = 0, b = K[n - 1][0]; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; at(m) < u ? a = m : b = m; } return a; };
  return { E, at, find, end: K[n - 1][0], stop: u => { let r = 0; for (const c of CUES) if (u >= c[0] - .3) r = c[1]; return r; } };
}
