---
name: Sagebook
description: An editorial cookbook on warm paper, recipes set as magazine spreads in bookcloth jackets, with a teal Sage that scales and a dark Cooking Mode.
colors:
  paper: "#f6f3ec"
  ink: "#1d1b17"
  card: "#fffdf8"
  oat: "#ece6da"
  accent: "#ebe4d6"
  muted-foreground: "#5c564b"
  border: "#ddd5c6"
  input: "#a39a89"
  paprika: "#b3361e"
  saffron: "#d99a1e"
  herb: "#3f6b3a"
  sage: "#0e6f78"
  sage-tint: "#e4f0ee"
  sage-foreground: "#ffffff"
  destructive: "#b3261e"
  selection: "#f2d6a2"
  cloth-olive: "#55663a"
  cloth-paprika: "#a8361f"
  cloth-indigo: "#2f3d6b"
  cloth-plum: "#6a2d4c"
  cloth-teal: "#0e5e66"
  cloth-saffron: "#e0a42a"
  cloth-ink: "#26231e"
  cloth-sand: "#d9c9a8"
  hud-ground: "#12110f"
  hud-card: "#1c1a17"
  hud-popover: "#1f1d19"
  hud-secondary: "#2a2722"
  hud-muted: "#24211d"
  hud-text: "#f3efe6"
  hud-muted-text: "#b4ad9f"
  hud-border: "#3a362f"
  hud-input: "#6b6457"
  hud-sage: "#5ad1d6"
  hud-sage-tint: "#10292b"
  hud-sage-foreground: "#071317"
  hud-paprika: "#f07a5f"
  hud-destructive: "#ff8a7a"
typography:
  display:
    fontFamily: "Young Serif, Georgia, serif"
    fontSize: "3.75rem"
    fontWeight: 400
    lineHeight: 1.04
    letterSpacing: "-0.025em"
  display-phone:
    fontFamily: "Young Serif, Georgia, serif"
    fontSize: "2.5rem"
    fontWeight: 400
    lineHeight: 1.04
    letterSpacing: "-0.025em"
  jacket-title:
    fontFamily: "Young Serif, Georgia, serif"
    fontSize: "2.125rem"
    fontWeight: 400
    lineHeight: 1.06
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Young Serif, Georgia, serif"
    fontSize: "2.25rem"
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Young Serif, Georgia, serif"
    fontSize: "1.5rem"
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "tnum"
  recipe-body:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.625
    fontFeature: "tnum"
  riddle:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.625
  label:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  sage-label:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 700
    lineHeight: 1.4
  readout:
    fontFamily: "Atkinson Hyperlegible Mono, ui-monospace, monospace"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.5
    fontFeature: "tnum"
rounded:
  md: "6.4px"
  lg: "8px"
  full: "9999px"
spacing:
  gutter-phone: "16px"
  gutter-wide: "32px"
  feed-column-gap: "24px"
  feed-row-gap: "40px"
  feed-row-gap-desktop: "56px"
  jacket-inset: "20px"
  jacket-inset-wide: "24px"
  section-break: "64px"
  section-break-desktop: "96px"
  touch-min: "44px"
  action-height: "48px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.card}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    height: "48px"
    padding: "0 32px"
  button-primary-compact:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.card}"
    rounded: "{rounded.lg}"
    height: "44px"
    padding: "0 16px"
  button-on-jacket:
    backgroundColor: "{colors.card}"
    textColor: "{colors.cloth-olive}"
    rounded: "{rounded.lg}"
    height: "48px"
    padding: "0 32px"
  button-outline:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    height: "44px"
  button-ghost:
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    height: "44px"
  button-ghost-hover:
    backgroundColor: "{colors.oat}"
  button-sage-round:
    textColor: "{colors.sage}"
    rounded: "{rounded.full}"
    size: "44px"
  button-sage-round-hover:
    backgroundColor: "{colors.sage}"
    textColor: "{colors.sage-foreground}"
  input:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    height: "44px"
    padding: "0 10px"
  input-search:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    height: "48px"
    padding: "0 16px 0 40px"
  chip:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    height: "44px"
    padding: "0 16px"
  chip-active:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.full}"
    height: "44px"
    padding: "0 16px"
  recipe-jacket:
    backgroundColor: "{colors.cloth-olive}"
    textColor: "{colors.card}"
    typography: "{typography.jacket-title}"
    rounded: "{rounded.lg}"
    padding: "20px"
  sage-panel:
    backgroundColor: "{colors.sage-tint}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "16px"
  nav-bottom:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.muted-foreground}"
    height: "60px"
  nav-sidebar-item-active:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "44px"
    padding: "0 12px"
  cooking-mode:
    backgroundColor: "{colors.hud-ground}"
    textColor: "{colors.hud-text}"
  cooking-timer-start:
    backgroundColor: "{colors.hud-sage}"
    textColor: "{colors.hud-sage-foreground}"
    rounded: "{rounded.lg}"
    height: "48px"
