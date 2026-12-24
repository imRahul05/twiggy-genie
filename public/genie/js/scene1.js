import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// AgX with a little more contrast and colour, close to the look the light was baked for
const TM = THREE.ShaderChunk;
TM.tonemapping_pars_fragment = TM.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',
`vec3 CustomToneMapping( vec3 color ) {
  color = AgXToneMapping( color );
  vec3 c = pow( max( color, 0. ), vec3( 1. / 2.2 ) );
  c = mix( c, c * c * ( 3. - 2. * c ), .42 );
  float l = dot( c, vec3( .2126, .7152, .0722 ) );
  c = max( mix( vec3( l ), c, 1.06 ), 0. );
  return pow( c, vec3( 2.2 ) );
}`);

const ORB = new THREE.Vector3(-.16, 1.74, -.42);
export const SHOTS = {
  desktop: { pos: [-.46, 1.42, 3.20], to: [-.06, 1.10, -1.0], fov: 39.5 },
  phone: { pos: [-.10, 1.38, 3.0], to: [.17, .70, -1.0], fov: 47 },
  // where the scroll glides to: close enough to see her speak into the phone
  desktopNear: { pos: [-.74, 1.36, .92], to: [-.06, 1.20, -.70], fov: 38 },
  phoneNear: { pos: [-.34, 1.40, 1.02], to: [.16, 1.02, -.66], fov: 47 },
};

