# URL2Creative — Exact Technical Specs

## Supabase schema SQL, Next.js route map, and AI provider stack.

---

## Supabase Schema SQL

Run this in the Supabase SQL editor in one pass. It creates all tables, foreign keys, indexes, Row Level Security policies, and helper functions needed for the MVP.

### Extensions

```sql
-- Enable UUID generation
create extension if not exists "pgcrypto";
```

### Types and enums

```sql
create type brand_tone as enum (
  'minimal',
  'premium',
  'playful',
  'bold',
  'luxury',
  'clean'
);

create type output_type as enum (
  'ads',
  'social_posts',
  'listings'
);

create type platform_preset as enum (
  'instagram',
  'facebook',
  'tiktok',
  'amazon',
  'shopify',
  'pinterest',
  'google_display'
);

create type aspect_ratio as enum (
  '1:1',
  '4:5',
  '9:16',
  '16:9',
  '3:2'
);

create type project_status as enum (
  'created',
  'scraping',
  'extracting',
  'ready',
  'generating',
  'done',
  'failed'
);

create type generation_status as enum (
  'queued',
  'processing',
  'completed',
  'failed'
);

create type asset_kind as enum (
  'generated_image',
  'composite_image',
  'listing_image',
  'template_render',
  'brand_kit_logo'
);
```

### Table: workspaces

```sql
create table workspaces (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users(id) on delete cascade,
  name        text not null,
  slug        text unique,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index idx_workspaces_owner on workspaces(owner_id);

alter table workspaces enable row level security;

-- Owner can do everything
create policy "workspace owner full access"
  on workspaces
  for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());
```

### Table: workspace_members

```sql
create table workspace_members (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references workspaces(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  role          text not null default 'viewer' check (role in ('admin', 'editor', 'viewer')),
  invited_at    timestamptz not null default now(),
  accepted_at   timestamptz,
  unique (workspace_id, user_id)
);

create index idx_workspace_members_workspace on workspace_members(workspace_id);
create index idx_workspace_members_user on workspace_members(user_id);

alter table workspace_members enable row level security;

-- Workspace owner can manage members
create policy "workspace owner manages members"
  on workspace_members
  for all
  using (
    workspace_id in (
      select id from workspaces where owner_id = auth.uid()
    )
  );

-- Members can read their own membership
create policy "member can read own membership"
  on workspace_members
  for select
  using (user_id = auth.uid());
```

### Table: brand_kits

```sql
create table brand_kits (
  id                uuid primary key default gen_random_uuid(),
  workspace_id      uuid not null references workspaces(id) on delete cascade,
  brand_name        text,
  primary_color     text,          -- hex value e.g. #1a1a2e
  secondary_color   text,
  accent_color      text,
  font_heading      text,
  font_body         text,
  logo_url          text,
  tone              brand_tone default 'clean',
  notes             text,
  is_default        boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index idx_brand_kits_workspace on brand_kits(workspace_id);

alter table brand_kits enable row level security;

create policy "workspace member can read brand kits"
  on brand_kits
  for select
  using (
    workspace_id in (
      select id from workspaces where owner_id = auth.uid()
      union
      select workspace_id from workspace_members where user_id = auth.uid()
    )
  );

create policy "workspace editor can manage brand kits"
  on brand_kits
  for all
  using (
    workspace_id in (
      select id from workspaces where owner_id = auth.uid()
      union
      select workspace_id from workspace_members
        where user_id = auth.uid() and role in ('admin', 'editor')
    )
  )
  with check (
    workspace_id in (
      select id from workspaces where owner_id = auth.uid()
      union
      select workspace_id from workspace_members
        where user_id = auth.uid() and role in ('admin', 'editor')
    )
  );
```

### Table: projects

