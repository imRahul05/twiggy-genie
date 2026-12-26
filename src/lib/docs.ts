// The docs. One markdown file per page in /docs is the source for the web page, its .md version and llms.txt, so people and agents read the same words.
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { Marked, type Tokens } from 'marked';
import { z } from 'zod';
import { setups } from './connect';
import { CITIES } from './geo';
import { listToolDefinitions } from './mcp/server';

export const SITE = 'https://twiggy-genie-app.vercel.app';
const SECTIONS = ['Get started', 'Guides', 'Reference'] as const;
const HOME = 'introduction';

const frontSchema = z.object({ title: z.string().min(1), section: z.enum(SECTIONS), order: z.coerce.number(), description: z.string().min(1) });
export type DocPage = z.infer<typeof frontSchema> & { slug: string; /** Path on the site. */ href: string; /** Markdown without the front matter, with every value filled in. */ body: string };
export interface Heading { id: string; text: string; depth: number }

const slugOf = (text: string) => text.toLowerCase().replace(/[^a-z0-9_]+/g, '-').replace(/^-|-$/g, '');

/** "string", "integer 0-50", "one of a, b": a JSON schema type in words. */
function typeOf(s: any): string {
  if (s.anyOf) { const parts = s.anyOf.map(typeOf); return parts.join(' or '); }
  if (s.enum) return `one of ${s.enum.join(', ')}`;
  if (s.type === 'array') return `list of ${typeOf(s.items ?? {})}`;
  const [min, max] = [s.minimum ?? s.exclusiveMinimum, s.maximum];
  const safe = (n: number | undefined) => (n !== undefined && Math.abs(n) < 1e9 ? n : undefined);
  if (safe(min) !== undefined && safe(max) !== undefined) return `${s.type} ${min} to ${max}`;
  return s.type ?? 'any';
}

export function toolsMarkdown(tools: any[]) {
  const effect = (a: any) => (a?.readOnlyHint ? 'Only reads.' : a?.destructiveHint ? '**Has a real effect.** Ask the person first.' : 'Changes the cart or makes a bill. Orders nothing.');
  return tools.map((t) => {
    const props = Object.entries<any>(t.inputSchema?.properties ?? {});
    const required = new Set(t.inputSchema?.required ?? []);
    const input = props.length
      ? ['| Input | Type | Notes |', '| --- | --- | --- |', ...props.map(([k, v]) => `| \`${k}\` | ${typeOf(v)} | ${[required.has(k) ? '**Required.**' : '', (v.description ?? '').replace(/\|/g, '\\|')].filter(Boolean).join(' ')} |`)].join('\n')
      : 'Takes no input.';
    const output = Object.keys(t.outputSchema?.properties ?? {}).map((k) => `\`${k}\``).join(', ');
    return `## ${t.name}\n\n${t.description}\n\n${effect(t.annotations)}\n\n${input}\n\n**Returns:** ${output}`;
  }).join('\n\n');
}

let cached: Promise<DocPage[]> | undefined;
export function loadDocs(dir = path.join(process.cwd(), 'docs')): Promise<DocPage[]> {
  const read = async () => {
    const tools = await listToolDefinitions();
    const values: Record<string, string> = { BASE: SITE, CITIES: CITIES.map((c) => `\`${c}\``).join(', '), TOOL_COUNT: String(tools.length), TOOLS: toolsMarkdown(tools), SETUPS: setups(`${SITE}/mcp`).map((s) => `## ${s.app}\n\n${s.where}\n\n\`\`\`${s.lang}\n${s.code}\n\`\`\``).join('\n\n') };
    const files = (await readdir(/* turbopackIgnore: true */ dir)).filter((f) => f.endsWith('.md'));
    const pages = await Promise.all(files.map(async (f): Promise<DocPage> => {
      const file = path.join(/* turbopackIgnore: true */ dir, f);
      const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(await readFile(/* turbopackIgnore: true */ file, 'utf8'));
      if (!m) throw new Error(`docs/${f} needs a --- block with title, section, order and description`);
      const front = frontSchema.parse(Object.fromEntries(m[1].split(/\r?\n/).map((l) => { const i = l.indexOf(':'); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; })));
      const slug = f.slice(0, -3);
      const body = m[2].trim().replace(/\{\{([A-Z_]+)\}\}/g, (all, k) => { if (!(k in values)) throw new Error(`docs/${f}: unknown value ${all}`); return values[k]; });
      return { ...front, slug, href: slug === HOME ? '/docs' : `/docs/${slug}`, body };
    }));
    return pages.sort((a, b) => SECTIONS.indexOf(a.section) - SECTIONS.indexOf(b.section) || a.order - b.order);
  };
  if (process.env.NODE_ENV !== 'production') return read(); // edits show up at once while developing
  return (cached ??= read().catch((e) => { cached = undefined; throw e; }));
}
export const findDoc = (pages: DocPage[], slug = HOME) => pages.find((p) => p.slug === slug);
export const sectionsOf = (pages: DocPage[]) => SECTIONS.map((name) => ({ name, pages: pages.filter((p) => p.section === name) })).filter((s) => s.pages.length);

