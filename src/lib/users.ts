import { getDb } from './db';
import { rid, sha256, hashPassword, verifyPassword } from './ids';
import { CITIES, CITY_CENTRES, cityAt, normaliseCity } from './geo';
import { Diet, normaliseAllergens, normaliseDiet } from './safety';
import { randomBytes } from 'node:crypto';

export interface User {
  id: string; email: string; name: string; address: string; city: string; lat: number; lng: number;
  diet: Diet; allergens: string[]; budget: number; is_eval: boolean;
  /** Signed up with Google, so diet, allergies and address were never asked. */
  needs_setup: boolean;
  /** A demo account starts in a made-up place. The app asks where to deliver before the first order. */
  needs_location: boolean;
}
export class AppError extends Error {
  constructor(public code: string, message: string, public status = 400, public details?: Record<string, unknown>) { super(message); }
}

const toUser = (r: any): User => ({
  id: r.id, email: r.email, name: r.name, address: r.address, city: r.city, lat: Number(r.lat), lng: Number(r.lng),
  diet: r.diet, allergens: Array.isArray(r.allergens) ? r.allergens : JSON.parse(r.allergens ?? '[]'), budget: Number(r.budget), is_eval: !!r.is_eval, needs_setup: !!r.needs_setup, needs_location: !!r.needs_location,
});

export interface ProfileInput { name?: string; address?: string; city?: string; diet?: string; allergens?: unknown; budget?: number; lat?: number | null; lng?: number | null }

export function validateProfile(p: ProfileInput, partial = false) {
  const out: Partial<Omit<User, 'id' | 'email' | 'is_eval' | 'needs_setup' | 'needs_location'>> = {};
  if (p.city !== undefined || !partial) {
    const city = normaliseCity(p.city);
    if (!city) throw new AppError('BAD_CITY', `city must be one of ${Object.keys(CITY_CENTRES).join(', ')}`);
    out.city = city;
  }
  if (p.diet !== undefined || !partial) {
    const diet = normaliseDiet(p.diet ?? 'nonveg');
    if (!diet) throw new AppError('BAD_DIET', 'diet must be veg, jain, eggetarian or nonveg');
    out.diet = diet;
  }
  if (p.allergens !== undefined) {
    if (!Array.isArray(p.allergens)) throw new AppError('BAD_ALLERGENS', 'allergens must be a list');
    // Known names and synonyms are normalised (peanuts -> peanut). Unknown ones are kept as given, so nothing the user lists is dropped.
    const all = (p.allergens as unknown[]).map((a) => normaliseAllergens([a])[0] ?? String(a).trim().toLowerCase().replace(/\s+/g, '_')).filter(Boolean);
    out.allergens = [...new Set(all)].slice(0, 20);
  }
  if (p.budget !== undefined) {
    const b = Math.round(Number(p.budget));
    if (!Number.isFinite(b) || b < 50 || b > 100000) throw new AppError('BAD_BUDGET', 'budget must be between 50 and 100000 rupees');
    out.budget = b;
  }
  const line = (v: unknown, max: number) => String(v).replace(/[\p{Cc}\s]+/gu, ' ').trim().slice(0, max);
  if (p.name !== undefined) out.name = line(p.name, 80);
  if (p.address !== undefined) out.address = line(p.address, 200);
  if (p.lat != null && p.lng != null) {
    const lat = Number(p.lat); const lng = Number(p.lng);
    if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) throw new AppError('BAD_LOCATION', 'that is not a valid map position');
    out.lat = lat; out.lng = lng;
  }
  return out;
}

export async function createUser(email: string, password: string | null, profile: ProfileInput, isEval = false): Promise<User> {
  const db = await getDb();
  const e = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new AppError('BAD_EMAIL', 'enter a valid email');
  if (password !== null && password.length > 200) throw new AppError('LONG_PASSWORD', 'password can have at most 200 characters');
  if (password !== null && password.length < 8) throw new AppError('WEAK_PASSWORD', 'password needs at least 8 characters');
  const p = validateProfile(profile);
  const centre = CITY_CENTRES[p.city!];
  const id = rid('u');
  try {
    const rows = await db.query(
      `insert into users (id,email,password_hash,name,address,city,lat,lng,diet,allergens,budget,is_eval) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning *`,
      [id, e, password ? hashPassword(password) : null, p.name ?? '', p.address || centre.area, p.city, p.lat ?? centre.lat, p.lng ?? centre.lng, p.diet, JSON.stringify(p.allergens ?? []), p.budget ?? 500, isEval],
    );
    return toUser(rows[0]);
  } catch (err: any) {
    if (String(err?.message).includes('unique') || err?.code === '23505') throw new AppError('EMAIL_TAKEN', 'an account with this email already exists', 409);
    throw err;
  }
}

