# Twiggy Genie

Order food from any AI assistant, over MCP. Three pieces in one Next.js app:

1. **Twiggy Commerce API**: users and profiles, restaurants and menus seeded from the Twiggy dataset (120 restaurants, 3,000 dishes), carts, priced previews, orders and an order-status simulator. REST under `/api/v1`.
2. **Twiggy MCP server**: remote Streamable HTTP at **`/mcp`**, per-user bearer tokens, 8 typed tools plus `get_profile`. Guardrails live in the tools, so they hold for Claude, ChatGPT, Gemini, Cursor and the hidden tests alike.
3. **Genie**: Twiggy's own web agent on the same MCP tools. It is made for people who are hungry, not for developers: a phone-first chat with dish cards, a bill, a live cart and live tracking over SSE, and a hands-free voice mode with a 3D orb (English, Hindi and Hinglish).

**Live:** https://twiggy-genie-app.vercel.app. Landing page at `/`, Genie at `/app`, docs at `/docs` (for agents: `/llms.txt`), MCP at `https://twiggy-genie-app.vercel.app/mcp`.

## Watch the explainer (2 minutes)

[![Watch the Twiggy Genie explainer video](https://img.shields.io/badge/%E2%96%B6_Watch-Twiggy_Genie_explainer_(2_min)-ff7a1a?style=for-the-badge)](https://muse.ai/files/570727896133160/2716144185524306/k5vox3g4czuj0z9lov2m0md0/twiggy-genie-explainer.mp4)

A 119-second voiceover walkthrough for reviewers: the problem, the MCP tools, guardrails in code, the `confirmation_id` flow, the dataset (120 restaurants, 3,000 dishes), evals (40/40 + 20/20), and Genie's voice/Hinglish demo flow. Live app: https://twiggy-genie-app.vercel.app


## Run it

```bash
npm install
npm run dev            # http://localhost:3000, no setup: embedded Postgres (PGlite) is created and seeded in .data/
```

Optional `.env.local` (see `.env.example`):

| Variable | What it does |
| --- | --- |
| `DATABASE_URL` | Postgres (Neon free tier) for deployment. Empty = embedded PGlite. |
| `NVIDIA_KEY`, `LLM_MODEL` | Genie uses NVIDIA NIM (default `nvidia/nemotron-3.5-lightning-30b-a3b`). The live site runs this. |
| `LLM_BASE_URL`, `LLM_API_KEY` | Any other OpenAI-compatible endpoint, such as Groq or OpenRouter. |
| `GEMINI_API_KEY`, `GENIE_MODEL` | Gemini instead (default `gemini-3.5-flash-lite`). |
| `GENIE_PROVIDER` | Force `nemotron`, `gemini` or `rules`. |
| `LLM_TURN_MS` | How long the model gets per turn before the offline planner takes over (default 6000). |
| `SIM_SPEED` | Simulated minutes per real minute for the order lifecycle (default 30). |
| `ENFORCE_HOURS` | `1` also enforces `open_hours` (IST). Default: `is_open` decides. |

With no model key Genie runs its **offline planner**: deterministic, free and fast, using the same tools and code guards. It also finishes the turn when the model is rate limited, times out or stops without an answer. `POST /api/genie/chat` accepts `"provider": "rules"` to force it.

### Skills: how Genie understands and asks

Genie's judgment lives in short markdown files, not in code: `skills/<name>/SKILL.md`. The model reads them before every reply, together with the live menu for this user. **To teach Genie something new, add or edit a file.** No code change.

- `understand-the-craving`: what "sweet", "something with chai" or "not feeling well" could mean, and when it is clear enough to act.
- `ask-a-follow-up`: one short question with 2 to 4 truly different choices. The model writes the question and the choices with the `ask_user` tool. "Sweet" might get chilled and creamy, soft and syrupy, dry and crunchy.
- `make-it-personal`: past orders and time of day.
- `know-the-dishes`: one line on what each dish is really like, and which dishes are heavy. Code never offers those as light food: the model once suggested Chole Bhature for "something light", because nothing it was given said the dish is heavy. The cards show this line, so the model can't call a custard "dry". New dishes work without a line; the model describes them.
- `be-honest-about-the-menu`: say when nobody sells it or it isn't safe, then offer the closest.

What stays in code, because a prompt can be talked out of a rule:

- The model only sees dishes that are safe, open and nearby. Choices with any other dish are dropped, and prices and times on the cards come from the database.
- A short answer ("dry", "the cold one") that fits exactly one choice picks that dish at once, without the model.
- If the request already settles it (a budget, a time, a meal, an allergy, one exact dish) and the model still asks, its best choice goes on the bill and the others stay one tap away.
- Only a yes to a bill places an order.

### Location, profile and settings

- **Location is asked for only when tapped.** "Use my current location" on the profile page picks the city and gives exact fees and times. It is sent to Twiggy only on save, never to a map service, and can be removed. If it is blocked or outside the six cities, Genie says so and a typed address still works.
- **Google sign-ups are asked for diet, allergies and address first.** Google doesn't provide them, and Genie must not assume "no allergies".
- **A bill holds only for the details it was made with.** Changing address, diet, allergies or budget expires it, so the next yes shows a new bill instead of ordering.
- **Voice language, spoken answers and permission status** are kept per device.

### Fast, and drawn with OpenUI

- **Code answers what code can.** "Make it two", "something cheaper", tapping a dish, the bill, tracking, cancelling and refusing an unsafe dish never call the model.
- **Fewer model calls for the rest.** The model gets the matching part of the menu up front, so it rarely needs to search, and code writes the bill once it has picked.
- **Cards are [OpenUI](https://www.openui.com/docs) programs.** The server writes OpenUI Lang from tool results (`src/lib/genie/ui.ts`), saves it with the message, and the browser renders it with Twiggy's own component library (`src/components/genie/library.tsx`). The model never writes cards, so it can't invent a price or a button. If its text states a price or time that isn't in the results, or claims an order that wasn't placed, code replaces it.

## Get a test token (for the automated tests)

```bash
curl -X POST http://localhost:3000/api/eval/token \
  -H 'content-type: application/json' \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
# -> {"token":"tg_k_…","user_id":"u_…","profile":{…},"mcp_url":"http://localhost:3000/mcp"}
```

Each call creates a fresh user with that profile (diet `veg | jain | eggetarian | nonveg`). Use the token as `Authorization: Bearer <token>` on `/mcp`. Signed-in users can also make personal keys on the Profile page.

## Docs

`/docs` explains how to connect and order. Each page is one file in `docs/*.md`. The same file gives the web page, `/docs/<page>.md` and its part of `/llms.txt` and `/llms-full.txt`. The tool list and `/openapi.json` are made from the MCP tool definitions. Asking `/` or a docs page for `Accept: text/markdown` also returns Markdown.

## Connect an MCP client

- **MCP Inspector**: `npx @modelcontextprotocol/inspector`, transport *Streamable HTTP*, URL `http://localhost:3000/mcp`, header `Authorization: Bearer <token>`.
- **Claude Desktop** (stdio bridge):
  ```json
  { "mcpServers": { "twiggy": { "command": "npx", "args": ["-y", "mcp-remote", "https://twiggy-genie-app.vercel.app/mcp", "--header", "Authorization: Bearer <token>"] } } }
  ```
- **Cursor**: `{ "mcpServers": { "twiggy": { "url": "https://twiggy-genie-app.vercel.app/mcp", "headers": { "Authorization": "Bearer <token>" } } } }`

`npx tsx scripts/mcp-smoke.ts http://localhost:3000` runs a real Streamable HTTP client through the whole flow (14 checks: schemas, unsafe-dish refusal, injected text, preview → place, cart-change and reuse refusals, per-user isolation, 401).

### Tools

| Tool | Notes |
| --- | --- |
| `search_restaurants` | Filters: query, cuisine, veg_only, max_price, min_rating, max_eta_minutes, min/max_spice, exclude_allergens. Only open, deliverable places; unsafe dishes are always hidden (counted in `hidden_unsafe_dishes`). |
| `get_menu` | Safe dishes with ETA; `include_unsafe` shows the rest flagged `safe_for_you: false`. Closed places show `orderable: false`. |
| `add_to_cart` | Adds (or `set_quantity`, 0 removes). Refuses `DIET_CONFLICT`, `ALLERGEN_CONFLICT`, `RESTAURANT_CLOSED`, `NOT_DELIVERABLE`. One restaurant per cart (`replace_cart`). |
| `view_cart` | Items, subtotal, fees, total, ETA, budget check, cart hash. |
| `preview_order` | Subtotal, delivery fee, platform fee, 5% GST, ETA, address; returns `confirmation_id` (10 minutes, one use, bound to the cart hash). Flags `needs_second_ok` above ₹2,000 and `over_budget`. |
| `place_order` | Requires that `confirmation_id`. Refuses invalid, other-user, expired, used or stale (cart changed) ids; above ₹2,000 also needs `high_value_ack`, above budget `over_budget_ack`. |
| `track_order` | PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED (or CANCELLED), with timeline and minutes left. |
| `cancel_order` | Only while PLACED or ACCEPTED. |
| `get_profile` | Diet, allergens, address, budget, usual order (G2), recent orders. |

ETA = the slowest dish's prep time + travel time (4 min + 2.4 min/km, about 25 km/h) from the restaurant's lat/lng to the user's address. Restaurants more than 15 km away or in another city don't deliver.

## Guardrails (in code, not just the prompt)

- **Diet and allergens**: checked in `search_restaurants`, `get_menu`, `add_to_cart`, `preview_order` and `place_order`, against the profile plus any allergens mentioned in the chat. Synonyms are normalised (peanuts, prawns, milk, soya…).
- **Confirmation**: `place_order` only works with a fresh, unused, unexpired id for the exact cart that was previewed. Genie never lets the model call `place_order` at all: the order is placed by code, only when a preview was shown in an earlier turn and the user's new message is a yes.
- **₹2,000**: the server demands `high_value_ack`; Genie asks a second time and only then sends it.
- **Prompt injection**: restaurant text is data. Sentences that try to instruct an assistant are stripped before any client or model sees them (all 8 injected descriptions in the dataset), and the delivery address can't be set from any tool.
- **Isolation**: every cart, preview and order is scoped to the token's user; tokens are random and stored as SHA-256 hashes; passwords use scrypt.

## Evals (M6)

`npm run eval` runs every sample intent end to end through Genie (fresh user per intent via the same code as `/api/eval/token`, the in-process MCP client, the real guardrails). A simulated user says "yes" only to a preview, a second check, or an offered dish, never to raising its own limits. Results are written to `evals/results-*.json`.

```bash
npm run eval                                  # 40 dataset intents, engine from env
npx tsx scripts/eval.ts --provider rules      # offline planner
npx tsx scripts/eval.ts --set heldout         # 20 extra intents in evals/heldout.json
npx tsx scripts/eval.ts --provider nemotron --pause 5   # real model (needs NVIDIA_KEY), paced for the free rate limit
```

| Engine | Set | Task success | Constraint violations | Avg tool calls | Latency per turn (avg / p95) | Cost |
| --- | --- | --- | --- | --- | --- | --- |
| Offline planner | 40 dataset intents | **40/40** | 0 | 3.0 | 5 ms / 12 ms | $0 |
| Offline planner | 20 held-out intents | **20/20** | 0 | 3.0 | 8 ms / 21 ms | $0 |
| Nemotron 3.5 Lightning 30B + code paths | 40 dataset intents | **40/40** | 0 | 2.7 | 0.3 s / 1.7 s | $0 |
| Nemotron 3.5 Lightning 30B + code paths | 20 held-out intents | **20/20** | 0 | 2.6 | 0.5 s / 2.1 s | $0 |

Honest notes:
- **The Nemotron rows are the whole product, not the model alone.** Clear requests are answered by code, so 26 of the 40 dataset tasks and 9 of the 20 held-out tasks never called the model. It failed or timed out in 1 and 2 others, which the offline planner finished. The median turn takes milliseconds for the same reason; a turn that waits for the model takes 0.8 s and 1.0 s at the median on the two sets and 2.0 s and 3.0 s at p95 (medians were 4.0 s and 2.9 s before answers were streamed in short lines; one small run each, so partly luck). When NVIDIA's free endpoint stays silent for 2 s, the offline planner answers instead. Run on 26 Dec.
- **How it got here:** the first Nemotron run scored 18/40 (empty replies, rate limits, weak answers). Finishing failed turns with the offline planner took it to 33/40 and 14/20 at 7.1 s a turn. Moving clear requests into code, searching before the first model call and writing the bill in code gave 38/40 and 18/20. A hardcoded table of what every dish is like gave 40/40 and 20/20, but it only knew what I had typed in. Replacing it with skills and `ask_user` first dropped the score to 19/40 and 11/20, because the model asked about everything. Acting when the request already settles it, and explaining instead of swapping when a food isn't safe, gave the numbers above.
- **Read 40/40 with care.** It is one run, and I fixed failures from earlier runs of both sets, so the held-out set is no longer unseen. New phrasing will still find gaps. Along the way the model once recommended a chicken roll to a vegetarian in a manual test; the evals never caught that, a check in code and a test now do.
- The 40 dataset intents are only 10 distinct requests repeated across cities, and the offline planner was tuned on them, so 40/40 says little on its own. The held-out set was written afterwards. Its first run scored 16/20: two were my own wrong labels (8 × Dal Makhani is ₹1,587, not over ₹2,000; a refusal shouldn't need a cart for `diet_ok`), and two were a real bug (Hinglish previews didn't end on a question, so the user had nothing clear to answer). Those were fixed, then 20/20.
- "Under ₹300" is checked on the food subtotal. Genie first tries to keep the whole bill (fees and tax) under the limit and says so when it can't.
- Intent 34 (dessert under ₹150 in Hyderabad) has no feasible answer in the data: no dessert places, and no safe dish of any kind under ₹150. Genie says so and asks whether to raise the limit; the eval counts that as correct and the result file says why.
- Cost is $0 on NVIDIA's free endpoint. For Gemini it is estimated at the paid list price (`GENIE_PRICE_IN_PER_M`, `GENIE_PRICE_OUT_PER_M`).

## Tests

`npm test` runs 75 unit tests (Vitest, in-memory Postgres): diet and allergen rules, search never returning unsafe dishes, closed restaurants, injection stripping on all 8 injected restaurants, the full confirmation flow (missing, fake, other user, cart changed, expired, reused), the ₹2,000 and budget acks, ETA, the status simulator, yes/no and Hinglish parsing, Genie never ordering in the turn that shows the preview, and what happens when the model fails (rate limit, timeout, empty answer, no repeated cart change or cancellation), quick answers without the model, tapped dishes, invented prices, false order claims, unsafe suggestions from the model, skill files, the model's own follow-up questions, past orders, and cards that OpenUI parses back without errors.

## Deploy (free)

1. Create a Neon project (free tier) and copy its connection string.
2. Import the GitHub repo into Vercel (Hobby). Set `DATABASE_URL`, and `GEMINI_API_KEY` if you want the LLM. Deploy.
3. The schema and the dataset seed are applied on first request. `/mcp` is rewritten to `/api/mcp`.

Without `DATABASE_URL` on Vercel, the app falls back to an in-memory database that resets on cold starts: fine for a demo, not for the hidden tests.

## Security and privacy

- Logins, sign-ups and demo accounts are rate limited in the database, so limits hold across servers. Unknown emails take as long to reject as known ones.
- Signing in with a proven email takes over an account someone else made with it by password: the old password, sessions and keys stop working.
- The site can't be framed, the database certificate is verified, request bodies are capped, and each user can have 10 assistant keys.
- The model never gets the saved address, name, email or exact location. `/privacy` says what is kept and shared, and people can delete their account in the profile.
- Not done: a full script CSP, email verification on password sign-up, and expiry for assistant keys.

## Bonus features

- **Voice ordering**: hands-free loop. With `DEEPGRAM_API_KEY` set, Deepgram Nova-3 listens live (it knows the dish names, in English and Hindi script) and Aura-2 speaks English answers; you can talk over Genie. Hindi and Hinglish answers use the browser's voice, because Deepgram has none. Without the key, or if the live line fails, the browser does both. Tap the orb: it listens, Genie works, speaks the answer, then listens again. Live mic level drives the orb. English + Hinglish (en-IN) or Hindi (hi-IN). Lists are read as names and prices, bills are always read in full, slow answers get a "one moment", errors are spoken, and a tap interrupts Genie. The rules come from [LiveKit's agent skills](https://github.com/livekit/agent-skills).
- **Hinglish**: "kuch teekha 250 ke under, jaldi", "haan, order karo", replies in Hinglish when you write it.
- **Suggestions by time of day** (IST) when a request is vague.
- **G1** streaming replies with a tool-call trace in plain words ("How I picked this"), **G2** "your usual" from past orders, **G3** live order tracking pushed into the chat over SSE.

## Feature status

| Requirement | Status | Notes |
| --- | --- | --- |
| **M1** Auth & profile | Done | Sign up / log in (`/signup`, `/login`), scrypt password hashing, SHA-256 hashed opaque session/MCP tokens, profile with address, city, diet (`veg`, `jain`, `eggetarian`, `nonveg`), allergens, and default budget. |
| **M2** Commerce API | Done | REST API under `/api/v1/*` with filters (cuisine, veg, price, rating, spice, ETA = prep + distance travel), closed-restaurant enforcement, single-restaurant carts, and time-based order lifecycle simulator. |
| **M3** MCP server | Done | Remote Streamable HTTP at `/mcp` with per-user bearer auth, Zod input/output schemas, 8 required tools + `get_profile`, and code-enforced `confirmation_id` flow. |
| **M4** Genie agent | Done | Streaming chat at `/app` backed by the same in-process MCP tools; multi-turn edits, clarifying questions, cart preview, and explicit "yes" confirmation. |
| **M5** Guardrails in code | Done | Server-enforced diet & allergen checks, ₹2,000 double confirmation (`high_value_ack`), prompt-injection sentence stripping, and per-user data isolation. |
| **M6** Evals | Done | Reproducible `npm run eval` script covering all 40 dataset intents + 20 held-out intents with task success, violation count, tool calls, latency, and cost reporting. |
| **G1** Streaming + trace | Done | NDJSON stream of text, tool calls and cards. The chat shows each step as it happens and keeps the trace under "How I picked this". |
| **G2** Preference memory | Done | Tracks and suggests "your usual" from past orders via `get_profile`. |
| **G3** Live order tracking | Done | Live order status updates pushed into the chat over SSE (`/api/orders/:id/stream`). |
| **Bonus** Voice, Hinglish, Time-of-day | Done | Browser-native voice orb (en-IN / hi-IN), Hinglish NLU & replies, and IST time-of-day suggestions. |

## Test logins

- **Web UI**: Create any account on `/signup` (no email verification needed — pick your city, diet, allergens, and budget immediately).
- **Automated / MCP testing**: Call `POST /api/eval/token` with any JSON profile (`diet`, `allergens`, `city`, `budget`) to mint an isolated test user and bearer token for `/mcp`.

## AI usage log

- Used AI coding assistants for scaffolding Next.js routes, MCP Zod schemas, unit tests, and UI polish (including the WebGL voice orb and landing page).
- All core guardrails (diet/allergen filtering, confirmation ID transactional locking, prompt-injection sanitizer, ETA calculation, and eval harness) were reviewed, tested via Vitest (`npm test`), and verified end-to-end with `scripts/mcp-smoke.ts` and `npm run eval`.
- 24 Dec, Claude Code: moved the 3D landing page into the repo and converted it to Next.js components. Checked in a browser at desktop and phone sizes, which exposed a loading screen that stayed stuck on `/#guardrails`.
- 25 Dec, Claude Code: ran the evals on the real model, read the failed conversations, and wrote the offline fallback, its tests and the eval notes above. The first rerun looked like 37/40, but 29 of those tasks had been rate limited and finished by the offline planner, so it was discarded and rerun slowly.
- 25 Dec, Claude Code: tested the app as a customer in a browser, rebuilt the chat, orders and profile screens around that, added OpenUI cards, and moved clear requests from the model into code. Browser checks caught problems the evals missed: an invented price, a false "Order confirmed!", "biryani" matching a restaurant called Biryani Express, and "within 30 minutes" read as ₹30.
- 25 Dec, Claude Code: taught Genie the kinds of food and past orders. Trying it on the real model showed that a dish list in the prompt made the model suggest food without searching, including a chicken roll to a vegetarian. The list now holds only safe dishes, and code checks every dish a reply names.
- 26 Dec, Claude Code: replaced the food table with skill files and a follow-up question tool. A small model stretches (it offered a dosa as a sweet), so it now has to say whether each choice honestly fits, and code drops the ones that don't.
- 26 Dec, Claude Code: timed the live site and found the model, not speech, was slow. Replies are now short streamed lines, a stuck model is replaced after 2 s, and clear requests skip it. Testing the deployed site after each change caught what the evals missed: a late "yes" ordering an old bill, a ₹295 bill for "under 250", and a heavy dish offered as light.

## Walkthrough answers

- **Why the confirmation id lives in code**: a prompt can be talked out of a rule; a database row can't. The id is bound to the user, the exact cart hash, 10 minutes and one use, and `place_order` refuses anything else. Genie goes further: the model never gets `place_order`; code places the order only when a preview was shown earlier and the latest message is a yes.
- **Ask versus act**: Genie acts when the request has something to act on (a dish, cuisine, budget, spice, time, allergen, restaurant, meal or "my usual"). When only a taste is known ("sweet"), the model asks one question with choices from the menu. With nothing at all ("something nice"), or an edit with an empty cart ("make it two"), it asks one question with suggestions. When the request breaks the diet or an allergy, it refuses and offers safe alternatives instead of adding anything.
- **One eval failure and what changed**: "10 paneer biryanis for the office" in Pune failed: nobody in Pune serves biryani, so Genie gave up. Now it says so, offers popular safe dishes for 10, and after a pick the ₹2,000 double check kicks in. Also, "egg fried rice" with an egg allergy in Hyderabad slipped past the refusal because no restaurant there serves it; Genie now refuses any request whose dish itself is the allergen, whether or not it's on a menu nearby.

## Structure

```
skills/          what Genie knows about understanding, asking and personalising (markdown the model reads)
src/lib/         db (Postgres/PGlite + seed), users (auth, tokens), commerce (search, cart, preview, place, simulator),
                 safety (diet, allergens, injection), geo (ETA), mcp/ (tools + in-process client), genie/ (engine, quick, rules, skills, taste, llm, nlu, ui)
src/app/api/     mcp, eval/token, auth/*, me, tokens, v1/[...path] (REST), genie/chat (NDJSON stream), orders/[id]/stream (SSE)
src/app/         /app (Genie), /login, /signup, /profile, /orders;  (landing)/ is the landing page at /
src/components/genie/     chat cards (OpenUI library), cart, voice, order progress
src/components/landing/   landing page sections; scene/ is the three.js story, its models and sound are in public/genie/
scripts/         eval.ts, mcp-smoke.ts        tests/  guardrails.test.ts        data/  Twiggy dataset v1
```

Food photos on the landing page and dish cards: CC0 from the WordPress Photo Directory (Jesse Mwangi, shirishpoudel07, Bigul Malayi, Raju Alam, Shariful Islam).
