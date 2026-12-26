import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import { findDoc, llmsFullTxt, llmsTxt, loadDocs, pageMarkdown, renderDoc, SITE } from '../src/lib/docs';
import { TOOL_NAMES } from '../src/lib/mcp/tools';
import { listToolDefinitions } from '../src/lib/mcp/server';
import { openApi } from '../src/lib/openapi';
import { setups } from '../src/lib/connect';
import { parseAnswer } from '../src/components/docs/testKey';

describe('docs', () => {
  it('has no broken links, on pages or to headings', async () => {
    const pages = await loadDocs(); const ids = new Map(pages.map((p) => [p.href, new Set(renderDoc(p.body).headings.map((h) => h.id))]));
    for (const p of pages) {
      const { html, headings } = renderDoc(p.body);
      expect(new Set(headings.map((h) => h.id)).size, `${p.slug}: heading ids`).toBe(headings.length);
      expect(html, p.slug).not.toMatch(/\{\{|undefined|\[object/);
      for (const [, href] of html.matchAll(/href="(\/docs[^"]*|#[^"]*)"/g)) {
        const [path, hash] = href.startsWith('#') ? [p.href, href.slice(1)] : href.split('#');
        expect(ids.has(path), `${p.slug} -> ${href}`).toBe(true);
        if (hash) expect(ids.get(path)!.has(hash), `${p.slug} -> ${href}`).toBe(true);
      }
    }
  });
  it('gives agents every page, with links that work outside the site', async () => {
    const pages = await loadDocs(); const index = llmsTxt(pages); const full = llmsFullTxt(pages);
    for (const p of pages) { expect(index).toContain(`${SITE}/docs/${p.slug}.md`); expect(full).toContain(`# ${p.title}\n`); expect(pageMarkdown(p)).not.toMatch(/\]\(\//); }
  });
  it('documents every tool, input and error code there is', async () => {
    const pages = await loadDocs(); const tools = await listToolDefinitions(); const text = findDoc(pages, 'tools')!.body;
    expect(tools.map((t: any) => t.name).sort()).toEqual([...TOOL_NAMES].sort());
    for (const t of tools as any[]) { expect(text).toContain(`## ${t.name}\n`); for (const k of Object.keys(t.inputSchema.properties ?? {})) expect(text, `${t.name}.${k}`).toContain(`| \`${k}\` |`); }
    const errors = findDoc(pages, 'errors')!.body; const source = await readFile('src/lib/commerce.ts', 'utf8');
    for (const [, code] of source.matchAll(/new AppError\('([A-Z_]+)'/g)) expect(errors, code).toContain(`\`${code}\``);
  });
  it('describes the REST API from the same tool definitions', async () => {
    const api: any = openApi(await listToolDefinitions()); const ids = Object.values<any>(api.paths).flatMap((p) => Object.values<any>(p).map((o) => o.operationId));
    expect(new Set(ids).size).toBe(ids.length); expect(ids).toEqual(expect.arrayContaining(TOOL_NAMES.filter((n) => n !== 'get_profile')));
    // Only the filters the REST route really reads.
    const route = await readFile('src/app/api/v1/[...path]/route.ts', 'utf8');
    for (const p of api.paths['/restaurants'].get.parameters) { expect(route, p.name).toContain(`sp.get('${p.name}')`); expect(p.schema).toBeTruthy(); }
  });
  it('gives every app a setup with the key in it, the same in the docs and on the Profile page', async () => {
    const text = findDoc(await loadDocs(), 'connect')!.body;
    for (const s of setups(`${SITE}/mcp`)) expect(text, s.app).toContain(s.code);
    for (const s of setups('https://x.test/mcp', 'tg_k_abc')) {
      expect(s.code, s.app).toContain('Bearer tg_k_abc'); expect(s.code).toContain('https://x.test/mcp'); expect(s.code).not.toContain('YOUR_KEY');
      if (s.lang === 'json') expect(() => JSON.parse(s.code)).not.toThrow();
    }
    // The docs name the Profile section, so the two have to match.
    const label = /"(Use Twiggy in [^"]+)"/.exec(text)![1]; expect(await readFile('src/components/ConnectApps.tsx', 'utf8')).toContain(`<summary>${label}</summary>`);
  });
  it('reads MCP answers for the live demo, good and refused', () => {
    expect(parseAnswer('event: message\ndata: {"result":{"content":[],"structuredContent":{"a":1}}}\n\n')).toEqual({ ok: true, data: { a: 1 } });
    expect(parseAnswer('{"result":{"isError":true,"content":[{"type":"text","text":"{\\"error\\":{\\"code\\":\\"X\\"}}"}]}}')).toEqual({ ok: false, data: { error: { code: 'X' } } });
    expect(() => parseAnswer('{"error":{"message":"bad"}}')).toThrow('bad');
  });
});
