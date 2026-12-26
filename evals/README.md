# Evals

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

## Honest notes

- **The Nemotron rows are the whole product, not the model alone.** Clear requests are answered by code, so 26 of the 40 dataset tasks and 9 of the 20 held-out tasks never called the model. It failed or timed out in 1 and 2 others, which the offline planner finished. The median turn takes milliseconds for the same reason; a turn that waits for the model takes 0.8 s and 1.0 s at the median on the two sets and 2.0 s and 3.0 s at p95 (medians were 4.0 s and 2.9 s before answers were streamed in short lines; one small run each, so partly luck). When NVIDIA's free endpoint stays silent for 2 s, the offline planner answers instead. Run on 26 Dec.
- **How it got here:** the first Nemotron run scored 18/40 (empty replies, rate limits, weak answers). Finishing failed turns with the offline planner took it to 33/40 and 14/20 at 7.1 s a turn. Moving clear requests into code, searching before the first model call and writing the bill in code gave 38/40 and 18/20. A hardcoded table of what every dish is like gave 40/40 and 20/20, but it only knew what I had typed in. Replacing it with skills and `ask_user` first dropped the score to 19/40 and 11/20, because the model asked about everything. Acting when the request already settles it, and explaining instead of swapping when a food isn't safe, gave the numbers above.
- **Read 40/40 with care.** It is one run, and I fixed failures from earlier runs of both sets, so the held-out set is no longer unseen. New phrasing will still find gaps. Along the way the model once recommended a chicken roll to a vegetarian in a manual test; the evals never caught that, a check in code and a test now do.
- The 40 dataset intents are only 10 distinct requests repeated across cities, and the offline planner was tuned on them, so 40/40 says little on its own. The held-out set was written afterwards. Its first run scored 16/20: two were my own wrong labels (8 × Dal Makhani is ₹1,587, not over ₹2,000; a refusal shouldn't need a cart for `diet_ok`), and two were a real bug (Hinglish previews didn't end on a question, so the user had nothing clear to answer). Those were fixed, then 20/20.
- "Under ₹300" is checked on the food subtotal. Genie first tries to keep the whole bill (fees and tax) under the limit and says so when it can't.
- Intent 34 (dessert under ₹150 in Hyderabad) has no feasible answer in the data: no dessert places, and no safe dish of any kind under ₹150. Genie says so and asks whether to raise the limit; the eval counts that as correct and the result file says why.
- Cost is $0 on NVIDIA's free endpoint. For Gemini it is estimated at the paid list price (`GENIE_PRICE_IN_PER_M`, `GENIE_PRICE_OUT_PER_M`).
