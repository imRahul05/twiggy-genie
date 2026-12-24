// Scroll, loading, copy cards and the developer section.
import { LINES, CUES, makeSound, plan } from './sound.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const still = matchMedia('(prefers-reduced-motion:reduce)').matches, phone = () => innerWidth <= 760;
const SIZES = { room: 12486888, town: 22961584 };   // filled in at build time
const STOPS = [['You say it', 0], ['Genie checks', 3], ['The rules', 4.6], ['The total', 7.2], ['The kitchen', 9.6], ['On the road', 11.2], ['At your door', 13.6], ['The whole town', 16.7]];
const ORB_IN = 1.86, ORB_OUT = 2.0;

{ // developer section
  const TABS = [
    ['Run it', 'npm install\nnpm run dev\n# http://localhost:3000\n# Embedded Postgres (PGlite) is created and seeded in .data/', 'Add GEMINI_API_KEY for Gemini, or LLM_BASE_URL, LLM_API_KEY and LLM_MODEL for NVIDIA NIM or Groq. DATABASE_URL switches to Neon.'],
    ['Get a token', "curl -X POST http://localhost:3000/api/eval/token \\\n  -H 'content-type: application/json' \\\n  -d '{\"diet\":\"veg\",\"allergens\":[\"peanut\"],\"city\":\"Bengaluru\",\"budget\":500}'\n\n# -> { \"token\": \"tg_k_…\", \"user_id\": \"u_…\", \"profile\": {…},\n#      \"mcp_url\": \"http://localhost:3000/mcp\" }", 'Each call makes a fresh user. Diet is veg, jain, eggetarian or nonveg.'],
    ['Claude Desktop', '{\n  "mcpServers": {\n    "twiggy": {\n      "command": "npx",\n      "args": ["-y", "mcp-remote", "https://<your-app>/mcp",\n               "--header", "Authorization: Bearer <token>"]\n    }\n  }\n}', 'Claude Desktop reaches remote servers through the mcp-remote bridge.'],
    ['Cursor', '{\n  "mcpServers": {\n    "twiggy": {\n      "url": "https://<your-app>/mcp",\n      "headers": { "Authorization": "Bearer <token>" }\n    }\n  }\n}', 'Cursor connects to Streamable HTTP directly.'],
    ['Inspector', 'npx @modelcontextprotocol/inspector\n# Transport: Streamable HTTP\n# URL:       http://localhost:3000/mcp\n# Header:    Authorization: Bearer <token>', 'npx tsx scripts/mcp-smoke.ts http://localhost:3000 runs a real client through the whole flow, with 14 checks.']];
  const box = $('.tabs'), show = i => { $('#ct').textContent = TABS[i][1]; $('#cn').textContent = TABS[i][2]; $('#cp').textContent = 'Copy'; [...box.children].forEach((b, k) => { b.setAttribute('aria-selected', k === i); b.tabIndex = k === i ? 0 : -1; }); };
  TABS.forEach((t, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.textContent = t[0]; b.onclick = () => show(i); box.append(b); });
  box.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const n = ([...box.children].indexOf(document.activeElement) + d + TABS.length) % TABS.length; show(n); box.children[n].focus(); };
  $('#cp').onclick = async () => { try { await navigator.clipboard.writeText($('#ct').textContent); $('#cp').textContent = 'Copied'; } catch { $('#cp').textContent = 'Select and copy'; } };
  show(0);
}

const load = $('#load'), pct = (x, a, b) => { x = Math.round(clamp(x) * 100); $('#pc').textContent = x; $('#pb').style.width = x + '%'; if (a) $('#pt').textContent = a; if (b) $('#ps').textContent = b; };
const rail = $('#rail'); STOPS.forEach(([t, u]) => { const a = document.createElement('a'), i = document.createElement('i'), s = document.createElement('span'); a.href = '#top'; s.textContent = t; a.append(i, s); a.onclick = e => { e.preventDefault(); scrollTo({ top: u * innerHeight, behavior: still ? 'auto' : 'smooth' }); }; rail.append(a); });
const cards = $$('.copy').map(e => ({ e, a: +e.dataset.a, b: +e.dataset.b, o: -1 })), pins = $$('.pin'), veil = $('#veil'), stage = $('#stage'), track = $('#track');