---

# Design System: Sagebook

## Overview

**Creative North Star: "The Bookcloth Spread"**

Sagebook reads like a modern food magazine bound as a cookbook. Warm off-white paper, ink type, hairline rules, and recipes set large and confident: a scrolling feed of covers on Home, a full spread when one opens. Where there is no photo, a recipe wears a bookcloth jacket, a flat field of olive, paprika, indigo, plum, teal, saffron, ink or sand with its title set in the serif. The jackets are the colour of the world; the chrome around them stays paper and ink.

Density is calm. Covers are big (4:3), rows of the feed sit 40 to 56px apart, and section breaks are generous. Colour beyond the jackets is spent on meaning: paprika says "this changed" or "this ingredient is used here", teal says "the Sage is speaking". Cooking Mode is the one dark screen, the Sage's own display, where the same roles brighten against near-black.

This world replaces two rejected ones: the cork-board Case Board and the dark Tensura / Just Add Magic slate world, both of which read as a log book. Handwritten and sketch fonts are out, and the app does not go dark outside Cooking Mode.

**Key Characteristics:**
- Paper and ink chrome; colour lives in recipe jackets and in meaning.
- One serif with one weight for titles, one hyperlegible sans for everything else, tabular numerals throughout.
- Big 4:3 covers in a feed; the first recipe is a wide feature on desktop.
- Teal belongs to the Sage; paprika marks change and connection.
- Flat at rest; the only lift is a feed card rising on hover.
- Cooking Mode alone is dark.

## Colors

A warm paper-and-ink neutral base, eight bookcloth jacket colours, and three meaning colours (paprika, teal, saffron) that are never decorative.

