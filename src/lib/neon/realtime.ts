import { createRealtime, rawSql } from '@neon/realtime/server';

export interface LiveOrderRow {
  id: string;
  user_id: string;
  restaurant_id: string;
  subtotal: number;
  total: number;
  eta_minutes: number;
  placed_at: string;
  cancelled_at: string | null;
}

function databaseNameFromUrl(url?: string): string {
  if (!url) return 'neondb';
  try {
    const parsed = new URL(url);
    return parsed.pathname.replace(/^\//, '') || 'neondb';
  } catch {
    return 'neondb';
  }
}

export function getRealtime() {
  const secret = process.env.NEON_REALTIME_SECRET;
  const url = process.env.NEON_REALTIME_URL;
  if (!secret || !url) throw new Error('NEON_REALTIME_SECRET and NEON_REALTIME_URL must be set');
  return createRealtime({
    secret,
    url,
    db: databaseNameFromUrl(process.env.DATABASE_URL),
  });
}

export function userOrdersLiveQuery(userId: string) {
  return rawSql<LiveOrderRow>(
    'SELECT id, user_id, restaurant_id, subtotal, total, eta_minutes, placed_at, cancelled_at FROM orders WHERE user_id = $1 ORDER BY placed_at DESC LIMIT 20',
    [userId],
  );
}
