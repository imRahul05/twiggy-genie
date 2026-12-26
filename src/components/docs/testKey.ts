// One test person per browser tab, shared by the live demo and the "fill in a test key" button.
const STORE = 'twiggy-docs-test-key';
export function savedKey(): string | null { try { return sessionStorage.getItem(STORE); } catch { return null; } }
export async function makeTestKey(city = 'Bengaluru'): Promise<string> {
  const r = await fetch('/api/eval/token', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ diet: 'veg', allergens: ['peanut'], city, budget: 500 }) });
  const j = await r.json();
  if (!r.ok || typeof j.token !== 'string') throw new Error(j.error?.message ?? 'no key');
  if (city === 'Bengaluru') try { sessionStorage.setItem(STORE, j.token); } catch { /* private mode: the key lives until the page closes */ }
  return j.token;
}

export interface ToolAnswer { ok: boolean; data: any }
/** One MCP tool call, as any client sends it. The answer comes back as a server-sent event. */
export async function callTool(key: string, name: string, args: object): Promise<ToolAnswer> {
  const r = await fetch('/mcp', {
    method: 'POST', signal: AbortSignal.timeout(20_000),
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return parseAnswer(await r.text());
}
export function parseAnswer(body: string): ToolAnswer {
  const line = body.split(/\r?\n/).find((l) => l.startsWith('data:'));
  const msg = JSON.parse(line ? line.slice(5) : body);
  if (!msg.result) throw new Error(msg.error?.message ?? 'no result');
  return { ok: !msg.result.isError, data: msg.result.structuredContent ?? JSON.parse(msg.result.content[0].text) };
}