export async function updateProfile(userId: string, profile: ProfileInput): Promise<User> {
  const db = await getDb();
  const p = validateProfile(profile, true);
  const was = await getUser(userId);
  if (!was) throw new AppError('NOT_FOUND', 'no such user', 404);
  if (p.lat !== undefined && p.lng !== undefined) {
    // The position decides the city, so restaurants, fees and times always match where the food is going.
    const city = cityAt({ lat: p.lat, lng: p.lng });
    if (!city) throw new AppError('OUTSIDE_AREA', `Twiggy doesn't deliver at your location yet. Choose an address in ${CITIES.join(', ')}.`);
    p.city = city;
    // Without a new address the old one would name another city.
    if (city !== was.city && profile.address === undefined) p.address = `${city}, current location`;
  } else if ((p.city && p.city !== was.city) || profile.lat === null) {
    // A new city, or the exact position was removed: measure from the middle of the city.
    const c = CITY_CENTRES[p.city ?? was.city]; p.lat = c.lat; p.lng = c.lng;
    if (p.city && p.city !== was.city && profile.address === undefined) p.address = c.area;
  }
  const sets: string[] = []; const vals: unknown[] = [];
  for (const [k, v] of Object.entries(p)) { vals.push(k === 'allergens' ? JSON.stringify(v) : v); sets.push(`${k} = $${vals.length}`); }
  if (sets.length) {
    vals.push(userId);
    await db.tx(async (q) => {
      await q.query(`update users set ${sets.join(', ')}, needs_setup = false${p.city ? ', needs_location = false' : ''} where id = $${vals.length}`, vals);
      // A bill shows one address, fee and time. After a change it no longer holds, so the next yes shows a new bill first.
      await q.query("update confirmations set expires_at = now() - interval '1 second' where user_id = $1 and used_at is null and expires_at > now()", [userId]);
      // Restaurants deliver only in their own city, so the old cart and the dishes in the chat can't be ordered any more.
      if (p.city && p.city !== was.city) {
        await q.query('delete from cart_items where user_id = $1', [userId]);
        await q.query('delete from genie_sessions where user_id = $1', [userId]);
      }
    });
  }
  return (await getUser(userId))!;
}

export async function getUser(id: string): Promise<User | null> {
  const db = await getDb();
  const rows = await db.query('select * from users where id = $1', [id]);
  return rows[0] ? toUser(rows[0]) : null;
}

export async function login(email: string, password: string): Promise<User> {
  const db = await getDb();
  const rows = await db.query('select * from users where email = $1', [email.trim().toLowerCase()]);
  const ok = password.length <= 200 && verifyPassword(password, rows[0]?.password_hash);
  if (!rows[0] || !ok) throw new AppError('BAD_LOGIN', 'wrong email or password', 401);
  return toUser(rows[0]);
}

export async function findOrCreateOAuthUser(email: string, name = ''): Promise<User> {
  const db = await getDb();
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await db.query('select * from users where email = $1', [normalizedEmail]);
  if (existing[0]) {
    const u = existing[0];
    if (u.email_verified) return toUser(u);
    // Password sign-up never checks the email, so whoever made this account may not own it. The person who just proved it does
    // takes over: the old password and every open session and key stop working, and they check the details once.
    await db.tx(async (q) => {
      if (u.password_hash) await q.query('update tokens set revoked_at = now() where user_id = $1 and revoked_at is null', [u.id]);
      await q.query('update users set email_verified = true, needs_setup = needs_setup or password_hash is not null, password_hash = null where id = $1', [u.id]);
    });
    return (await getUser(u.id))!;
  }
  const user = await createUser(normalizedEmail, null, {
    name: name.trim() || normalizedEmail.split('@')[0],
    city: 'Bengaluru',
    diet: 'veg',
    allergens: [],
    budget: 500,
  });
  await db.query('update users set needs_setup = true, email_verified = true where id = $1', [user.id]);
  return { ...user, needs_setup: true };
}

/** Removes the user and everything tied to them: orders, cart, chat, keys and sessions. */
export async function deleteUser(id: string) {
  const db = await getDb();
  await db.query('delete from users where id = $1', [id]);
}

export type TokenKind = 'session' | 'mcp' | 'eval';
export async function issueToken(userId: string, kind: TokenKind, label = '', ttlDays?: number): Promise<string> {
  const db = await getDb();
  const token = `tg_${kind === 'session' ? 's' : 'k'}_${randomBytes(24).toString('base64url')}`;
  await db.query('insert into tokens (id,user_id,token_hash,kind,label,expires_at) values ($1,$2,$3,$4,$5,$6)', [
    rid('tok'), userId, sha256(token), kind, label, ttlDays ? new Date(Date.now() + ttlDays * 864e5).toISOString() : null,
  ]);
  return token;
}

export async function userFromToken(token: string | undefined | null, kinds: TokenKind[]): Promise<User | null> {
  if (!token || token.length < 20 || token.length > 200) return null;
  const db = await getDb();
  const rows = await db.query(
    `select t.id as tid, t.kind, u.* from tokens t join users u on u.id = t.user_id
     where t.token_hash = $1 and t.revoked_at is null and (t.expires_at is null or t.expires_at > now())`, [sha256(token)]);
  const r = rows[0];
  if (!r || !kinds.includes(r.kind)) return null;
  db.query('update tokens set last_used_at = now() where id = $1', [r.tid]).catch(() => {});
  return toUser(r);
}

export async function revokeToken(token: string) {
  const db = await getDb();
  await db.query('update tokens set revoked_at = now() where token_hash = $1', [sha256(token)]);
}

export async function listMcpTokens(userId: string) {
  const db = await getDb();
  return db.query(`select id,label,created_at,last_used_at from tokens where user_id=$1 and kind='mcp' and revoked_at is null order by created_at desc`, [userId]);
}
export async function revokeTokenById(userId: string, id: string) {
  const db = await getDb();
  await db.query('update tokens set revoked_at = now() where id = $1 and user_id = $2', [id, userId]);
}

/** POST /api/eval/token: a fresh user with the given profile and an MCP bearer token. */
export async function createEvalUser(profile: ProfileInput) {
  const user = await createUser(`eval+${randomBytes(6).toString('hex')}@twiggy.test`, null, { name: 'Eval user', ...profile }, true);
  const token = await issueToken(user.id, 'eval', 'eval', 7);
  return { user, token };
}