```sql
create table projects (
  id              uuid primary key default gen_random_uuid(),
  workspace_id    uuid not null references workspaces(id) on delete cascade,
  brand_kit_id    uuid references brand_kits(id) on delete set null,
  source_url      text not null,
  source_domain   text,
  product_title   text,
  status          project_status not null default 'created',
  output_types    output_type[] not null default '{}',
  platforms       platform_preset[] not null default '{}',
  error_message   text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index idx_projects_workspace on projects(workspace_id);
create index idx_projects_status on projects(status);
create index idx_projects_created on projects(created_at desc);

alter table projects enable row level security;

create policy "workspace member can read projects"
  on projects
  for select
  using (
    workspace_id in (
      select id from workspaces where owner_id = auth.uid()
      union
      select workspace_id from workspace_members where user_id = auth.uid()
    )
  );

create policy "workspace editor can manage projects"
  on projects
  for all
  using (
    workspace_id in (
      select id from workspaces where owner_id = auth.uid()
      union
      select workspace_id from workspace_members
        where user_id = auth.uid() and role in ('admin', 'editor')
    )
  )
  with check (
    workspace_id in (
      select id from workspaces where owner_id = auth.uid()
      union
      select workspace_id from workspace_members
        where user_id = auth.uid() and role in ('admin', 'editor')
    )
  );
```

### Table: product_snapshots

```sql
create table product_snapshots (
  id                uuid primary key default gen_random_uuid(),
  project_id        uuid not null references projects(id) on delete cascade unique,
  raw_markdown      text,                    -- output from scraper
  extracted_text    text,                    -- cleaned text fed to LLM
  product_json      jsonb,                   -- structured product data
  hero_image_url    text,
  gallery_urls      text[] not null default '{}',
  price_text        text,
  currency          text,
  scrape_provider   text,                    -- 'firecrawl' | 'jina' | 'manual'
  scrape_status     text not null default 'pending',
  extraction_status text not null default 'pending',
  scraped_at        timestamptz,
  extracted_at      timestamptz,
  created_at        timestamptz not null default now()
);

create index idx_snapshots_project on product_snapshots(project_id);
create index idx_snapshots_product_json on product_snapshots using gin(product_json);

alter table product_snapshots enable row level security;

create policy "snapshot access via project"
  on product_snapshots
  for all
  using (
    project_id in (
      select p.id from projects p
      join workspaces w on w.id = p.workspace_id
      where w.owner_id = auth.uid()
      union
      select p.id from projects p
      join workspace_members wm on wm.workspace_id = p.workspace_id
      where wm.user_id = auth.uid()
    )
  );
```

### Table: marketing_angles

```sql
create table marketing_angles (
  id                uuid primary key default gen_random_uuid(),
  project_id        uuid not null references projects(id) on delete cascade,
  name              text not null,
  audience          text,
  hook              text,
  core_message      text,
  visual_direction  text,
  recommended_channels  text[],
  cta               text,
  why_it_could_work text,
  is_selected       boolean not null default false,
  display_order     int not null default 0,
  created_at        timestamptz not null default now()
);

create index idx_angles_project on marketing_angles(project_id);
create index idx_angles_selected on marketing_angles(project_id, is_selected);

alter table marketing_angles enable row level security;

create policy "angle access via project"
  on marketing_angles
  for all
  using (
    project_id in (
      select p.id from projects p
      join workspaces w on w.id = p.workspace_id
      where w.owner_id = auth.uid()
      union
      select p.id from projects p
      join workspace_members wm on wm.workspace_id = p.workspace_id
      where wm.user_id = auth.uid()
    )
  );
```

### Table: creative_briefs

```sql
create table creative_briefs (
  id                uuid primary key default gen_random_uuid(),
  project_id        uuid not null references projects(id) on delete cascade,
  angle_id          uuid references marketing_angles(id) on delete set null,
  format_type       output_type not null,
  platform          platform_preset,
  aspect_ratio      aspect_ratio not null default '1:1',
  concept_name      text,
  composition       text,
  background_style  text,
  product_treatment text,
  headline          text,
  subheadline       text,
  cta_label         text,
  badge_text        text,
  scene_description text,
  design_notes      text,
  image_prompt      text,                    -- final prompt sent to image gen API
  created_at        timestamptz not null default now()
);

create index idx_briefs_project on creative_briefs(project_id);
create index idx_briefs_angle on creative_briefs(angle_id);

alter table creative_briefs enable row level security;

create policy "brief access via project"
  on creative_briefs
  for all
  using (
    project_id in (
      select p.id from projects p
      join workspaces w on w.id = p.workspace_id
      where w.owner_id = auth.uid()
      union
      select p.id from projects p
      join workspace_members wm on wm.workspace_id = p.workspace_id
      where wm.user_id = auth.uid()
    )
  );
```

