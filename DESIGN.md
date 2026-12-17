---
name: Sagebook
description: Handwritten recipe pages held in the Great Sage's slate analysis world, with rings, diagonal cuts and rare signal light.
colors:
  field: "#0d1219"
  field-deep: "#090e14"
  panel: "#151d28"
  night: "#0a0f15"
  night-foreground: "#d9dcea"
  foreground: "#ece8f5"
  popover: "#1b2533"
  secondary: "#222d3b"
  accent: "#263244"
  muted-foreground: "#a9b3c4"
  border: "#2e3a4b"
  input: "#5b6b80"
  sidebar-accent: "#18212d"
  sidebar-border: "#232e3c"
  primary: "#d42a43"
  primary-foreground: "#ffffff"
  pin: "#e5354d"
  sage: "#5ce6f2"
  sage-tint: "#10262e"
  sage-foreground: "#071317"
  sig-violet: "#b38bff"
  sig-gold: "#f2cf3a"
  azure: "#3d9cf0"
  destructive: "#ff6b7d"
  page-paper: "#ece8f5"
  page-background: "#f4f2fa"
  page-ink: "#1b1f2b"
  page-muted: "#e2deee"
  page-muted-foreground: "#4a4f63"
  page-border: "#cbc5dc"
  page-input: "#8d87a6"
  page-sage: "#0d7a86"
  page-sage-tint: "#dff1f3"
  page-violet: "#6b3fc4"
typography:
  display:
    fontFamily: "Cabin Sketch, Patrick Hand, cursive"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.05
  headline:
    fontFamily: "Cabin Sketch, Patrick Hand, cursive"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  section:
    fontFamily: "Patrick Hand SC, Patrick Hand, cursive"
    fontSize: "1.5rem"
    fontWeight: 400
    lineHeight: 1.33
  riddle:
    fontFamily: "Patrick Hand SC, Patrick Hand, cursive"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.375
  recipe-hand:
    fontFamily: "Patrick Hand, Comic Sans MS, cursive"
    fontSize: "1.25rem"
    fontWeight: 400
    lineHeight: 1.375
  body:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  sage-readout:
    fontFamily: "Atkinson Hyperlegible Mono, ui-monospace, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
    fontFeature: "tnum"
  label:
    fontFamily: "Atkinson Hyperlegible Mono, ui-monospace, monospace"
    fontSize: "0.75rem"
    fontWeight: 600
    letterSpacing: "0.04em"
rounded:
  sm: "2.4px"
  md: "3.2px"
  lg: "4px"
  full: "9999px"
  cut-page: "22px"
  cut-panel: "14px"
  cut-note: "12px"
  cut-header: "10px"
  cut-chip: "8px"
spacing:
  page-x: "16px"
  page-x-sm: "32px"
  recipe-x-sm: "40px"
  recipe-x-lg: "56px"
  recipe-top: "32px"
  touch: "44px"
  touch-lg: "48px"
  touch-cook: "56px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.lg}"
    height: "48px"
    padding: "0 40px"
  button-outline:
    backgroundColor: "{colors.page-background}"
    textColor: "{colors.page-ink}"
    rounded: "{rounded.lg}"
    height: "44px"
  button-sage-stepper:
    backgroundColor: "transparent"
    textColor: "{colors.sage}"
    rounded: "{rounded.full}"
    size: "44px"
  button-sage-stepper-hover:
    backgroundColor: "{colors.sage}"
    textColor: "{colors.sage-foreground}"
  button-sage-timer:
    backgroundColor: "{colors.sage}"
    textColor: "{colors.sage-foreground}"
    rounded: "{rounded.lg}"
    height: "48px"
  recipe-page:
    backgroundColor: "{colors.page-paper}"
    textColor: "{colors.page-ink}"
    padding: "32px 16px 40px"
  sage-note:
    backgroundColor: "{colors.sage-tint}"
    textColor: "{colors.foreground}"
    padding: "12px"
  signal-tag:
    textColor: "{colors.page-ink}"
    rounded: "{rounded.sm}"
    padding: "0 8px"
    height: "36px"
  chip:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.foreground}"
    height: "44px"
    padding: "0 14px"
  chip-active:
    backgroundColor: "{colors.sage-tint}"
    textColor: "{colors.sage}"
  input:
    backgroundColor: "transparent"
    textColor: "{colors.page-ink}"
    rounded: "{rounded.lg}"
    height: "44px"
  bottom-nav:
    backgroundColor: "{colors.night}"
    textColor: "{colors.night-foreground}"
    height: "60px"
  sidebar-item-active:
    backgroundColor: "{colors.sidebar-accent}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.md}"
    height: "44px"
  mobile-header:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.night-foreground}"
