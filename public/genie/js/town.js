// Scenes 2 to 6 and the finale: Genie's hall and the street it opens onto, one connected place.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { patch, makeSkin, orbMaterial, halo, bytes, panorama } from './scene1.js';

const B = (x, y, z) => new THREE.Vector3(x, z, -y);           // Blender metres to three
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

// u is measured in screens of scrolling. Each stop: u, camera x y z, look-at x y z, lens
const DESK = [
  [2.0, -1.75, .7, 1.70, .9, 9, 1.75, 44], [2.75, -1.6, 2.5, 1.70, 3.9, 4.2, 2.34, 45], [3.1, -1.6, 3.3, 1.70, 3.9, 4.5, 2.34, 45],
  [3.65, -1.6, 7.3, 1.70, 3.9, 8.8, 2.34, 45], [4.15, -1.65, 8.6, 1.72, 1.5, 11.3, 1.55, 40], [4.7, -1.7, 12.2, 1.72, 3.9, 13.4, 2.34, 45],
  [5.25, -1.6, 16.6, 1.70, 3.9, 18.0, 2.34, 45], [5.85, -1.5, 21.2, 1.70, 3.9, 22.6, 2.34, 45], [6.6, .0, 22.6, 1.78, 1.55, 26, 1.82, 41], [7.35, .15, 22.9, 1.78, 1.55, 26, 1.82, 40],
  [7.95, -.95, 24.6, 1.70, -1.1, 34, 1.75, 42], [8.55, -1.25, 29.2, 1.72, -.55, 39, 1.90, 44], [9.1, -.95, 32.0, 1.70, -.55, 39.4, 2.02, 45], [9.75, -.55, 32.6, 1.66, -.45, 39.4, 1.95, 44],
  [10.4, -.9, 33.5, 1.95, 6, 35.0, 1.25, 44], [11.0, 7.5, 33.6, 1.80, 15, 34.7, 1.25, 44], [11.6, 18.5, 33.5, 1.65, 28, 34.9, 1.30, 43], [12.1, 28.2, 34.45, 1.50, 38, 36.8, 1.35, 42],
  [12.6, 34.6, 33.4, 1.55, 41, 38.4, 1.50, 42], [13.15, 40.2, 34.0, 1.62, 41.0, 39, 1.62, 40], [13.9, 40.7, 34.4, 1.62, 41.0, 39, 1.62, 40],
  [14.5, 38.6, 32.8, 5.6, 40.4, 38.6, 1.5, 43], [15.2, 27, 12, 33, 21, 34.5, 1.5, 46], [16.0, 13, -3, 41, 6.5, 33, 4.5, 46], [17.0, 11.5, -6, 42.5, 6.5, 33, 4.5, 46]];
const PHONE = DESK.map(k => { k = [...k]; k[7] += 15; if (k[0] < 6) k[6] += .38; return k; });
const pset = (u, ...v) => { const k = PHONE.find(k => k[0] === u); v.forEach((x, i) => { if (x !== null) k[i + 1] = x; }); };
pset(6.6, .55, 21.9, 1.75, 1.7, 26, 1.75, 54); pset(7.35, .75, 22.3, 1.75, 1.65, 26, 1.80, 53);
pset(8.55, -1.25, 28.8, 1.72, -.5, 39, 2.1, 60); pset(9.1, -.8, 30.2, 1.70, -.42, 39.4, 2.0, 63); pset(9.75, -.5, 30.5, 1.68, -.40, 39.4, 1.95, 63);
pset(13.15, 40.3, 33.0, 1.62, 41.05, 39, 1.60, 55); pset(13.9, 40.7, 33.5, 1.62, 41.05, 39, 1.60, 55); pset(15.2, 26, 10, 32, 21, 34.5, 1.5, 60); pset(16.0, 22, -34, 58, 20.5, 33, 2, 58); pset(17.0, 21, -37, 60, 20.5, 33, 2, 58);

