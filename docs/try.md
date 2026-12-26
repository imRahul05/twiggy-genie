---
title: Try it live
section: Get started
order: 2
description: Order a dosa through the real MCP server, one call at a time. No sign-in and no setup.
---
## What you are seeing

The demo above makes a new test person who is vegetarian, allergic to peanuts, lives in Bengaluru and has a ₹500 budget. Each button makes one real call to `{{BASE}}/mcp`, the same call an assistant would make. Two of the calls are mistakes on purpose, so you can see them refused.

No real food is sent and no money is taken. The sample kitchens are open from 10:00 to 23:00 India time.

## The same calls in a terminal

This works for people and for agents. First make a test key:

```bash
KEY=$(curl -s -X POST {{BASE}}/api/eval/token \
  -H 'content-type: application/json' \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}' \
  | sed -E 's/.*"token":"([^"]+)".*/\1/')
```

Then call any tool. Change `name` and `arguments` for the next step:

```bash
curl -s -X POST {{BASE}}/mcp \
  -H "Authorization: Bearer $KEY" \
  -H 'content-type: application/json' \
  -H 'accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"search_restaurants","arguments":{"query":"dosa","max_price":300}}}'
```

| Step | Tool | Arguments | What happens |
| --- | --- | --- | --- |
| 1 | `search_restaurants` | `{"query":"dosa","max_price":300}` | Safe dishes, with ids |
| 2 | `add_to_cart` | `{"dish_id":"D0010"}` | Refused: this lemon rice contains peanut |
| 3 | `add_to_cart` | `{"dish_id":"<id from step 1>"}` | The dish is in the cart |
| 4 | `place_order` | `{"confirmation_id":"cnf_madeup"}` | Refused: there is no bill with that id |
| 5 | `preview_order` | `{}` | The bill and a real confirmation id |
| 6 | `place_order` | `{"confirmation_id":"<id from step 5>"}` | The order is placed |
| 7 | `track_order` | `{}` | Where the order is now |

Ready to use your own account? [Connect your assistant](/docs/connect).