---

# Design System: Sagebook

## Overview

**Creative North Star: "The Sage's Recipe Book"**

A slate analysis world in the manner of the Great Sage, holding hand-lettered recipe pages in the manner of a family magic recipe book. The field is near-black slate under a faint diamond lattice, with two hairline clock dials (sixty ticks, roman numerals, a diamond and cross through the centre) turning slowly behind every page. Chrome is slate with steel hairlines and hard diagonal cuts. Each recipe is a light lilac-white page laid on that dark field: a drawn title over a faint dial, a rhyme in hand-printed small caps, then "Ingredients:" and "Directions:" written in a hand face.

Colour on the field is rare and assigned by job: crimson to act and to trace, cyan for everything the Sage computes, violet for riddles, gold for timers and offline, azure for focus. Light is the effect: the one crimson action glows, ingredient threads glow, the page casts a soft blurred shadow onto the slate. Cooking Mode drops the page and becomes the Sage's own display: a deeper field, light ink, bright cyan dials.

This world replaced the earlier cork-board "Case Board" look, which was rejected. The split is binding: the logo idea and the way a recipe is written come from the recipe-book reference; style, colour dynamic and effects come from the anime opening. No show logos, characters, artwork or fictional ingredient names.

**Key Characteristics:**
- Dark slate field with a 46px diamond lattice and two slowly turning clock dials.
- Recipe pages are light lilac-white paper with one hard diagonal cut at the top right and a blurred drop shadow.
- Slate chrome and Sage panels repeat the cut corner at smaller sizes (14px, 12px, 10px, 8px).
- Signal colours are rare and fixed to jobs; crimson is the only action colour.
- Four faces with fixed jobs: Cabin Sketch drawn titles, Patrick Hand / Patrick Hand SC recipe writing, Atkinson Hyperlegible Next UI, Atkinson Hyperlegible Mono for the Sage.

## Colors

A cool slate-and-lilac palette in two scopes (dark field, light page) with five signal colours used sparingly and by job.

### Primary
- **Signal Crimson** (pin): ingredient diamonds, the glowing ingredient thread, the claim-account dot, a finished timer's border and dial, the current step on Cooking Mode's track, the changed amount on an ingredient line.
- **Action Crimson** (primary): filled primary buttons (Start cooking, Add recipe, Next step, Save), with white text (primary-foreground). A slightly deeper crimson than the pin, so white text holds contrast.

### Secondary
- **Sage Cyan** (sage): the Sage's voice. The servings panel frame, its steppers and factor readout, the why-this-amount popover, scale-mode badges, step timer tags, timer rows and dials, Cooking Mode's step count, done steps, Mark step done and Start timer. **Sage Deep** (sage-tint) fills Sage panels and timer rows. Inside a light page the cyan drops to **Page Teal** (page-sage) on **Page Teal Tint** (page-sage-tint) so it reads on lilac.

### Tertiary
- **Riddle Violet** (sig-violet on the field; page-violet inside a page): recipe riddles on the page and on Home cards, text selection, and the default tint of signal tags.
- **Timer Gold** (sig-gold): the offline bar, the running-timer count badge, the yellow tag tone (notes, claim card).
- **Focus Azure** (azure): every focus ring, and the short underline under the current bottom-nav item.