### Table: generations

```sql
create table generations (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references projects(id) on delete cascade,
  brief_id      uuid references creative_briefs(id) on delete set null,
  status        generation_status not null default 'queued',
  provider      text,                        -- 'fal' | 'together' | 'composite'
  model         text,
  prompt_sent   text,
  error_message text,
  started_at    timestamptz,
  completed_at  timestamptz,
  created_at    timestamptz not null default now()
);

create index idx_generations_project on generations(project_id);
create index idx_generations_status on generations(status);
create index idx_generations_created on generations(created_at desc);

alter table generations enable row level security;

create policy "generation access via project"
  on generations
  for all
  using (
    project_id in (
      select p.id from projects p
      join workspaces w on w.id = p.workspace_id
      where w.owner_id = auth.uid()
      union
      select p.id from projects p
      join workspace_members wm on wm.workspace_id = p.workspace_id
      where wm.user_id = auth.uid()
    )
  );
```

### Table: assets

```sql
create table assets (
  id              uuid primary key default gen_random_uuid(),
  generation_id   uuid references generations(id) on delete set null,
  project_id      uuid not null references projects(id) on delete cascade,
  kind            asset_kind not null,
  file_url        text not null,
  storage_path    text,                      -- supabase storage path
  width           int,
  height          int,
  aspect_ratio    aspect_ratio,
  file_size_bytes int,
  format          text default 'png',
  is_favorite     boolean not null default false,
  qa_score        numeric(4,2),              -- 1.00–10.00
  qa_notes        jsonb,
  metadata        jsonb,
  created_at      timestamptz not null default now()
);

create index idx_assets_project on assets(project_id);
create index idx_assets_generation on assets(generation_id);
create index idx_assets_favorite on assets(project_id, is_favorite);
create index idx_assets_created on assets(created_at desc);

alter table assets enable row level security;

create policy "asset access via project"
  on assets
  for all
  using (
    project_id in (
      select p.id from projects p
      join workspaces w on w.id = p.workspace_id
      where w.owner_id = auth.uid()
      union
      select p.id from projects p
      join workspace_members wm on wm.workspace_id = p.workspace_id
      where wm.user_id = auth.uid()
    )
  );
```

### Table: export_sets

```sql
create table export_sets (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references projects(id) on delete cascade,
  created_by    uuid references auth.users(id) on delete set null,
  zip_url       text,
  storage_path  text,
  asset_ids     uuid[] not null default '{}',
  manifest      jsonb,
  created_at    timestamptz not null default now()
);

create index idx_exports_project on export_sets(project_id);

alter table export_sets enable row level security;

create policy "export access via project"
  on export_sets
  for all
  using (
    project_id in (
      select p.id from projects p
      join workspaces w on w.id = p.workspace_id
      where w.owner_id = auth.uid()
      union
      select p.id from projects p
      join workspace_members wm on wm.workspace_id = p.workspace_id
      where wm.user_id = auth.uid()
    )
  );
```

### Auto-update timestamps trigger

```sql
create or replace function update_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_workspaces_updated_at
  before update on workspaces
  for each row execute function update_updated_at();

create trigger trg_projects_updated_at
  before update on projects
  for each row execute function update_updated_at();

create trigger trg_brand_kits_updated_at
  before update on brand_kits
  for each row execute function update_updated_at();
```

### Supabase Storage buckets

Run these in the Storage section of the Supabase dashboard, or via the CLI:

```sql
-- Public read bucket for generated assets (served via CDN)
insert into storage.buckets (id, name, public)
values ('assets', 'assets', true);

-- Private bucket for brand kit uploads (logos, references)
insert into storage.buckets (id, name, public)
values ('brand-kits', 'brand-kits', false);

-- Private bucket for export ZIPs
insert into storage.buckets (id, name, public)
values ('exports', 'exports', false);
```

Storage RLS policies:

```sql
-- Users can upload to their own workspace folder in brand-kits
create policy "brand kit upload by member"
  on storage.objects for insert
  with check (
    bucket_id = 'brand-kits'
    and auth.role() = 'authenticated'
  );

create policy "brand kit read by member"
  on storage.objects for select
  using (
    bucket_id = 'brand-kits'
    and auth.role() = 'authenticated'
  );

-- Authenticated users can read from exports
create policy "export read by authenticated"
  on storage.objects for select
  using (
    bucket_id = 'exports'
    and auth.role() = 'authenticated'
  );
```

---

## Next.js 15 Route Map

Every route is listed with its file path, rendering mode, and what it does. All app routes live under `src/app/`.

### Route groups overview

```
src/app/
├── (site)/            — public marketing site (unauthenticated)
├── (auth)/            — auth pages (login, signup, magic link)
├── (app)/             — protected app shell (requires session)
└── api/               — route handlers (REST endpoints + webhooks)
```

### (site) — Public marketing site

These pages are server-rendered and publicly accessible.

| Route | File | Mode | Purpose |
|---|---|---|---|
| `/` | `(site)/page.tsx` | SSG | Landing page |
| `/pricing` | `(site)/pricing/page.tsx` | SSG | Pricing page |
| `/changelog` | `(site)/changelog/page.tsx` | SSG | Public changelog |
| `/docs` | `(site)/docs/page.tsx` | SSG | Documentation index |
| `/docs/[slug]` | `(site)/docs/[slug]/page.tsx` | SSG | Individual doc page |

### (auth) — Authentication pages

| Route | File | Mode | Purpose |
|---|---|---|---|
| `/login` | `(auth)/login/page.tsx` | CSR | Email + social login form |
| `/signup` | `(auth)/signup/page.tsx` | CSR | Registration form |
| `/verify` | `(auth)/verify/page.tsx` | CSR | Magic link verify screen |
| `/reset-password` | `(auth)/reset-password/page.tsx` | CSR | Password reset |

### (app) — Protected application

All routes under `(app)` require an authenticated session. The middleware at `src/middleware.ts` redirects unauthenticated users to `/login`.

#### Dashboard and workspaces

| Route | File | Mode | Purpose |
|---|---|---|---|
| `/dashboard` | `(app)/dashboard/page.tsx` | SSR | Projects list, recent activity |
| `/workspace/new` | `(app)/workspace/new/page.tsx` | CSR | Create workspace form |
| `/workspace/[wid]` | `(app)/workspace/[wid]/page.tsx` | SSR | Workspace overview |
| `/workspace/[wid]/settings` | `(app)/workspace/[wid]/settings/page.tsx` | SSR | Workspace name, slug, danger zone |
| `/workspace/[wid]/members` | `(app)/workspace/[wid]/members/page.tsx` | SSR | Member list and invite |

#### Brand kit

| Route | File | Mode | Purpose |
|---|---|---|---|
| `/workspace/[wid]/brand` | `(app)/workspace/[wid]/brand/page.tsx` | SSR | Brand kit list |
| `/workspace/[wid]/brand/new` | `(app)/workspace/[wid]/brand/new/page.tsx` | CSR | Create brand kit |
| `/workspace/[wid]/brand/[bid]` | `(app)/workspace/[wid]/brand/[bid]/page.tsx` | SSR | Edit brand kit |

#### Projects

