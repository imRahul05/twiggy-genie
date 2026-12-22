import { createMcpHandler, withMcpAuth } from 'mcp-handler';
import { registerTwiggyTools } from '@/lib/mcp/tools';
import { SERVER_INFO, SERVER_INSTRUCTIONS } from '@/lib/mcp/server';
import { AppError, getUser, userFromToken } from '@/lib/users';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const handler = createMcpHandler(
  (server) => {
    registerTwiggyTools(server, async (ctx) => {
      const userId = ctx?.http?.authInfo?.extra?.userId as string | undefined;
      const user = userId ? await getUser(userId) : null;
      if (!user) throw new AppError('UNAUTHORIZED', 'Missing or invalid bearer token.', 401);
      return user;
    });
  },
  { serverInfo: SERVER_INFO, instructions: SERVER_INSTRUCTIONS } as any,
);

const authed = withMcpAuth(
  handler,
  async (_req, token) => {
    const user = await userFromToken(token, ['mcp', 'eval']);
    if (!user) return undefined;
    return { token: token!, clientId: user.id, scopes: ['orders'], extra: { userId: user.id } };
  },
  { required: true },
);

export { authed as GET, authed as POST, authed as DELETE };
