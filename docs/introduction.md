---
title: Introduction
section: Get started
order: 1
description: Order food from any AI assistant. What Twiggy offers, and where to begin.
---
Twiggy is a food ordering service that AI assistants can use. Your assistant finds dishes, fills a cart, shows you the bill and orders once you say yes. It connects over [MCP](https://modelcontextprotocol.io), the open standard for giving assistants tools.

> Twiggy is a demo built for India AI Open 2026. The restaurants are sample data. No real food is delivered and no money is taken.

## Start here

- [Try it live](/docs/try): Order a dosa through the real server, here in your browser. No setup.
- [How it works](/docs/how-it-works): The whole path in plain words, from question to order.
- [Connect your assistant](/docs/connect): Add Twiggy to Claude Code, Claude Desktop, Cursor or VS Code.
- [Order step by step](/docs/ordering): From search to delivery, and why nothing is ordered without a yes.
- [Tools](/docs/tools): Every MCP tool with its inputs and outputs.
- [REST API](/docs/rest-api): The same service over plain HTTP, with an OpenAPI file.
- [Errors](/docs/errors): What each refusal means and what to do next.
- [For AI agents](/docs/agents): Read these docs as text, get a test key and try an order.

## The two addresses you need

| What | Address |
| --- | --- |
| MCP server (Streamable HTTP) | `{{BASE}}/mcp` |
| REST API | `{{BASE}}/api/v1` |

Both need a key, sent as `Authorization: Bearer <key>`. See [how to get one](/docs/connect#get-a-key).

## What Twiggy checks for you

These rules run on the server, so they hold for every assistant:

- Dishes that break your diet or contain your allergens are hidden in search and refused in the cart.
- An order needs a fresh confirmation id from a bill, for exactly that cart.
- A total above ₹2,000 needs a second yes. So does a total above your budget.
- Each key reaches only its owner's cart, orders and profile.

Don't want to set anything up? [Open Genie]({{BASE}}/app), our own assistant, and type or talk.
