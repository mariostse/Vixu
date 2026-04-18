# Product URL to Marketing Visuals: Build Plan

## Product concept

This micro-tool takes a product URL and turns it into ready-to-use marketing visuals for paid ads, organic social posts, marketplace listings, and simple promo creatives. The goal is to reduce the work between “here is the product page” and “here are exportable assets the marketing team can actually publish.”

## What the tool should do

### Core promise

A user pastes a product URL, selects output types and brand style, and gets:

- Product-aware ad creatives in multiple aspect ratios.
- Social post visuals with short copy overlays.
- Marketplace/listing images with clean feature callouts.
- Optional background removal, lifestyle scene generation, and text variations.
- Export-ready PNG/JPG files plus editable prompt/history data.

### Primary users

- Solo founders selling one or a few products.
- Small e-commerce brands.
- Performance marketers who need fast creative testing.
- Agencies creating large volumes of variant assets.
- Marketplace sellers on Amazon, Etsy, Shopify, and TikTok Shop.

### Main jobs to be done

- Turn one product page into 10–30 visual variants quickly.
- Repurpose one product across channels without redesigning from scratch.
- Generate new hooks, layouts, and formats for testing.
- Produce listing visuals that look cleaner and more structured.

## MVP scope

Build the smallest version that is genuinely useful.

### MVP inputs

- Product URL.
- Output type: ads, social posts, listings.
- Brand tone: minimal, premium, playful, bold, luxury, clean.
- Platform presets: Instagram, Facebook, TikTok, Amazon, Shopify.
- Optional brand kit: logo, colors, fonts, reference images.

### MVP outputs

- 3–5 static visuals per selected format.
- Preset aspect ratios: 1:1, 4:5, 9:16, 16:9.
- Headline and short supporting copy.
- Product-only version and lifestyle version.
- Download bundle and simple project history.

### MVP feature list

1. URL ingestion.
2. Product page scraping.
3. Product data extraction.
4. Hero image selection.
5. Marketing angle generation.
6. Visual concept generation.
7. Image generation or compositing.
8. Text overlay rendering.
9. Preset export sizes.
10. Download screen.

## Version 2 features

After MVP works, add the features that increase retention and team usage.

- Brand memory per workspace.
- Competitor style analysis from other URLs.
- Batch mode for multiple products.
- A/B angle generation for hooks and CTAs.
- Template editor with drag-and-drop blocks.
- Fine-grained control over overlay placement.
- UGC-style mockups and creator-style ad frames.
- Team comments and approval workflow.
- API endpoint for bulk generation.
- Auto-generated listing carousels and comparison cards.

## Product workflow

### User flow

1. User pastes a product URL.
2. App fetches the page, images, title, price, and product details.
3. Extraction layer structures product facts.
4. Strategy layer creates marketing angles.
5. Visual planner chooses layouts, ratios, and scene types.
6. Generator creates assets.
7. Renderer applies text, badges, CTA chips, and brand styling.
8. User reviews, edits, regenerates, and downloads.

### Recommended screens

- Landing page.
- Dashboard/projects page.
- New generation page.
- Review/edit studio.
- Brand kit settings.
- Export/download page.

## Output types to support

### Ads

- Hook-led static creatives.
- Problem/solution layouts.
- Offer-driven creatives.
- Before/after style compositions.
- Benefit stack ads.

### Social posts

- Product spotlight posts.
- Feature callout posts.
- Testimonial-style quote graphics.
- Launch announcement visuals.
- Educational carousel cover images.

### Listings

- Clean hero image.
- Feature callout image.
- Dimensions/spec image.
- What’s included image.
- Comparison image.
- Lifestyle use-case image.

## Suggested system architecture

Use a practical architecture that is easy to build in Cursor and ship quickly.

### Frontend

- Next.js with App Router.
- Tailwind CSS for fast UI building.
- shadcn/ui for clean, editable components.
- Zustand or simple React state for studio state.
- UploadThing or direct storage uploads for brand kit assets.

### Backend

- Next.js server actions or API routes for the first version.
- Supabase for auth, database, and storage.
- Background job layer for long-running generations.
- Optional Redis/Upstash queue if generations become slow.

### AI and media layer

Split the pipeline into clear services:

- Scraper/parser service.
- Product extraction LLM step.
- Marketing angle generation LLM step.
- Creative brief generation step.
- Image generation/compositing step.
- Text overlay/post-processing step.
- Asset packaging/export step.

### External services

- Firecrawl, Browserbase, Playwright, or Jina Reader for page extraction.
- Image generation model for lifestyle/product scene visuals.
- HTML-to-image or canvas renderer for compositing text overlays.
- Optional background removal service.

