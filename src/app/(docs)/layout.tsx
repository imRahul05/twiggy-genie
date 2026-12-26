import './docs.css';
import type { Metadata, Viewport } from 'next';
import { SITE } from '@/lib/docs';

export const metadata: Metadata = { metadataBase: new URL(SITE), icons: '/icon.svg' };
export const viewport: Viewport = { themeColor: '#FFFFFF', width: 'device-width', initialScale: 1 };

// A root layout of its own, like the landing page, so the docs never load the app's styles.
export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Instrument+Serif&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