### Neutral
- **Slate Field** (field) under the lattice; **Deep Field** (field-deep) behind Cooking Mode.
- **Slate Panel** (panel): app background token, mobile header, inactive chips. **Night** (night) with **Night Lilac** (night-foreground): bottom nav and sidebar.
- **Lilac White** (foreground) is text on the field; **Steel Grey** (muted-foreground) is secondary text; **Steel Hairline** (border) and **Steel Input** (input) are dividers and strokes. **Slate Raised** (popover, secondary, accent) fills menus and hovers.
- **Page Paper** (page-paper) with **Page Ink** (page-ink): the recipe page and every content card. **Page White** (page-background), **Page Mist** (page-muted), **Page Slate Text** (page-muted-foreground), **Page Rule** (page-border) and **Page Pencil** (page-input) are the page's own quiet tones.
- **Soft Crimson** (destructive): validation messages and delete actions on the field.

### Named Rules
**The Signal By Job Rule.** Crimson acts or traces, cyan is the Sage, violet is a riddle, gold is time or connection, azure is focus. A signal colour never borrows another's job.

**The Light Page Rule.** Recipe content sits on a light page scope (`.index-card`) that re-declares the theme tokens; anything the Sage says inside a page re-opens a dark slate inset (`.hud-panel`) so it reads as the world, not the paper.

## Typography

**Display Font:** Cabin Sketch (with Patrick Hand, cursive)
**Body Font:** Atkinson Hyperlegible Next (with system-ui, sans-serif)
**Recipe Hand:** Patrick Hand and Patrick Hand SC (with Comic Sans MS, cursive)
**Label/Mono Font:** Atkinson Hyperlegible Mono (with ui-monospace, monospace)

**Character:** A sketched, double-stroke display face for drawn titles and the wordmark, a neat hand for everything written on the recipe page, and a hyperlegible sans and mono pair for the interface and the Sage. All self-hosted woff2 so the PWA renders offline.

### Hierarchy
- **Display** (Cabin Sketch 700, 2.25rem phone / 3rem from 640px, 1.05): the recipe title, centred over its dial. Breaks anywhere rather than overflowing.
- **Headline** (Cabin Sketch 700, 1.875rem / 2.25rem from 640px, 1.25, -0.025em): page titles on every other screen; 1.5rem for Home card titles and empty states; 1.5rem in Cooking Mode's header.
- **Section** (Patrick Hand SC 400, 1.5rem): "Ingredients:", "Directions:", Settings sections; 1.125–1.25rem for group names, step numbers ("3)"), editor block labels, dialog and card titles, sidebar headings.
- **Riddle** (Patrick Hand SC 400, 1.125rem on the page, 1rem on Home cards, snug, Riddle Violet): the recipe rhyme.
- **Recipe Hand** (Patrick Hand 400, 1.25rem, snug): ingredient lines including their amounts, step text; 1.125rem for notes and taste tips; the editor's title field.
- **Body** (Atkinson Hyperlegible Next 400, 1rem, 1.5): all UI copy and hints. Cooking Mode runs at 1.125rem (1.25rem with Larger text) with step text at 1.5em, weight 500.
- **Sage Readout** (Atkinson Hyperlegible Mono, 0.875rem, tabular): factor readouts, worked examples, timer countdowns, Home meta, Cooking Mode amounts (semibold), the servings field (1.25rem semibold).
- **Label** (Atkinson Hyperlegible Mono 600, 0.75rem, 0.04em, sentence case, Sage Cyan): the name line of a Sage panel, "《Sage》 Servings", and the scale-mode name in the why-popover.

### Named Rules
**The Whose Hand Rule.** The recipe's own words (title aside) are in Patrick Hand; the app speaks in Atkinson Hyperlegible Next; the Sage speaks in the mono. Drawn Cabin Sketch is for titles and the wordmark only.

## Layout

Mobile first. Below 1024px a slate header with a 10px diagonal lower cut carries the logo; content sits in a centred column (max 64rem, 16px gutters, 32px from 640px, 24px top); a fixed night bottom nav of four equal items (60px plus safe area) holds the thumb zone. From 1024px a fixed 256px night sidebar replaces both, holding the wordmark, destinations, the cookbook list and the running-timers tray; content gains 40px top padding.

Screens other than Home, the recipe page and Cooking Mode are wrapped in one light page (16px / 32px sides, 24px top). Home lays out its own: page title, search, cookbook chips (phones), filter chips, then a grid of light recipe cards (1 column, 2 from 640px, 3 from 1280px; 20px column gap, 24px row gap). The recipe page is one large light page (16px sides, 40px from 640px, 56px from 1024px; 32px top, 40px bottom): centred header, a rule, a centred Start cooking (full width on phones), then ingredients and directions stacked on phones and split 2fr/3fr with a 48px gap from 1024px. Cooking Mode drops all chrome, keeps a 64rem column and a sticky bottom dock of timers and step buttons.

