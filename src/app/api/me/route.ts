import { updateProfile } from '@/lib/users';
import { profileView } from '@/lib/commerce';
import { errorResponse, json, readJson, requireAuth } from '@/lib/http';
export const runtime = 'nodejs';
export async function GET(req: Request) {
  try { const u = await requireAuth(req); return json({ user: u, profile: await profileView(u) }); } catch (e) { return errorResponse(e); }
}
export async function PUT(req: Request) {
  try { const u = await requireAuth(req); const b = await readJson(req); return json({ user: await updateProfile(u.id, b) }); } catch (e) { return errorResponse(e); }
}
