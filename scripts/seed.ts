import { getDb } from '../src/lib/db';

async function main() {
  const db = await getDb();
  const [{ r }] = await db.query<{ r: number }>('select count(*)::int as r from restaurants');
  const [{ d }] = await db.query<{ d: number }>('select count(*)::int as d from dishes');
  console.log(`Seeded database ready: ${r} restaurants, ${d} dishes.`);
  await db.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
