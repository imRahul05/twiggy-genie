# Architecture

```mermaid
flowchart TD
  A["Claude, Cursor, MCP Inspector, automated tests"] -->|"Streamable HTTP + bearer token"| MCP["/mcp<br/>MCP server"]
  B["Browser"] -->|"/app, chat stream"| G["Genie<br/>rules planner + Nemotron"]
  B -->|"/api/v1"| REST["REST API"]
  G -->|"in-process MCP client"| T["MCP tools<br/>Zod schemas"]
  MCP --> T
  T --> C["commerce.ts<br/>search, cart, bill, order"]
  REST --> C
  C --> S["safety.ts<br/>diet, allergens, injection"]
  C --> D["geo.ts<br/>distance, delivery time"]
  C --> DB[("Postgres on Neon<br/>PGlite locally")]
```

One Next.js app on Vercel. Genie, REST and outside assistants all go through the same commerce and safety code, so a rule is written once and holds everywhere.

## Data model

```mermaid
erDiagram
  users ||--o{ tokens : "signs in with"
  users ||--o| carts : has
  carts ||--o{ cart_items : holds
  users ||--o{ confirmations : "is shown"
  confirmations ||--o| orders : "becomes, once"
  restaurants ||--o{ dishes : sells
  dishes ||--o{ cart_items : "is in"
```

| Table | Worth knowing |
| --- | --- |
| `users` | Address, city, diet, allergies, budget. Passwords hashed with scrypt |
| `tokens` | Only a SHA-256 hash is stored. Kinds: `session`, `mcp`, `eval` |
| `restaurants`, `dishes` | The given dataset, with its ids unchanged |
| `carts`, `cart_items` | One cart per user, from one restaurant |
| `confirmations` | One bill: user, hash of the cart, total, expiry, used or not |
| `orders` | A copy of the dishes, prices and address at that moment |
| `genie_sessions` | Chat history, the bill waiting for a yes, allergies said in the chat |

## How an order is placed

1. `preview_order` prices the cart and saves a confirmation: this user, this exact cart, 10 minutes, one use.
2. The user says yes.
3. `place_order` locks that confirmation in a transaction, checks it all again, marks it used and creates the order.

A missing, made-up, expired, used or other user's id is refused, and so is a cart that changed. Above ₹2,000 it also needs `high_value_ack`, and above the user's budget `over_budget_ack`. Changing the profile expires open bills.

Order status is worked out from the time the order was placed, so there is no background job to run or lose.

## Rules in code

- **Diet and allergies** are checked in search, menu, cart, bill and order.
- **Closed or far restaurants** can't take orders.
- **Prompt injection:** restaurant text is data. Sentences that give instructions are removed before any assistant sees them, and no tool can change the delivery address.
- **Isolation:** every tool takes the user from the token and from nothing else.

## Genie

Each message goes through these steps, and stops at the first that can answer:

1. **A yes or no to a bill:** handled by code. The model has no `place_order` tool.
2. **A clear request** ("make it two", "track it", an exact dish): handled by code, in milliseconds.
3. **An open wish** ("something sweet", "stomach not good"): the model reads the guides in `skills/` and the safe part of the menu, then suggests dishes or asks one question.
4. **The model is slow, silent or limited:** the offline planner finishes the turn.

Code checks every dish, price and claim in the model's answer before it is shown. Dish cards are built from tool results, never by the model.

**Voice:** the browser sends sound to our server, which passes it to Deepgram, so the key stays on the server. If that fails, the browser's own speech is used.

## Trade-offs

| Choice | Instead of | Why | What it costs |
| --- | --- | --- | --- |
| Rules inside the tools | Rules in Genie's prompt | Any assistant can call `/mcp` directly, and a prompt can be talked out of a rule | More code and tests |
| Confirmation stored in the database | Trusting the assistant to ask | An order needs a real, recent bill | The server still can't hear the yes. It relies on the assistant to ask |
| Code answers clear requests | The model answers everything | Faster, free and predictable | New phrasings need work in code or fall to the model |
| Free, small model with a fallback | A larger paid model | No cost, quick replies | Weaker judgment, and a limit of about 40 calls a minute shared by all users |
| One Next.js app | Separate services | One deploy, shared rules | Parts can't scale on their own |
| Personal tokens | OAuth | Simple, works with the test contract, can be removed | Users copy a key by hand, and OAuth-only apps can't connect |
| Status worked out from time | A job queue | Nothing to run on a serverless host | It is a simulation |
| Postgres in the app (PGlite) for local use | Docker | `npm run dev` just works | Tests run on PGlite, not on Neon itself |

**Not done:** OAuth, email verification for password sign-up, expiry for personal keys, and a full script content policy.

## Two things that went wrong

- **"10 paneer biryanis for the office" in Pune.** Nobody there sells biryani, and Genie gave up. Now it says so, offers popular safe dishes for ten, and asks twice above ₹2,000.
- **"Egg fried rice" with an egg allergy.** It slipped past the refusal because no restaurant nearby sold it. Now a dish that is itself the allergen is refused, on the menu or not.

[evals/README.md](evals/README.md) has the rest, with the scores before and after.
