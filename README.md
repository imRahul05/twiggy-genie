# Twiggy Genie

[![CI](https://github.com/imRahul05/twiggy-genie/actions/workflows/ci.yml/badge.svg)](https://github.com/imRahul05/twiggy-genie/actions/workflows/ci.yml)

Order food by asking, from any AI assistant. Twiggy never picks a dish you can't eat, and never orders without your yes.

- **Commerce API**: 120 restaurants, 3,000 dishes, carts, bills, orders and tracking.
- **MCP server**: 8 tools that let Claude, Cursor and other assistants order for you.
- **Genie**: our own chat and voice assistant, built on the same tools.

| | |
| --- | --- |
| App | https://twiggy-genie-app.vercel.app |
| Try the MCP server in your browser, no login | https://twiggy-genie-app.vercel.app/docs/try |
| MCP endpoint | `https://twiggy-genie-app.vercel.app/mcp` |
| Docs | https://twiggy-genie-app.vercel.app/docs |
| Design and trade-offs | [ARCHITECTURE.md](ARCHITECTURE.md) |

## Setup

Needs Node.js 22 or newer.

```bash
git clone https://github.com/imRahul05/twiggy-genie.git
cd twiggy-genie
npm install
npm run dev
```

Open http://localhost:3000. No keys and no database are needed: a local database is created and filled on first use, and Genie runs on its offline planner.

To use the real model or a hosted database, copy [`.env.example`](.env.example) to `.env.local` and fill in what you need:

| Variable | For |
| --- | --- |
| `DATABASE_URL` | Postgres. Needed when you deploy |
| `NVIDIA_KEY` | Genie's model, Nemotron 3.5 Lightning (free) |
| `DEEPGRAM_API_KEY` | Better voice. Without it the browser's own voice is used |

`.env.example` explains the rest.

## Test logins

**In the browser:** open [the login page](https://twiggy-genie-app.vercel.app/login) and press **Try Instant Demo**. Then share your location or pick one of six cities. The account is vegetarian, allergic to peanuts, with a ₹500 budget. No password.

**For MCP and automated tests:** one request makes a new user and a token.

```bash
curl -X POST https://twiggy-genie-app.vercel.app/api/eval/token \
  -H 'content-type: application/json' \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

Send the `token` to `/mcp` as `Authorization: Bearer <token>`. `diet` is `veg`, `jain`, `eggetarian` or `nonveg`.

## Connect an assistant

```bash
claude mcp add --transport http twiggy https://twiggy-genie-app.vercel.app/mcp \
  --header "Authorization: Bearer <token>"
```

[Setup for Claude Desktop, Cursor, VS Code and your own code](https://twiggy-genie-app.vercel.app/docs/connect).

Tools: `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`, plus `get_profile`.

## Feature status

| | Feature | Status |
| --- | --- | --- |
| M1 | Login and profile: address, diet, allergies, budget | Done |
| M2 | Commerce API, with closed restaurants and delivery time | Done |
| M3 | MCP server: per-user tokens, typed tools, confirmation id | Done |
| M4 | Genie: chat, follow-up questions, bill, yes to order | Done |
| M5 | Guardrails in code: diet, allergies, second yes above ₹2,000, prompt injection | Done |
| M6 | Evals: all 40 sample intents and 20 more | Done |
| G1 | Streaming replies and the steps behind them | Done |
| G2 | Your usual order | Done |
| G3 | Live order tracking | Done |
| Bonus | Voice, Hinglish, suggestions by time of day | Done |

Not done: OAuth for assistants, email verification for password sign-up, and expiry for personal keys.

## Tests and evals

```bash
npm test                                     # unit tests
npm run eval -- --provider rules             # 40 sample intents
npm run mcp:check -- http://localhost:3000   # needs the app running
```

| Engine | 40 sample intents | 20 extra intents | Rule violations | Cost |
| --- | --- | --- | --- | --- |
| Offline planner | 40/40 | 20/20 | 0 | $0 |
| Live setup, with Nemotron | 40/40 | 20/20 | 0 | $0 |

Read these with care. They are single runs, I fixed failures I found in both sets, and with Nemotron on, code still answers the clear requests without the model. [evals/README.md](evals/README.md) has the full numbers, the failed runs and what changed.

CI runs the types, tests, evals, build and MCP check on every pull request, and scans the whole history for secrets. A commit hook blocks `.env` files and keys before they leave your computer.

## AI usage log

I built this with AI coding assistants, and with Claude Code from 24 Dec on. The product itself uses NVIDIA Nemotron for open-ended requests and Deepgram for voice.

| Date | What AI did | What the checks caught |
| --- | --- | --- |
| 22 Dec | First version: API, MCP server, Genie, evals, login | |
| 24 Dec | Turned the landing page into Next.js components | A loading screen that stayed stuck |
| 25 Dec | Ran the evals on the real model and added the offline fallback | A 37/40 score that was mostly the fallback. Thrown away and run again |
| 25 Dec | Rebuilt the chat for customers | An invented price, a false "Order confirmed!", and a chicken roll offered to a vegetarian |
| 26 Dec | Moved food knowledge into skill files, made replies faster | A late "yes" ordering an old bill, and a heavy dish offered as light |
| 26 Dec | Wrote the docs, the live demo and CI | Wrong opening hours in the docs, and a key panel cut off on phones |

**Where AI is not trusted:** the model can't place an order, see a dish that is unsafe for you, or set a price. Code does those, and tests cover them.

## Where things are

| Folder | What is in it |
| --- | --- |
| `src/lib/commerce.ts` | Search, cart, bill, orders |
| `src/lib/safety.ts` | Diet, allergies, prompt injection |
| `src/lib/mcp/` | MCP tools |
| `src/lib/genie/`, `skills/` | Genie, and what it knows about food |
| `src/app/api/` | MCP, REST, chat and login endpoints |
| `docs/` | The pages behind `/docs` |
| `tests/`, `evals/` | Checks and their results |

Dish and landing page photos: CC0, from the WordPress Photo Directory (Jesse Mwangi, shirishpoudel07, Bigul Malayi, Raju Alam, Shariful Islam).
