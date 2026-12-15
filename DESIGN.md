---
name: Sagebook
description: A personal cookbook pinned to a corkboard, with a sage who strings each ingredient to the steps that use it.
colors:
  cork: "#c99a68"
  cork-deep: "#b8875a"
  walnut: "#2a1d15"
  walnut-foreground: "#f3e6d3"
  pin: "#b8322a"
  primary-foreground: "#fffaf4"
  sage: "#1a6874"
  sage-tint: "#e6f2f3"
  note-green: "#a6d97a"
  note-pink: "#f6b3cf"
  note-yellow: "#f7dd72"
  rule: "#eba7a2"
  card: "#fbfaf6"
  secondary: "#efe8dc"
  muted: "#f1ebe1"
  muted-foreground: "#4d3727"
  accent: "#f4e3dc"
  accent-foreground: "#6e1e18"
  destructive: "#a3241c"
  border: "#e2d7c7"
  input: "#8f7a66"
  sidebar-accent: "#3d2b1f"
  sidebar-border: "#4a3628"
typography:
  display:
    fontFamily: "Shantell Sans, Comic Sans MS, cursive"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Shantell Sans, Comic Sans MS, cursive"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.25
  title:
    fontFamily: "Shantell Sans, Comic Sans MS, cursive"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.4
  riddle:
    fontFamily: "Shantell Sans, Comic Sans MS, cursive"
    fontSize: "1.05rem"
    fontWeight: 400
    lineHeight: 1.375
  body:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  amount:
    fontFamily: "Atkinson Hyperlegible Mono, ui-monospace, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
    fontFeature: "tnum"
  label:
    fontFamily: "Atkinson Hyperlegible Mono, ui-monospace, monospace"
    fontSize: "0.75rem"
    fontWeight: 600
    letterSpacing: "0.06em"
rounded:
  note: "2px"
  card: "4px"
  sage: "6px"
  lg: "6px"
  full: "9999px"
spacing:
  page-x: "16px"
  page-x-sm: "32px"
  card-x: "16px"
  card-x-lg: "40px"
  card-top: "28px"
  touch: "44px"
  touch-lg: "48px"
components:
  button-primary:
    backgroundColor: "{colors.pin}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.lg}"
    height: "48px"
    padding: "0 32px"
  button-outline:
    backgroundColor: "{colors.card}"
    textColor: "{colors.walnut}"
    rounded: "{rounded.lg}"
    height: "44px"
  button-sage:
    backgroundColor: "{colors.sage}"
    textColor: "#ffffff"
    rounded: "{rounded.lg}"
    height: "48px"
  button-sage-toggle:
    backgroundColor: "{colors.card}"
    textColor: "{colors.sage}"
    rounded: "{rounded.lg}"
    height: "48px"
    width: "100%"
  button-sage-toggle-pressed:
    backgroundColor: "{colors.sage-tint}"
    textColor: "{colors.sage}"
  index-card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.walnut}"
    rounded: "{rounded.card}"
    padding: "28px 16px 32px"
  sage-note:
    backgroundColor: "{colors.sage-tint}"
    textColor: "{colors.sage}"
    rounded: "{rounded.sage}"
    padding: "16px"
  sticky-note:
    backgroundColor: "{colors.note-green}"
    textColor: "{colors.walnut}"
    rounded: "{rounded.note}"
    padding: "12px"
  chip:
    backgroundColor: "{colors.card}"
    textColor: "{colors.walnut}"
    rounded: "{rounded.note}"
    height: "44px"
    padding: "0 14px"
  chip-active:
    backgroundColor: "{colors.note-yellow}"
    textColor: "{colors.walnut}"
  nav-bar:
    backgroundColor: "{colors.walnut}"
    textColor: "{colors.walnut-foreground}"
    height: "60px"
  sidebar-item-active:
    backgroundColor: "{colors.sidebar-accent}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.lg}"
    height: "44px"
  input:
    backgroundColor: "{colors.card}"
    textColor: "{colors.walnut}"
    rounded: "{rounded.lg}"
    height: "44px"
---

# Design System: Sagebook

## Overview

**Creative North Star: "The Case Board"**

Every recipe is an index card pinned to a cork board, framed in walnut. The cook's own words sit on white card stock in a marker-like hand; the sage's analysis sits beside them in teal-framed notes set in a crisp mono, and red thread runs from an ingredient's pin to every step that uses it. The board is the page, the card is the recipe, and nothing is a flat white screen with a hero photo.

The system is warm and handmade at the surface (cork grain, push pins, sticky notes set slightly askew) and exact underneath (tabular mono amounts, a single teal for every piece of reasoning, 44px touch targets everywhere). Light only: kitchen daylight. Depth is physical, paper lifted off cork, never glassy or glowing.