| Route | File | Mode | Purpose |
|---|---|---|---|
| `/projects` | `(app)/projects/page.tsx` | SSR | All projects across workspaces |
| `/projects/new` | `(app)/projects/new/page.tsx` | CSR | New project form (URL + options) |
| `/projects/[pid]` | `(app)/projects/[pid]/page.tsx` | SSR | Project overview + status |
| `/projects/[pid]/extract` | `(app)/projects/[pid]/extract/page.tsx` | CSR | Product JSON review and edit |
| `/projects/[pid]/angles` | `(app)/projects/[pid]/angles/page.tsx` | CSR | Marketing angle cards + select |
| `/projects/[pid]/briefs` | `(app)/projects/[pid]/briefs/page.tsx` | CSR | Creative brief review |
| `/projects/[pid]/studio` | `(app)/projects/[pid]/studio/page.tsx` | CSR | Editing studio (main workspace) |
| `/projects/[pid]/export` | `(app)/projects/[pid]/export/page.tsx` | CSR | Select and download assets |

#### Account settings

| Route | File | Mode | Purpose |
|---|---|---|---|
| `/settings` | `(app)/settings/page.tsx` | SSR | Account overview redirect |
| `/settings/profile` | `(app)/settings/profile/page.tsx` | CSR | Name, avatar, email |
| `/settings/billing` | `(app)/settings/billing/page.tsx` | SSR | Plan, usage, invoices |
| `/settings/api-keys` | `(app)/settings/api-keys/page.tsx` | SSR | API key management |

### api/ — Route handlers

All handlers live under `src/app/api/` and export HTTP method functions.

#### Scraping and extraction

| Endpoint | File | Method | Purpose |
|---|---|---|---|
| `/api/scrape` | `api/scrape/route.ts` | POST | Trigger URL scrape, returns job ID |
| `/api/scrape/[jobId]/status` | `api/scrape/[jobId]/status/route.ts` | GET | Poll scrape job status |
| `/api/extract` | `api/extract/route.ts` | POST | Run LLM extraction on snapshot |
| `/api/extract/[jobId]/status` | `api/extract/[jobId]/status/route.ts` | GET | Poll extraction status |

#### Angle and brief generation

| Endpoint | File | Method | Purpose |
|---|---|---|---|
| `/api/angles` | `api/angles/route.ts` | POST | Generate marketing angles |
| `/api/angles/[angleId]` | `api/angles/[angleId]/route.ts` | PATCH | Update angle selection/fields |
| `/api/briefs` | `api/briefs/route.ts` | POST | Generate creative briefs from angles |
| `/api/briefs/[briefId]` | `api/briefs/[briefId]/route.ts` | PATCH / DELETE | Edit or delete brief |

#### Visual generation

| Endpoint | File | Method | Purpose |
|---|---|---|---|
| `/api/generate` | `api/generate/route.ts` | POST | Queue image generation jobs |
| `/api/generate/[genId]` | `api/generate/[genId]/route.ts` | GET | Get generation status + asset |
| `/api/generate/[genId]/retry` | `api/generate/[genId]/retry/route.ts` | POST | Retry failed generation |
| `/api/generate/webhook` | `api/generate/webhook/route.ts` | POST | Receive webhook from fal.ai |

#### Assets

| Endpoint | File | Method | Purpose |
|---|---|---|---|
| `/api/assets/[assetId]` | `api/assets/[assetId]/route.ts` | GET / PATCH / DELETE | Read, update, soft-delete asset |
| `/api/assets/[assetId]/favorite` | `api/assets/[assetId]/favorite/route.ts` | POST | Toggle favorite flag |

#### Export

| Endpoint | File | Method | Purpose |
|---|---|---|---|
| `/api/export` | `api/export/route.ts` | POST | Create ZIP export set |
| `/api/export/[exportId]` | `api/export/[exportId]/route.ts` | GET | Poll export status, get download URL |

#### Projects (server actions are preferred but REST is useful for polling)

| Endpoint | File | Method | Purpose |
|---|---|---|---|
| `/api/projects` | `api/projects/route.ts` | GET / POST | List and create projects |
| `/api/projects/[pid]` | `api/projects/[pid]/route.ts` | GET / PATCH / DELETE | Read, update, delete project |

#### Webhooks

