---
title: Connect your assistant
section: Get started
order: 2
description: Get a key and add the Twiggy MCP server to Claude Code, Claude Desktop, Cursor, VS Code or your own code.
---
You need two things: the server address `{{BASE}}/mcp` and a key.

## Get a key

**For yourself.** [Sign in]({{BASE}}/login), open [Profile]({{BASE}}/profile), then "Use Twiggy in ChatGPT, Claude or another assistant", and choose "Make a personal key". Copy it at once: it is shown only once. You can have 10 keys, and you can remove one at any time.

**For a test.** One request creates a new test user with its own key. No account is needed, and the key works for 7 days.

```bash
curl -X POST {{BASE}}/api/eval/token \
  -H 'content-type: application/json' \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

```json
{
  "token": "tg_k_...",
  "user_id": "u_...",
  "profile": { "diet": "veg", "allergens": ["peanut"], "city": "Bengaluru", "budget": 500, "address": "MG Road, Bengaluru" },
  "mcp_url": "{{BASE}}/mcp"
}
```

| Field | Values |
| --- | --- |
| `diet` | `veg`, `jain`, `eggetarian`, `nonveg` |
| `allergens` | `dairy`, `gluten`, `soy`, `peanut`, `tree_nut`, `egg`, `shellfish` |
| `city` | {{CITIES}} |
| `budget` | Rupees, 50 to 100000. Default 500 |

> A key can place orders in its owner's name. Keep it out of code you share, and remove it when you stop using it.

## Claude Code

```bash
claude mcp add --transport http twiggy {{BASE}}/mcp \
  --header "Authorization: Bearer YOUR_KEY"
```

## Claude Desktop

Add this to `claude_desktop_config.json` (Settings, Developer, Edit config), then restart the app. It needs Node.js.

```json
{
  "mcpServers": {
    "twiggy": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "{{BASE}}/mcp", "--header", "Authorization:${TWIGGY_AUTH}"],
      "env": { "TWIGGY_AUTH": "Bearer YOUR_KEY" }
    }
  }
}
```

## Cursor

Add this to `.cursor/mcp.json` in your project, or `~/.cursor/mcp.json` for all projects.

```json
{
  "mcpServers": {
    "twiggy": {
      "url": "{{BASE}}/mcp",
      "headers": { "Authorization": "Bearer YOUR_KEY" }
    }
  }
}
```

## VS Code

Add this to `.vscode/mcp.json`.

```json
{
  "servers": {
    "twiggy": {
      "type": "http",
      "url": "{{BASE}}/mcp",
      "headers": { "Authorization": "Bearer YOUR_KEY" }
    }
  }
}
```

## MCP Inspector

Run `npx @modelcontextprotocol/inspector`, choose the transport "Streamable HTTP", enter `{{BASE}}/mcp`, and add the header `Authorization: Bearer YOUR_KEY`.

## Your own code

With the official TypeScript SDK (`npm install @modelcontextprotocol/client`):

```ts
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';

const client = new Client({ name: 'my-app', version: '1.0.0' });
await client.connect(new StreamableHTTPClientTransport(new URL('{{BASE}}/mcp'), {
  requestInit: { headers: { Authorization: `Bearer ${process.env.TWIGGY_KEY}` } },
}));

const found = await client.callTool({ name: 'search_restaurants', arguments: { query: 'dosa', max_price: 300 } });
```

## Apps that only sign in with OAuth

Twiggy uses keys and doesn't offer OAuth yet. An app that can't send your own `Authorization` header can't connect to the MCP server. If it can call a REST API with a key, use the [OpenAPI file]({{BASE}}/openapi.json) instead.

## Check that it works

Ask your assistant: "What does Twiggy know about me?" It should call `get_profile` and answer with your diet, allergies, city and budget. Then try "Find me a dosa under 300".