The signature is the ingredient thread: tap a pin and a red thread draws once along its path to the step pins it feeds; a dashed hollow pin means the ingredient is not used in any step yet.

**Key Characteristics:**
- Cork ground with a two-field dot grain; walnut chrome for navigation.
- Index cards on white stock with one pale red rule under the title, a red push pin at top centre.
- Pin red is the only action colour; Sage teal is the only analysis colour.
- Sticky notes (green, pink, yellow) carry the human asides: riddles, taste tips, notes, step tags, banners.
- Three faces with fixed jobs: Shantell Sans for the cook's voice, Atkinson Hyperlegible Next for UI, Atkinson Hyperlegible Mono for numbers and the sage.

## Colors

A warm wood-and-paper palette with two saturated voices: pin red for action and selection, Sage teal for reasoning.

### Primary
- **Push-Pin Red** (pin): primary buttons (Start cooking, Add recipe, Next step), push-pin heads, the ingredient thread, the selected step outline in Cooking Mode, the border of a finished timer. Text on it is **Warm Paper White** (primary-foreground).

### Secondary
- **Sage Teal** (sage): everything the sage says. Frames the servings scaler, the "why this amount" popover and Cooking Mode's per-step ingredient list; colours the scale-mode tags, factor readouts, timer countdowns, Cooking Mode's step count, All steps link and Mark-step-done toggle, and the focus ring. Its tint (sage-tint) fills sage notes, timer rows and inline timer tags.

### Tertiary
- **Sticky Green** (note-green): riddles and taste tips.
- **Sticky Pink** (note-pink): step tags in thread results, the deleted-recipe banner, a finished timer's fill, the claim-account dot on Settings.
- **Sticky Yellow** (note-yellow): plain notes, the claim-account card, alert prompts, the offline bar, the active filter chip, the timer-count badge, and text selection.

### Neutral
- **Cork** (cork) with **Deep Cork** (cork-deep): the page ground behind everything, a dot grain of two offset fields (7px and 11px).
- **Walnut** (walnut): the frame. Mobile header, bottom nav and desktop sidebar fill; also all body text, since foreground is the same walnut. **Walnut Cream** (walnut-foreground) is text on the frame; **Walnut Lit** (sidebar-accent) and **Walnut Seam** (sidebar-border) mark the active sidebar item and its dividers.
- **Card Stock** (card): index cards, popovers, inputs, inactive chips. Also the page background token, because components sit on card, not cork.
- **Ruled Red** (rule): the single 2px line under an index card's title.
- **Linen** (secondary, muted) and **Blush** (accent, accent-foreground): quiet fills for ghost-button hover, checked ingredients, and the pin button hover.
- **Brown Ink** (muted-foreground): secondary text, meta lines, struck-through base amounts.
- **Parchment Line** (border) for dividers between ingredient rows and sections; **Pencil** (input) for input strokes.
- **Oxblood** (destructive): validation messages and the delete action.

### Named Rules
**The Two Voices Rule.** Pin red means "act here" or "this is selected"; Sage teal means "the sage is reasoning". Never swap them, and never introduce a third saturated accent for either job.

**The Paper Sits On Cork Rule.** Cork is only ever the page behind cards. Content, inputs and dialogs sit on card stock, never directly on the grain.

## Typography

**Display Font:** Shantell Sans (with Comic Sans MS, cursive)
**Body Font:** Atkinson Hyperlegible Next (with system-ui, sans-serif)
**Label/Mono Font:** Atkinson Hyperlegible Mono (with ui-monospace, monospace)

**Character:** A friendly marker hand for everything the cook wrote, set against a hyperlegible sans for the interface and its mono sibling for every quantity and every word of the sage. All three are self-hosted variable woff2 files so the PWA renders offline.

