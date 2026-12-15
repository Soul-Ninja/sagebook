---
version: 1
slug: "src-pages-recipedetail-tsx"
primary_target: "src/pages/RecipeDetail.tsx"
related_targets: ["src/components/shell/AppShell.tsx","src/pages/CookbookHome.tsx"]
---

## Scope
The whole Sagebook app (Operate mode): shell and navigation, Home, recipe page, editor, Cooking Mode, Settings. Recipe page is the lead surface.

## Audience and job
Home cooks, phone on the counter, messy hands; desktop for browsing and editing. Find a recipe, scale it, cook it.

## Constraints
Standard web controls only; keep every existing behaviour, route, label and state. Self-hosted fonts (offline PWA). Light theme: kitchen daylight.

## Direction contract
THESIS: Your recipes are cards pinned to a corkboard and the sage strings each ingredient to the steps that use it. Refuses the category default of a white page, hero photo and checklist.
OWN-WORLD: Cork ground #c99a68 with a fine dot grain; walnut frame #2a1d15 for nav and sidebar; index-card white #fbfaf6 with one pale red rule under the title; pin red #c2352b for primary and selection; Sage teal #1d6f7a for analysis notes; sticky-note green #9bd36d and pink #f5a8c8 for riddles and step tags. Shantell Sans for titles and riddles, Atkinson Hyperlegible Next for UI, Atkinson Hyperlegible Mono for amounts and the sage's maths.
STORY: The cook sees their recipe as a personal card, understands why each amount changed, taps an ingredient to see where it goes, and starts cooking.
FIRST VIEWPORT: Phone: walnut-framed cork board; recipe index card fills the width; marker title top-left, riddle sticky note to its right; Sage servings note with stepper and the "×2 · garlic ×1.6" readout; ingredient rows with a red pin each; Start cooking is the red primary button directly under the meta line.
FORM: The Case Board, candidate 5 of 7. seed:570b6a27f73a0aa9. Signature interaction: ingredient threads, tap a pin and red thread runs to the steps that use it (solid used, dashed unused). Motion: the thread draws in once along its path.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved
Recipe riddle field added in this build; app icon PNGs still the old ones (no image converter on this machine).
