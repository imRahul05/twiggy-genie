import type { NextConfig } from 'next';

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  turbopack: {
    root: import.meta.dirname,
  },
  serverExternalPackages: ['@electric-sql/pglite', 'pg', 'ws'],
  // A redirect, not a rewrite: the landing page loads its scenes by relative path.
  async redirects() {
    return [{ source: '/', destination: '/genie/index.html', permanent: false }];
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
        ],
      },
    ];
  },
};

export default config;
