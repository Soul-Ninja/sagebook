<p align="center">
  <a href="https://sagebook.pages.dev"><img src="docs/screenshots/home-desktop.webp" alt="Sagebook's home page: ALL RECIPES in chunky lettering on a yellow poster, with search and the first recipe below" width="100%"></a>
</p>

# Sagebook

**A cookbook that knows how to cook.** Tell the Sage what you want to eat, scale it for any crowd without ruining the salt, then prop your phone on the counter and cook.

**[Open Sagebook →](https://sagebook.pages.dev)** Free, works in the browser, and you can start as a guest.

## Find something to cook

Over 1,100 recipes to browse without asking anyone: search by dish or by what's in the fridge, filter by cuisine, time, difficulty, meat or egg. Scale one, cook it right there, or save it and make it yours. Most come from the [Wikibooks Cookbook](https://en.wikibooks.org/wiki/Cookbook:Table_of_Contents) (CC BY-SA 4.0), and each links back to its source.

## Ask the Sage

Describe a dish, paste a messy recipe or ask a question. The recipe fills in beside the chat, every change says what went in and out, and nothing reaches your cookbook until you save it.

<img src="docs/screenshots/sage-desktop.webp" alt="The Sage's chat beside a chicken curry recipe. Asked to make it less spicy, the Sage took out the cayenne and changed one step, with an Undo button" width="100%">

- **Changes with an undo.** "Make it less spicy" edits the lines that need it and leaves your other choices alone.
- **Ideas first.** "What should I cook for dinner?" or "something spicy" is answered with real recipes from the library, before any AI.
- **Instant swaps.** "What can I use instead of cream?" is answered from a built-in list with amounts and allergens, even offline.
- **Import from a link.** Paste a recipe page, or a YouTube video whose description has the recipe. The video and its start time are kept with it.

The Sage is an AI and can be wrong, so check amounts and allergens before you cook.

## Scale it without ruining it

Twice the people doesn't mean twice the salt. Sagebook scales each ingredient the way a cook would.

<img src="docs/screenshots/recipe-desktop.webp" alt="Chana masala scaled from 4 to 8 servings. Oil doubles, onions stay whole, and ginger grows gently from 1 to 1⅔ tablespoons" width="100%">

| Way of scaling | Used for | What happens |
| :--- | :--- | :--- |
| Linear | flour, rice, lentils, milk | Grows in step with the servings |
| Dampened | salt, chilli, spices | Grows gently and levels off |
| Whole | eggs, onions, garlic cloves | Stays a whole number |
| Leavening | baking powder, yeast | Grows a little slower than the rest |
| Fixed | a cinnamon stick | Never changes |

The right one is picked for you, and you can change any of them with a tap. Sliders for heat, richness and aroma adjust the taste.

## Cook hands-free

Big text, ingredients to tick off, a screen that stays on, and timers that keep the right time when you switch apps.

<img src="docs/screenshots/cook-desktop.webp" alt="Cooking Mode on a black screen, showing a step of the chana masala with its timer" width="100%">

## Made for the phone on the counter

<table>
  <tr>
    <td width="25%"><img src="docs/screenshots/recipe-top-phone.webp" alt="A recipe page on a phone, with a Start cooking button"></td>
    <td width="25%"><img src="docs/screenshots/sage-phone.webp" alt="The Sage's chat on a phone"></td>
    <td width="25%"><img src="docs/screenshots/cook-phone.webp" alt="Cooking Mode on a phone"></td>
    <td width="25%"><img src="docs/screenshots/world-phone.webp" alt="The World on a phone, one recipe filling the screen"></td>
  </tr>
  <tr>
    <td align="center"><b>Your recipe</b></td>
    <td align="center"><b>The Sage</b></td>
    <td align="center"><b>Cooking Mode</b></td>
    <td align="center"><b>The World</b></td>
  </tr>
</table>

Install it from the browser menu to use it like an app. It has a light and a dark theme, and Settings can hold your usual servings, timer sound, text size and the diet or allergies the Sage should keep to.

## Every recipe gets a poster

No photo needed: Sagebook letters the title and picks a sticker to match what's in it. Sort your recipes into as many cookbooks as you like.

<img src="docs/screenshots/wall-desktop.webp" alt="A wall of recipe posters: chana masala, brown-butter banana bread, tadka dal and overnight oats, in yellow and black with a sticker each" width="100%">

**The World** is the public side. Share a recipe, scroll what other cooks are making, like it, or save your own copy with credit to the cook. Your recipes stay private until you share them.

## Coming later

- Ask the Sage while you cook ("is it done?")
- Diet badges
- A party planner with one shopping list
- Sharing a whole cookbook by link

## Run it yourself

You need Node.js 20 or newer. The local databases also need Java 21.

```bash
npm install
cp .env.example .env.development.local
```

In `.env.development.local`, set `VITE_USE_EMULATORS=true`, `VITE_FIREBASE_API_KEY=demo` and `VITE_FIREBASE_PROJECT_ID=demo-sagebook`. No Firebase account is needed for this. Then run these in two terminals:

```bash
npm run emulators
npm run dev
```

| Command | What it does |
| :--- | :--- |
| `npm test` | Unit tests |
| `npm run test:rules` | Database security rules, tested on the emulator |
| `npm run build` | Type check and production build |
| `npm run moderate` | Review reported recipes (needs an admin key) |

To put your own copy online, follow [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## How it's built

Everything runs on free plans, with no payment card.

| Part | Built with |
| :--- | :--- |
| App | React, TypeScript, Vite, Tailwind CSS, installable as a PWA |
| Accounts and data | Firebase Auth and Cloud Firestore, with an offline cache |
| Hosting and API | Cloudflare Pages and Pages Functions |
| The Sage | Cloudflare Workers AI, streamed, with a daily limit per person |
| Profile pictures | Cloudinary |

- [Architecture](docs/ARCHITECTURE.md): data model, security rules, scaling maths, the importer and the Sage
- [Development](docs/DEVELOPMENT.md): setup, environment variables, testing and deployment
- [Workflow](docs/WORKFLOW.md): how changes are made and checked
- [Design](DESIGN.md): the street-poster look and its rules

The recipes in the screenshots are demo data, and the Sage's words are real answers from the live site.

## License

[MIT](LICENSE)
