# Sagebook Phase 1A — UI Plan (interaction, states, layout)

> **Interim UI.** Everything up to Phase 3 completion is a functional placeholder UI. After Phase 3 the UI will be redesigned from scratch and new features added. Build for correct flows and states, keep logic in `src/engine/`, `src/services/` and hooks (not in components) so the redesign can replace the screens without touching behavior, and skip visual polish.

Decision layer for the Phase 1A screens, written before any JSX. It settles what each surface does, every state it can reach, and what each action affects. Visual styling (palette, type, texture, motion) is **not** decided here: it waits for the reference photos/videos and goes to the `impeccable` / `shadcn` build step. Rule IDs (`rule/…`) come from the `product-design` skill's registry; `coverage gap (proposed)` marks a decision no registered rule covers.

**Aesthetic allocation (where each reference applies, not how it looks):**
- *Just Add Magic* (warm, tactile book): CookbookHome, RecipeDetail reading view, note / taste_tip blocks.
- *Great Sage / Raphael* (structured HUD): scaler readout, ingredient analysis in the editor, Cooking Mode, timers.

---

## 0. Brief

| | |
|---|---|
| **User** | Home cook on a phone in the kitchen (wet/dirty hands, glancing, often offline), sometimes planning on a laptop. Starts as an anonymous guest; may never sign in. |
| **Job** | "Keep my recipes, cook one at a different size without ruining the seasoning, and follow it hands-free." |
| **Desired outcome** | Add a recipe once; scale it in one tap; cook from a screen that stays on, tracks steps and timers, and alerts when food is ready. |
| **Success signal** | First recipe saved within one session; Cooking Mode started from a scaled recipe; guests claim their account before losing a device. |
| **Non-goals (1A)** | URL/YouTube importer (1B), events and shopping lists (2), sharing, collaborators, account merge, email/password sign-in (3), dark patterns to force sign-up. |
| **Objects** | Cookbook, Recipe, Block (ingredient group / step / video clip / note / taste tip), Ingredient, Timer (device-local), Backup file, Account. |
| **Permissions** | Everything is the signed-in user's own data (guest or Google). No permission-denied path for own data; "not found" covers missing *and* unauthorized recipes (does not reveal existence). |

### First run
Open → silent anonymous sign-in → a default cookbook (**"My Cookbook"**) is created → CookbookHome with the never-had-any empty state. No onboarding carousel, no sign-up wall, no notification prompt (`rule/value-before-interruption`, `rule/smallest-intervention`: a better default beats asking the user to create a cookbook before their first recipe).

**First run while offline:** anonymous sign-in needs the network once. Full-screen state: "Sagebook needs a connection the first time it opens" + `Try again` (`rule/error-states-recovery`). Every later launch works offline from the Firestore cache.

---

## 1. Navigation shell

*Built:* `src/components/shell/` (AppShell, Nav, Timers), `src/App.tsx` (routing + per-page error boundary). §2–§6 screens are in `src/pages/` (interim UI); their logic lives in `src/lib/` (home, editor, scaling) and `src/hooks/`, writes in `src/services/recipes.ts`.

### Destinations
`Recipes` · `Discover` · `Sage` · `World` · `Cook`, and `Settings` (in the top bar on phones, last in the sidebar) — icon **and** text label always visible (`rule/accessible-name-required`).

| Viewport | Pattern |
|---|---|
| < 1024 px | Bottom nav bar, 5 items, thumb zone. Hidden inside a Cooking Mode session (full-screen HUD with its own Exit). |
| ≥ 1024 px | Left sidebar: the destinations, then the user's cookbooks as links (`rule/navigation-vs-action`), then a running-timers tray. Content area max-width; RecipeDetail goes two-column. |

