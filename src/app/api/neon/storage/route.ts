import { errorResponse, json, rateLimit, readJson, requireAuth } from '@/lib/http';
import { getUploadsBucket } from '@/lib/neon/storage';
import { AppError } from '@/lib/users';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function scopedKey(userId: string, rawKey: string): string {
  const clean = rawKey.trim();
  // Names only, no path tricks: every part starts with a letter or digit, so ".." can't appear as a part.
  if (clean.length > 200 || !/^[A-Za-z0-9][\w.-]*(\/[A-Za-z0-9][\w.-]*)*$/.test(clean)) throw new AppError('BAD_KEY', 'Use letters, digits, dots, dashes and slashes in the file key.');
  return `users/${userId}/${clean}`;
}

export async function POST(req: Request) {
  try {
    const user = await requireAuth(req);
    rateLimit('upload:' + user.id, 30, 60_000);
    const body = await readJson(req, 1_000_000);
    const key = scopedKey(user.id, String(body?.key ?? ''));
    const content = typeof body?.content === 'string' ? body.content : JSON.stringify(body?.content ?? '');
    // Never a type a browser would run, such as HTML or SVG.
    const contentType = body?.contentType === 'application/json' ? 'application/json' : 'text/plain; charset=utf-8';
    const files = getUploadsBucket();
    await files.upload(key, content, { contentType });
    const presignedUrl = await files.url(key, { expiresIn: 300 });
    return json({ ok: true, bucket: 'uploads', key, presigned_url: presignedUrl }, 201);
  } catch (e) {
    return errorResponse(e);
  }
}

export async function GET(req: Request) {
  try {
    const user = await requireAuth(req);
    const rawKey = new URL(req.url).searchParams.get('key') ?? '';
    const key = scopedKey(user.id, rawKey);
    const files = getUploadsBucket();
    const exists = await files.exists(key);
    if (!exists) return json({ ok: false, exists: false, key }, 404);
    const file = await files.download(key);
    const content = await file.text();
    const presignedUrl = await files.url(key, { expiresIn: 300 });
    return json({ ok: true, exists: true, bucket: 'uploads', key, content, presigned_url: presignedUrl });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireAuth(req);
    const rawKey = new URL(req.url).searchParams.get('key') ?? '';
    const key = scopedKey(user.id, rawKey);
    const files = getUploadsBucket();
    await files.delete(key);
    return json({ ok: true, deleted: key });
  } catch (e) {
    return errorResponse(e);
  }
}
