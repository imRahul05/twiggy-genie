import { listToolDefinitions } from '@/lib/mcp/server';
import { openApi } from '@/lib/openapi';

export const dynamic = 'force-static';
export async function GET() { return Response.json(openApi(await listToolDefinitions())); }