## Data model

Start with a simple schema.

### Tables

#### users

- id
- email
- name
- created_at

#### workspaces

- id
- user_id
- name
- created_at

#### brand_kits

- id
- workspace_id
- brand_name
- primary_color
- secondary_color
- font_heading
- font_body
- logo_url
- tone
- notes

#### projects

- id
- workspace_id
- source_url
- source_domain
- product_title
- status
- created_at

#### product_snapshots

- id
- project_id
- raw_html
- extracted_text
- product_json
- hero_image_url
- gallery_json
- price_text
- metadata_json

#### generations

- id
- project_id
- type
- platform
- aspect_ratio
- concept_name
- prompt_json
- status
- created_at

#### assets

- id
- generation_id
- kind
- file_url
- width
- height
- metadata_json

#### export_sets

- id
- project_id
- zip_url
- manifest_json
- created_at

## AI pipeline design

Keep the pipeline modular. This makes debugging much easier than one giant prompt.

### Step 1: scrape and normalize

Input: URL.

Output:

- Title.
- Description.
- Price.
- Bullet points.
- Reviews if available.
- Product image gallery.
- Specs.
- Brand clues.

### Step 2: extract product brief

Turn messy page content into structured JSON.

Suggested JSON shape:

```json
{
  "product_name": "",
  "brand": "",
  "category": "",
  "audience": "",
  "price": "",
  "currency": "",
  "key_features": [],
  "benefits": [],
  "materials": [],
  "colors": [],
  "use_cases": [],
  "claims": [],
  "proof_points": [],
  "style_keywords": [],
  "image_urls": [],
  "risks_or_missing_info": []
}
```

### Step 3: generate marketing angles

Create 5–10 directions such as:

- Premium/luxury.
- Problem-solution.
- Giftable.
- Everyday convenience.
- Performance/results.
- Seasonal or occasion-based.
- Minimal product-first.

### Step 4: build creative briefs

Each angle becomes a structured brief with:

- Target channel.
- Audience.
- One key message.
- Visual style.
- Layout type.
- Required copy.
- CTA.
- Aspect ratio.
- Background style.

### Step 5: create visuals

Use one of two methods:

#### Method A: full AI generation

Best for lifestyle or conceptual ads.

#### Method B: compositing engine

Best for listings and clean product promos. Use the extracted product image, a template, background, badges, and text layers.

The best product usually uses both methods.

### Step 6: QA and rank outputs

Score outputs for:

- Product visibility.
- Copy clarity.
- Readability.
- Brand fit.
- Channel fit.
- Policy safety.
- Listing compliance.

Then show the top 3 first.

## Build recommendation for Cursor AI

Cursor is most useful when the build is broken into narrowly-scoped tasks with explicit acceptance criteria.

### Recommended stack for speed

- Next.js 15.
- TypeScript.
- Tailwind CSS.
- shadcn/ui.
- Supabase.
- Vercel deploy.
- Server actions for simple mutations.
- Route handlers for async jobs/webhooks.

### Folder structure

```text
src/
  app/
    (marketing-site)/
    app/
      dashboard/
      projects/[id]/
      new/
      settings/brand-kit/
    api/
      scrape/
      extract/
      generate/
      export/
  components/
    studio/
    forms/
    layout/
    cards/
  lib/
    ai/
    scrape/
    db/
    export/
    validators/
  prompts/
    extract-product.ts
    marketing-angles.ts
    creative-brief.ts
    qa-ranker.ts
  types/
  actions/
  hooks/
```

## Build phases

### Phase 1: scaffold the app

Build:

- Auth.
- Dashboard shell.
- Project list.
- New project form.
- Brand kit settings.

Definition of done:

- User can sign in.
- User can create a project with a URL.
- Project record is saved.

### Phase 2: URL scraping and extraction

Build:

- URL validator.
- Page fetcher.
- Product parser.
- JSON output viewer.

Definition of done:

- User submits a URL.
- System returns structured product JSON.
- Failure states are visible and retryable.

### Phase 3: angle generation

Build:

- Strategy panel.
- Angle cards.
- Select/deselect angles.
- Platform preset selector.

Definition of done:

- System generates at least 5 usable angles.
- User can choose which ones to produce.

### Phase 4: visual generation engine

Build:

- Generation queue.
- Asset cards.
- Progress states.
- Basic regeneration controls.

Definition of done:

- User gets static outputs for at least two channels and three aspect ratios.

### Phase 5: editing studio

Build:

- Text editing.
- Regenerate image.
- Swap headline.
- Toggle badges.
- Choose template.