| Endpoint | File | Method | Purpose |
|---|---|---|---|
| `/api/webhooks/stripe` | `api/webhooks/stripe/route.ts` | POST | Stripe billing events |
| `/api/webhooks/supabase` | `api/webhooks/supabase/route.ts` | POST | Supabase database webhooks |

### Layouts

| File | Wraps | Provides |
|---|---|---|
| `app/layout.tsx` | Everything | HTML shell, fonts, theme provider |
| `(site)/layout.tsx` | Public pages | Public nav, footer |
| `(auth)/layout.tsx` | Auth pages | Centered card shell |
| `(app)/layout.tsx` | App pages | Sidebar, top bar, user context |
| `(app)/projects/[pid]/layout.tsx` | Project pages | Project header, breadcrumb, status badge |

### Special files

| File | Purpose |
|---|---|
| `middleware.ts` | Auth guard — redirect to `/login` if no session |
| `not-found.tsx` | Global 404 page |
| `error.tsx` | Global error boundary |
| `loading.tsx` | Root loading skeleton |
| `(app)/projects/[pid]/studio/loading.tsx` | Studio-specific skeleton |

---

## Recommended AI Provider Stack

These are the specific providers and models to use at each stage of the pipeline, chosen for reliability, cost, and developer experience.

### Layer 1: Scraping

#### Primary: Firecrawl

Use Firecrawl as the default scraper.

- Returns clean LLM-ready markdown from any URL in one call.
- Handles JavaScript-heavy pages, Shopify stores, Amazon listings, and React-based product pages.
- Returns structured metadata alongside markdown.
- SDK: `npm install @mendable/firecrawl-js`

```ts
// lib/scrape/firecrawl.ts
import FirecrawlApp from '@mendable/firecrawl-js';

const client = new FirecrawlApp({ apiKey: process.env.FIRECRAWL_API_KEY });

export async function scrapeUrl(url: string) {
  const result = await client.scrapeUrl(url, {
    formats: ['markdown', 'links'],
    onlyMainContent: true,
  });
  return result;
}
```

#### Fallback: Jina Reader

Add Jina Reader as a fallback when Firecrawl fails. Its token pricing is much cheaper for light-traffic use.

```ts
// lib/scrape/jina.ts
export async function scrapeUrlJina(url: string): Promise<string> {
  const res = await fetch(`https://r.jina.ai/${url}`, {
    headers: { 'Authorization': `Bearer ${process.env.JINA_API_KEY}` },
  });
  return res.text();
}
```

#### Manual fallback

Always show a textarea where users can paste product content if both APIs fail. This removes a critical single point of failure.

**Cost at MVP scale:**
Firecrawl Hobby plan: $16/month for 3,000 pages. Jina: free up to 10M tokens then $0.02/1M tokens.

---

### Layer 2: Structured extraction

#### Primary: GPT-4o with JSON Schema mode

GPT-4o is the most reliable model for strict JSON extraction. Its native `response_format: { type: "json_schema" }` mode uses constrained decoding — the model cannot output invalid JSON or deviate from the schema. This eliminates post-processing and schema validation boilerplate.

```ts
// lib/ai/extract.ts
import OpenAI from 'openai';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function extractProduct(rawMarkdown: string) {
  const response = await openai.chat.completions.create({
    model: 'gpt-4o',
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'product_extraction',
        strict: true,
        schema: PRODUCT_SCHEMA,   // your Zod-derived JSON Schema
      },
    },
    messages: [
      { role: 'system', content: EXTRACTION_SYSTEM_PROMPT },
      { role: 'user', content: rawMarkdown.slice(0, 16000) },
    ],
    temperature: 0,
  });
  return JSON.parse(response.choices[0].message.content!);
}
```

#### Fallback for longer pages: Claude 4.5 Sonnet

Claude handles longer pages better and produces richer qualitative descriptions. Use it for pages over 16K characters where GPT-4o would need truncation.

```ts
import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function extractProductClaude(rawMarkdown: string) {
  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-5',
    max_tokens: 4096,
    messages: [
      {
        role: 'user',
        content: `${EXTRACTION_SYSTEM_PROMPT}\n\n${rawMarkdown}`,
      },
    ],
  });
  // Claude requires explicit "JSON only" in prompt
  const text = response.content[0].type === 'text' ? response.content[0].text : '';
  return JSON.parse(text);
}
```

#### Marketing angle and brief generation: Claude 4.5 Sonnet

Use Claude for angles and briefs. Claude produces better qualitative reasoning, stronger hook writing, and more nuanced brand-aware output than GPT-4o for creative strategy tasks.

**Cost at MVP scale:**
GPT-4o: ~$2.50/1M input tokens, ~$10/1M output tokens.
Claude 4.5 Sonnet: ~$3/1M input tokens, ~$15/1M output tokens.
At 500 extractions/month: well under $10 total.

---

### Layer 3: Image generation

#### Primary: fal.ai with Flux Dev

fal.ai is the fastest image generation API currently available. No cold starts, sub-2s latency for Flux Schnell, around 5s for Flux Dev. Supports webhooks for async generation, LoRA, ControlNet, and IP-Adapter for product consistency.

Use **Flux Dev** for ads and social content (higher quality, more instruction-following).
Use **Flux Schnell** for quick previews and skeleton fills.

```ts
// lib/ai/image.ts
import * as fal from '@fal-ai/serverless-client';