- `Sage` is the place to ask and to add a recipe. It is a route (`/new`), not a modal: the editor is large and must survive reloads (`rule/inline-before-modal`, `rule/preserve-user-input`). It targets the cookbook currently filtered on Home, else the last used.
- `Cook` is the home of active cooking sessions and running timers (see §5). Badge = number of running timers.
- `Settings` shows a dot when the claim nudge is due (§6).
- Active destination is indicated by more than color (weight/indicator + `aria-current="page"`).

### Global elements
- **Offline banner** (thin, non-blocking): "Offline — changes are saved on this device and sync when you reconnect." Offline is a state, not an error; writes queue in the Firestore cache (`rule/cover-reachable-states`, surfaces > Expired and offline).
- **Timer chip** (outside Cooking Mode): the soonest running timer's countdown; tap → its Cooking Mode session. A finished timer turns the chip into an alert until dismissed.
- **Toast region**: `aria-live="polite"`, acknowledgement and undo only, never a decision (surfaces > Overlays).
- Focus: route change moves focus to the page `<h1>`; sticky bottom nav must never cover the focused control (`rule/keyboard-complete-flow`, WCAG 2.4.11).

### Routes
`/` landing page · `/recipes` Home · `/recipes?cookbook=:id` filtered Home · `/discover` the recipe library (`?q=&course=&cuisine=&minutes=&level=&nomeat&noegg`) · `/deleted` Deleted recipes · `/new` · `/r/:id` · `/r/:id/edit` · `/r/:id/share` (5A) · `/world` the feed, `/world/:id` a shared recipe, `/u/:uid` a cook's page, `/terms`, `/privacy` (Phase 5, off on the live site until `VITE_WORLD_OPEN`) · `/cook` · `/cook/:recipeId` · `/settings` · `/explore/:id` (a library or starter recipe: read, scale and cook it; **Save to my recipes** copies it into a cookbook; **Ask the Sage** makes that copy first). Back button always works (no history-pushing buttons).

---

## 2. CookbookHome

### Layout since 2027-01-02 (two ways to a recipe on the first screen)
1. "What are you cooking?" with one search box (own recipes and the library together), **Ask the Sage** and four questions for it.
2. A row of library recipes for the time of day, with every kind of dish behind it (Settings can turn it off).
3. The cook's cookbooks and recipes with **Add recipe**; before the first one, a short note on what goes here.

A cookbook's own page keeps its name as the title and searches only itself. The list below is the original plan.

### Layout (mobile, top → bottom)
1. Page title = current scope ("All recipes" / cookbook name).
2. **Claim card** (only when the nudge is due; §6).
3. **Search field** — matches recipe title and ingredient names (client-side over the cached list; Firestore has no full-text and the data set is small; works offline).
4. **Cookbook chips** (horizontal scroll): `All` · each cookbook · `+ New cookbook`. Single-select (`rule/control-matches-cardinality`: few, visible options).
5. **Filter chips** (multi-select toggles): `≤ 30 min` (prep + cook) · `Make-ahead` (`holdsWell`). Nothing else in 1A (`rule/smallest-intervention`).
6. **Recipe list**: pinned index card = title, riddle (when set), total time, servings, cookbook name (only under `All`), photo when `photoUrl` is set. Whole card is one link to `/r/:id`.
   - **Ingredient threads (recipe page):** each ingredient has a pin; tapping it lists "Used in Step 2 · Step 4" and draws a thread to those steps. A step uses an ingredient when the editor links it or its text names it (`src/lib/threads.ts`); an unused ingredient shows a dashed pin.
7. Overflow menu: `Deleted recipes`, `Rename cookbook`, `Delete cookbook` (empty cookbooks only).

Desktop: cookbook chips move to the sidebar; list becomes a responsive grid; search + filters stay above it.

### Query
`recipes where authorId == uid` (allowed by `firestore.rules`), tombstones (`deleted: true`) filtered client-side. Cookbook scope and filters are client-side over that set.