function dress(u) {   // copy cards, rail and header for scroll position u
  for (const c of cards) { const o = Math.min(ss(c.a, c.a + .22, u), 1 - ss(c.b - .2, c.b, u)); if (Math.abs(o - c.o) < .002) continue; c.o = o; c.e.style.opacity = o; c.e.style.visibility = o > .01 ? 'visible' : 'hidden'; }
  document.body.classList.toggle('open', u < .95);
  let k = 0; STOPS.forEach(([, s], i) => { if (u > s - .75) k = i; }); [...rail.children].forEach((a, i) => a.classList.toggle('on', i === k)); $('#hint').style.opacity = u > .15 || document.body.classList.contains('talk') ? 0 : '';
  const left = 1 - ss(10.1, 12.0, u); $('#eta').textContent = left > .02 ? Math.max(1, Math.ceil(left * 6)) + ' min' : 'Here'; $('#km').textContent = left > .02 ? (left * 2.4).toFixed(1) + ' km to go' : 'at your door'; $('#bar').style.width = (1 - left) * 100 + '%';
}
const scrollU = () => clamp(-track.getBoundingClientRect().top / innerHeight, 0, track.offsetHeight / innerHeight - 1);
dress(scrollU());
addEventListener('scroll', () => $('header').classList.toggle('solid', track.getBoundingClientRect().bottom < 80), { passive: true });

// Sound: silent until someone asks for it. "Play the story" flies and speaks; scrolling takes the camera back and each part speaks as you reach it.
let ctx = null, S = null, tour = null, want = null, queue = [], busy = false, muted = false; const said = new Set(), playB = $('#play'), sndB = $('#snd');
const ui = () => {
  const go = !!tour && !tour.paused; document.body.classList.toggle('story', !!tour); playB.classList.toggle('on', go); playB.querySelector('span').textContent = busy ? 'Loading sound' : go ? 'Pause' : tour ? 'Resume' : 'Play the story'; playB.setAttribute('aria-label', go ? 'Pause the story' : tour ? 'Resume the story' : 'Play the story with sound');
  const on = !!S && !muted; sndB.classList.toggle('on', on); sndB.setAttribute('aria-pressed', on); sndB.setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on');
};
const cap = k => { const c = $('#cap'), l = k && LINES[k]; document.body.classList.toggle('talk', !!l); if (!l || c.dataset.k === k) return; c.dataset.k = k; c.className = l[0].toLowerCase(); c.children[0].textContent = l[0]; c.children[1].textContent = l[1]; };
async function sound() {
  ctx ||= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume();          // must happen inside the click
  if (S) return true; if (busy) return false; busy = true; ui();
  try { S = window.S = await makeSound(ctx, './'); return true; } catch (e) { console.error(e); $('#hint').textContent = 'The sound didn’t load. You can still scroll.'; return false; } finally { busy = false; ui(); }
}
async function playStory() {
  if (tour) { tour.paused = !tour.paused; tour.paused ? ctx.suspend() : ctx.resume(); return ui(); }
  if (!await sound()) return; muted = false; S.volume(1); want = 'play'; ui();
}
function letGo() { if (!tour) return; const p = tour.paused; tour = null; if (p) { S.hush(); ctx.resume(); } ui(); }   // the reader scrolls: hand the camera back, keep the sound
for (const b of $$('[data-play]')) b.onclick = playStory;
sndB.onclick = async () => { if (!S) { await sound(); if (S) S.volume(1); return ui(); } muted = !muted; S.volume(muted ? 0 : 1); ui(); };
for (const e of ['wheel', 'touchmove']) addEventListener(e, letGo, { passive: true });
addEventListener('keydown', e => { if (/^(Arrow(Up|Down)|Page(Up|Down)|Home|End)$/.test(e.key) || e.key === ' ' && !e.target.closest('button,a')) letGo(); });
addEventListener('visibilitychange', () => { if (ctx && !(tour && tour.paused)) document.hidden ? ctx.suspend() : ctx.resume(); });

