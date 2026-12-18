---
version: 1
slug: "src-pages-cookbookhome-tsx"
primary_target: "src/pages/CookbookHome.tsx"
related_targets: ["src/pages/RecipeDetail.tsx","src/components/shell/AppShell.tsx"]
---

## Scope
The whole Sagebook app (Operate mode): shell, Home (now a scrolling recipe feed with starter recipes), recipe page, editor, Settings, Deleted. Cooking Mode stays the dark Sage display. Replaces the Tensura / Just Add Magic world, which the user rejected as "a log book with a stupid UI" (2026-12-18).

## Audience and job
Home cooks, phone on the counter; desktop for browsing and editing. Scroll many recipes, open one, scale it, cook it; save a starter recipe into their own cookbook.

## Constraints
Keep every route, behaviour, label and state. Self-hosted fonts. Keep ingredient threads, the Sage scaler and the dark Cooking Mode. No real food photos available: recipes without a photo get a coloured jacket panel; starter recipes are original, written for Sagebook.

## Direction contract
THESIS: A modern food-magazine cookbook: recipes as big, confident editorial pieces in a scrolling feed. Refuses the log-book card list and the costume worlds before it.
OWN-WORLD: Warm off-white paper #f6f3ec, ink #1d1b17, hairline rules #ddd5c6; primary actions in solid ink; paprika #b3361e marks changed amounts and threads; deep teal #0e6f78 is the Sage. Photo-less recipes wear a bookcloth jacket (olive, paprika, indigo, plum, teal, saffron, ink) with the title set in the serif. Young Serif for titles, Atkinson Hyperlegible Next for everything else, tabular numerals. Radius 8px, no glow, soft offset shadows only on lifted cards.
STORY: The cook scrolls a feed of their recipes and the Sagebook kitchen's, opens one like a magazine spread, lets the Sage scale it, and starts cooking or saves a starter to their cookbook.
FIRST VIEWPORT: Phone: paper header with wordmark and Add; search field; cookbook chips; the first recipe as a full-width jacket or photo (4:3) with its serif title below, riddle in italic, time and servings. Desktop: sidebar left; the first recipe as a wide feature (jacket left, title right), then a three-column grid.
FORM: seed: none (pinned). User chose "Editorial cookbook: like a modern food magazine (NYT Cooking / Bon Appétit feel): warm off-white, big recipe photos, a confident serif for titles, calm spacing. The Sage stays only as a cyan accent for scaling and a dark Cooking Mode." First surface pinned by the request "make it like a scrolling website were people can see multiple recipe" and the answer "Yes, add starter recipes: about 8 original recipes written for Sagebook, with an 'Explore' section under yours. Each can be saved into your cookbook." Pill-shaped search and chips are a deliberate exception to the 8px radius. Signature: the bookcloth jacket cards; the Sage's teal scaler panel.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved
App icon PNGs not regenerated (no image converter). Real photos for starter recipes.