Definition of done:

- User can make simple edits without rerunning the whole workflow.

### Phase 6: export and history

Build:

- ZIP export.
- Asset metadata.
- Project history.
- Duplicate project.

Definition of done:

- User can download a grouped export set and reopen prior work.

### Phase 7: polish and reliability

Build:

- Empty states.
- Error states.
- Rate limiting.
- Logging.
- Analytics.
- Usage limits.

Definition of done:

- Tool is stable enough for test users.

## Cursor prompts to use

Use prompts that ask Cursor for one bounded task at a time.

### Prompt 1: scaffold the whole app

```text
Create a production-ready Next.js 15 app with TypeScript and Tailwind for a SaaS tool called URL2Creative.

The product lets a user paste a product URL and generate marketing visuals for ads, social posts, and marketplace listings.

Requirements:
- App Router
- Tailwind CSS
- shadcn/ui
- Supabase auth
- Logged-in app area with dashboard, new project page, project detail page, and brand kit settings page
- Clean premium UI, light and dark mode, compact SaaS typography
- Reusable layout components and typed domain models

Please:
1. Create the folder structure.
2. Create the initial routes and layouts.
3. Add placeholder cards and forms.
4. Add clear TODO comments only where external APIs are needed.
5. Keep the code modular and easy to extend.
```

### Prompt 2: build the URL ingestion form

```text
Build a client/server flow for creating a new project from a product URL.

Requirements:
- A validated form with URL field, output type multiselect, platform multiselect, and brand tone select
- Server action that creates a project record in Supabase
- Proper loading, success, and error states
- Zod validation shared between client and server
- Redirect to the new project page after success

Return complete code for all changed files.
```

### Prompt 3: build the scraper route

```text
Create a route handler at /api/scrape that accepts a projectId and URL.

Requirements:
- Validate input with Zod
- Fetch page content using a pluggable scraper service abstraction
- Extract title, meta description, visible text, images, price-like strings, and bullet points
- Save a normalized product snapshot to Supabase
- Return structured JSON
- Add robust error handling and typed return values

Also create a scraper service interface so the provider can be swapped later.
```

### Prompt 4: build product extraction

```text
Create an AI extraction pipeline that converts raw scraped product content into structured product JSON.

Requirements:
- Add a prompt template for extracting product data
- Use a server-side function that sends the prompt and raw content to the model
- Enforce a typed JSON schema for the response
- Save the parsed result to product_snapshots.product_json
- Include missing-information flags and confidence notes

Return all code plus the prompt file.
```

### Prompt 5: build marketing angle generation

```text
Create a strategy generator for the project detail page.

Requirements:
- Read structured product JSON from the database
- Generate 8 marketing angles with fields: name, audience, hook, message, visual style, CTA, channel fit, and confidence
- Render them as selectable cards
- Store selected angles in the database
- Allow regenerating just the angle list

Focus on clean TypeScript types and reusable card components.
```

### Prompt 6: build the generation queue

```text
Build an async generation workflow for visual assets.

Requirements:
- Add a generations table workflow in code
- Create statuses: queued, processing, completed, failed
- Add a server route that takes selected angles and output presets, then creates generation jobs
- Add polling on the client to refresh progress
- Render asset cards grouped by angle and format

Keep the architecture provider-agnostic so image generation can be swapped later.
```

### Prompt 7: build the editing studio

```text
Build a lightweight editing studio on the project detail page.

Requirements:
- Let the user edit headline, subheadline, CTA label, and badge text
- Let the user switch between at least 3 visual templates
- Add a regenerate-image button that preserves copy fields
- Add side-by-side preview for 1:1, 4:5, and 9:16
- Persist edits without a full page refresh

Use small focused components and clear state boundaries.
```

### Prompt 8: build exports

```text
Build an export system for generated assets.

Requirements:
- Allow selecting multiple assets
- Generate downloadable ZIP bundles by project or by angle
- Include a manifest.json with project info, prompts, and asset metadata
- Add export buttons in the UI with loading states
- Store export records in the database

Return complete code for the export flow.
```

### Prompt 9: add premium UX polish

```text
Polish the SaaS UI so it feels production-ready.

Requirements:
- Improve spacing hierarchy and card states
- Add skeleton loaders, empty states, error states, and success toasts
- Improve keyboard accessibility and focus states
- Ensure mobile layouts work at 390px width
- Keep the UI restrained, premium, and not overly decorative

Do not redesign the information architecture. Improve the existing implementation.
```

## Runtime AI prompts for your product

These are the prompts your app should use internally.

### A. Product extraction prompt

