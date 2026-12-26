# Twiggy Genie explainer video

119 seconds, voiceover + animated slides. Watch: https://muse.ai/files/570727896133160/2716144185524306/k5vox3g4czuj0z9lov2m0md0/twiggy-genie-explainer.mp4

## Transcript

This is Twiggy Genie. Order food from any AI assistant, over M C P.
The problem is simple. AI assistants can talk about food, but they cannot safely order it. A prompt can be talked out of a rule. So Twiggy puts the rules in code.
Twiggy has three pieces. A commerce A P I, a remote M C P server with nine typed tools, and Genie, its own web agent for hungry people, not developers.
The tools search restaurants, read menus, manage the cart, preview the bill, place the order, track it, and cancel it. Every tool is scoped to one user.
Guardrails live in the server. Diet and allergens are checked on every step. Unsafe dishes are hidden. Closed restaurants refuse orders. Prompt injection in restaurant text is stripped before any model sees it.
Ordering needs a confirmation I D. It is bound to the user, the exact cart, ten minutes, and one use. Change the cart, and the old confirmation dies. Orders above two thousand rupees need a second yes.
The dataset is real in the app: one hundred twenty restaurants and three thousand dishes, seeded into Postgres.
Evals run all forty dataset intents, plus twenty held out intents. Both scored full marks, with zero constraint violations. The README explains the caveats honestly.
Genie adds voice, Hindi and Hinglish, dish cards, a live cart, and live tracking. Clear requests are answered by code. The model only handles what code cannot.
Try the demo: ask for something spicy under two hundred fifty rupees, see the bill, say yes, and watch it track. Twiggy Genie. Food ordering any assistant can use, with guardrails none of them can talk past.
