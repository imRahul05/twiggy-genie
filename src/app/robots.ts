import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/docs';

/** Search engines and AI agents may read everything public. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/app', '/orders', '/profile', '/auth/'] }, sitemap: `${SITE}/sitemap.xml` };
}
