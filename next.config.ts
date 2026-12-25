import type { NextConfig } from 'next';

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  turbopack: {
    root: import.meta.dirname,
  },
  serverExternalPackages: ['@electric-sql/pglite', 'pg', 'ws'],
  // Genie reads these files at run time, so they must ship with its routes.
  outputFileTracingIncludes: { '/api/genie/*': ['./skills/**/*.md'] },
  async redirects() {
    // The landing page was briefly served from here.
    return [{ source: '/genie/index.html', destination: '/', permanent: false }];
  },
  async rewrites() {
    return {
      beforeFiles: [
        { source: '/mcp', destination: '/api/mcp' },
      ],
    };
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          // Nobody can put Twiggy in a frame and trick people into tapping "Place order".
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
          { key: 'Permissions-Policy', value: 'geolocation=(self), microphone=(self), camera=(), payment=(), usb=()' },
        ],
      },
    ];
  },
};

export default config;