### Hierarchy
- **Display** (Shantell Sans 700, 1.875rem on phones, 2.25rem from 640px, tight leading, -0.025em): the page title on every screen, the recipe title on its card. Balanced wrapping, breaks anywhere rather than overflowing.
- **Headline** (Shantell Sans 700, 1.5rem): section heads inside a card (Ingredients, Method), recipe titles on Home cards, empty-state titles.
- **Title** (Shantell Sans 700, 1.125rem): step headings, ingredient group names, sticky-note card heads, editor block labels.
- **Riddle** (Shantell Sans italic, 0.95rem phone / 1.05rem wide, snug leading): the recipe riddle and taste tips, always on a sticky note.
- **Body** (Atkinson Hyperlegible Next 400, 1rem, 1.5): instructions, ingredient names, all UI copy. Cooking Mode steps scale up to 1.5em of an 1.125rem or 1.25rem base. Scale-mode badges on ingredient rows are 0.75rem in normal case (not the uppercase label), with a 2px-radius teal outline at 40%.
- **Step Heading** (Shantell Sans 700, 1.25rem, with the count in Atkinson Hyperlegible Mono 400 at 1rem in Sage teal, as "Step 4 / 4"): the current step in Cooking Mode, sharing its row with a teal underlined All steps link.
- **Amount** (Atkinson Hyperlegible Mono, 0.875–1.25rem, tabular): every quantity, time, serving count, factor ("×2 · garlic ×1.6"), countdown and meta line. A changed amount goes semibold with the base struck through beside it.
- **Label** (Atkinson Hyperlegible Mono 600, 0.75rem, 0.06em, uppercase, Sage teal): the name line of a sage note only ("Sage · Servings", the scale-mode name in the why-popover).

### Named Rules
**The Whose Words Rule.** Shantell is the cook's hand (titles, riddles, tips); Mono is the sage's arithmetic; Next is the app. If a string is a number, it is Mono.

## Layout

Mobile first. Below 1024px a walnut header carries the logo, content sits in a centred column (max 64rem, 16px gutters, 32px from 640px), and a fixed walnut bottom nav of four equal items (60px tall plus safe area) holds the thumb zone. From 1024px the bottom nav and header give way to a fixed 256px walnut sidebar with destinations, the cookbook list and the running-timers tray; content gains 40px top padding.

Most screens are one index card on the cork. Home and the recipe page lay out their own cards: Home is a grid of recipe cards (1 column, 2 from 640px, 3 from 1280px; 20px column gap, 24px row gap); the recipe page is one large card: title over the pale red rule, then the mono meta line at full width, then a row with Start cooking (full width on phones) beside the riddle note (9.5rem on phones, 18rem from 640px), then a 2fr/3fr ingredients/method split from 1024px, stacked on phones. Cooking Mode drops all chrome and keeps a sticky step dock at the bottom.

Fixed bottom chrome is respected everywhere: scroll padding of 14rem on phones keeps focus clear of nav, timer chip and save bar; toasts lift to sit above them. Every interactive target is at least 44px, primary cooking controls 48–56px.

## Elevation & Depth

Depth is physical paper on cork: soft drop shadows tinted with walnut, never neutral grey, never glows. Cards lift, sticky notes peel, pins cast a small shadow. Hover on a recipe card lifts it 2px and deepens its shadow.

### Shadow Vocabulary
- **Card lift** (`box-shadow: 0 1px 0 color-mix(in oklab, var(--cork-deep), black 18%), 0 8px 18px -6px rgb(42 29 21 / 0.35)`): every index card at rest.
- **Card raised** (`box-shadow: 0 14px 24px -10px rgb(42 29 21 / 0.45)`): recipe card on hover, with a 2px rise.
- **Sticky peel** (`box-shadow: 0 6px 10px -4px rgb(42 29 21 / 0.35)`): every sticky note.
- **Pin cast** (`box-shadow: 0 2px 2px rgb(42 29 21 / 0.35)`): push-pin heads.
- **Chip lift** (`box-shadow: 0 2px 4px -1px rgb(42 29 21 / 0.3)`): filter and cookbook chips.
- **Frame shade** (`0 -6px 16px -8px rgb(42 29 21 / 0.5)` above the bottom nav; `6px 0 18px -10px rgb(42 29 21 / 0.6)` beside the sidebar): the walnut frame sits over the board.

### Named Rules
**The Walnut Shadow Rule.** Every shadow is tinted rgb(42 29 21), the walnut, so paper reads as lit by the same warm room.

## Shapes

Paper is nearly square: index cards round 4px, sticky notes and chips about 2px, sage notes 6px. Buttons and inputs keep the 6px base radius. Pins, stepper buttons and badges are full circles. Paper may tilt: the recipe riddle sits at 2deg (1.5deg wide), taste tips at -1deg, recipe thumbnails at 2deg inside a 4px white photo border; the recipe photo carries an 8px white border like a print.

