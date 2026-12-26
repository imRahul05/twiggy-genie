import { findDoc, loadDocs, pageMarkdown } from '@/lib/docs';

export const dynamic = 'force-static';
export const dynamicParams = false;
export async function generateStaticParams() { return (await loadDocs()).map((p) => ({ slug: p.slug })); }

/** One docs page as Markdown, served at /docs/<page>.md. */
export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const page = findDoc(await loadDocs(), (await ctx.params).slug);
  if (!page) return new Response('No such page. See /llms.txt for the list.\n', { status: 404 });
  return new Response(pageMarkdown(page), { headers: { 'content-type': 'text/markdown; charset=utf-8' } });
}