### States
| State | Design |
|---|---|
| Initial load, cache warm | Render from cache immediately; no spinner. |
| Initial load, cold cache | Skeleton cards with the real header/search in place; resolves to error after a timeout, never spins forever (`rule/loading-state-specific`). |
| Never had any recipes | "Your cookbook is empty" + primary `Add your first recipe` (`rule/empty-state-action`, `rule/one-primary-action`). |
| Cookbook scope empty, others not | "No recipes in Baking yet" + `Add a recipe to Baking`. |
| Filtered / searched to zero | "No recipes match "paneer"" + `Clear search` / `Clear filters`; when scoped to one cookbook also `Search all cookbooks`. **No create CTA** (prevents duplicates; surfaces > Empty). |
| Sparse (1–2 recipes) | Same list layout; a grid of one must not look broken. |
| Populated | Default sort: recently edited (`updatedAt`, newest first). |
| Offline | Cached list + global banner; search/filter fully work. |
| Load error | "Couldn't load your recipes" + `Try again`; cached data, if any, stays visible and is marked possibly out of date (surfaces > Partial and stale). |
| Long titles / many cookbooks | Titles wrap to 2 lines then truncate with full title as accessible name; cookbook chips scroll, never wrap into 3 rows. |

### Cookbook actions
| Action | Object / scope / consequence | Pattern |
|---|---|---|
| `New cookbook` | One cookbook, yours | Inline name field in the chip row (no modal); `Create cookbook`; empty name blocked inline. |
| `Rename cookbook` | Name only | Inline edit; `Save` / `Cancel`. |
| `Delete cookbook` | One **empty** cookbook, permanent (rules allow hard delete) | One named confirmation: "Delete cookbook "Baking"? It's empty. This can't be undone." → `Delete cookbook` (`rule/destructive-proportional`, `rule/destructive-names-action`). Disabled with reason when it still holds recipes or deleted recipes: "Move its recipes to another cookbook first" (moving is allowed, see RecipeDetail). The default cookbook cannot be deleted when it is the last one. |

### Deleted recipes (`/deleted`)
List of tombstoned recipes with `Restore recipe` per item (reversible both ways, no confirmation). Empty: "No deleted recipes" (user-cleared empty, no CTA). Tombstones are never hard-deleted (rules), so this list is the honest recovery path behind every delete toast (`rule/undo-only-when-honest`).

---

## 3. AddRecipe / Block Editor (`/new`, `/r/:id/edit`)

One scrolling page, not a wizard. Sticky action bar: mobile bottom (above the keyboard), desktop top-right.

### Structure
1. **Title** (required).
2. **Cookbook** selector — shown only when the user has more than one cookbook; 2–3 → segmented, more → select (`rule/control-matches-cardinality`). Changing it on an existing recipe moves the recipe (author only; see RecipeDetail `Move to cookbook`).
3. **Servings** stepper (required, default 4) · **Prep** and **Cook** minutes (whole numbers).
4. `Planning details` disclosure (collapsed): make-ahead hours, holds well, source URL. Defaults 0 / off / original (`rule/inline-before-modal`: the common case stays short).
5. **Blocks**, in order. A new recipe starts with one empty `Ingredients` group and one empty step — better default than a blank canvas (`rule/smallest-intervention`).
6. `+ Add block` at the end → inline menu: Ingredients group · Step · Video clip · Note · Taste tip.

### Block chrome (every block)
Overflow menu: `Move up`, `Move down`, `Insert block below`, `Delete block`. Move up/down is the required non-drag alternative; drag-to-reorder is optional later (`rule/gesture-has-control-alternative`).

