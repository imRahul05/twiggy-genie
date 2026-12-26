---
title: Tools
section: Reference
order: 1
description: Every MCP tool with its inputs, outputs and whether it changes anything.
---
The server at `{{BASE}}/mcp` has {{TOOL_COUNT}} tools. Each returns typed JSON in `structuredContent`, and the same JSON as text. This page is made from the running server's own definitions.

A refused call returns `isError: true` with a [code](/docs/errors).

{{TOOLS}}
