# Vixu — tool overview

This document describes what Vixu does, how it is built, the main user flow, and why the product exists.

## Purpose

Vixu helps marketers and sellers go from a **single product page URL** to **export-ready static visuals** for paid ads, organic social, and marketplaces—without manually rebuilding copy and layout for every channel. The goal is to shorten the path from “I have a listing” to “I have on-brand creatives I can download and use.”

## What the tool does

1. **Ingests a product URL**  
   The user provides an `https` link to a product (or similar) page.

2. **Scrapes the page**  
   The backend fetches page content using a fallback chain (Firecrawl when configured, then Jina, then a simple HTTP fetch). Listing images are augmented from HTML/markdown when useful.

3. **Extracts structured product data**  
   An LLM turns the scraped text (and image hints) into structured `product_json`: titles, bullets, price cues, image URLs, and related fields stored on the latest **product snapshot** for the project.

4. **Prepares images for creatives**  
   Gallery and hero images are ranked and can be **allowlisted** in the UI so generation and Studio use the right photos.

5. **Generates marketing “briefs” and renders visuals**  
   The system uses an LLM to produce **creative briefs** (formats, aspect ratios, copy chips, composition notes). Those briefs drive **`renderCompositePng`**: server-side compositing (canvas/sharp) that lays out product imagery and typography into PNGs for multiple aspect ratios (e.g. square, 4:5, 9:16, 16:9), with templates such as clean / bold / luxury.

6. **Persists work in Supabase**  
   Projects, snapshots, generations, and rendered **assets** (image URLs, often in Supabase Storage) are tied to the user’s workspace. Optional flows include **ZIP export** of selected assets, **Stripe** webhooks for billing, and **Photoshop-style “hero paste”** integrations (Photoshop-related analytics and upsell UI) where implemented.

7. **Surfaces progress in the UI**  
   A four-step pipeline indicator—**Scrape → Extract → Generate → Done**—reflects project status, scrape/extract success, and whether generations exist.

In short: **URL → scrape → structured product + images → LLM briefs → composited PNG creatives → download / export.**

## How it is built

| Layer | Technology |
| --- | --- |
| **Framework** | [Next.js](https://nextjs.org/) 16 (App Router), React 19, TypeScript |
| **Styling / UI** | Tailwind CSS 4, Radix / shadcn-style components, `lucide-react` |
| **Backend data & auth** | [Supabase](https://supabase.com/) — Postgres, Row Level Security, Auth (`@supabase/ssr`), Storage for assets |
| **AI** | OpenAI via `@ai-sdk/openai` and the `ai` package; product extraction and brief generation live in `src/lib/ai/llm.ts` |
| **Scraping** | `@mendable/firecrawl-js`, custom Jina and simple fetch scrapers (`src/lib/scrape/`) |
| **Images** | `sharp`, `@napi-rs/canvas`, compositing in `src/lib/export/` |
| **Forms / validation** | `react-hook-form`, `zod` |
| **State** | `zustand` where needed; server actions under `src/actions/` |
| **Payments (optional)** | Stripe webhooks (`src/app/api/webhooks/stripe/`) |

API routes under `src/app/api/` implement **scrape**, **extract**, **generate**, **export**, **regenerate**, **image QA**, and webhooks. The app uses the **Node.js** runtime for long-running routes (scrape/generate) with extended `maxDuration` where configured.

**Data model (high level):** workspaces and profiles; **projects** with status enum (`draft` → `scraping` → … → `completed` / `failed`); **product_snapshots** (raw content + `product_json`); **generations** (one row per creative variant); **assets** (PNG URLs); **export_sets** for packaged downloads.

## User flow

1. **Land** on the marketing site (`/`) — value prop: paste a product URL, get ad/social/listing visuals with structured copy and consistent styling.

2. **Sign up or sign in** (`/signup`, `/login`) via Supabase Auth; email verification as configured (`/verify`).

3. **Dashboard** (`/dashboard`) — overview of projects.

4. **Create a project** (`/new` or `/projects/new`) — user enters a **product URL**. Submitting creates a project and calls **`POST /api/scrape`**, which scrapes the page and runs extraction; the user is sent to the project page.

5. **Project workspace** (`/projects/[id]`) — main hub with:
   - **Pipeline stepper** showing Scrape / Extract / Generate / Done.
   - **Select Images tab** — review and select listing images, generate downloads, links to **Extract** (`/projects/[id]/extract`) for hero image quality review.
   - **Download tab** — configure angles, templates, and generation options; trigger or review **generate** runs and previews.
   - Actions: duplicate project, export, etc.

6. **Generate** — typically via **`POST /api/generate`** with a template id; creates generation rows and uploads composited PNGs to storage (or falls back to data URLs).

7. **Export** — user selects assets; **`POST /api/export`** can build a ZIP for download.

8. **Optional** — pricing (`/pricing`), docs (`/docs`), changelog; Stripe for subscriptions if enabled.

Older routes like `/projects/[id]/briefs` and `/angles` redirect back to the project page—the workflow is consolidated in the workspace.

## Why this architecture

- **Scrape + LLM extraction** adapts to many storefronts without maintaining per-site parsers.
- **Briefs + deterministic compositing** keep outputs **predictable and brand-tunable** (templates, tone) while still using the LLM for copy and layout direction.
- **Supabase** gives one place for auth, multi-tenant data (workspaces), and asset hosting with RLS.
- **Next.js API routes** keep secrets on the server and allow rate limiting, analytics (`logEvent`), and long-running jobs in one deployable app.

---

*This file reflects the application as implemented in the repository; feature flags and env-specific behavior (API keys, Stripe, Firecrawl) may change what runs in a given deployment.*
