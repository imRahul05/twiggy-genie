import { createEvalUser } from '@/lib/users';
import { clientIp, errorResponse, json, rateLimit, readJson } from '@/lib/http';
export const runtime = 'nodejs';

/** POST /api/eval/token {diet, allergens, city, budget} -> {token}: a fresh user with that profile, usable as the MCP bearer token. */
export async function POST(req: Request) {
  try {
    rateLimit('eval:' + clientIp(req), 120, 60_000);
    const body = await readJson(req);
    const { user, token } = await createEvalUser({ diet: body.diet, allergens: body.allergens ?? [], city: body.city, budget: body.budget ?? 500, address: body.address });
    return json({ token, user_id: user.id, profile: { diet: user.diet, allergens: user.allergens, city: user.city, budget: user.budget, address: user.address }, mcp_url: new URL('/mcp', req.url).toString() }, 201);
  } catch (e) { return errorResponse(e); }
}
