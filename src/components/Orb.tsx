'use client';
import { useEffect, useRef } from 'react';
import { FS, VS } from './orbShader';

/** The Genie voice orb: a WebGL sphere. state 0 idle, 1 listening, 2 thinking, 3 talking. levelRef can feed a live mic level (0..1). */
export default function Orb({ state, levelRef, onClick, label }: { state: number; levelRef?: React.MutableRefObject<number | null>; onClick?: () => void; label?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const st = useRef({ ts: state, s: state, l: 0.2 });
  st.current.ts = state;
  useEffect(() => {
    const c = ref.current!;
    const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const gl = c.getContext('webgl', { premultipliedAlpha: false, alpha: true, antialias: true });
    if (!gl) { c.style.borderRadius = '50%'; c.style.background = 'radial-gradient(circle at 35% 30%,#fff1c9,#ffb48a 25%,#ff6a4d 60%,#3a1208 95%)'; return; }
    const sh = (t: number, s: string) => { const x = gl.createShader(t)!; gl.shaderSource(x, s); gl.compileShader(x); return x; };
    const pr = gl.createProgram()!; gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const l = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    const U = (k: string) => gl.getUniformLocation(pr, k);
    const uR = U('uR'), uT = U('uT'), uL = U('uL'), uS = U('uS');
    [[1, .42, .30], [1, .74, .45], [.73, .91, .41], [.31, .82, .77]].forEach((v, i) => gl.uniform3fv(U('c' + (i + 1)), v));
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const t0 = performance.now(); let raf = 0; let alive = true;
    const fr = (now: number) => {
      if (!alive) return;
      const t = (now - t0) / 1000; const s = st.current; let tg = 0.12;
      const live = levelRef?.current;
      if (s.ts === 1) tg = live != null ? 0.15 + Math.min(1, live * 2.2) : 0.25 + 0.55 * Math.abs(Math.sin(t * 2.1) * Math.sin(t * 5.3 + 1.3));
      if (s.ts === 2) tg = 0.15;
      if (s.ts === 3) tg = 0.3 + 0.6 * Math.abs(Math.sin(t * 7.5) * Math.sin(t * 3.1));
      s.l += (tg - s.l) * 0.15; s.s += (s.ts - s.s) * 0.05;
      const w = c.clientWidth, dp = Math.min(2, devicePixelRatio || 1);
      if (w && c.width !== Math.round(w * dp)) c.width = c.height = Math.round(w * dp);
      gl.viewport(0, 0, c.width, c.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uR, c.width, c.height); gl.uniform1f(uT, RM ? 4 : t); gl.uniform1f(uL, s.l); gl.uniform1f(uS, s.s);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!RM) raf = requestAnimationFrame(fr);
    };
    raf = requestAnimationFrame(fr);
    return () => { alive = false; cancelAnimationFrame(raf); };
  }, [levelRef]);
  return <canvas ref={ref} width={400} height={400} onClick={onClick} aria-label={label ?? "Genie's voice orb"} role={onClick ? 'button' : 'img'} tabIndex={onClick ? 0 : undefined} onKeyDown={(e) => { if (onClick && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onClick(); } }} />;
}
export function orbLevel(st: { current: { l: number } }) { return st.current.l; }
