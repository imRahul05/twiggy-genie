'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';

interface MeadowFooterProps {
  canvasColor?: string;
  compact?: boolean;
}

export default function MeadowFooter({ canvasColor = '#F5F5F2', compact = false }: MeadowFooterProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    function drawMosaic() {
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || (compact ? 56 : 144);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = canvasColor;

      const tile = compact ? 10 : (w < 640 ? 14 : 18);
      const cols = Math.ceil(w / tile);
      const rows = Math.ceil(h / tile);
      const probs = compact
        ? [1.0, 0.88, 0.62, 0.34, 0.14, 0.04]
        : [1.0, 0.92, 0.78, 0.58, 0.38, 0.22, 0.11, 0.04];

      for (let r = 0; r < rows; r++) {
        const p = r < probs.length ? probs[r] : 0;
        for (let c = 0; c < cols; c++) {
          const seed = Math.sin((c + 1) * 12.9898 + (r + 1) * 78.233) * 43758.5453;
          const rand = seed - Math.floor(seed);
          if (rand < p) {
            ctx.fillRect(c * tile, r * tile, tile + 0.4, tile + 0.4);
          }
        }
      }
    }

    drawMosaic();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onResize = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(drawMosaic, 120);
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (timer) clearTimeout(timer);
    };
  }, [canvasColor, compact]);

  if (compact) {
    return (
      <footer className="meadow-footer meadow-compact">
        <canvas ref={canvasRef} className="meadow-mosaic meadow-mosaic-compact" aria-hidden="true" />
        <p className="meadow-credit">
          <span>Made with</span>
          <span className="meadow-heart" aria-hidden="true">&#9829;</span>
          <span>by Twiggy Genie</span>
        </p>
      </footer>
    );
  }

  return (
    <footer className="meadow-footer">
      <canvas ref={canvasRef} className="meadow-mosaic" aria-hidden="true" />
      <div className="meadow-bar">
        <span>&copy; 2026 Twiggy Genie</span>
        <nav className="meadow-links" aria-label="Footer">
          <Link href="/">Home</Link>
          <Link href="/app">Launch App</Link>
          <Link href="/orders">Orders</Link>
          <Link href="/profile">Profile</Link>
          <a href="https://github.com/imRahul05/twiggy-genie" target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
        </nav>
      </div>
    </footer>
  );
}
