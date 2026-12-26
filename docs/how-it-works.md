---
title: How it works
section: Get started
order: 3
description: What happens between "find me a dosa" and a delivered order, in plain words.
---
Your assistant does the talking. Twiggy does the checking. The assistant can only use the tools Twiggy gives it, and Twiggy's rules run on our server, where no assistant can skip them.

```flow
You: Ask in your own words, like "a dosa under ₹300"
Your assistant: Picks a tool, such as search_restaurants, and sends your limits
Twiggy server: Uses your key to find your diet, allergies, address and budget
Safety checks: Leave out closed kitchens and dishes you can't eat
Your assistant: Fills the cart and shows you the bill
You: Say yes
Twiggy server: Checks that the bill is fresh and the cart is the same, then places the order
```

[See it happen in the live demo](/docs/try).

## What is MCP?

MCP is a shared way for AI assistants to use other services. Twiggy publishes a list of tools, each with a name, inputs and outputs. Any assistant that supports MCP can read the list and use them, with no code written for that assistant.

## What is a key?

A key tells Twiggy whose cart to use. That is why your assistant never asks for your address or allergies: they come from your [profile]({{BASE}}/profile). One key reaches one person's data, and you can remove it at any time. We store only a fingerprint of the key, so we can't show it to you again.

## Why can't the assistant order by mistake?

Placing an order needs a confirmation id, and only a bill gives you one. It works once, for 10 minutes, for that exact cart. If the assistant makes one up, reuses one or changes the cart, the order is refused.

The server can't hear you say yes, so it relies on the assistant to ask. That is why each tool tells the assistant to wait for a clear yes, and why larger orders need a second one.

## What is underneath

| Part | What it does |
| --- | --- |
| MCP server, `/mcp` | {{TOOL_COUNT}} tools for assistants |
| REST API, `/api/v1` | The same actions for apps that don't use MCP |
| Genie, `/app` | Our own assistant. It uses the same tools |
| Shared rules | Diet, allergies, delivery distance, budget and confirmation, in one place for all three |
| Database | Carts, bills, orders and profiles |