The push pin is the recurring silhouette: a 14px domed red head (radial highlight from #e86a5f to the pin to #7d1d17) at the top centre of every index card, on every ingredient row, on each step heading (12px), and as the active marker in the bottom nav. An unused ingredient's pin is a hollow dashed red ring.

## Components

### Buttons
Tactile and plain; the colour says what it does.
- **Shape:** gently rounded (6px).
- **Primary:** pin red with warm white text; 44px minimum, 48px for Start cooking (full width on phones, 32px side padding wide), 56px for Next step.
- **Hover / Focus:** primary fades to 80%; focus is a 3px Sage teal ring at half strength; press nudges 1px down.
- **Outline / Ghost:** card stock with parchment border, or transparent, both hovering to linen. Sage steppers are circular outline buttons in teal that fill teal on hover.
- **Sage:** Cooking Mode only. Start timer is filled teal (48px). Mark step done is a full-width 48px outline toggle with a 2px teal border, teal text and a leading check icon; hover and the pressed (done) state fill it with teal tint and the label reads "Done". Next step in the bottom dock stays the screen's single pin-red primary.

### Chips
- **Style:** near-square (2px) card-stock tabs with a chip lift shadow, 44px tall, 14px side padding.
- **State:** active or pressed turns sticky yellow with a walnut border and semibold text; hover tints yellow at 60%.

### Cards / Containers
- **Corner Style:** 4px.
- **Background:** card stock on cork.
- **Shadow Strategy:** card lift at rest, card raised on hover (Home only).
- **Border:** none; a 2px pale red rule under the title area.
- **Internal Padding:** 16px sides on phones, 32px from 640px, 40px for the recipe card from 1024px; 24–28px top to clear the pin.

### Inputs / Fields
- **Style:** card stock with a pencil-brown 1px stroke, 6px radius, 44–48px tall; search carries a leading icon. The riddle field is itself a green sticky note in the hand face.
- **Focus:** border turns Sage teal with a 3px teal ring at half strength.
- **Error / Disabled:** oxblood border and message; disabled at half opacity.

### Navigation
- **Style:** solid walnut. Bottom nav: icon over label, 0.75rem, cream at 80% at rest, white and semibold when current, with a small pin head beside the icon. Sidebar: 44px rows, current row lit walnut with a seam border; cookbook list beneath a Shantell heading.
- **Badges:** timer count in a yellow mono pill; claim nudge as a pink dot. Both carry screen-reader text.

### Sage Note (signature)
A 2px Sage teal frame on teal tint, 6px radius, headed by the uppercase mono label. Holds the servings stepper with a live factor readout, one worked example ("garlic: 2 → 3 (dampened)") with a plain-language reason, and the Adjust taste disclosure. The same frame is the why-this-amount popover and Cooking Mode's ingredients-for-this-step list.

### Sticky Note
Green by default, pink or yellow by tone, walnut text, peel shadow, near-square corners. Used for the riddle (pinned with a 12px pin), taste tips, notes, the deleted banner, the claim card, the alerts prompt and pink "Step 3" tags.

### Ingredient Thread (signature)
Each ingredient row leads with its pin in a 44px round hit area. Tapping it selects the row (pin scales 1.25 with a soft red ring), lights the matching step pins (others drop to 40% grey), adds a pink tag with the ingredient's name to those steps, lists "Used in Step n" links under the row, and draws a 2px round-capped red thread from the pin to each step pin. On phones the thread hangs down the left margin in a gentle bow; side by side it drops to the row's bottom rule, runs along it to the row's end, then curves across to the step pin, so it never covers the ingredient's words. It draws once in 420ms on cubic-bezier(0.16, 1, 0.3, 1) and appears instantly under reduced motion. It is decorative; the same links exist as text.

### Timer Row
Teal-tint row with teal border and mono countdown; finished timers turn pink with a pin-red border and become alerts until dismissed. On phones the most urgent timer floats above the bottom nav as a chip.

## Do's and Don'ts

### Do:
- **Do** put every recipe, form and dialog on an index card (card stock, 4px, card lift, pin at top centre) over the cork.
- **Do** set every number in Atkinson Hyperlegible Mono with tabular figures.
- **Do** frame anything the sage computes or explains in a sage note, with the uppercase mono label as its name line.
- **Do** use pin red for the one primary action on a screen and for selection; use pin heads, not checkmarks, as the board's markers.
- **Do** keep touch targets at 44px minimum and cooking controls at 48–56px.
- **Do** tint every shadow with walnut, rgb(42 29 21).
- **Do** let paper tilt by 1–2 degrees only for human asides (riddle, taste tip, thumbnail), never for structure.

### Don't:
- **Don't** place content directly on the cork grain.
- **Don't** use pin red for analysis, or Sage teal for general actions; teal buttons belong to Cooking Mode's step and timer controls only.
- **Don't** set UI copy or numbers in Shantell Sans, or titles in the mono.
- **Don't** carry meaning by colour alone: badges, threads and timer states all have text equivalents.
- **Don't** use neutral grey shadows, glows or glass.