function curve(K) {
  // cubic through every stop with matched speed, so the camera never jolts
  const n = K.length, D = K.map((k, i) => { const a = K[Math.max(0, i - 1)], b = K[Math.min(n - 1, i + 1)]; return k.map((v, j) => {
    if (!i || i === n - 1) return 0;
    const d0 = (v - a[j]) / (k[0] - a[0]), d1 = (b[j] - v) / (b[0] - k[0]); if (d0 * d1 <= 0) return 0;      // flat at a turning point: no overshoot
    const w0 = 2 * (b[0] - k[0]) + (k[0] - a[0]), w1 = (b[0] - k[0]) + 2 * (k[0] - a[0]); return (w0 + w1) / (w0 / d0 + w1 / d1); }); });
  return u => { u = clamp(u, K[0][0], K[n - 1][0]); let i = 0; while (i < n - 2 && u > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], h = b[0] - a[0], t = (u - a[0]) / h, t2 = t * t, t3 = t2 * t;
    return a.map((v, j) => (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * h * D[i][j] + (3 * t2 - 2 * t3) * b[j] + (t3 - t2) * h * D[i + 1][j]); };
}
// the rider: waits at the kitchen, then weaves past the parked auto to the door
const RIDE = curve([[9.7, 3.6, 35.6], [10.4, 11.5, 34.9], [11.0, 18.5, 34.3], [11.6, 30.5, 34.0], [11.98, 38.5, 36.05], [12.0, 38.5, 36.05]]);
const AUTO = curve([[9.6, 33, 31.95], [12.4, -14, 31.95]]);
export const SWAP = 12.05;

function shadow(w, l) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 4, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.85)'); r.addColorStop(.55, 'rgba(0,0,0,.45)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(l, w), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.x = -Math.PI / 2; m.position.y = .008; return m;
}

