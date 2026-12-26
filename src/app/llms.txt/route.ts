import { llmsTxt, loadDocs } from '@/lib/docs';

export const dynamic = 'force-static';
export async function GET() { return new Response(llmsTxt(await loadDocs()), { headers: { 'content-type': 'text/plain; charset=utf-8' } }); }
