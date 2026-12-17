# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Anyone who cooks at home and keeps their own recipes: a public, installable app (PWA), not only a private household tool. The main scene is a phone propped on the counter while cooking, often with messy hands; browsing, planning and editing also happen on a laptop.

## Product Purpose
Sagebook is a personal cookbook that fixes three everyday problems:
1. Scaling a recipe without ruining it: five scale modes (linear, dampened, discrete, leavening, fixed) so garlic, salt and baking powder don't simply multiply.
2. Cooking without fighting the phone: a hands-free Cooking Mode with screen wake lock, timers that survive app switches, and alerts when they end.
3. Owning your recipes at no cost: free to run, no card, installed from the browser, with a full data export.

Success: someone imports or types a family recipe, scales it for a different crowd, and cooks it start to finish from Cooking Mode without touching anything but the next step.

## Positioning
A recipe book with a knowledgeable assistant inside it. The book holds personal, handwritten-feeling recipes; the assistant (the "sage") analyses them: it parses ingredient lines, picks the right scale mode per ingredient, and runs the kitchen readout while you cook. Generic recipe apps multiply everything linearly and feel like a database.

## Operating Context
- Recipes are typed in a block editor (ingredient groups, steps, video clips, notes and taste tips) or imported from a recipe page or YouTube link, with manual entry as the fallback.
- Cooking Mode runs during real cooking: large text, tap-to-check steps, several timers at once.
- Works offline once loaded; sign-in starts as a guest and can be linked to Google.
- Later phases: party and wedding event planning with shopping lists (Phase 2), cookbook sharing by link (Phase 3).

## Capabilities and Constraints
- Stack: React + Vite + TypeScript + Tailwind + shadcn/ui, Firebase (Auth + Firestore, free plan), Cloudflare Pages, Cloudinary free tier. Zero running cost is a hard constraint.
- Mobile-first: bottom navigation on phones, sidebar on desktop.
- Every scale mode stays overridable with one tap in the editor.
- Open: a per-recipe riddle or tagline (see Brand Commitments) needs a field in the recipe data model; not built yet.

## Brand Commitments
- Name: **Sagebook** (final). The logo is not designed yet.
- Strong, original homage to two references, confirmed by the user:
  - *Just Add Magic*: a warm, handmade, enchanted family recipe book; each recipe a page with its own character.
  - *That Time I Got Reincarnated as a Slime* (Great Sage / Raphael): a crisp analytical voice and HUD for knowledge, scaling readouts and Cooking Mode.
- Binding split (user, 2026-12-17): the logo idea and the way a recipe is written come from *Just Add Magic* (a hand-lettered recipe page: drawn title, a rhyme, "Ingredients:", "Directions:"); the style, colour dynamic and effects come from the *Tensura* season-4 opening (slate and lilac-white, hairline rings and clock numerals, diamond lattices, hard diagonal cuts, rare signal colours). Recipes are light pages on the dark world. The cork-board "Case Board" look was rejected as too plain.
- Never copy either show's logos, characters, artwork or fictional ingredient names.
- Each recipe can carry a short riddle or tagline, like the show's recipe rhymes; designs make room for it.
- Reference material: `frontend-material/` (Tensura season 4 opening video) and reference images the user shared in chat (show recipe pages, spice jars, a promo poster).

## Evidence on Hand
No real users, testimonials, ratings or usage numbers exist yet. Do not invent any.

## Product Principles
1. The recipe is the user's own page; the app frames it, never buries it.
2. The sage explains its arithmetic: show why an amount changed, not just the new number.
3. While cooking, nothing competes with the current step and the running timers.
4. Free and portable: nothing locks the user's recipes in.

## Accessibility & Inclusion
Used one-handed, at arm's length, in kitchen light: large touch targets, readable type from a distance, full keyboard use on desktop, and no meaning carried by colour alone.
