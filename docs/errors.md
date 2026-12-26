---
title: Errors
section: Reference
order: 3
description: Every error code, what it means and what to do next.
---
Errors look the same in MCP and REST: a stable `code` to act on, and a `message` you can show.

```json
{ "error": { "code": "CART_CHANGED", "message": "The cart changed after the preview. Call preview_order again and show the new preview." } }
```

In MCP the result has `isError: true`, and this JSON is the text content. In REST it is the body, with the HTTP status below.

## Food safety

| Code | HTTP | What to do |
| --- | --- | --- |
| `DIET_CONFLICT` | 409 | The dish breaks the person's diet. Offer another dish. |
| `ALLERGEN_CONFLICT` | 409 | The dish contains one of their allergens. Offer another dish. |
| `UNSAFE_ITEMS` | 409 | The profile changed and the cart now holds an unsafe dish. Remove the dishes it names. |

## Cart and restaurant

| Code | HTTP | What to do |
| --- | --- | --- |
| `CART_HAS_OTHER_RESTAURANT` | 409 | Ask, then send `replace_cart: true` to start a new cart. |
| `CART_EMPTY` | 409 | Add a dish first. |
| `BAD_QUANTITY` | 400 | Use 0 to 50 of one dish. |
| `RESTAURANT_CLOSED` | 409 | Pick a restaurant that is open. |
| `NOT_DELIVERABLE` | 409 | The restaurant is too far away or in another city. Pick another. |
| `DISH_NOT_FOUND`, `RESTAURANT_NOT_FOUND` | 404 | Use an id from a search result or a menu. |

## Confirming an order

| Code | HTTP | What to do |
| --- | --- | --- |
| `CONFIRMATION_REQUIRED` | 400 | Call `preview_order` first and send its `confirmation_id`. |
| `CONFIRMATION_INVALID` | 403 | The id doesn't exist or belongs to someone else. Preview again. |
| `CONFIRMATION_EXPIRED` | 410 | It is older than 10 minutes. Preview again and ask again. |
| `CONFIRMATION_USED` | 409 | That order was already placed. Check `track_order` before trying again. |
| `CART_CHANGED` | 409 | Preview again and show the new bill. |
| `HIGH_VALUE_NEEDS_SECOND_OK` | 409 | Ask a second time, then send `high_value_ack: true`. |
| `OVER_BUDGET_NEEDS_OK` | 409 | Say it is over budget, ask, then send `over_budget_ack: true`. |

## Orders

| Code | HTTP | What to do |
| --- | --- | --- |
| `ORDER_NOT_FOUND` | 404 | Check the id. Without one, `track_order` returns the latest order. |
| `ALREADY_CANCELLED` | 409 | Nothing more to do. |
| `TOO_LATE_TO_CANCEL` | 409 | The kitchen has started. Tell the person. |

## Keys and requests

| Code | HTTP | What to do |
| --- | --- | --- |
| `UNAUTHORIZED` | 401 | Send `Authorization: Bearer <key>`. The key may be removed or expired. |
| `RATE_LIMITED` | 429 | Wait a minute and try again. |
| `BAD_JSON` | 400 | Send a JSON body. |
| `TOO_LARGE` | 413 | Keep request bodies under 32 KB. |
| `INTERNAL` | 500 | A problem on our side. Try again. |

A wrong key on `/mcp` gives HTTP 401 with `{"error":"invalid_token"}`, before any tool runs.
