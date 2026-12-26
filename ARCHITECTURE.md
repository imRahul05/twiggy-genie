# Architecture

```
            Claude / ChatGPT / Gemini / Cursor / MCP Inspector / hidden tests
                                  │  Streamable HTTP, Authorization: Bearer <token>
                                  ▼
 Browser ──► Next.js (one app, Vercel Hobby)
  │  /            landing page (static)
  │  /app         Genie UI ── POST /api/genie/chat (NDJSON stream) ──► Genie engine
  │                      ◄── GET /api/orders/:id/stream (SSE)            │  in-process MCP client
  │  /api/v1/*    REST Commerce API ─────────┐                           ▼
  │  /mcp → /api/mcp  (mcp-handler + withMcpAuth) ──► registerTwiggyTools (zod in/out schemas)
  │  /api/eval/token                          │                          │
  ▼                                           ▼                          ▼
                          commerce.ts  (search, menu, cart, preview, place, track, cancel, usual)
                          safety.ts    (diet, allergens, injection)   geo.ts (ETA)
                                                   │
                                       Postgres (Neon) or PGlite
```

## Data model

- `users` (id, email, scrypt password hash, name, address, city, lat/lng, diet, allergens jsonb, budget, is_eval)
- `tokens` (sha256 hash only, kind `session | mcp | eval`, expiry, revoked_at, last_used_at)
- `restaurants`, `dishes`: the dataset, ids kept as given (R001…, D0001…)
- `carts` (one per user, one restaurant) and `cart_items` (user, dish, quantity)
- `confirmations` (id, user, cart_hash, total, needs_second_ok, over_budget, expires_at, used_at)
- `orders` (items snapshot, price breakdown, address snapshot, prep/travel/eta minutes, confirmation_id unique, placed_at, cancelled_at)
- `genie_sessions` (chat history and small state per user: pending preview, chat-level allergens, last offers)

The catalogue is read-only, so it's cached per server process; everything user-owned is read and written in Postgres, with `place_order` in a transaction that locks the confirmation row and marks it used atomically.

## Order lifecycle

Status is computed from `placed_at` and the clock, not stored: ACCEPTED at 1 simulated minute, PREPARING at 2, OUT_FOR_DELIVERY at the prep time, DELIVERED at the ETA. `SIM_SPEED` scales simulated minutes to real ones. This needs no background job, so it works on serverless and survives restarts. Cancelling is allowed while PLACED or ACCEPTED and recorded in `cancelled_at`.

## The MCP server

`mcp-handler` 2.x (MCP SDK v2) serves the 2026-07-28 protocol and falls back to stateless 2025-era Streamable HTTP for older clients from the same route. `withMcpAuth` verifies the bearer token (MCP or eval kind) and passes the user id in `authInfo`; every tool resolves the user from that and nothing else. Tool errors are returned as `isError` results with a code and a message the model can act on (`HIGH_VALUE_NEEDS_SECOND_OK`, `CART_CHANGED`…).

## Genie

`runTurn` loads the session, connects an in-process MCP client to a server built by the same `registerTwiggyTools`, and then:

1. **Confirmation path (code)**: if a preview is waiting and the message is a yes, place the order (second yes above ₹2,000); if it's a no, drop the preview. No model involved.
2. Small, clear requests (edits, a tapped dish, the bill, tracking, cancelling, an unsafe dish) go straight to the rules planner (`quick.ts`). Everything open ("sweet", "with chai", "soan papdi") goes to the model, which reads the guides in `skills/*/SKILL.md` and the safe part of the live menu, then adds a dish or asks its own question with `ask_user`. Code checks every choice.
3. Otherwise a **planner** builds the cart: Gemini (streaming function calling over REST), an OpenAI-compatible model (Nemotron on NVIDIA NIM, Groq), or the offline rules planner. If the model errors, stays silent for 2 seconds, takes over 6 seconds or stops without an answer, the offline planner finishes the turn; if the model had already changed the cart, that cart is previewed instead of planning again.
   With an OpenAI-compatible model, most turns take a fast path: code decides whether to ask or to add, and the model streams a few short lines (a question, then menu numbers) instead of tool calls. The question is shown as soon as its line passes the checks. A second request starts if the first is silent for 0.9 s. Cart changes and anything unusual still use the tool loop.
4. Every tool call goes through a wrapper that blocks `place_order` from planners, blocks `cancel_order` unless the user asked, adds allergens mentioned in the chat (parsed in code, not by the model) to searches and adds, records previews, and streams `tool_call`, `tool_result`, `cart`, `preview`, `order` and `ui` events. `ui` carries the reply's cards as an OpenUI Lang program written by the server from tool results.

The model never sees `place_order`, and tool results passed to it are trimmed and already sanitised.

## Voice

`/api/voice/listen` is a WebSocket on a Vercel Function that joins the microphone to Deepgram, so the key never reaches the browser. `/api/voice/speak` returns one spoken sentence at a time. `toLatin` turns Hindi script into Hinglish before any check runs, so a spoken "हाँ" counts as a yes. `next start` can't open the socket, so locally the browser fallback is used.

The fallback is browser-native and free: `SpeechRecognition` (en-IN for English and Hinglish, hi-IN for Hindi) and `speechSynthesis`, with an `AnalyserNode` on the mic driving the WebGL orb. Firefox has no speech recognition, so the UI says so and keeps typing available. We follow the voice rules in LiveKit's agent skills (short spoken replies, no dead air, clean interruptions, bills read in full) without moving to LiveKit: that needs a LiveKit Cloud project and a separate long-running agent worker. It is the next step for talking over Genie without a tap. The engine and its confirmation guard would stay the same. A server-side speech service (Sarvam, Gemini Live) can also replace the browser APIs later without touching the engine.

## Choices

- **One Next.js app** instead of separate services: one deploy on Vercel Hobby, shared code for REST, MCP and Genie, and no CORS.
- **Raw SQL** with a tiny adapter over `pg` and PGlite: the same schema runs locally with zero setup, in tests in memory, and on Neon in production.
- **Opaque tokens** rather than JWTs: they can be revoked, they're stored hashed, and the test contract needs nothing more.
- **Off-topic by meaning, not by word list.** A message without any food word gets a second, one-word model call (`care.ts`) next to the one that picks dishes, so it adds little or no wait. The replies are fixed text. Talk of self-harm is also checked in code, works without a model, and gives a helpline and no food.
- **Guardrails in the tools**, because the hidden tests talk to `/mcp` directly and skip Genie.