Fixed bottom chrome is respected: 14rem of scroll padding on phones keeps focus clear of nav, timer chip and the editor's Save bar; toasts lift above them. Interactive targets are 44px minimum; cooking controls 48–56px.

## Elevation & Depth

Depth is light on a dark field rather than stacked surfaces. The recipe page casts a large soft shadow onto the slate; the primary action and the ingredient thread emit a crimson glow. Slate chrome is flat, separated by hairlines and cuts. The backdrop dials and lattice sit behind everything at 4.5–11% opacity.

### Shadow Vocabulary
- **Page cast** (a pseudo-element inset `18px 12px -10px`, `rgb(0 0 0 / 0.6)`, `filter: blur(14px)`): every light page and recipe card.
- **Signal glow** (`box-shadow: 0 6px 18px -6px rgb(229 53 77 / 0.65)`): every enabled filled primary button.
- **Thread glow** (`filter: drop-shadow(0 0 3px rgb(229 53 77 / 0.55))`): the ingredient thread.
- **Pin halo** (`box-shadow: 0 0 0 2px rgb(229 53 77 / 0.18)`): ingredient diamonds; a 4px crimson ring at 20% when selected.
- **Floating chip** (`shadow-lg`): the mobile timer chip above the nav.

### Named Rules
**The Light Is Signal Rule.** Glow belongs to crimson action and threads only; panels, chips and nav do not glow.

## Shapes

Corners are near-square (4px base radius; buttons and inputs 4px) and the recurring silhouette is a single hard diagonal cut at the top right: 22px on a light page, 14px on a slate panel, 12px on a Sage note, 8px on chips. The phone header is cut diagonally along its bottom edge (10px). Pins are diamonds (11px squares turned 45deg); an unused ingredient's diamond is hollow and dashed. Sage steppers, timer dials and the backdrop dials are circles. Signal tags are 2.4px. The cuts are clip-paths on pseudo-elements, so fixed children inside a page are not clipped.

## Components

### Buttons
Plain and lit by meaning.
- **Shape:** near-square (4px).
- **Primary:** Action Crimson with white text and the signal glow; 44px minimum, 48px for Start cooking (full width on phones, 40px sides wide), 56px for Next step.
- **Hover / Focus:** primary fades to 80%; focus is a 3px azure ring at 50%; press nudges 1px down.
- **Outline / Ghost:** page or slate background with a hairline border, hovering to the muted tone; ghost is transparent.
- **Sage:** circular 44px cyan-outline steppers that fill cyan on hover; Start timer is filled cyan (48px); Mark step done is a full-width 48px outline with a 2px cyan border and a leading check, filled with Sage Deep when done.

### Chips
- **Style:** slate panel fill, hairline border, 8px top-right cut, 44px tall, 14px sides.
- **State:** active or pressed turns Sage Deep with a cyan border, cyan semibold text; hover lifts the border toward cyan at 60%.

### Cards / Containers
- **Corner Style:** square with the 22px top-right cut.
- **Background:** Page Paper with Page Ink text, its own light token scope.
- **Shadow Strategy:** page cast (see Elevation).
- **Border:** none; a 1px Page Rule line under the title area.
- **Internal Padding:** 20px on Home cards; 16–56px on the recipe page by breakpoint. Home cards rise 4px on hover over 200ms.

### Inputs / Fields
- **Style:** transparent fill with a 1px pencil stroke, 4px radius, 44–48px tall; search has a leading icon. The riddle field is a violet signal tag in the hand face; the title field is in the hand face at 1.25rem.
- **Focus:** azure border with a 3px azure ring at 50%.
- **Error / Disabled:** soft crimson border and message; disabled at half opacity.

