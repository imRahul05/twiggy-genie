import { AppError, issueToken, listMcpTokens, revokeTokenById } from '@/lib/users';
import { errorResponse, json, readJson, requireAuth } from '@/lib/http';
export const runtime = 'nodejs';
/** Personal MCP tokens for Claude, ChatGPT, Gemini, Cursor or MCP Inspector. The token is shown once. */
export async function GET(req: Request) {
  try { const u = await requireAuth(); return json({ tokens: await listMcpTokens(u.id) }); } catch (e) { return errorResponse(e); }
}
export async function POST(req: Request) {
  try {
    const u = await requireAuth();
    if ((await listMcpTokens(u.id)).length >= 10) throw new AppError('TOO_MANY_KEYS', 'You can have 10 keys. Remove one you no longer use first.', 409);
    const b = await readJson(req).catch(() => ({}));
    const token = await issueToken(u.id, 'mcp', String(b.label ?? 'assistant').slice(0, 40));
    return json({ token, mcp_url: new URL('/mcp', req.url).toString() }, 201);
  } catch (e) { return errorResponse(e); }
}
export async function DELETE(req: Request) {
  try { const u = await requireAuth(); const id = new URL(req.url).searchParams.get('id') ?? ''; await revokeTokenById(u.id, id); return json({ ok: true }); } catch (e) { return errorResponse(e); }
}
