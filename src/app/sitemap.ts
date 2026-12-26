import type { MetadataRoute } from 'next';
import { loadDocs, SITE } from '@/lib/docs';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return [{ url: `${SITE}/` }, ...(await loadDocs()).map((p) => ({ url: SITE + p.href })), { url: `${SITE}/llms.txt` }, { url: `${SITE}/privacy` }];
}
