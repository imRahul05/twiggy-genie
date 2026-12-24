// Scroll, loading, copy cards and story mode for the landing page.
import type { Vec3 } from './scene1.js';
import { CUES, LINES, makeSound, plan, type Plan, type Sound } from './sound.js';
import { STOPS } from './stops';
import type { Town } from './town.js';

type Tour = { p: Plan; t: number; i: number; y: number | null; paused: boolean };

const BASE = '/genie/';   // models, lightmaps, sound and fonts live in public/genie
const SIZES = { room: 12486888, town: 22961584 };   // bytes, for the loading percentage
const ORB_IN = 1.86, ORB_OUT = 2.0;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a: number, b: number, x: number) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

/** Starts the story inside `root` and returns a function that stops it. */
export function mountStory(root: HTMLElement): () => void {
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!, $$ = (s: string) => [...root.querySelectorAll<HTMLElement>(s)];
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, phone = () => innerWidth <= 760;
  const gone = new AbortController(); let raf = 0;
  function on<K extends keyof (WindowEventMap & DocumentEventMap)>(t: Window | Document | HTMLElement, type: K, fn: (e: (WindowEventMap & DocumentEventMap)[K]) => void): void;
  function on(t: EventTarget, type: string, fn: (e: never) => void) { t.addEventListener(type, fn as EventListener, { passive: type !== 'click', signal: gone.signal }); }

  const load = $('#load'), pct = (x: number, a?: string, b?: string) => { x = Math.round(clamp(x) * 100); $('#pc').textContent = String(x); $('#pb').style.width = x + '%'; if (a) $('#pt').textContent = a; if (b) $('#ps').textContent = b; };
  const rail = [...$('#rail').children] as HTMLElement[];
  rail.forEach(a => on(a, 'click', e => { e.preventDefault(); scrollTo({ top: trackTop() + Number(a.dataset.at) * innerHeight, behavior: still ? 'auto' : 'smooth' }); }));
  const cards = $$('.copy').map(e => ({ e, a: Number(e.dataset.a), b: Number(e.dataset.b), o: -1 })), pins = $$('.pin'), veil = $('#veil'), stage = $('#stage'), track = $('#track');
  const trackTop = () => track.getBoundingClientRect().top + scrollY;

  const dress = (u: number) => {   // copy cards, rail and header for scroll position u
    for (const c of cards) { const o = Math.min(ss(c.a, c.a + .22, u), 1 - ss(c.b - .2, c.b, u)); if (Math.abs(o - c.o) < .002) continue; c.o = o; c.e.style.opacity = String(o); c.e.style.visibility = o > .01 ? 'visible' : 'hidden'; }
    root.classList.toggle('open', u < .95);
    let k = 0; STOPS.forEach(([, s], i) => { if (u > s - .75) k = i; }); rail.forEach((a, i) => a.classList.toggle('on', i === k)); $('#hint').style.opacity = u > .15 || root.classList.contains('talk') ? '0' : '';
    const left = 1 - ss(10.1, 12.0, u); $('#eta').textContent = left > .02 ? Math.max(1, Math.ceil(left * 6)) + ' min' : 'Here'; $('#km').textContent = left > .02 ? (left * 2.4).toFixed(1) + ' km to go' : 'at your door'; $('#bar').style.width = (1 - left) * 100 + '%';
  };
  const scrollU = () => clamp(-track.getBoundingClientRect().top / innerHeight, 0, track.offsetHeight / innerHeight - 1);
  dress(scrollU());
  // Opened below the story (a #link or a restored scroll): nothing to wait for, so don't cover the page.
  const below = () => track.getBoundingClientRect().bottom <= 0;
  if (below()) load.classList.add('off');
  on(window, 'scroll', () => $('header').classList.toggle('solid', track.getBoundingClientRect().bottom < 80));

  // Sound: silent until someone asks for it. "Play the story" flies and speaks; scrolling takes the camera back and each part speaks as you reach it.
  let ctx: AudioContext | null = null, S: Sound | null = null, tour: Tour | null = null, want = false, queue: [string, number][] = [], busy = false, muted = false; const said = new Set<number>(), playB = $('#play'), sndB = $('#snd');
  const ui = () => {
    const go = !!tour && !tour.paused; root.classList.toggle('story', !!tour); playB.classList.toggle('on', go); playB.querySelector('span')!.textContent = busy ? 'Loading sound' : go ? 'Pause' : tour ? 'Resume' : 'Play the story'; playB.setAttribute('aria-label', go ? 'Pause the story' : tour ? 'Resume the story' : 'Play the story with sound');
    const live = !!S && !muted; sndB.classList.toggle('on', live); sndB.setAttribute('aria-pressed', String(live)); sndB.setAttribute('aria-label', live ? 'Turn sound off' : 'Turn sound on');
  };
  const cap = (k?: string | null) => { const c = $('#cap'), l = k ? LINES[k] : null; root.classList.toggle('talk', !!l); if (!k || !l || c.dataset.k === k) return; c.dataset.k = k; c.className = l[0].toLowerCase(); c.children[0].textContent = l[0]; c.children[1].textContent = l[1]; };
  const sound = async () => {
    const ac = ctx ??= new AudioContext(); void ac.resume();          // must happen inside the click
    if (S) return S; if (busy) return null; busy = true; ui();
    try { const s = await makeSound(ac, BASE); if (gone.signal.aborted) return null; S = s; return s; } catch (e) { console.error(e); $('#hint').textContent = 'The sound didn’t load. You can still scroll.'; return null; } finally { busy = false; ui(); }
  };
  const playStory = async () => {
    if (tour) { tour.paused = !tour.paused; void (tour.paused ? ctx?.suspend() : ctx?.resume()); return ui(); }
    const s = await sound(); if (!s) return; muted = false; s.volume(1); want = true; ui();
  };
  const letGo = () => { if (!tour) return; const p = tour.paused; tour = null; if (p) { S?.hush(); void ctx?.resume(); } ui(); };   // the reader scrolls: hand the camera back, keep the sound
  for (const b of $$('[data-play]')) on(b, 'click', playStory);
  on(sndB, 'click', async () => { if (!S) { (await sound())?.volume(1); return ui(); } muted = !muted; S.volume(muted ? 0 : 1); ui(); });
  for (const e of ['wheel', 'touchmove'] as const) on(window, e, letGo);
  on(window, 'keydown', e => { if (/^(Arrow(Up|Down)|Page(Up|Down)|Home|End)$/.test(e.key) || e.key === ' ' && !(e.target as Element).closest('button,a')) letGo(); });
  on(document, 'visibilitychange', () => { if (ctx && !(tour && tour.paused)) void (document.hidden ? ctx.suspend() : ctx.resume()); });

  const start = async () => { try {
    pct(0);
    const { make, SHOTS } = await import('./scene1.js'), v = await make($<HTMLCanvasElement>('#gl'), BASE, b => pct(b / SIZES.room * .97));
    if (gone.signal.aborted) return v.renderer.dispose();
    gone.signal.addEventListener('abort', () => v.renderer.dispose()); pct(1);
    let town: Town | null = null, townP = 0, failed = false;
    void import('./town.js').then(m => m.makeTown(v, BASE, b => { townP = b / SIZES.town; })).then(async t => { await v.renderer.compileAsync(t.scene, t.cam).catch(() => 0); town = t; }).catch(e => { console.error(e); failed = true; });
    let base = Math.min(devicePixelRatio || 1, phone() ? 2 : 1.75), dpr = base, w = 0, h = 0, u = scrollU(), mx = 0, my = 0, sx = 0, sy = 0, last = 0, n = 0, t0 = 0, first = true, wait = false, off = 0, cut = 0;
    const size = () => { const W = stage.clientWidth, H = stage.clientHeight; if (phone() && W === w && Math.abs(H - h) < 120) return; w = W; h = H; v.size(w, h, dpr); }; size(); on(window, 'resize', size);
    on(window, 'pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth * 2 - 1; my = 1 - e.clientY / innerHeight * 2; } });
    const near = (a: Vec3, b: Vec3, k: number) => a.map((x, i) => x + (b[i] - x) * k) as Vec3;
    // draw one frame of the story at position u, clock t
    const paint = (u: number, t: number) => {
      const p = phone(), T = u >= ORB_OUT - .02 ? town : null;
      if (!T) {
        const A = SHOTS[p ? 'phone' : 'desktop'], N = SHOTS[p ? 'phoneNear' : 'desktopNear'], o = v.orb.position, k = ss(.12, 1.12, u), q = ss(1.14, ORB_IN + .04, u), c = q * q;
        const pos = near(near(A.pos, N.pos, k), [o.x - .02, o.y, o.z + .10], c), to = near(near(A.to, N.to, k), [o.x, o.y, o.z - .3], ss(0, .55, q)), cam = v.camera;
        cam.near = q > .2 ? .02 : .1; cam.position.set(pos[0] + sx * .05 * (1 - q), pos[1] + sy * .025 * (1 - q), pos[2]); cam.fov = A.fov + (N.fov - A.fov) * k; cam.lookAt(...to); cam.updateProjectionMatrix();
        v.rp.scene = v.scene; v.rp.camera = cam; v.renderer.toneMappingExposure = 1; v.orb.scale.setScalar(1 + (S ? S.genie() : 0) * .14 * (1 - q)); v.draw(t);
      } else { T.update(u, t, { voice: S ? S.genie() : 0, phone: p, aspect: w / h, w, h, dx: sx, dy: sy }); v.rp.scene = T.scene; v.rp.camera = T.cam; v.renderer.toneMappingExposure = 1.12; v.comp.render(); }
      veil.style.opacity = String(u < ORB_OUT ? ss(ORB_IN - .22, ORB_IN, u) : 1 - ss(ORB_OUT, ORB_OUT + .38, u));
      const f = T ? ss(15.7, 16.3, u) : 0; for (const e of pins) { e.style.opacity = String(f); if (T && f) { const q = T.pins[e.dataset.p!].clone().project(T.cam); e.style.transform = `translate(${clamp((q.x * .5 + .5) * w, e.offsetWidth / 2 + 14, w - e.offsetWidth / 2 - 14)}px,${(.5 - q.y * .5) * h}px) translate(-50%,-150%)`; } }
      dress(u);
    };
    const frame = (now: number) => {
      const real = Math.min(.25, (now - last) / 1000 || .016), dt = Math.min(.1, real); last = now;
      if (want && S) {   // start from here, or from the beginning when the story is already over
        const seen = track.getBoundingClientRect().bottom > innerHeight * .6, over = u > 15.8 || !seen;
        if (over && !cut) { cut = now; $('#fade').style.opacity = '1'; }
        if (!cut || now - cut > 420) { if (cut) { u = 0; cut = 0; $('#fade').style.opacity = '0'; } want = false; S.hush(); queue = []; const p = plan(S), t = u < .5 ? 0 : p.find(u); off = u - p.at(t); tour = { p, t, i: p.E.findIndex(e => e.t >= t - .05), y: null, paused: false }; if (tour.i < 0) tour.i = p.E.length; ui(); }
      }
      if (!document.hidden && track.getBoundingClientRect().bottom > 0) {
        let g = scrollU();
        if (tour && tour.y !== null && Math.abs(scrollY - tour.y) > 60) letGo();                 // a link or the scrollbar moved the page
        if (tour) {
          const T = tour, e = T.p.E[T.i], nx = T.t + real, late = e && nx >= e.t && S?.line, shut = !town && T.p.at(nx) > ORB_IN - .01;
          if (!T.paused && !late && !shut) { T.t = nx; off *= Math.exp(-real * 2.2); if (e && nx >= e.t) { S?.speak(e.k); said.add(e.cue); T.i++; } }
          g = still ? T.p.stop(T.p.at(T.t)) : clamp(T.p.at(T.t) + off, 0, 17); if (shut) g = ORB_IN + .001;
          const y = Math.round(trackTop() + g * innerHeight); if (Math.abs(y - scrollY) >= 1) scrollTo(0, y); T.y = y;
          if (T.t >= T.p.end) { tour = null; ui(); }
        }
        const hold = !town && g > ORB_IN; if (hold) { g = ORB_IN; }
        if (hold !== wait) { wait = hold; if (hold) pct(townP, failed ? 'The next scene didn’t load' : 'Opening the next scene', failed ? 'Check your connection and reload the page.' : 'Genie’s hall and the street load once.'); load.classList.toggle('off', !hold); }
        if (hold && !failed) pct(townP * .99);
        if (first || still || tour) u = g; else { const d = g - u, s = d * (1 - Math.exp(-dt * 4.2)), m = Math.max(2.6, Math.abs(d) * 1.6) * dt; u += clamp(s, -m, m); }
        const e = 1 - Math.exp(-dt * 2.5); if (!still) { sx += (mx - sx) * e; sy += (my - sy) * e; }
        if (S) {
          if (!tour && !muted && !hold) {   // reading at your own pace: a part speaks once when you arrive
            CUES.forEach(([a, b], i) => { if (said.has(i) && Math.abs(u - (a + b) / 2) > 4) said.delete(i); });
            const i = CUES.findIndex(([a, b], i) => !said.has(i) && u >= a - .25 && u <= b + .3 && Math.abs(scrollU() - u) < .4);
            if (i >= 0 && !S.line && !queue.length) { said.add(i); queue = CUES[i][2].map(k => [k, i] as [string, number]); if (i === 4) { said.add(5); queue.push(['her2', 5]); } }
            if (queue.length && Math.abs(u - CUES[queue[0][1]][0]) > 1.4) queue = [];
            if (queue.length && !S.line) S.speak(queue.shift()![0]);
          }
          S.follow(u); cap(S.line);
        }
        paint(u, still ? 6 : now / 1000);
        if (first) { first = false; root.classList.add('run'); if (!hold) load.classList.add('off'); t0 = now; n = 0; }
        else if (++n && now - t0 > 1400) { const f = n * 1000 / (now - t0); if (f < 40 && dpr > .8) { dpr = Math.max(.8, dpr * .84); v.size(w, h, dpr); } t0 = now; n = 0; }
      } else { if (first && below()) load.classList.add('off'); t0 = now; n = 0; if (S) { S.follow(null); queue = []; if (tour) letGo(); cap(S.line); } }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  } catch (e) { if (gone.signal.aborted) return; console.error(e); load.classList.add('off'); track.style.height = '100svh'; root.classList.add('flat'); $('#hint').textContent = 'Live 3D isn’t available in this browser, so this is a still picture.'; $('#hint').style.opacity = '1'; } };
  void start();

  return () => { gone.abort(); cancelAnimationFrame(raf); void ctx?.close(); };
}