fal.config({ credentials: process.env.FAL_KEY });

export async function generateImage(prompt: string, aspectRatio: string) {
  const result = await fal.subscribe('fal-ai/flux/dev', {
    input: {
      prompt,
      image_size: aspectRatioToSize(aspectRatio),
      num_inference_steps: 28,
      guidance_scale: 3.5,
      num_images: 1,
      enable_safety_checker: true,
    },
  });
  return result.images[0].url;
}

function aspectRatioToSize(ratio: string) {
  const map: Record<string, { width: number; height: number }> = {
    '1:1':  { width: 1024, height: 1024 },
    '4:5':  { width: 1024, height: 1280 },
    '9:16': { width: 768,  height: 1344 },
    '16:9': { width: 1344, height: 768  },
    '3:2':  { width: 1152, height: 768  },
  };
  return map[ratio] ?? { width: 1024, height: 1024 };
}
```

**Async generation with webhooks (recommended for production):**

```ts
// Queue job and let fal call back to /api/generate/webhook
const { request_id } = await fal.queue.submit('fal-ai/flux/dev', {
  input: { prompt, image_size: size },
  webhookUrl: `${process.env.NEXT_PUBLIC_BASE_URL}/api/generate/webhook`,
});
```

#### Fallback: Together AI Flux Schnell

Together AI runs the same Flux Schnell at the same price but has higher rate limits and a different infrastructure, so it is a useful second provider.

```ts
// lib/ai/image-fallback.ts
const res = await fetch('https://api.together.xyz/v1/images/generations', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${process.env.TOGETHER_API_KEY}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    model: 'black-forest-labs/FLUX.1-schnell-Free',
    prompt,
    width: 1024,
    height: 1024,
    steps: 4,
    n: 1,
    response_format: 'b64_json',
  }),
});
```

**Cost at MVP scale:**
fal.ai Flux Dev: ~$0.025/image.
fal.ai Flux Schnell: ~$0.003/image.
At 1,000 images/month with Flux Dev: $25.
At 1,000 images/month with Flux Schnell for previews: $3.

---

### Layer 4: Text overlay and compositing

For listing images and overlay-heavy formats where you need pixel-precise control, use a compositing approach rather than relying on image generation to place text correctly.

#### Recommended: Satori + sharp

Satori converts a React JSX tree to SVG. Sharp converts SVG to PNG and composites it over the product image. This gives you exact text placement with full font control.

```ts
// lib/composite/render.ts
import satori from 'satori';
import sharp from 'sharp';
import { readFile } from 'fs/promises';