### Primary
- **Kitchen Ink** (#1d1b17): all body text, and the fill of every primary button. Primary actions are solid ink, not a brand colour.

### Secondary
- **Paprika** (#b3361e): marks amounts the Sage changed, the ingredient dots, the thread lines from an ingredient to its steps, lit step numbers, the "claim your account" dot in nav, and finished timers. Never a button fill, never decoration.

### Tertiary
- **Sage Teal** (#0e6f78) on **Sage Mist** (#e4f0ee): the Sage's voice. The scaler panel, scaling-mode badges, the Sage's analysis note in the editor, step-timer pills, and the running-timer chip.
- **Saffron** (#d99a1e): attention without alarm. The offline banner, the running-timer count badge, notes, and the claim-account card (as a 12% tint).
- **Herb** (#3f6b3a): taste tips only, as a tinted note.

### Neutral
- **Counter Paper** (#f6f3ec): the page ground, the bottom nav, the sidebar.
- **Card Stock** (#fffdf8): raised surfaces (inputs, chips, empty-state panels, menus, dialogs) and the light ink on dark jackets.
- **Oat** (#ece6da): secondary and muted fills, ghost-button hover.
- **Linen** (#ebe4d6): the active sidebar item and menu highlight.
- **Pencil** (#5c564b): secondary text, meta lines, inactive nav.
- **Hairline** (#ddd5c6): every rule and border.
- **Field Edge** (#a39a89): input borders, darker than a hairline so fields read as fields.
- **Burnt Red** (#b3261e): destructive actions and errors.
- **Saffron Highlight** (#f2d6a2): text selection.

### Bookcloth jackets
Olive (#55663a), Paprika cloth (#a8361f), Indigo (#2f3d6b), Plum (#6a2d4c), Teal cloth (#0e5e66) and Ink cloth (#26231e) carry Card Stock type; Saffron cloth (#e0a42a) and Sand (#d9c9a8) carry Kitchen Ink type. Each recipe gets a stable cloth from its id (starter recipes have a fixed cloth), and the feed shifts a recipe to the next cloth whenever it would repeat its neighbour's.

### Cooking Mode (the Sage's display)
Applied to the whole body, so menus and toasts opened from Cooking Mode share it: Night Counter ground (#12110f), Night Card (#1c1a17), Night Popover (#1f1d19), Steam text (#f3efe6), Ash secondary text (#b4ad9f), Night Rule borders (#3a362f), Bright Sage (#5ad1d6) on Deep Sage (#10292b), Warm Paprika (#f07a5f) and Soft Alarm (#ff8a7a). Primary buttons invert to Steam on Night Counter.

### Named Rules
**The Sage Owns Teal Rule.** Teal (#0e6f78, #5ad1d6 in Cooking Mode) belongs only to the Sage: scaling, analysis, and its timers. The only other teal in the app is the logo leaf, the teal bookcloth, and the keyboard focus ring. Never use teal for a generic link, button or highlight.

**The Paprika Means Change Rule.** Paprika marks what the Sage changed and what connects an ingredient to its steps: changed amounts, ingredient dots, threads, lit step numbers. If nothing changed or connects, nothing is paprika.

**The Ink Action Rule.** Primary buttons are solid ink with Card Stock text. On a jacket, the primary action inverts the cloth: the button takes the cloth's ink colour as its fill and the cloth colour as its text, so it reads on every cloth.

## Typography

**Display Font:** Young Serif (with Georgia, serif)
**Body Font:** Atkinson Hyperlegible Next (with system-ui, sans-serif)
**Label/Mono Font:** Atkinson Hyperlegible Mono (with ui-monospace), for numbers in Cooking Mode and timers

**Character:** A soft, sturdy old-style serif gives every recipe title the weight of a printed headline; Atkinson Hyperlegible keeps amounts and steps readable at arm's length in kitchen light. All fonts are self-hosted so the PWA renders offline.

### Hierarchy
- **Display** (400, 2.5rem phone to 3.75rem from 640px, line-height 1.04, tracking -0.025em): the recipe title on its spread.
- **Jacket title** (400, 2.125rem phone, 1.75rem at 640px, 1.625rem at 1024px, line-height 1.06): titles set on a jacket cover, clamped to four lines. The desktop feature cover grows to 2.25rem then 3rem.
- **Headline** (400, 1.875rem to 2.25rem, line-height 1.25): page titles, "Ingredients", "Method", "From the Sagebook kitchen".
- **Title** (400, 1.5rem, line-height 1.25): a photo card's title below its cover; the feature grows to 2.75rem on desktop.
- **Body** (400, 1rem, line-height 1.5): interface text. Recipe ingredients and steps run larger (1.0625rem, line-height 1.625).
- **Riddle** (400 italic, 1.125rem on the spread, 1rem on cards): each recipe's riddle or tagline, always italic, in Pencil on paper or at 85% opacity on a jacket.
- **Label** (400, 0.875rem): meta lines (time, servings, cookbook), chips, helper text. The Sage's own label is 0.8125rem bold in teal.
- **Readout** (Atkinson Hyperlegible Mono, 600): amounts and countdowns in Cooking Mode and timers. Cooking Mode's current step is set at 1.5em, weight 500, in an 18 to 20px container.

### Named Rules
**The One Weight Rule.** Young Serif has one weight (400) and font synthesis is off. Never set the serif bold or italic; hierarchy in the serif comes from size alone.

**The Tabular Rule.** Numerals are tabular everywhere, so scaled amounts and timers do not jitter.

**The No Hand Rule.** No handwritten, sketch or script faces. Two families (plus the matching mono) are the whole type system.

## Layout

Mobile first. Below 1024px: a sticky 56px paper header with the wordmark, content in a single column with 16px gutters (32px from 640px), and a fixed 60px bottom nav with four icon-and-label destinations. From 1024px: a fixed 256px sidebar (wordmark, destinations, cookbooks, running timers) replaces header and bottom nav; content sits in a centred column, 1152px wide on Home and 1024px elsewhere.

The Home feed is a grid: one column on phones, two from 640px, three from 1024px, with 24px column gaps and 40px row gaps (56px on desktop). The first recipe spans the row as a feature: on desktop its cover takes 7 of 12 parts on the left and its words take 5 on the right, bottom-aligned. "From the Sagebook kitchen" follows after a hairline rule and a 64px break (96px on desktop).

A recipe opens as a spread: on a jacket the header is a full-bleed cloth field on phones and an inset panel from 640px; with a photo, the photo sits beside the title on desktop (6:5). Below, ingredients and method sit side by side from 1280px (5:7), stacked otherwise, with the Sage's scaler above the ingredients.

Every touch target is at least 44px; primary actions are 48px tall and full-width on phones. The fixed bottom chrome reserves scroll padding so focus never hides behind it.

## Elevation & Depth

Flat by default. Depth comes from the jackets' colour against paper, Card Stock against Counter Paper, and hairline rules. Shadows appear only where something lifts or floats.

### Shadow Vocabulary
- **Cover lift** (`box-shadow: 0 14px 28px -16px rgb(29 27 23 / 0.45)`): under a feed card's cover while hovered, with the card rising 3px.
- **Floating layer** (Tailwind `shadow-md` plus a 1px ring at ink 10%): dropdown menus and popovers.

### Named Rules
**The Lifted Card Rule.** Surfaces are flat at rest. A feed card rises 3px and casts its soft offset shadow only on hover; no glow, no coloured shadow, no permanent drop shadows on panels.

## Shapes

Gently rounded rectangles (8px) for covers, jackets, buttons, inputs, notes, panels and empty states; slightly tighter corners (6.4px) for items inside them (nav items, menu items, timer rows). Pills (fully rounded) are a deliberate exception for the search field, filter and cookbook chips, step and mode tags, the Sage's round plus/minus scaler buttons, and the ingredient-dot hit area. Covers are always 4:3. Borders are 1px hairlines; the unused-ingredient dot is a dashed 1.5px paprika ring.

## Components

### Buttons
Solid and quiet: ink blocks with no gradient, no shadow.
- **Shape:** gently rounded (8px).
- **Primary:** Kitchen Ink fill, Card Stock text, medium weight; 44px for in-page actions, 48px with 32px side padding for the main action of a page (Start cooking, Save to my cookbook). Hover lightens to 80% ink; press nudges down 1px.
- **On a jacket:** the primary action inverts the cloth's colours (cloth ink fill, cloth colour text).
- **Outline:** Card Stock fill, hairline border, oat hover. Used for secondary actions and the options button.
- **Ghost:** no fill, oat on hover. Cancel, Not now, New cookbook.
- **Destructive:** Burnt Red text on a 10% red tint.
- **Focus:** teal ring at 50% with a 3px spread.

### Chips
- **Style:** pills, 44px tall, 16px side padding, 14px text; Card Stock fill with a hairline border.
- **State:** active chips (selected cookbook, pressed filter) fill solid ink with paper text and go semibold; inactive chips darken their border on hover. Cookbook chips scroll horizontally on phones only; on desktop the sidebar lists cookbooks.

### Cards / Containers
- **Recipe card:** a 4:3 cover (photo, or jacket with the title on it) with the riddle, time and servings below, no card frame. The whole card is one link.
- **Panels and empty states:** Card Stock with a hairline border, 8px corners, 20px padding.
- **Tone notes:** a 12% tint of the tone colour on Card Stock with a 45% tone border. Saffron for notes and the claim card, paprika for deleted notices and ingredient-step tags, herb for taste tips.
- **Shadow Strategy:** none at rest; see Elevation.

### Inputs / Fields
- **Style:** Card Stock fill, 1px Field Edge border, 8px corners, 44px tall in forms.
- **Search:** a 48px pill with a leading search icon, the first thing under the page title on Home.
- **Focus:** the border turns teal and a 3px teal ring at 50% appears.
- **Error / Disabled:** Burnt Red border with a 20% red ring; disabled fields fade to 50%.

### Navigation
- **Bottom nav (phones):** paper at 95% with a light blur and a top hairline; four destinations, icon over a 12px label, 60px tall. Active is ink and bold with a heavier icon stroke; inactive is Pencil.
- **Sidebar (desktop):** 256px of paper with a right hairline; 44px items with 6.4px corners, Linen fill when active. Cookbooks follow under a hairline heading; running timers sit at the bottom.
- **Markers:** a saffron count badge on Cook for running timers, a paprika dot on Settings for the claim nudge, each with screen-reader text.

### Bookcloth Jacket (signature)
A flat cloth-coloured field, 4:3, with the recipe title in the serif set in its top-left and an optional imprint line at the foot (a thin rule, then the cookbook name or "Sagebook kitchen"). It stands in for a photo wherever one is missing, and on a recipe's spread the whole header becomes the jacket.

### The Sage's Scaler (signature)
A Sage Mist panel with a teal hairline: a small bold teal label with the leaf mark, round teal-outlined minus and plus buttons around a servings field, and the Sage's explanation of what changed. Non-linear scaling modes show as small teal-outlined pill badges beside an amount. Changed amounts in the ingredient list turn paprika.

### Ingredient Threads (signature)
Each ingredient has a 10px paprika dot (dashed and hollow when no step uses it). Tapping it draws a 1.75px paprika line to the steps that use it over 420ms, lights those step numbers in paprika and tags them. Reduced motion shows the line at once.

### Cooking Mode (the Sage's display)
The one dark screen: Night Counter ground, Steam text, Bright Sage for its voice. A row of thin pills tracks the steps (current in Steam, done in Bright Sage, the rest at 20%); the current step reads at 1.5em; ingredients for the step sit in a Deep Sage panel with Warm Paprika dots and mono amounts; the timer start button is solid Bright Sage; timers show as dials that turn Warm Paprika when finished.

## Do's and Don'ts

### Do:
- **Do** keep the chrome paper (#f6f3ec) and ink (#1d1b17), and let recipe jackets carry the colour.
- **Do** give every photo-less recipe a bookcloth jacket with its title in Young Serif, and keep covers at 4:3.
- **Do** make primary buttons solid ink; on a jacket, invert the cloth's colours for the primary action.
- **Do** reserve teal (#0e6f78, #5ad1d6 in Cooking Mode) for the Sage: scaling, analysis and its timers.
- **Do** use paprika (#b3361e) only for changed amounts, ingredient dots, threads and lit steps.
- **Do** use pills for the search field, chips and tags, and 8px corners for everything else.
- **Do** set the riddle in italic wherever a recipe shows one.
- **Do** keep touch targets at 44px or more and the main action at 48px.
- **Do** keep Cooking Mode as the one dark screen.

### Don't:
- **Don't** bring back handwritten or sketch fonts, or the dark slate Tensura / Just Add Magic world, or the cork-board Case Board.
- **Don't** make any screen other than Cooking Mode dark.
- **Don't** set Young Serif bold or italic; it has one weight and font synthesis is off.
- **Don't** use teal for generic links, buttons or highlights.
- **Don't** use paprika as a button fill or a decorative accent.
- **Don't** add glows, coloured shadows, or shadows on panels at rest.
- **Don't** carry meaning by colour alone; every dot, badge and changed amount also has text or shape.