try {
  pct(0);
  const { make, SHOTS } = await import('./scene1.js'), v = await make($('#gl'), './', b => pct(b / SIZES.room * .97));
  window.V = v; pct(1);
  let town = null, townP = 0, failed = false;
  const ready = import('./town.js').then(m => m.makeTown(v, './', b => { townP = b / SIZES.town; })).then(async t => { await v.renderer.compileAsync(t.scene, t.cam).catch(() => 0); town = t; window.T = t; }).catch(e => { console.error(e); failed = true; });
  let base = Math.min(devicePixelRatio || 1, phone() ? 2 : 1.75), dpr = base, w = 0, h = 0, u = scrollU(), mx = 0, my = 0, sx = 0, sy = 0, last = 0, n = 0, t0 = 0, first = true, wait = false, off = 0, cut = 0;
  const trackTop = () => track.getBoundingClientRect().top + scrollY;
  const size = () => { const W = stage.clientWidth, H = stage.clientHeight; if (phone() && W === w && Math.abs(H - h) < 120) return; w = W; h = H; v.size(w, h, dpr); }; size(); addEventListener('resize', size);
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth * 2 - 1; my = 1 - e.clientY / innerHeight * 2; } });
  const P = { set: null }, near = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
  // draw one frame of the story at position u, clock t
  const paint = window.paint = (u, t) => {
    const p = phone(), inTown = town && u >= ORB_OUT - .02;
    if (!inTown) {
      const A = SHOTS[p ? 'phone' : 'desktop'], N = SHOTS[p ? 'phoneNear' : 'desktopNear'], o = v.orb.position, k = ss(.12, 1.12, u), q = ss(1.14, ORB_IN + .04, u), c = q * q;
      const pos = near(near(A.pos, N.pos, k), [o.x - .02, o.y, o.z + .10], c), to = near(near(A.to, N.to, k), [o.x, o.y, o.z - .3], ss(0, .55, q)), cam = v.camera;
      cam.near = q > .2 ? .02 : .1; cam.position.set(pos[0] + sx * .05 * (1 - q), pos[1] + sy * .025 * (1 - q), pos[2]); cam.fov = A.fov + (N.fov - A.fov) * k; cam.lookAt(...to); cam.updateProjectionMatrix();
      v.rp.scene = v.scene; v.rp.camera = cam; v.renderer.toneMappingExposure = 1; v.orb.scale.setScalar(1 + (S ? S.genie() : 0) * .14 * (1 - q)); v.draw(t);
    } else { town.update(u, t, { voice: S ? S.genie() : 0, phone: p, aspect: w / h, w, h, dx: sx, dy: sy }); v.rp.scene = town.scene; v.rp.camera = town.cam; v.renderer.toneMappingExposure = 1.12; v.comp.render(); }
    veil.style.opacity = u < ORB_OUT ? ss(ORB_IN - .22, ORB_IN, u) : 1 - ss(ORB_OUT, ORB_OUT + .38, u);
    const f = inTown ? ss(15.7, 16.3, u) : 0; for (const e of pins) { e.style.opacity = f; if (f) { const q = town.pins[e.dataset.p].clone().project(town.cam); e.style.transform = `translate(${clamp((q.x * .5 + .5) * w, e.offsetWidth / 2 + 14, w - e.offsetWidth / 2 - 14)}px,${(.5 - q.y * .5) * h}px) translate(-50%,-150%)`; } }
    dress(u);
  };
  const frame = now => {
    const real = Math.min(.25, (now - last) / 1000 || .016), dt = Math.min(.1, real); last = now;
    if (want) {   // start from here, or from the beginning when the story is already over
      const seen = track.getBoundingClientRect().bottom > innerHeight * .6, over = u > 15.8 || !seen;
      if (over && !cut) { cut = now; $('#fade').style.opacity = 1; }
      if (!cut || now - cut > 420) { if (cut) { u = 0; cut = 0; $('#fade').style.opacity = 0; } want = null; S.hush(); queue = []; const p = plan(S), t = u < .5 ? 0 : p.find(u); off = u - p.at(t); tour = window.TOUR = { p, t, i: p.E.findIndex(e => e.t >= t - .05), y: null, paused: false }; if (tour.i < 0) tour.i = p.E.length; ui(); }
    }
    if (!document.hidden && track.getBoundingClientRect().bottom > 0) {
      let g = scrollU(); 
      if (tour && tour.y !== null && Math.abs(scrollY - tour.y) > 60) letGo();                 // a link or the scrollbar moved the page
      if (tour) {
        const T = tour, e = T.p.E[T.i], nx = T.t + real, late = e && nx >= e.t && S.line, shut = !town && T.p.at(nx) > ORB_IN - .01;
        if (!T.paused && !late && !shut) { T.t = nx; off *= Math.exp(-real * 2.2); if (e && nx >= e.t) { S.speak(e.k); said.add(e.cue); T.i++; } }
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
          if (i >= 0 && !S.line && !queue.length) { said.add(i); queue = CUES[i][2].map(k => [k, i]); if (i === 4) { said.add(5); queue.push(['her2', 5]); } }
          if (queue.length && Math.abs(u - CUES[queue[0][1]][0]) > 1.4) queue = [];
          if (queue.length && !S.line) S.speak(queue.shift()[0]);
        }
        S.follow(u); cap(S.line);
      }
      paint(u, still ? 6 : now / 1000);
      if (first) { first = false; document.body.classList.add('run'); if (!hold) load.classList.add('off'); t0 = now; n = 0; window.READY = 1; }
      else if (++n && now - t0 > 1400) { const f = n * 1000 / (now - t0); if (f < 40 && dpr > .8) { dpr = Math.max(.8, dpr * .84); v.size(w, h, dpr); } t0 = now; n = 0; }
    } else { t0 = now; n = 0; if (S) { S.follow(null); queue = []; if (tour) letGo(); cap(S.line); } }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame); ready.then(() => { window.TOWN = 1; });
} catch (e) { console.error(e); load.classList.add('off'); track.style.height = '100svh'; document.body.classList.add('flat'); $('#hint').textContent = 'Live 3D isn’t available in this browser, so this is a still picture.'; $('#hint').style.opacity = 1; }
