import './landing.css';
import type { Metadata, Viewport } from 'next';

export const metadata: Metadata = {
  title: 'Twiggy Genie',
  description: 'Order food by voice or chat. Genie respects your diet, allergens and budget, and never orders without your yes.',
  manifest: '/manifest.webmanifest',
  icons: '/icon.svg',
};
export const viewport: Viewport = { themeColor: '#0b1412', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

// A root layout of its own, so the landing page and the app never load each other's global styles.
export default function LandingLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