export async function makeTown(v, base = './', onBytes = () => {}) {
  const { renderer, pm, pore, an } = v, tl = new THREE.TextureLoader(), got = [0, 0, 0];
  const track = i => n => { got[i] = n; onBytes(got[0] + got[1] + got[2]); };
  const load = (f, i) => bytes(base + f, track(i)).then(b => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer, base));
  const [hall, street, lm, eh, es] = await Promise.all([load('town/hall.txt', 0), load('town/street.txt', 1), fetch(base + 'town/lm.json').then(r => r.json()), bytes(base + 'town/env_hall.txt').then(panorama), bytes(base + 'town/env_street.txt').then(panorama)]);
  const scene = new THREE.Scene(), haze = new THREE.Color(.030, .046, .085); scene.background = haze; scene.fog = new THREE.FogExp2(haze, .0125);
  const envH = pm.fromEquirectangular(eh).texture, envS = pm.fromEquirectangular(es).texture; scene.environment = envS;
  const maps = {}; await Promise.all(Object.keys(lm).map(async k => { const t = await tl.loadAsync(`${base}town/lm/${k}.webp`); t.flipY = false; t.channel = 1; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; maps[k] = t; }));
  const skin = makeSkin(pore, { value: new THREE.Vector3(-.4, .5, .75).normalize() }), G = {}, X = {};
  for (const [file, inside] of [[hall, true], [street, false]]) {
    file.scene.updateMatrixWorld(true); const L = []; file.scene.traverse(o => o.isMesh && L.push(o));
    for (const o of L) {
      let r = o, g = null, x = null; while (r) { if (lm[r.name]) g = r.name; if (r.name.startsWith('X_')) x = r.name; r = r.parent; }
      const m = o.material = o.material.clone();
      for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].anisotropy = Math.min(an, 8);
      if (x) {
        X[x] = o; if (x === 'X_menu') o.position.z += .34; if (x === 'X_bill') { const t = await tl.loadAsync(base + 'town/bill.webp'); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = an; m.map = t; } const s = /^s_(.+)_([\d.]+)$/.exec(m.name);
        if (s) { o.material = new THREE.MeshBasicMaterial({ map: m.map, side: THREE.DoubleSide }); o.material.color.setScalar(+s[2] * .95 + .06); if (s[1] === 'city') o.material.color.set(1.05, .98, .92); }
        else if (/bulb|fest/.test(m.name)) o.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(5.2, 3.0, 1.25), fog: false });
        else if (x === 'X_lens') { m.transparent = true; m.opacity = .07; m.depthWrite = false; m.envMap = envH; m.envMapIntensity = 2; }
        continue;
      }
      if (!g) continue; (G[g] ||= []).push(o);
      m.lightMap = maps[g]; m.lightMapIntensity = lm[g] * Math.PI; m.onBeforeCompile = patch; if (inside) m.envMap = envH; m.envMapIntensity = .8;
      if (m.emissive && m.emissiveIntensity > 0 && m.emissive.r + m.emissive.g > 0) m.emissiveIntensity = Math.min(m.emissiveIntensity, 4);
      if (m.metalness > .8) m.envMapIntensity = inside ? 2.0 : 1.5;
      if (/road|pave/.test(g)) m.envMapIntensity = .30;
      if (g === 'broof') { m.color.multiply(new THREE.Color(.78, .56, .42)); m.envMapIntensity = .15; }
      if (/hfloor/.test(g)) m.envMapIntensity = .75;
      if (/aglass/.test(m.name)) { m.transparent = true; m.opacity = .22; m.depthWrite = false; m.envMapIntensity = 1.6; m.side = THREE.DoubleSide; }
      if (/^(cook|her|dude|ridr|pa|pb)$/.test(g)) { m.side = THREE.DoubleSide; m.envMapIntensity = .7; if (g === 'cook' && /body/.test(m.name)) m.color.setScalar(.62);
        if (/head/.test(m.name) || g === 'her' && /body/.test(m.name)) { m.onBeforeCompile = skin(/head/.test(m.name) ? '13.' : '38.'); m.customProgramCacheKey = () => 'tskin' + m.name; }
        if (/opacity/.test(m.name)) { m.transparent = false; m.alphaTest = .45; m.color.setRGB(.7, .68, .7); } }
      if (/potted|leaf|plant|mari/.test(m.name)) { m.side = THREE.DoubleSide; if (m.map && m.alphaTest === 0 && m.transparent) { m.transparent = false; m.alphaTest = .5; } }
    }
    scene.add(file.scene);
  }
  { // evening sky
    const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;float h(vec3 p){p=fract(p*vec3(443.9,397.3,491.2));p+=dot(p,p.yxz+19.2);return fract((p.x+p.y)*p.z);}
      float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
      void main(){vec3 v=normalize(d);float e=v.y,w=pow(max(0.,dot(normalize(vec3(v.x,0.,v.z)),normalize(vec3(1.,0.,-.25)))),2.);
      vec3 low=mix(vec3(.030,.046,.085),vec3(.42,.17,.10),w*.75),c=mix(low,vec3(.030,.050,.115),smoothstep(-.02,.30,e));c=mix(c,vec3(.010,.018,.050),smoothstep(.25,.95,e));
      vec3 q=v/max(.12,e+.18)*1.6;float k=n(q*1.1)*.6+n(q*2.6)*.28+n(q*6.)*.12;c+=mix(vec3(.05,.05,.075),vec3(.34,.13,.08),w)*smoothstep(.48,.78,k)*smoothstep(-.02,.12,e)*.55;gl_FragColor=vec4(c,1.);}` }));
    sky.renderOrder = -5; sky.position.set(20, 0, -33); scene.add(sky);
  }
  // things that move get their own handle, turning about where they were built
  const rig = (names, x, y) => { const g = new THREE.Group(), p = B(x, y, 0); g.position.copy(p); scene.add(g); for (const n of names) for (const o of G[n] || []) { o.updateWorldMatrix(true, false); const w = o.matrixWorld.clone(); o.removeFromParent(); g.add(o); w.premultiply(new THREE.Matrix4().makeTranslation(-p.x, 0, -p.z)).decompose(o.position, o.quaternion, o.scale); } return g; };
  const ride = rig(['ride', 'ridr'], 3.6, 35.6), auto = rig(['mauto'], 12.6, 31.95); 
  const legs = []; ride.traverse(o => { if (o.isMesh && /vblack/.test(o.material.name)) legs.push(o); }); const stand = new THREE.Group(); stand.position.set(-.30, .27, .10); ride.add(stand);
  for (const o of legs) {   // the side stand was modelled down; lift it off as its own part so it can fold for the ride
    o.updateMatrix(); const g = o.geometry, ix = [...g.index.array], P = g.attributes.position, V = Array.from({ length: P.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(P, i).applyMatrix4(o.matrix)), up = V.map((_, i) => i), f = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, seen = {};
    V.forEach((p, i) => { const k = p.toArray().map(x => Math.round(x * 2e4)).join(); k in seen ? up[f(i)] = f(seen[k]) : seen[k] = i; }); for (let i = 0; i < ix.length; i += 3) { up[f(ix[i])] = f(ix[i + 1]); up[f(ix[i + 1])] = f(ix[i + 2]); }
    const box = {}; V.forEach((p, i) => (box[f(i)] ||= new THREE.Box3()).expandByPoint(p)); const hit = Object.keys(box).filter(k => { const b = box[k]; return b.min.x > -.34 && b.max.x < -.18 && b.max.z > .25 && b.min.z > .05 && b.min.y < .03 && b.max.y < .31; }).map(Number); if (!hit.length) continue;
    const a = [], r = []; for (let i = 0; i < ix.length; i += 3) (hit.includes(f(ix[i])) ? a : r).push(ix[i], ix[i + 1], ix[i + 2]);
    const s = new THREE.Mesh(g.clone(), o.material); s.geometry.setIndex(a); g.setIndex(r); s.applyMatrix4(o.matrix); s.position.sub(stand.position); stand.add(s);
  }
  const down = new THREE.Vector3(.08, -.258, .18).normalize(), tuck = new THREE.Quaternion().setFromUnitVectors(down, new THREE.Vector3(-.985, -.16, .06).normalize()), flat = new THREE.Quaternion();
  ride.add(shadow(1.0, 2.5)); auto.add(shadow(2.0, 3.5));
  const beam = halo(1.5, .45); beam.position.set(.52, 1.03, 0); ride.add(beam); for (const s of [-1, 1]) { const h = halo(1.1, .32); h.position.set(-1.36, .74, s * .27); auto.add(h); }
  for (const s of [-1, 1]) { const h = halo(1.5, .5); h.position.copy(B(41.1 + s * 1.28, 38.6, 2.1)); scene.add(h); }
  // the orb goes with the order through the hall
  const orb = new THREE.Mesh(new THREE.SphereGeometry(.16, 64, 48), orbMaterial()), orbH = halo(1.8, .22); orb.add(orbH); scene.add(orb);
  // dish cards ride the belt; the gate folds away what breaks a rule
  const tex = {}; await Promise.all(['d1', 'd2', 'd3', 'd4', 'haan'].map(async k => { const t = await tl.loadAsync(`${base}town/${k}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = an; tex[k] = t; }));
  const cards = [], back = new THREE.MeshStandardMaterial({ color: 0x6b1420, roughness: .5, envMap: envH }), gold = new THREE.MeshStandardMaterial({ color: 0xd8a24a, metalness: 1, roughness: .3, envMap: envH }), foot = new THREE.BoxGeometry(.10, .03, .30), slab = new THREE.BoxGeometry(.018, .5976, .45), face = new THREE.PlaneGeometry(.44, .5876);
  for (let i = 0; i < 15; i++) {
    const k = ['d1', 'd3', 'd2', 'd4'][i % 4], g = new THREE.Group(), up = new THREE.Group(), f = new THREE.Mesh(face, new THREE.MeshBasicMaterial({ map: tex[k], color: new THREE.Color(.62, .60, .55) })), b = new THREE.Mesh(slab, back), a = new THREE.Mesh(foot, gold);
    f.rotation.y = -Math.PI / 2; f.position.set(-.0105, .315, 0); b.position.y = .315; a.position.y = .015; up.add(f, b); g.add(up, a); const s = shadow(.55, .32); s.position.y = .002; g.add(s); g.rotation.y = -.42; scene.add(g); cards.push({ g, up, bad: k === 'd3' || k === 'd4', i });
  }
  // "Haan!"
  const shape = (() => { const w = .92, h = .43, r = .13, s = new THREE.Shape(); s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - .30, -h / 2); s.lineTo(w / 2 - .14, -h / 2 - .15); s.lineTo(w / 2 - .15, -h / 2); s.absarc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2, 0); s.absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2); s.absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI); s.absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5); return s; })();
  const hg = new THREE.ExtrudeGeometry(shape, { depth: .05, bevelSize: .012, bevelThickness: .012, bevelSegments: 4, curveSegments: 20 }), haan = new THREE.Group();
  const hc = new THREE.Color(0xe9b659).multiplyScalar(.85); haan.add(new THREE.Mesh(hg, [new THREE.MeshBasicMaterial({ color: hc }), new THREE.MeshBasicMaterial({ color: hc.clone().multiply(new THREE.Color(.55, .42, .3)) })]));
  const ht = new THREE.Mesh(new THREE.PlaneGeometry(.80, .3733), new THREE.MeshBasicMaterial({ map: tex.haan, color: new THREE.Color(.85, .85, .85) })); ht.position.z = .0635; haan.add(ht); haan.position.copy(B(.66, 25.3, 2.12)); haan.rotation.y = -.10; scene.add(haan);
  // steam over the tawa
  const steamM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 } }, vertexShader: `attribute float k;uniform float t;varying vec2 u;varying float a;void main(){u=uv;float l=fract(t*.16+k);a=l;vec3 c=(modelMatrix*vec4(0.,0.,0.,1.)).xyz+vec3(sin(l*5.+k*20.)*.09*l+sin(k*31.)*.12,l*1.05,cos(k*17.)*.10);vec4 m=viewMatrix*vec4(c,1.);m.xy+=(uv-.5)*(.16+l*.55);gl_Position=projectionMatrix*m;}`,
    fragmentShader: `varying vec2 u;varying float a;void main(){float r=length(u-.5)*2.;gl_FragColor=vec4(vec3(.85,.78,.68),(1.-smoothstep(.1,1.,r))*.055*smoothstep(0.,.15,a)*(1.-smoothstep(.45,1.,a)));}` });
  { const n = 16, p = new THREE.PlaneGeometry(1, 1), q = new THREE.InstancedBufferGeometry(); q.index = p.index; q.attributes.position = p.attributes.position; q.attributes.uv = p.attributes.uv; q.setAttribute('k', new THREE.InstancedBufferAttribute(new Float32Array(n).map((_, i) => i / n), 1)); q.instanceCount = n; const s = new THREE.Mesh(q, steamM); s.frustumCulled = false; s.position.copy(B(-.95, 39.12, 1.22)); s.renderOrder = 6; scene.add(s); }
  // finale: the Twiggy server over the town, golden routes to every stop
  const hub = B(18.5, 33, 13.5), PINS = { hall: B(0, 14, 5.4), kitchen: B(-.4, 38.4, 4.4), road: B(20, 34, .6), door: B(41.1, 38.2, 3.6) };
  const server = new THREE.Mesh(new THREE.SphereGeometry(2.1, 96, 64), orbMaterial()), sh = halo(26, .30); server.position.copy(hub); server.add(sh); scene.add(server);
  const rings = [2.75, 3.15].map((r, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, .045, 12, 160), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.02, .42), fog: false, transparent: true })); m.rotation.set(1.2 + i * .5, .2 + i * .6, 0); server.add(m); return m; });
  const routeM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: 0 } }, vertexShader: 'varying float x;void main(){x=uv.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float t,k;varying float x;void main(){float p=fract(x*5.-t*.35);float g=.55+1.9*smoothstep(.72,1.,p)*(1.-smoothstep(.98,1.,p));gl_FragColor=vec4(vec3(1.,.62,.24)*g*step(x,k),1.);}' });
  const routes = Object.values(PINS).map(p => { const a = hub.clone(), m = a.clone().lerp(p, .5); m.y = Math.max(a.y, p.y) + a.distanceTo(p) * .16; const c = new THREE.QuadraticBezierCurve3(a, m, p), o = new THREE.Mesh(new THREE.TubeGeometry(c, 90, .10, 10), routeM); scene.add(o); const d = halo(3.2, .55); d.position.copy(p); scene.add(d); return [o, d]; });

  const at = { desk: curve(DESK), phone: curve(PHONE) }, cam = new THREE.PerspectiveCamera(40, 1, .08, 700), pos = new THREE.Vector3(), tgt = new THREE.Vector3(), W = 28;
  return { scene, cam, pins: { server: hub.clone().add(new THREE.Vector3(0, 3.4, 0)), ...PINS },
    // place everything for scroll position u and clock t
    update(u, t, { phone, aspect, w, h, dx = 0, dy = 0, voice = 0 }) {
      const k = at[phone ? 'phone' : 'desk'](u); pos.copy(B(k[1], k[2], k[3])); tgt.copy(B(k[4], k[5], k[6]));
      cam.position.copy(pos); cam.fov = k[7]; cam.aspect = aspect; cam.up.set(0, 1, 0); cam.lookAt(tgt); const s = 1 - ss(14.2, 15.2, u); cam.translateX(dx * .06 * s); cam.translateY(dy * .03 * s);
      const f = 1 - ss(14.6, 15.8, u), y = phone ? .17 * (1 - ss(14.6, 15.8, u) * .2) : 0, x = phone ? 0 : -.15 * f; cam.setViewOffset(w, h, x * w, y * h, w, h);
      cam.updateMatrixWorld();
      const inHall = u < 9.2; for (const n of ['hprop', 'hconv']) for (const o of G[n] || []) o.visible = inHall; if (X.X_bill) X.X_bill.visible = inHall;
      for (const c of cards) { const y0 = .85, L = 22.2, d = ((c.i * L / 15 + t * .42) % L), by = y0 + d, fold = c.bad ? ss(9.2, 10.3, by) : 0; c.g.visible = inHall && fold < .99; c.g.position.copy(B(1.15, by, .85)); const e = Math.min(1, Math.min(d, L - d) / .5); c.g.scale.setScalar(Math.max(.001, e)); c.up.rotation.z = -fold * 1.52; c.g.position.y -= ss(.8, 1, fold) * .09; }
      const hk = ss(6.75, 7.05, u), wob = hk < 1 ? hk * (1 + .35 * Math.sin(hk * Math.PI)) : 1 + Math.sin(t * 2.2) * .008; haan.visible = inHall && hk > .001; haan.scale.setScalar(Math.max(.001, wob * (phone ? .66 : .8))); haan.position.copy(phone ? B(1.62, 25.1, 1.42) : B(.66, 25.3, 2.12));
      { const o = pos.clone().lerp(tgt, .5), a = phone ? .0 : -.0; orb.visible = u < 8.9; const hy = clamp(k[2] + .75, 1.6, 24.4); orb.position.copy(B(1.15 - .1 * Math.sin(t * .5), u > 6.1 ? THREE.MathUtils.lerp(hy, 25.2, ss(6.1, 6.6, u)) : hy, 2.30 + .05 * Math.sin(t * 1.1) + ss(6.1, 6.6, u) * .75)); if (u > 6.1) orb.position.x = THREE.MathUtils.lerp(orb.position.x, 2.75, ss(6.1, 6.6, u)); orb.material.uniforms.t.value = t; orb.scale.setScalar(1 + voice * .16); }
      const r = RIDE(u), r2 = RIDE(u + .02), ang = Math.atan2(r2[2] - r[2], Math.max(.001, r2[1] - r[1])); ride.position.copy(B(r[1], r[2], 0)); const yaw = r2[1] - r[1] > .004 ? ang : 0; ride.rotation.set(-yaw * .22 * 0, yaw, 0, 'YXZ'); ride.rotation.x = -yaw * .5;
      const moving = ss(9.75, 10.1, u) * (1 - ss(11.9, 11.98, u)); ride.position.y = moving * .006 * Math.sin(t * 23); auto.position.copy(B(AUTO(u)[1], 31.95, 0)); auto.position.y = .005 * Math.sin(t * 27);
      stand.quaternion.slerpQuaternions(flat, tuck, ss(9.2, 9.7, u) * (1 - ss(12.05, 12.25, u))); const gone = u > SWAP; for (const o of G.ridr || []) o.visible = !gone; for (const n of ['dude', 'bag']) for (const o of G[n] || []) o.visible = gone; for (const o of ride.children) if (/hshell|visor/.test(o.material?.name)) o.visible = !gone;
      steamM.uniforms.t.value = t; const fk = ss(14.9, 16.1, u); routeM.uniforms.t.value = t; routeM.uniforms.k.value = fk; server.visible = u > 14.3; server.scale.setScalar(Math.max(.001, ss(14.4, 15.2, u) * (1 + voice * .10))); server.material.uniforms.t.value = t; rings[0].rotation.z = t * .25; rings[1].rotation.z = -t * .2; for (const [o, d] of routes) { o.visible = fk > 0; d.visible = fk > .9; }
      scene.fog.density = .0125 - .0070 * ss(14.2, 15.6, u);
    } };
}
