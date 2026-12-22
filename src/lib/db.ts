import { attachDatabasePool } from '@vercel/functions';
import { SCHEMA_SQL } from './schema';
import restaurantsJson from '../../data/restaurants.json';
import dishesJson from '../../data/dishes.json';

export type Row = Record<string, any>;
export interface Db {
  query<T extends Row = Row>(sql: string, params?: unknown[]): Promise<T[]>;
  tx<T>(fn: (q: Db) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

type Global = { __twiggyDb?: Promise<Db> };
const g = globalThis as Global;

async function makePg(url: string): Promise<Db> {
  const { Pool } = (await import('pg')).default ?? (await import('pg'));
  const pool = new Pool({ connectionString: url, max: 5, ssl: /sslmode=disable|localhost|127\.0\.0\.1/.test(url) ? undefined : { rejectUnauthorized: false } });
  attachDatabasePool(pool);
  const wrap = (c: { query: (s: string, p?: unknown[]) => Promise<{ rows: any[] }> }): Db => ({
    query: async (s, p) => (await c.query(s, p as unknown[])).rows,
    tx: async () => { throw new Error('nested transactions are not supported'); },
    close: async () => {},
  });
  return {
    query: async (s, p) => (await pool.query(s, p as unknown[])).rows,
    tx: async (fn) => {
      const client = await pool.connect();
      try {
        await client.query('begin');
        const out = await fn(wrap(client));
        await client.query('commit');
        return out;
      } catch (e) {
        await client.query('rollback').catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

async function makePglite(dir: string): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite');
  if (dir !== 'memory') (await import('node:fs')).mkdirSync(dir, { recursive: true });
  const db = dir === 'memory' ? new PGlite() : new PGlite(dir);
  await db.waitReady;
  const wrap = (c: { query: (s: string, p?: unknown[]) => Promise<{ rows: any[] }> }): Db => ({
    query: async (s, p) => (await c.query(s, p as unknown[])).rows,
    tx: async () => { throw new Error('nested transactions are not supported'); },
    close: async () => {},
  });
  // PGlite runs one connection, so queue transactions to keep them isolated.
  let chain: Promise<unknown> = Promise.resolve();
  return {
    query: async (s, p) => (await db.query(s, p as unknown[])).rows as any[],
    tx: (fn) => {
      const run = chain.then(() => db.transaction(async (t) => fn(wrap(t as any))));
      chain = run.catch(() => {});
      return run;
    },
    close: () => db.close(),
  };
}

async function exec(db: Db, sql: string) {
  for (const stmt of sql.split(';').map((s) => s.trim()).filter(Boolean)) await db.query(stmt);
}

export async function seedCatalogue(db: Db) {
  const [{ n }] = await db.query<{ n: number }>('select count(*)::int as n from restaurants');
  if (n > 0) return false;
  const rs = restaurantsJson as any[];
  const ds = dishesJson as any[];
  await db.tx(async (q) => {
    for (let i = 0; i < rs.length; i += 100) {
      const chunk = rs.slice(i, i + 100);
      const vals: unknown[] = [];
      const ph = chunk.map((r, j) => {
        vals.push(r.id, r.name, r.city, r.cuisine, r.description ?? '', r.lat, r.lng, r.rating, r.open_hours, r.is_open, r.price_band);
        const b = j * 11;
        return `(${Array.from({ length: 11 }, (_, k) => `$${b + k + 1}`).join(',')})`;
      });
      await q.query(`insert into restaurants (id,name,city,cuisine,description,lat,lng,rating,open_hours,is_open,price_band) values ${ph.join(',')}`, vals);
    }
    for (let i = 0; i < ds.length; i += 300) {
      const chunk = ds.slice(i, i + 300);
      const vals: unknown[] = [];
      const ph = chunk.map((d, j) => {
        vals.push(d.id, d.restaurant_id, d.name, d.veg_type, d.jain_friendly, d.spice_level, JSON.stringify(d.allergens ?? []), d.price, d.prep_minutes, d.rating);
        const b = j * 10;
        return `(${Array.from({ length: 10 }, (_, k) => `$${b + k + 1}`).join(',')})`;
      });
      await q.query(`insert into dishes (id,restaurant_id,name,veg_type,jain_friendly,spice_level,allergens,price,prep_minutes,rating) values ${ph.join(',')}`, vals);
    }
  });
  return true;
}

async function init(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  const unpooledUrl = process.env.DATABASE_URL_UNPOOLED;
  const db = url
    ? await makePg(url)
    : await makePglite(process.env.PGLITE_DIR || (process.env.VERCEL ? 'memory' : '.data/pglite'));
  // Run DDL over the direct (unpooled) Neon connection when available to avoid PgBouncer session-state issues.
  if (url && unpooledUrl) {
    const directDb = await makePg(unpooledUrl);
    try {
      await exec(directDb, SCHEMA_SQL);
    } finally {
      await directDb.close();
    }
  } else {
    await exec(db, SCHEMA_SQL);
  }
  await seedCatalogue(db);
  return db;
}

export function getDb(): Promise<Db> {
  if (!g.__twiggyDb) g.__twiggyDb = init().catch((e) => { g.__twiggyDb = undefined; throw e; });
  return g.__twiggyDb;
}

/** Tests use a fresh in-memory database. */
export async function resetDbForTests(): Promise<Db> {
  if (g.__twiggyDb) { try { await (await g.__twiggyDb).close(); } catch {} }
  process.env.PGLITE_DIR = 'memory';
  delete process.env.DATABASE_URL;
  g.__twiggyDb = undefined;
  return getDb();
}
