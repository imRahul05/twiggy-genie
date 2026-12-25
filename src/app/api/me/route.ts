import { AppError, deleteUser, updateProfile } from '@/lib/users';
import { profileView } from '@/lib/commerce';
import { errorResponse, json, readJson, requireAuth, SESSION_COOKIE } from '@/lib/http';
export const runtime = 'nodejs';
export async function GET(req: Request) {
  try { const u = await requireAuth(req); return json({ user: u, profile: await profileView(u) }); } catch (e) { return errorResponse(e); }
}
export async function PUT(req: Request) {
  try { const u = await requireAuth(req); const b = await readJson(req); return json({ user: await updateProfile(u.id, b) }); } catch (e) { return errorResponse(e); }
}
/** Deletes the account for good. Only from the signed-in browser, never with an assistant's key. */
export async function DELETE(req: Request) {
  try {
    const u = await requireAuth();
    if ((await readJson(req)).confirm !== 'DELETE') throw new AppError('NOT_CONFIRMED', 'Type DELETE to confirm.');
    await deleteUser(u.id);
    return json({ ok: true }, 200, { 'set-cookie': `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0` });
  } catch (e) { return errorResponse(e); }
}