const mdUrl = (p: DocPage) => `${SITE}/docs/${p.slug}.md`;
/** Links that also work once the text is outside our site. */
const absolute = (md: string) => md.replace(/\]\(\/(?!\/)/g, `](${SITE}/`);
export const pageMarkdown = (p: DocPage) => `# ${p.title}\n\nSource: ${SITE}${p.href}\n\n${p.description}\n\n${absolute(p.body)}\n`;

export function llmsTxt(pages: DocPage[]) {
  return `# Twiggy Genie

> A food ordering service for AI assistants, over MCP and REST. It enforces each person's diet, allergies and budget on the server, and orders only after they say yes to a bill. This is a demo: the restaurants are sample data and no real food is delivered.

- MCP server (Streamable HTTP): ${SITE}/mcp
- REST API: ${SITE}/api/v1
- Both need a key: \`Authorization: Bearer <key>\`. A person makes one in their profile. \`POST ${SITE}/api/eval/token\` creates a test user with a key.
- Show the bill from \`preview_order\` and wait for a clear yes before calling \`place_order\`.

${sectionsOf(pages).map((s) => `## ${s.name}\n\n${s.pages.map((p) => `- [${p.title}](${mdUrl(p)}): ${p.description}`).join('\n')}`).join('\n\n')}

## More

- [Everything in one file](${SITE}/llms-full.txt): All pages above as one Markdown file.
- [OpenAPI](${SITE}/openapi.json): The REST API for code generators and API clients.
- [Genie](${SITE}/app): Twiggy's own assistant, for people who want to type or talk.
`;
}
export const llmsFullTxt = (pages: DocPage[]) => `${llmsTxt(pages)}\n---\n\n${pages.map(pageMarkdown).join('\n---\n\n')}`;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Our own markdown to HTML. Only files from this repository go through here, never anything a user typed. */
export function renderDoc(body: string): { html: string; headings: Heading[] } {
  const headings: Heading[] = [];
  const isCard = (i: Tokens.ListItem) => /^\[[^\]]+\]\([^)]+\): /.test(i.text);
  const local = (href: string) => (href.startsWith(`${SITE}/`) ? href.slice(SITE.length) : href);
  const marked = new Marked({
    renderer: {
      heading({ tokens, depth, text }) {
        const id = slugOf(text.replace(/`/g, ''));
        headings.push({ id, text: text.replace(/`/g, ''), depth });
        return `<h${depth} id="${id}"><a href="#${id}">${this.parser.parseInline(tokens)}</a></h${depth}>\n`;
      },
      code({ text, lang }) {
        // A "flow" block, one "Who: what they do" per line, becomes a row of steps.
        if (lang === 'flow') return `<ol class="flow">${text.split('\n').map((l) => { const i = l.indexOf(': '); return `<li><b>${esc(l.slice(0, i))}</b><span>${esc(l.slice(i + 2))}</span></li>`; }).join('')}</ol>\n`;
        return `<div class="codebox"><div class="codebar"><span>${esc(lang || 'text')}</span><button type="button" data-copy>Copy</button></div><pre tabindex="0"><code>${esc(text)}</code></pre></div>\n`;
      },
      link({ href, tokens }) { return `<a href="${esc(local(href))}">${this.parser.parseInline(tokens)}</a>`; },
      list(token) {
        // A list of "[Title](link): text" becomes cards. In the .md version it stays a plain list.
        if (!token.ordered && token.items.every(isCard)) {
          return `<ul class="cards">${token.items.map((i) => { const m = /^\[([^\]]+)\]\(([^)]+)\): ([\s\S]+)$/.exec(i.text)!; return `<li><a href="${esc(local(m[2]))}"><b>${esc(m[1])}</b><span>${esc(m[3])}</span></a></li>`; }).join('')}</ul>\n`;
        }
        return false;
      },
    },
  });
  const html = (marked.parse(body, { async: false }) as string).replace(/<table>/g, '<div class="tablebox" tabindex="0"><table>').replace(/<\/table>/g, '</table></div>');
  return { html, headings: headings.filter((h) => h.depth <= 3) };
}
