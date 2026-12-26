---
title: REST API
section: Reference
order: 2
description: The Twiggy service over plain HTTP, with the same rules as the MCP tools.
---
The REST API does what the [MCP tools](/docs/tools) do, with the same checks and the same keys. Use it when your app can't speak MCP. The [OpenAPI file]({{BASE}}/openapi.json) describes every endpoint for code generators and API clients.

Base address: `{{BASE}}/api/v1`

## Send your key

```bash
curl "{{BASE}}/api/v1/restaurants?query=dosa&max_price=300" \
  -H "Authorization: Bearer YOUR_KEY"
```

[Get a key](/docs/connect#get-a-key) first. Without one, every endpoint answers 401.

## Endpoints

| Endpoint | What it does | Same as tool |
| --- | --- | --- |
| `GET /restaurants` | Search restaurants and dishes | `search_restaurants` |
| `GET /restaurants/{id}/menu` | One menu. `include_unsafe=true` also shows dishes you can't order | `get_menu` |
| `GET /cart` | The cart | `view_cart` |
| `POST /cart/items` | Add, change or remove a dish | `add_to_cart` |
| `DELETE /cart` | Empty the cart | |
| `POST /orders/preview` | The bill and a confirmation id | `preview_order` |
| `POST /orders` | Place the order | `place_order` |
| `GET /orders` | Your orders | |
| `GET /orders/{id}` | Track one order | `track_order` |
| `POST /orders/{id}/cancel` | Cancel an order | `cancel_order` |

Search filters go in the query string: `query`, `cuisine`, `veg_only`, `max_price`, `min_rating`, `max_eta_minutes`, `min_spice`, `max_spice`, `limit`, `open_only`.

## A whole order

```bash
export KEY=YOUR_KEY API={{BASE}}/api/v1

# 1. Search, and note a dish id
curl "$API/restaurants?query=dosa&limit=1" -H "Authorization: Bearer $KEY"

# 2. Add it
curl -X POST $API/cart/items -H "Authorization: Bearer $KEY" \
  -H 'content-type: application/json' -d '{"dish_id":"D0018","quantity":1}'

# 3. Get the bill and show it to the person
curl -X POST $API/orders/preview -H "Authorization: Bearer $KEY"

# 4. Only after their yes
curl -X POST $API/orders -H "Authorization: Bearer $KEY" \
  -H 'content-type: application/json' -d '{"confirmation_id":"cnf_..."}'
```

Prices are whole rupees. Times are ISO 8601 in UTC. Answers and errors are JSON, see [Errors](/docs/errors).
