import type { NextConfig } from 'next';

const WANTS_MARKDOWN = [{ type: 'header' as const, key: 'accept', value: '.*text/markdown.*' }];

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
        // Every docs page is also plain Markdown: add .md to its address, or ask for it with the Accept header.
        { source: '/docs.md', destination: '/api/docs/introduction' },
        { source: '/docs/:slug([a-z0-9-]+).md', destination: '/api/docs/:slug' },
        { source: '/docs', has: WANTS_MARKDOWN, destination: '/api/docs/introduction' },
        { source: '/docs/:slug([a-z0-9-]+)', has: WANTS_MARKDOWN, destination: '/api/docs/:slug' },
        { source: '/', has: WANTS_MARKDOWN, destination: '/llms.txt' },
      ],
    };
  },
  async headers() {
    return [
      // An agent given only the home page finds the docs from here.
      { source: '/', headers: [{ key: 'Link', value: '</llms.txt>; rel="alternate"; type="text/markdown", </docs>; rel="help"' }] },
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
