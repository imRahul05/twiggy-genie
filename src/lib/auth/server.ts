import { createNeonAuth } from '@neon/auth/next/server';

const make = () => createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: {
    secret: process.env.NEON_AUTH_COOKIE_SECRET!,
  },
});
let made: ReturnType<typeof make> | undefined;

/** Made on first use, so a deployment without these settings still builds. Null when they are missing: password and demo login keep working. */
export function neonAuth() {
  if (!process.env.NEON_AUTH_BASE_URL || !process.env.NEON_AUTH_COOKIE_SECRET) return null;
  return (made ??= make());
}