### ingredient_group
- Group name (e.g. *Marinade*) + ingredient rows + `Add ingredient`.
- **Row entry = one free-text line** ("1½ cups flour, sifted"), parsed live by `units.ts` / `canonical.ts` into a structured readout under the line: **qty · unit · name · canonical match** (the Great Sage "analysis" moment). Tap any parsed part to correct it. No qty → "to taste" (`qty: null`). Unparseable → keeps the text as name, shows "Couldn't read an amount — add one or leave as to taste" (`rule/error-states-recovery`, `rule/preserve-user-input`). *Depends on `units.ts` + `canonical.ts` being built first (roadmap order).*
- **One-tap scaleMode override:** every row shows a mode chip (`Linear`, `Gentle` = dampened, `Whole` = discrete, `Leavening`, `Fixed`), defaulted from `canonical.ts`. One tap opens an anchored popover (not a modal) with the **5 modes as radios**, each with a one-line meaning and a live preview at 2× ("Gentle — 2× → 1¾ tsp"); one more tap applies and closes. The same popover holds the 3 **taste tag** checkboxes (Heat / Richness / Aromatic). Cycling the chip on tap was rejected: it hides 4 of 5 options and makes mis-setting easy (`rule/control-matches-cardinality`). Advanced dampened parameters are not exposed in 1A (defaults apply).
- Chip accessible name: "Scaling for salt: Gentle. Change" (`rule/accessible-name-required`).