export async function renderOverlay(
  productImageUrl: string,
  headline: string,
  subheadline: string,
  cta: string,
  width: number,
  height: number
) {
  const fontData = await readFile('./public/fonts/YourFont-Bold.otf');

  const svg = await satori(
    <div style={{ display: 'flex', flexDirection: 'column', width, height }}>
      <div style={{ fontSize: 64, fontWeight: 700, color: '#fff' }}>{headline}</div>
      <div style={{ fontSize: 32, color: '#eee' }}>{subheadline}</div>
      <div style={{ fontSize: 28, background: '#000', color: '#fff', padding: '10px 24px' }}>{cta}</div>
    </div>,
    { width, height, fonts: [{ name: 'YourFont', data: fontData, weight: 700 }] }
  );

  const productBuffer = await fetch(productImageUrl).then(r => r.arrayBuffer());
  const overlayBuffer = Buffer.from(svg);

  const output = await sharp(Buffer.from(productBuffer))
    .resize(width, height, { fit: 'cover' })
    .composite([{ input: Buffer.from(await sharp(overlayBuffer).png().toBuffer()), gravity: 'south' }])
    .png()
    .toBuffer();

  return output;
}
```

#### Alternative: html-to-image via headless browser

For template-based compositing with full CSS support, render an HTML template in a headless browser and capture it as a screenshot. Use Playwright via a Vercel Edge Function or a dedicated worker.

---

### Layer 5: Background removal (optional, adds quality)

Use the **remove.bg API** for clean product cutouts. This is especially useful when the scraped product image has a non-white background.

```ts
// lib/media/remove-bg.ts
export async function removeBackground(imageUrl: string): Promise<Buffer> {
  const formData = new FormData();
  formData.append('image_url', imageUrl);
  formData.append('size', 'auto');

  const res = await fetch('https://api.remove.bg/v1.0/removebg', {
    method: 'POST',
    headers: { 'X-Api-Key': process.env.REMOVE_BG_API_KEY! },
    body: formData,
  });

  const buffer = Buffer.from(await res.arrayBuffer());
  return buffer;
}
```

Cost: $0.20 per image. Only run when the user requests a lifestyle or composite asset — not on every generation.

---

### Full provider stack summary

| Layer | Primary | Fallback | Cost at 1k ops/mo |
|---|---|---|---|
| **Scraping** | Firecrawl | Jina Reader | ~$5–16 |
| **Extraction LLM** | GPT-4o (JSON Schema) | Claude 4.5 Sonnet | ~$3–10 |
| **Creative LLM** | Claude 4.5 Sonnet | GPT-4o | ~$5–15 |
| **Image gen (quality)** | fal.ai Flux Dev | Together AI Flux Schnell | ~$25 |
| **Image gen (preview)** | fal.ai Flux Schnell | Together AI Flux Schnell | ~$3 |
| **Compositing** | Satori + sharp | Playwright screenshot | Infrastructure only |
| **Background removal** | remove.bg | (none needed at MVP) | ~$20 (100 uses) |

Total estimated AI cost at MVP scale (500 projects/month): **$50–80/month**.

---

### Environment variables to set

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Scraping
FIRECRAWL_API_KEY=
JINA_API_KEY=

# LLMs
OPENAI_API_KEY=
ANTHROPIC_API_KEY=

# Image generation
FAL_KEY=
TOGETHER_API_KEY=

# Compositing
# (no key needed — satori and sharp are npm packages)

# Background removal
REMOVE_BG_API_KEY=

# App
NEXT_PUBLIC_BASE_URL=https://yourapp.vercel.app

# Billing (add later)
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
```

---

### Cursor prompt to scaffold the provider layer

```text
Create a pluggable AI provider layer for URL2Creative.

Requirements:
- A scraper service with Firecrawl as primary and Jina Reader as fallback
- An extractor service that calls GPT-4o with a strict JSON schema, falls back to Claude on long content
- A creative service that calls Claude for angle and brief generation
- An image service that calls fal.ai Flux Dev with webhook support, falls back to Together AI
- A compositing service using satori and sharp for text overlay rendering
- All services should accept a provider override from an environment variable so they are easy to swap
- Type all inputs and outputs with Zod schemas
- Centralize all API keys in a single env config file
- Return complete code for each service file
```
