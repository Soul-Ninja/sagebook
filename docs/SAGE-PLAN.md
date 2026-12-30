# Sage: from chat to cooking agent

Proposed and approved 2026-12-30, Phases 1 and 2 built the same day. The Sage stays free for now (owner's decision, 2026-12-30), so Phase 3 is on hold. Nothing else here is built unless it says so.

## 1. What exists today

| Area | Today | For the agent |
| :--- | :--- | :--- |
| Chat | `SageChat` + `useSageChat`: one box for dishes, questions, pasted recipes and links; streams; undo for the last change | Keep and extend |
| Recipe output | Plain labelled lines (`RECIPE_FORMAT`), read while half-written (`parseTidy`), merged into the draft (`applyChat`) | Keep. No second recipe format |
| Recipe model | Blocks: `ingredient_group`, `step` (with `ingredientIds` and `timerSeconds`), `video_clip`, `note`, `taste_tip` | Already holds everything asked for, see 3.1 |
| Saving | The Sage only writes to the draft. Only **Save recipe** reaches the cookbook | Already the approval step |
| Scaling | `src/engine/scaler.ts`, five modes, tested | Use it for "make it for three" |
| Cookbook data | `useRecipes(uid)`: every recipe, live, cached offline, protected by rules | The Sage searches this on the device |
| Import | Recipe pages and YouTube, through the same box | Done |
| AI | Workers AI, Llama 4 Scout, Llama 3.3 70B as backup | One provider, no choice of model |
| Limits | Daily counter in KV: 30 questions, 8 for guests | Not safe for money: KV is eventually consistent, so two requests at once can both pass |
| Login | Firebase token checked in the Function | Reuse for credits |
| Preferences | "About your cooking", on the device only | Extend |
| Conversation | In memory; lost on reload | Store |

**Gaps:** equipment, tips and swaps aren't asked for; steps aren't linked to ingredients or given timers; no compare view; the Sage can't see saved recipes; no routing, credits or history; and it accepts whatever the cook says.

**Quality limit:** the free model invented "1 cup vegetable oil" for four people (live test, 2026-12-25). Better instructions help, but much of "genuinely knowledgeable" comes from the model itself.

## 2. Shape

```text
Browser                                      Cloudflare Function                  Outside
SageChat (UI)
useSageChat (conversation)
  ├─ answers on the device: swaps, search,
  │  serving maths ─────────── no AI, no credits
  └─ question + recipe + matching recipes ─► who is asking? (Firebase token)
                                             about cooking? which level? (router)
                                             take credits (D1) ─────────────────► model provider
  recipe appears line by line ◄───────────── stream straight through ◄──────────┘
  Keep / Discard, then Save ─► Firestore     broke off? give the credits back
```

Three decisions hold it together:

1. **The cookbook is context, not a dependency.** The browser searches its own recipes and sends the few that match. The server never reads the cookbook, so the Sage can run without Sagebook: another app sends its own recipes, or none. It also needs no master key to the database.
2. **One recipe format in and out.** The model reads and writes plain lines; `applyChat` turns them into blocks and keeps whatever didn't change.
3. **Credits live only on the server**, in Cloudflare D1 (a SQL database, free plan: 100,000 rows written a day, no card). The browser can read a balance and never set one.

### Where the nine responsibilities live

| Responsibility | File |
| :--- | :--- |
| AI orchestration | `functions/lib/sage.ts` (exists) |
| Providers and routing | `functions/lib/models.ts` (new: levels, models, prices, credit costs in one table) |
| Cooking-domain check | same call as routing, see 3.4 |
| Recipe generation and changes | `functions/api/sage/ask.ts`, `src/lib/tidy.ts`, `src/lib/editor.ts` (exist) |
| Cookbook integration | `src/lib/cookbook-search.ts` (built; the only file that knows about saved recipes) |
| Conversations | `useSageChat` (exists) + `users/{uid}/chats` (new) |
| Preferences | `src/services/prefs.ts` (exists) |
| Credits | `functions/lib/credits.ts` (new) |

No plugin system, agent framework or separate package. Splitting the Sage out later means moving `functions/` and the chat, and replacing one search file.

## 3. How each part works

### 3.1 Complete recipes, no database change

| Asked for | Goes into |
| :--- | :--- |
| Name, servings, prep and cook time | existing fields |
| Description | the riddle line on the card |
| Ingredients with amounts | `ingredient_group` |
| Steps with flame level and temperature | `step` text, with `timerSeconds` from the time named in it and `ingredientIds` from the ingredients it mentions |
| Equipment | a `note` at the top |
| Swaps | a `note` at the end |
| Tips | `taste_tip` |

Timers and links make generated recipes work properly in Cooking Mode. Rules, schema and the editor stay as they are.

### 3.2 Changing a recipe

- **Servings:** the app's own scaler does the amounts, free. The AI is asked only when a step names an amount that has to change.
- **Everything else:** the model rewrites the recipe and `applyChat` keeps unchanged lines, scaling choices, notes and videos.
- **Approval:** a new recipe fills the empty page. A change to an existing recipe is shown as before and after, with **Keep** and **Discard**. Saving stays a separate step.
- **Honest advice:** the instructions tell the Sage to say when a change will hurt the dish, why, and what works better; to accept a correction that is right; and to do what the cook decides, unless it is unsafe.

### 3.3 The cookbook

"What can I make with 500 g chicken, rice and onions?" is answered on the device: saved recipes ranked by how many of the named ingredients they use, shown as cards, no credits. If nothing fits, the Sage offers to write one. Opening, discussing and changing a saved recipe uses the existing edit page. Similar recipes use the same ranking. Moving recipes between cookbooks and planning meals are suggestions the cook confirms.

### 3.4 Routing and staying on topic

1. **On the device, free:** links, common swaps, cookbook search, serving maths.
2. **One small call** to the cheapest model returns a single word: `OFF`, `ECONOMY`, `STANDARD` or `ADVANCED`. `OFF` gets the fixed "I'm Sage, your AI cooking companion…" answer and costs no credits. Food science, kitchen maths and food safety count as cooking.
3. **The chosen model** answers. The cook can pick a level; **Auto** is the default.

### 3.5 Credits

- Tables: `balances (uid, credits)` and `ledger (request_id, uid, credits, kind, model, at)`. The ledger is also the usage history.
- The browser sends a fresh `request_id` with each question. A repeat finds its row and is not charged twice.
- Taking credits is one database transaction: write the row and lower the balance only if it is high enough. Two requests at once can't overspend.
- If the model never starts or breaks off, a refund row returns the credits.
- Prices and credit costs sit in one table in `models.ts`. Monthly allowances, plans and top-ups are more kinds of ledger row.
- Taking payments (e.g. Razorpay) comes after launch: it needs a business account, refund terms and tax decisions.

## 4. Which models

List prices read from the providers' pages on 2026-12-30. The estimate assumes 2,000 tokens in and 900 out; thinking counts as output, so Standard and Advanced can cost noticeably more. Measure before setting credit prices.

| Level | Model | Per million tokens, in / out | About 1,000 recipes |
| :--- | :--- | :--- | :--- |
| Today | Llama 4 Scout (Cloudflare) | $0.27 / $0.85 | $1.30, after a free daily allowance |
| Economy | Claude Haiku 5.5 | $0.10 / $0.50 | $0.65 |
| Standard | Claude Sonnet 5.6 | $2 / $10 | $13 |
| Advanced | Claude Opus 5.6 | $4 / $20 | $26 |
| Alternative | Gemini 3.5 Flash-Lite | $0.30 / $2.50 | $2.85 |
| Alternative | Gemini Helium | $1.50 / $7.50 | $9.75 |

- **Proposal:** Claude for the three levels, Llama on Cloudflare as the backup. This plan was written by Claude, so decide by a blind test: the same 10 cooking questions to each model, names hidden, judged by the owner.
- Gemini has a free tier for some models, but Google may use free-tier prompts to improve its products. That doesn't suit messages about allergies.
- OpenAI was not priced.
- Starting credit costs: 1, 20 and 40, following the price ratio.

**This breaks the project's ₹0, no-card rule**, so it needs an explicit yes. Safe start: buy a small prepaid amount with auto-reload off, so spending cannot pass it, and keep today's daily limits until credits work.

## 5. Order of work

Each phase ships on its own and leaves Sagebook working.

1. **Core** (built 2026-12-30; free AI, no new accounts): complete recipes with equipment, tips, swaps, timers and links; servings through the scaler; before/after with Keep and Discard; honest advice; the fixed off-topic answer.
2. **Cookbook** (built 2026-12-30; free, no AI): ingredient search with recipe cards in the chat, similar recipes, "discuss this recipe" from a recipe page.
3. **Models and credits** (on hold: the Sage stays free for now): blind test, provider table, router, D1 credits, balance, usage history, level picker. Paid models go public only together with credits.
4. **Product:** saved conversations, preferences the Sage offers to remember and the cook confirms, meal planning, then payments and the standalone site.

**Left out on purpose:** an agent framework, vector search (a personal cookbook is small enough to search by ingredient), automatic learning without asking, and a separate Sage app.

## 6. Decisions for the owner

1. Start Phase 1 now on the free AI? **Yes, 2026-12-30.**
2. Before Phase 3: is spending on AI acceptable, and how much a month at most? **Not for now, 2026-12-30.**
3. Before Phase 3: how many free credits do guests and signed-in cooks get?
4. Before payments: which country and currency to sell in, and under which business.