### Navigation
- **Bottom nav:** night fill, icon over a 0.75rem label, Night Lilac at 80% at rest, white semibold when current with a 24px x 2px azure underline. Timer count in a gold mono pill; claim nudge as an 8px crimson dot, both with screen-reader text.
- **Sidebar:** night fill, 44px rows at 3.2px radius, current row Slate Raised with a hairline border; Cookbooks and Timers headed in Patrick Hand SC.
- **Mobile header:** slate panel with the bottom cut and the wordmark.

### Logo
A small open lilac book under a cyan analysis ring with a crimson spark at its top; the wordmark reads "SAGE" in Cabin Sketch bold capitals and "book" in a small cyan Patrick Hand italic.

### Sage Note (signature)
A Sage Deep panel with a 1px cyan hairline and the 12px cut, headed by the cyan mono label. On a light page it re-opens the dark world (`.hud-panel`). Holds the servings stepper with a live factor readout ("servings · ×2"), one worked example ("garlic: 2 → 3 (dampened).") with a plain-language reason, and the Adjust taste disclosure. The same frame is the why-this-amount popover, Cooking Mode's ingredients-for-this-step list, the alerts prompt and the screen notice.

### Signal Tag
A hairline label tinted in a signal colour: fill at 14%, border at 55%, ink inherited. Tones: violet (default), crimson (`pink`: step tags, the deleted banner), gold (`yellow`: notes, claim card). Used for step tags in thread results, the riddle field, notes, taste tips and banners.

### Ingredient Thread (signature)
Each ingredient line leads with a crimson diamond in a 44px round hit area. Tapping it selects the line (diamond scales 1.25 with a soft crimson ring), lights the matching step diamonds (others drop to 30% grey), adds a crimson tag with the ingredient's name to those steps, lists "Used in Step n" links under the line, and draws a 2px round-capped glowing crimson thread from the diamond to each step diamond. On phones the thread bows down the left margin; side by side it drops to the line's rule, runs along it, then curves across, so it never covers the ingredient's words. It draws once in 420ms on cubic-bezier(0.16, 1, 0.3, 1) and appears instantly under reduced motion. It is decorative; the same links exist as text.

### Backdrop Dials (signature)
Two clock dials fixed behind every screen in Steel Grey: a 640px dial at the top right at 11% turning once a minute, and a 420px dial at the bottom left at 7% turning once every 90 seconds in reverse. A 260px dial in Page Pencil at 25% sits behind each recipe title. Still under reduced motion.

### Timer Row and Sage Dial
A Sage Deep row with a cyan border and mono countdown. In Cooking Mode each row leads with a 44px Sage Dial (twelve ticks round a ring that fills as the timer runs) and carries +1 min / Pause / Stop. A finished timer becomes an alert: crimson border and crimson-tinted fill in Cooking Mode, solid crimson in the sidebar, until dismissed. On phones the most urgent timer floats above the bottom nav as a chip.

### Cooking Mode (the Sage's display)
`sage-hud` on the body: Deep Field ground, light ink, bright cyan, so menus and toasts opened there share it. A step track of 6px pills (current crimson, done cyan, pending cyan at 20%) over "Step n / total" with the count in cyan mono, step text at 1.5em, then the Sage note of this step's ingredients and the timer controls.

## Do's and Don'ts

### Do:
- **Do** put recipe content on a light page (Page Paper, 22px top-right cut, page cast) over the slate field.
- **Do** use the diagonal top-right cut as the corner language for pages, panels, Sage notes and chips.
- **Do** frame anything the Sage computes or explains in a Sage note with the cyan mono label.
- **Do** keep one glowing crimson primary action per screen; crimson diamonds are the markers on the page.
- **Do** write recipe content in Patrick Hand and section heads in Patrick Hand SC with a trailing colon ("Ingredients:", "Directions:").
- **Do** keep touch targets at 44px minimum and cooking controls at 48–56px.
- **Do** stop the dials and draw threads instantly under reduced motion.

### Don't:
- **Don't** put recipe content directly on the slate field outside a page.
- **Don't** use crimson for the Sage's analysis or cyan for general actions.
- **Don't** give panels, chips or nav a glow; glow is for crimson action and threads.
- **Don't** carry meaning by colour alone: diamonds, threads, badges and timer states all have text equivalents.
- **Don't** copy either show's logos, characters, artwork or fictional ingredient names.