### step
- Instruction text (multi-line).
- `Uses` — pick ingredients this step needs (checklist popover of the recipe's ingredients); shown as chips. Feeds Cooking Mode's per-step ingredient list.
- `Add timer` → inline minutes + seconds fields; saved as `timerSeconds`. Remove with an `×` on the timer chip.
- Deleting an ingredient also removes it from every step's `Uses` (the schema rejects dangling references) and says so inline on affected steps.

### video_clip
YouTube URL field → extracts the 11-char ID; thumbnail preview (no iframe in the editor). Optional start / end as `m:ss`. Inline errors: "That isn't a YouTube video link", "End time must be after the start". Offline: thumbnail may not load; the block still saves.

### note / taste_tip
Text area. Taste tip renders as a margin-note style in the reading view (visual detail → build step).

### Save model
- **Explicit `Save recipe`** (single primary action, `rule/one-primary-action`). The recipe is committed only on Save, because Firestore + rules require a complete, valid document.
- **Local draft autosave** (device storage) on every change, so a killed tab, reload or navigation never loses work. Returning to `/new` (or the edit route) with a draft: inline banner "Continue your unsaved recipe "Dal"?" → `Continue editing` / `Discard draft`. No blocking "Leave page?" dialogs (`rule/preserve-user-input`, `rule/time-limit-adjustable` applied to app kills). `coverage gap (proposed) rule/autosave-signals-state`: the editor shows "Draft saved on this device" / "Unsaved changes" so the user knows where their work is.
- **Validation on Save** (Zod `recipeDraftSchema`; the save adds `updatedAt` as server time): inline field errors + a summary at the top linking to each field; focus moves to the summary; nothing is cleared (`rule/preserve-user-input`, `rule/error-states-recovery`). Zod mirrors every `firestore.rules` limit (Open decision 6, resolved), so a form that passes Zod never fails with a vague permission error; use the same limits for input `maxLength` and stepper bounds.
- **Busy:** `Save recipe` keeps its label with a spinner (`rule/loading-stable-labels`).
- **Saved online:** go to RecipeDetail (replace history so Back doesn't reopen the editor); toast "Saved "Dal"" (`rule/success-state-specific`).
- **Saved offline:** same navigation; toast "Saved on this device — it will sync when you're online." (pending write, not an error).
- **Save failed:** stay in the editor, all input intact: "Couldn't save "Dal". Your changes are still here." + `Try again`.
- **Edit → `Discard changes`** (secondary): returns to the last saved recipe; one named confirmation only when there are unsaved changes, because discarding a draft is permanent (`rule/irreversible-action-safeguard`).
- **Deleting a block** inside the editor: immediate, with an undo toast; honest because nothing is committed until Save and `Discard changes` restores the saved version. For a brand-new recipe the toast is the only undo — acceptable for a single block, flagged in Open decision 11.

### Import from a link (Phase 1B, `/new` only)

> 2026-12-29: the separate field is gone. Links are pasted into the Sage's box, and the messages below appear in the chat.
- **Where:** an `Import from a link` field + `Import` button above Title on a new recipe; inline, never a modal (`rule/inline-before-modal`). The editor below *is* the manual-entry fallback, so every outcome leaves the cook one scroll from typing it in. Not shown when editing a saved recipe.
- **Action:** `Import` reads the page (`/api/import`) and **replaces** the draft's title, servings, prep/cook minutes, source link and blocks: one `Ingredients` group with every line parsed live by `units.ts` + `canonical.ts`, one step per instruction (no `Uses` links). Cookbook, make-ahead and holds-well are kept. Reversible: toast `Imported "Dal" — check the amounts` + `Undo` restores the exact previous draft. Toast-only undo matches block delete on a new recipe (Open decision 11) (`rule/undo-only-when-honest`).
- **YouTube link:** fills Title (video title), adds a `Video clip` block with the link's start time, keeps the empty Ingredients group and step for typing, and sets the source link (saved as `source.type: 'youtube'`). Toast `Added the video — type the ingredients and steps below.`
- **Busy:** button keeps its label with a spinner, field read-only (`rule/loading-stable-labels`). **Offline:** button disabled, hint "Importing needs a connection. You can type the recipe below."
- **Failure:** inline message under the field, draft untouched except the link is copied into Source link (`rule/no-redundant-entry`), each ending "Type the recipe below; the link is saved as its source." (`rule/error-states-recovery`): not a web link · not a web page · no recipe found on that page · page too large · the site didn't answer in time · the site refused (with its HTTP status) · couldn't reach the importer. Field keeps the link for a retry (`rule/preserve-user-input`).

---

## 4. RecipeDetail + Smart Scaler (`/r/:id`)

### Layout
- Mobile: title → meta (total time, servings, cookbook) → **`Start cooking`** (the one primary action) → Scaler → Ingredients (scaled) → Blocks in order (steps, video, notes, taste tips). Overflow: `Edit recipe`, `Move to cookbook` (author only, shown when the user has more than one cookbook), `Delete recipe`.
- Desktop: two columns — left (sticky): scaler + ingredients; right: steps and other blocks.

### Scaler
- **Servings stepper** `− 4 +` with direct numeric entry (whole servings, 1–200). At 1 the `−` is disabled with reason ("Can't go below 1 serving"); invalid typed input reverts on blur with an inline note.
- **HUD readout**: "For 10 servings · ×2.5" plus one legend line when any non-linear mode is present: "Salt, spices and leavening scale gently so bigger batches aren't over-seasoned."
- **Taste sliders** under an `Adjust taste` disclosure, showing **only** sliders whose tag appears in this recipe (none tagged → section hidden; `rule/smallest-intervention`). Each slider: 5 discrete steps *Less · A little less · Normal · A little more · More* (0.5×–1.5×), keyboard arrows + tap-to-position, `aria-valuetext` reads the label, and a `Reset taste` button.
- **Ingredient rows (scaled):** amount changes are visible (base vs scaled distinguishable), non-linear rows carry a small mode marker; "to taste" stays "to taste"; discrete rounding says so when it matters ("3 eggs · rounded from 2.5"). Each row has an info button ("Why 1¾ tsp?") opening an anchored popover with the mode, the original amount and the factor (`rule/accessible-name-required`).
- **Scope of scaler state:** servings and taste are a *view* setting, remembered per recipe on this device and carried into Cooking Mode. They do **not** change the saved recipe. The sliders *start* at the recipe's `scalingProfile` (its saved default taste); 1A needs no editor control for it.

### Actions
| Action | Consequence | Pattern |
|---|---|---|
| `Delete recipe` | Tombstone (`deleted: true`), fully restorable from Deleted recipes | No confirmation. Navigate to Home; toast "Deleted "Dal"" + `Undo` (`rule/destructive-proportional`, `rule/undo-only-when-honest`). |
| `Edit recipe` | Opens editor | Link to `/r/:id/edit`. |
| `Move to cookbook` | One recipe to another cookbook you own or collaborate on; reversible by moving back | Anchored list of your other cookbooks; act immediately, toast 'Moved "Dal" to Baking' + `Undo` (honest: moving back restores it fully). |
| `Share with the world` *(5A, development only until 5D)* | Publishes a public copy | Link to `/r/:id/share`: guests are sent to claim their account, a cook without a profile makes one first, then a full preview of what strangers see; a recipe with a source link needs "This is my own version" ticked. |
| `Save to my cookbook` *(5C, on `/world/:id`)* | A private, editable copy with "Based on a recipe by …" | One cookbook: saves at once. Several: pick one from a menu. Opens the copy; after that the button reads "Saved. Open your copy". |
| `Like` *(5C)* | Heart and count, taken back by tapping again | Answers at once; guests are told liking needs a Google account. Authors see the counts only. |
| `Report` *(5D, on `/world/:id`)* | Sends a reason and optional note to the moderator | Dialog; a second report replaces the first. Not shown on your own recipe. |
| `Stop sharing` | Removes the public copy; the recipe stays | No confirmation (sharing again is possible). Deleting a shared recipe does the same; restoring brings it back private. |
| `Start cooking` | Opens Cooking Mode with current servings and taste | Link to `/cook/:id`. |

### States
| State | Design |
|---|---|
| Loading (cold) | Skeleton with title area; resolves to error/not-found. |
| Not found / not yours | "Recipe not found" + link to Home (same message for both; no existence leak). |
| Tombstoned (deep link) | Read-only recipe with a banner "This recipe is deleted" + `Restore recipe`; `Start cooking` hidden. |
| Offline | Full recipe from cache; video blocks show a "Video needs a connection" placeholder. |
| Video blocks | Click-to-load facade (thumbnail + play) so the page doesn't load YouTube until asked; embed honors start/end. |
| Long content | Long ingredient names wrap; 50+ ingredients stay usable (group headings act as anchors). |

---

## 5. Cooking Mode (`/cook`, `/cook/:recipeId`)

### `/cook` (the Cook tab)
- **Active sessions** (recipes with progress or running timers) → `Resume`. **Running timers** listed with countdowns.
- Empty: "Nothing cooking yet" + `Pick a recipe` (link to Home) (`rule/empty-state-action`).

### Session screen (full-screen HUD, nav hidden)
- Top bar: `Exit cooking mode` (named control), recipe title, servings chip ("10 servings" — tap to adjust inline), wake-lock indicator.
- Segmented control **Ingredients | Steps** (2 options, `rule/control-matches-cardinality`). Opens on Ingredients if nothing is checked yet, otherwise on Steps.
- **Ingredients:** scaled checklist; the whole row is the tap target; checked = check icon + strikethrough (not color alone); tap again to uncheck (reversible, no confirm).
- **Steps:** one step in focus, large text; its `Uses` ingredients with scaled amounts listed under it; its timer as `Start 12:00 timer`. Big `Previous step` / `Next step` buttons in the thumb zone; swipe may be added later only as an extra to these buttons (`rule/gesture-has-control-alternative`). `All steps` toggles an overview list where any step can be jumped to and marked done.
- Text size: follows the OS setting, plus a `Larger text` toggle (switch, immediate effect).
- Overflow: `Reset progress` (clears checks and step position for this session; low stakes → act + undo toast).
- Progress (checks, current step) persists per recipe on this device; leaving and returning resumes exactly where the user was (`rule/preserve-mental-model`).
- Exit: no confirmation — nothing is lost; running timers continue in the global chip and the Cook tab.

### Wake lock
- Requested on entering a session (Screen Wake Lock API); re-requested whenever the page becomes visible again (the browser releases it when hidden).
- States: **On** — small "Screen stays on" indicator. **Unsupported or denied** (older iOS, Low Power Mode) — inline banner, not a modal: "Your screen may turn off while you cook. On iPhone, add Sagebook to your Home Screen or set Auto-Lock to Never." Dismissible per session.
- No silent-video "NoSleep" hack: modern iOS supports the API; the guidance banner is the fallback (`rule/smallest-intervention`).

### Timers (device-local, timestamp-based)
- Model: `{ id, recipeId, stepId, label, endsAt | remainingMs, paused }` in device storage; the countdown is always computed from the clock, so app switches, reloads and sleep can't drift it. Several timers may run at once, across recipes.
- Controls per timer: `+1 min`, `Pause` / `Resume`, `Stop timer` (no confirmation; low stakes).
- **Finished:** persistent alert in the HUD and the global chip ("Rice — done 2 min ago", counting up), sound (and vibration where supported) until `Dismiss`. Never auto-dismissed (`rule/time-limit-adjustable`).
- **Returning to the app after a timer ended in the background:** the alert is shown immediately with how long ago it finished.

### Notifications permission
- Never on load. On the **first** `Start timer`, the timer starts immediately and an inline prompt appears in the timer tray: benefit first — "Get an alert when this timer ends, even if you switch apps." → `Turn on alerts` (then the OS prompt) / `Not now` (`rule/permission-benefit-first`, `rule/value-before-interruption`).
- Denied: never re-prompt; Settings shows "Timer alerts are blocked — allow notifications for Sagebook in your browser settings."
- **Honest limit:** without a push server, a notification only fires while the page is still running. iOS suspends background web apps, so alerts may arrive late or only on return. The prompt and Settings copy must not promise more (see Open decision 7).

### States
| State | Design |
|---|---|
| Recipe has no steps | Steps tab: "This recipe has no steps yet" + `Edit recipe`. |
| Recipe has no ingredients | Ingredients tab hidden; opens on Steps. |
| Offline | Fully functional (cache + device timers); videos show placeholder. |
| Recipe deleted while a session exists | Session shows the tombstone banner; timers still finish. |
| Keyboard (desktop) | Tab order: Exit → segmented control → step content → Previous/Next; Space/Enter toggle checklist rows. |

---

## 6. Settings (`/settings`)

> 2026-12-29: sections are now Account, Cook profile, Look (theme, larger text, less movement), Cooking (usual servings, screen on, timer sound, vibration, alerts), The Sage (about your cooking), Your data, Install and About, with links to each at the top.

### Account
> 2026-12-30: sign-in moved to its own page, `/signin` (Google, or email and password: sign in, create, reset). Entry points for guests: the sidebar, the phone header, Settings, sharing and liking.

| Account state | Shows |
|---|---|
| Guest | What a guest risks losing + `Create account` / `Sign in`. |
| Email not confirmed | Name / email, "Confirm your email" with `I've confirmed it` and `Send it again`; checked again when the window gets focus. |
| Signed in | Name / email, `Sign out`. |

Closing the Google window is not an error. A guest signing in to an existing account sees how many recipes came along; if the connection drops, the recipes wait on the device and follow later (`docs/ARCHITECTURE.md`, "Account merge").

**Sign out** (claimed accounts only; guests get no sign-out because it would orphan their data):
- Consequence stated: "Your recipes stay in your Google account. This device will start a new guest session."
- Clears this device's cached data (privacy on shared devices).
- Blocked with reason while changes are still waiting to sync: "Some changes haven't synced yet. Connect to the internet before signing out." (unsynced writes would be lost; `rule/irreversible-action-safeguard`).
- One named confirmation: `Sign out` (`rule/destructive-names-action`).

### Claim nudge (~20 days)
`shouldNudgeClaim()` true → dot on the Settings nav item + a dismissible card at the top of CookbookHome ("Keep your recipes safe — claim your account" + `Claim account` / `Not now`). `Not now` hides it for 7 days. Never a modal, never blocks cooking (`rule/value-before-interruption`).

### Your data
- `Download my data` → JSON backup (`downloadMyData()`).
  - Busy: stable label + spinner.
  - Success: "Downloaded sagebook-backup-2026-12-10.json — your cookbooks, recipes (including deleted ones) and events."
  - Offline: works from this device's copy; says so: "Made from this device's copy — changes from other devices may be missing."
  - Error: "Couldn't create your backup." + `Try again`.
  - iOS home-screen app: file downloads may open a preview sheet; verify on device (fall back to the share sheet if needed).
- Import/restore is **not** in 1A (the Zod `parseBackup` is ready for it).

### Other rows
- Timer alerts: On / Off / Blocked (+ how to change).
- About: version, licenses.

---

## 7. Cross-cutting

- **Keyboard & focus:** every flow above completes by keyboard; popovers trap focus, close on Escape, return focus to their trigger; dialogs (only the named confirmations) do the same (`rule/keyboard-complete-flow`, surfaces > Overlays).
- **Touch targets:** ≥ 44–48 px everywhere, larger in Cooking Mode (verify in `ui-verification`).
- **Localization headroom:** segmented controls and chips must wrap or scroll, never clip (surfaces > Resilience).
- **Canonical verbs** (`rule/canonical-verb`): `Delete` = tombstone recipe / permanent cookbook (the confirmation text distinguishes them), `Restore`, `Discard` = drop unsaved edits, `Stop` = end a timer, `Exit` = leave Cooking Mode.
- Exact strings above are working copy; final wording can go through a copy pass.

---

## 8. Open decisions (need an answer before or during the build)

1. ~~Recipe photos~~ — **Resolved:** `photoUrl?: string` on `Recipe` (types, Zod, rules; Cloudinary URLs only).
2. ~~Recent sort~~ — **Resolved:** `updatedAt: Timestamp`, server time on every write (rules-checked); Home sorts by it. The editor validates `recipeDraftSchema` (no `updatedAt`).
3. ~~Moving recipes between cookbooks~~ — **Resolved:** the author may change `cookbookId` to any cookbook they own or collaborate on (also while tombstoned); collaborators can't move other people's recipes.
4. ~~`scalingProfile` meaning~~ — **Resolved:** the recipe's saved default taste (slider start positions). A cook's own slider moves and servings are device-local and never written back.
5. ~~Second-device sign-in~~ — **Resolved:** on `credential-already-in-use`, `signInWithGoogle()` signs in to the existing account when the guest has no recipes or events; otherwise it rethrows.
6. ~~Zod vs rules limits~~ — **Resolved:** `src/schemas/recipe.ts` mirrors every limit in `firestore.rules`; a drift test in `tests/firestore.rules.test.ts` writes Zod's boundary values through the emulator and fails if either side changes alone.
7. **Background timer alerts** — reliable alerts while the app is closed need Web Push sent at the right time by a server. Accept the in-page limit for 1A (honest copy), or plan a free-tier push path later.
8. ~~Claim providers~~ — **Resolved:** Google and email/password (2026-12-30).
9. **Default cookbook** — auto-create "My Cookbook" on first run (assumed here).
10. **Dampened defaults at large sizes** — no UI for `scaleMax` in 1A; event-sized scaling (Phase 2) will need it.
11. **Editor block-delete undo for new recipes** — the toast is the only undo before the first Save; acceptable, or keep a per-session editor history?

## 9. Build order & routing
1. ~~Resolve Open decisions 1–6~~ — done.
2. Build `units.ts` + `canonical.ts` (editor parsing and default modes depend on them).
3. Collect the reference photos/videos → visual direction (`impeccable`), components (`shadcn` if adopted).
4. Build in this order: shell → CookbookHome → Editor → RecipeDetail/Scaler → Cooking Mode → Settings.
5. Verify each screen with `ui-verification` (touch targets, overflow, keyboard, offline).