export const patch = s => {
  // baked light already holds the diffuse bounce; use it to quiet reflections in shadow too
  s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', TM.lights_fragment_maps.replace('irradiance += getIBLIrradiance( geometryNormal );', '#ifndef USE_LIGHTMAP\nirradiance += getIBLIrradiance( geometryNormal );\n#endif') + `
  #ifdef USE_LIGHTMAP
    radiance *= mix( .22, 1., max( smoothstep( .0, .55, dot( lightMapIrradiance, vec3( .33 ) ) ), smoothstep( .4, .9, metalnessFactor ) ) );
  #endif`);
};
// skin: pores and fine lines, uneven tone, oil on the high points, and a warm edge where light bleeds through
export const makeSkin = (pore, key) => tile => s => {
  patch(s); s.uniforms.pore = { value: pore }; s.uniforms.keyDir = key;
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D pore; uniform vec3 keyDir; float skinK; vec3 poreT; float bump;')
    .replace('#include <map_fragment>', `#include <map_fragment>
      skinK = smoothstep( 1.42, 1.72, diffuseColor.r / max( diffuseColor.g, .02 ) ) * smoothstep( .05, .16, diffuseColor.r );
      poreT = texture2D( pore, vMapUv * ${tile} ).rgb - .5;
      float blotch = texture2D( pore, vMapUv * ${tile} * .11 + .3 ).b - .5;
      diffuseColor.rgb *= 1. + skinK * ( poreT.b * vec3( .34, .50, .52 ) + blotch * vec3( .10, .42, .40 ) );`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix( roughnessFactor, clamp( roughnessFactor - .10 - poreT.b * .55, .30, .85 ), skinK );`)
    .replace('#include <normal_fragment_maps>', TM.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale; vec3 soft = normalize( tbn * mapN ); mapN.xy += poreT.xy * 1.25 * skinK;') + `
      vec3 kd = normalize( ( viewMatrix * vec4( keyDir, 0. ) ).xyz );
      bump = mix( 1., clamp( ( dot( normal, kd ) + .7 ) / ( dot( soft, kd ) + .7 ), .6, 1.5 ), skinK );`)
    .replace('irradiance += lightMapIrradiance;', `irradiance += lightMapIrradiance * bump;
      float rimK = pow( 1. - saturate( dot( normal, normalize( vViewPosition ) ) ), 3. ) * skinK;
      irradiance += lightMapIrradiance * rimK * vec3( .55, .16, .09 );`);
};

export function orbMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 } },
    vertexShader: `varying vec3 vP,vN,vV;void main(){vP=position;vec4 w=modelMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*normal);vV=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform float t;varying vec3 vP,vN,vV;
    float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
    float f(vec3 p){return n(p)*.55+n(p*2.1+3.)*.28+n(p*4.3+7.)*.17;}
    void main(){vec3 N=normalize(vN),V=normalize(vV);float nv=clamp(dot(N,V),0.,1.);
      vec3 rd=refract(-V,N,.72);vec3 p=N;float d=0.;vec3 c=vec3(0.);float st=2.*nv/14.;
      for(int i=0;i<14;i++){p+=rd*st;vec3 q=p*1.55+vec3(0.,t*.10,t*.06);float w=f(q+1.7*f(q+t*.05));
        float s=smoothstep(.50,.70,w)*smoothstep(1.02,.35,length(p));float core=exp(-dot(p,p)*5.);
        c+=(mix(vec3(.95,.20,.03),vec3(1.,.62,.20),smoothstep(.5,.74,w))*s*2.6+vec3(1.,.58,.18)*core*.55)*st*(1.-d);d=min(1.,d+s*st*.9);}
      float fr=pow(1.-nv,3.2);c+=vec3(1.,.66,.34)*fr*1.3+vec3(.30,.09,.02)*.35;
      vec3 L=normalize(vec3(-.5,.75,.55));c+=vec3(1.,.95,.88)*pow(max(dot(reflect(-L,N),V),0.),90.)*2.2;
      gl_FragColor=vec4(c*.95,1.);}`,
  });
}
export function halo(size = 1.7, k = .20) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {},
    vertexShader: `varying vec2 u;void main(){u=uv*2.-1.;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);c.xy+=position.xy;gl_Position=projectionMatrix*c;}`,
    fragmentShader: `varying vec2 u;void main(){float r=length(u);float g=exp(-r*r*9.)*${k.toFixed(2)}*(1.-smoothstep(.8,1.,r));gl_FragColor=vec4(vec3(1.,.56,.22)*g,1.);}` });
  return new THREE.Mesh(new THREE.PlaneGeometry(size, size), m);
}

// the model and the reflections travel as base64 text, so every visitor's browser is allowed to load them
export async function bytes(url, on = () => {}) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  const rd = r.body.getReader(), td = new TextDecoder(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; on(n); parts.push(td.decode(value, { stream: true })); }
  const s = atob(parts.join('')), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b;
}

export function panorama(b) {
  // Blender's panorama, turned to three's axes
  const d = new HDRLoader().parse(b.buffer), w = d.width, h = d.height, o = d.data, data = o.slice(), c = o.length / (w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = (y * w + (x + w / 4) % w) * c, e = (y * w + x) * c; for (let k = 0; k < c; k++) data[e + k] = o[s + k]; }
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, d.type); t.colorSpace = THREE.LinearSRGBColorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.flipY = true; t.needsUpdate = true; return t;
}

export async function make(canvas, base = './', onBytes = () => {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(.006, .010, .009);
  const camera = new THREE.PerspectiveCamera(37, 1, .1, 60);
  const [gltf, lm, hdr] = await Promise.all([bytes(base + 'room.txt', onBytes).then(b => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer, base)), fetch(base + 'lm.json').then(r => r.json()), bytes(base + 'env.txt').then(panorama)]);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(hdr).texture;
  const tl = new THREE.TextureLoader(), an = renderer.capabilities.getMaxAnisotropy(), maps = {};
  await Promise.all(Object.keys(lm).map(async k => { const t = await tl.loadAsync(`${base}lm/${k}.webp`); t.flipY = false; t.channel = 1; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; maps[k] = t; }));
  const pore = await tl.loadAsync(base + 'skin.png'); pore.wrapS = pore.wrapT = THREE.RepeatWrapping; pore.anisotropy = an;
  const key = { value: new THREE.Vector3(-.75, .45, .55).normalize() };
  const skin = makeSkin(pore, key);
  gltf.scene.updateMatrixWorld(true);
  const all = []; gltf.scene.traverse(o => o.isMesh && all.push(o));
  for (const o of all) {
    let r = o, g = null; while (r && !g) { const k = r.name.split('_')[0].replace(/\d+$/, ''); if (lm[r.name]) g = r.name; else if (lm[k]) g = k; r = r.parent; }
    const X = o.name.startsWith('X') || o.parent.name.startsWith('X');
    const nm = (o.name + o.parent.name);
    if (nm.includes('X_orb')) { o.visible = false; continue; }
    const m = o.material = o.material.clone();
    for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) { m[k].anisotropy = an; }
    if (g && maps[g]) { m.lightMap = maps[g]; m.lightMapIntensity = lm[g] * Math.PI; m.onBeforeCompile = patch; m.envMapIntensity = 1; }
    if (g === 'person') {
      m.envMapIntensity = .75; m.side = THREE.DoubleSide;
      if (!/opacity/.test(m.name)) { m.onBeforeCompile = skin(/head/.test(m.name) ? '13.' : '38.'); m.customProgramCacheKey = () => 'skin' + m.name; m.envMapIntensity = 1.15; }
      if (/opacity/.test(m.name)) { m.transparent = true; m.side = THREE.DoubleSide; m.depthWrite = false; m.alphaTest = 0; m.roughness = .38; m.envMapIntensity = 1.5; m.color.setRGB(.62, .60, .62); const s = o.clone(); s.material = m.clone(); s.material.onBeforeCompile = patch; s.material.transparent = false; s.material.depthWrite = true; s.material.alphaTest = .55; o.parent.add(s); o.renderOrder = 2; }
    }
    if (g === 'rug' || g === 'fringe') { m.sheen = 0; m.envMapIntensity = .12; }
    if (g === 'floor') { m.envMapIntensity = .22; m.color.setRGB(.66, .47, .345); }
    if (g === 'ctop') { m.envMapIntensity = .4; m.color.setRGB(1, .88, .78); }
    if (g === 'cush') { m.sheen = 0; m.envMapIntensity = .4; }
    if (g === 'sofa' && m.sheen) { m.sheen = .12; m.envMapIntensity = .5; m.color.multiplyScalar(.8); }
    if (g === 'leaves') { m.side = THREE.DoubleSide; m.transparent = false; m.alphaTest = .5; if (m.transmission) m.transmission = 0; }
    if (m.transmission) { m.transmission = 0; m.transparent = true; m.color.set(0x9fb0a8); m.opacity = .3; m.roughness = .06; m.envMapIntensity = 2.6; m.side = THREE.FrontSide; m.depthWrite = false; }
    if (nm.includes('X_screen')) { m.emissiveIntensity = 1.6; }
    if (m.name === 'shade') { m.transparent = false; m.alphaTest = 0; m.side = THREE.DoubleSide; m.emissive = new THREE.Color(1, .62, .32); m.emissiveMap = m.map; m.emissiveIntensity = 1.9; }
  }
  scene.add(gltf.scene);
  { // stand the flowers in their own glass
    const f = all.find(o => o.name === 'flowers'), g = all.find(o => /GlassTransmission/.test(o.name + o.parent.name));
    if (f && g) { const p = f.geometry.attributes.position, b = new THREE.Box3().setFromObject(f), v = new THREE.Vector3(), c = new THREE.Vector3(); let n = 0;
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(f.matrixWorld); if (v.y < b.min.y + .04) { c.add(v); n++; } }
      c.divideScalar(n); const k = new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3()); g.position.x += c.x - k.x; g.position.z += c.z - k.z; }
  }
  const orb = new THREE.Mesh(new THREE.SphereGeometry(.15, 96, 64), orbMaterial()); orb.position.copy(ORB); scene.add(orb);
  const hl = halo(); hl.position.copy(ORB); hl.renderOrder = 5; scene.add(hl);
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const comp = new EffectComposer(renderer, rt); const rp = new RenderPass(scene, camera); comp.addPass(rp);
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .22, .55, 1.0); comp.addPass(bloom); comp.addPass(new OutputPass());
  return { renderer, scene, camera, orb, all, comp, rp, pm, bloom, pore, an,
    size(w, h, dpr) { renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); },
    shot(s) { camera.position.set(...s.pos); camera.fov = s.fov; camera.lookAt(...s.to); camera.updateProjectionMatrix(); },
    glide(a, b, k, dx = 0, dy = 0) {
      const m = (u, v) => u.map((x, i) => x + (v[i] - x) * k), p = m(a.pos, b.pos), t = m(a.to, b.to);
      camera.position.set(p[0] + dx * .05, p[1] + dy * .025, p[2]); camera.fov = a.fov + (b.fov - a.fov) * k; camera.lookAt(...t); camera.updateProjectionMatrix();
    },
    draw(t = 6) { orb.material.uniforms.t.value = t; comp.render(); } };
}