```text
You are a product intelligence agent.

Your task is to analyze scraped product page content and return strict JSON only.

Extract:
- product_name
- brand
- category
- audience
- price
- currency
- key_features
- benefits
- materials
- colors
- use_cases
- claims
- proof_points
- style_keywords
- image_urls
- risks_or_missing_info

Rules:
- Prefer facts clearly supported by the input.
- Do not invent technical specs.
- Separate features from benefits.
- If information is unclear, leave the field empty and explain in risks_or_missing_info.
- Return valid JSON only.
```

### B. Marketing angles prompt

```text
You are a direct-response creative strategist for e-commerce products.

Using the structured product JSON, generate 8 distinct marketing angles.

For each angle return:
- name
- audience
- hook
- core_message
- visual_direction
- recommended_channels
- CTA
- why_it_could_work

Rules:
- Make each angle meaningfully different.
- Avoid repeating the same hook with different wording.
- Keep hooks concise and punchy.
- Use only claims supported by the product data.
- Return JSON only.
```

### C. Creative brief prompt

```text
You are a creative director building static ad and listing concepts for an e-commerce design tool.

Using the product JSON and one selected marketing angle, create 4 visual briefs.

Each brief must include:
- format_type
- aspect_ratio
- concept_name
- composition
- background_style
- product_treatment
- overlay_copy
- CTA_chip
- badge
- scene_description
- design_notes

Rules:
- The product must remain the visual focus.
- Text overlays must be short and legible.
- Listing images should be cleaner and more factual than social ads.
- Use the brand tone if provided.
- Return JSON only.
```

### D. Image prompt generator

```text
You are an image prompt writer for e-commerce marketing creatives.

Given a structured visual brief, write a high-quality image generation prompt.

Requirements:
- Preserve the product as the hero subject.
- Describe composition, lighting, materials, background, and mood.
- Make the prompt suitable for static commercial marketing visuals.
- Avoid unsupported claims.
- Keep product details consistent with the source data.
- Return one final prompt string only.
```

### E. QA/ranking prompt

```text
You are a creative QA reviewer.

Score each generated visual from 1 to 10 across:
- product clarity
- copy clarity
- brand fit
- platform fit
- conversion potential
- compliance safety

Then return:
- total_score
- strengths
- weaknesses
- whether_it_should_be_shown_first

Be strict. Prefer outputs that are clear, usable, and channel-appropriate.
Return JSON only.
```

## UX principles for this product

- Keep the first run extremely simple.
- Hide advanced controls until after the first generation.
- Let users regenerate one layer at a time.
- Always preserve the source URL and extracted facts for trust.
- Show why a visual was generated, not just the image.
- Make aspect-ratio switching instant.
- Default to templates for listings and more generative outputs for ads.

## Biggest risks

### Scraping reliability

Many product pages are dynamic, inconsistent, or blocked.

Mitigation:

- Keep scraper providers swappable.
- Save raw source content for debugging.
- Let users manually paste product details when scraping fails.

### Product accuracy

The model may infer details that are not actually on the page.

Mitigation:

- Use strict extraction schema.
- Show extracted facts to the user before generation.
- Make unsupported claims impossible to promote into copy.

### Visual inconsistency

Generated creatives may drift away from the actual product.

Mitigation:

- Prefer original product images for listing outputs.
- Use compositing for factual formats.
- Let users lock the hero product image.

### Slow generation time

Users will drop off if the first output takes too long.

Mitigation:

- Generate previews first.
- Queue high-resolution exports second.
- Stream progress states clearly.

## Best MVP positioning

The clearest positioning is:

“Paste a product URL. Get ad creatives, social posts, and listing images in minutes.”

That is easier to understand than a broader “AI marketing studio” message.

## Recommended launch plan

### Week 1

- Scaffold app.
- Auth.
- Database.
- Project creation.
- Brand kit settings.

### Week 2

- Scraping pipeline.
- Structured extraction.
- Product JSON review UI.

### Week 3

- Angle generation.
- Creative brief generation.
- Asset generation queue.

### Week 4

- Editing studio.
- Exports.
- Error handling.
- Polish.
- Private beta with 5–10 users.

## Success metrics

Track these from the start:

- Time from URL paste to first usable asset.
- Number of assets downloaded per project.
- Regenerations per project.
- Percentage of projects reaching export.
- Top output types used.
- Scrape success rate.
- User return rate in 7 days.

## Recommendation

Start with listings plus static ads, not every possible creative format. This gives a narrower workflow, easier QA, and a clearer user promise. Once that works well, add social carousels, batch generation, and team collaboration.
