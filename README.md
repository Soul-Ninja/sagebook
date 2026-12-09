# Sagebook

A mobile-first Progressive Web App (PWA) for managing modular block-based recipes, smart serving and taste scaling, hands-free cooking with persistent timers, URL/YouTube recipe imports, cookbook sharing, and event/party planning — built to run at **₹0 with no payment card required**.

Inspired by the tactile magical cookbook feel of *Just Add Magic* and the clean, structured knowledge organization of *That Time I Got Reincarnated as a Slime* (Great Sage / Raphael).

## Features

- **Modular Block-Based Recipes:** Organize recipes as ordered `ingredient_group`, `step` (with inline timers and ingredient references), `video_clip` (YouTube with timestamps), and `note` / `taste_tip` blocks.
- **Smart Scaling Engine:** Category-aware scaling (`linear`, `dampened` asymptote, `discrete`, `leavening`, `fixed`) plus live **Heat**, **Richness**, and **Aromatic** taste sliders.
- **Hands-Free Cooking Mode:** Large readable layout, tap-to-check ingredients, timestamp-based timers that survive backgrounding, screen wake lock, and Web Notifications alerts.
- **URL & YouTube Import:** Fast `schema.org/Recipe` JSON-LD extraction and YouTube metadata via Cloudflare Pages Functions, with deterministic ingredient parsing.
- **Event & Party Planner:** Multi-course menus with `servingsPerGuest`, density-aware Master Shopping List, and Day-Before / Day-Of prep schedules.
- **Shareable Cookbooks:** Link-based sharing with ≥128-bit revocable tokens and recipe forking with attribution.

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| Frontend | React + Vite + TypeScript + Tailwind CSS + `vite-plugin-pwa` |
| Auth & Database | Firebase Auth (Identity Platform) + Cloud Firestore (Spark plan) |
| Hosting & Serverless | Cloudflare Pages + Cloudflare Pages Functions (Workers Free) |
| Media | YouTube embeds + Cloudinary Free (fixed upload preset) |

## Quick Start

```bash
npm install
cp .env.example .env.local
# Fill in your Firebase and Cloudinary values in .env.local
npm run dev
```

See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for the full setup, Firebase/Cloudflare console checklist, and deployment guide.

## Documentation

- [PROJECT.md](PROJECT.md) — Vision, scope, phased roadmap, and current status
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Data model, security rules, scaling math, and importer architecture
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) — Local setup, environment variables, testing, and deployment
- [docs/WORKFLOW.md](docs/WORKFLOW.md) — Development workflow, branching, and verification checklist
- [CLAUDE.md](CLAUDE.md) — Guardrails and instructions for AI-assisted development

## License

[MIT](LICENSE)
