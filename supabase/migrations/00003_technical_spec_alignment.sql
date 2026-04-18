-- Technical spec alignment (additive): workspace_members, marketing_angles, creative_briefs,
-- extra columns, storage buckets, and timestamp triggers.

-- ---------------------------------------------------------------------------
-- Workspaces & brand kits
-- ---------------------------------------------------------------------------
alter table public.workspaces
  add column if not exists slug text unique;

alter table public.workspaces
  add column if not exists updated_at timestamptz not null default now();

alter table public.brand_kits
  add column if not exists accent_color text;

alter table public.brand_kits
  add column if not exists is_default boolean not null default false;

alter table public.brand_kits
  add column if not exists updated_at timestamptz not null default now();

-- ---------------------------------------------------------------------------
-- Projects & snapshots
-- ---------------------------------------------------------------------------
alter table public.projects
  add column if not exists brand_kit_id uuid references public.brand_kits(id) on delete set null;

alter table public.projects
  add column if not exists error_message text;

alter table public.product_snapshots
  add column if not exists raw_markdown text;

alter table public.product_snapshots
  add column if not exists gallery_urls text[] not null default '{}';

alter table public.product_snapshots
  add column if not exists currency text;

alter table public.product_snapshots
  add column if not exists scrape_provider text;

alter table public.product_snapshots
  add column if not exists scrape_status text not null default 'pending';

alter table public.product_snapshots
  add column if not exists extraction_status text not null default 'pending';

alter table public.product_snapshots
  add column if not exists scraped_at timestamptz;

alter table public.product_snapshots
  add column if not exists extracted_at timestamptz;

create index if not exists idx_snapshots_product_json
  on public.product_snapshots using gin (product_json);

-- ---------------------------------------------------------------------------
-- Workspace members
-- ---------------------------------------------------------------------------
create table if not exists public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'viewer' check (role in ('admin', 'editor', 'viewer')),
  invited_at timestamptz not null default now(),
  accepted_at timestamptz,
  unique (workspace_id, user_id)
);

create index if not exists idx_workspace_members_workspace on public.workspace_members(workspace_id);
create index if not exists idx_workspace_members_user on public.workspace_members(user_id);

alter table public.workspace_members enable row level security;

create policy "workspace owner manages members"
  on public.workspace_members for all
  using (
    workspace_id in (select id from public.workspaces where owner_id = auth.uid())
  )
  with check (
    workspace_id in (select id from public.workspaces where owner_id = auth.uid())
  );

create policy "member read own membership"
  on public.workspace_members for select
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Marketing angles (normalized)
-- ---------------------------------------------------------------------------
create table if not exists public.marketing_angles (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  audience text,
  hook text,
  core_message text,
  visual_direction text,
  recommended_channels text[],
  cta text,
  why_it_could_work text,
  is_selected boolean not null default false,
  display_order int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_angles_project on public.marketing_angles(project_id);
create index if not exists idx_angles_selected on public.marketing_angles(project_id, is_selected);

alter table public.marketing_angles enable row level security;

create policy "marketing angles via project"
  on public.marketing_angles for all
  using (
    project_id in (
      select p.id from public.projects p
      join public.workspaces w on w.id = p.workspace_id
      where w.owner_id = auth.uid()
    )
  )
  with check (
    project_id in (
      select p.id from public.projects p
      join public.workspaces w on w.id = p.workspace_id
      where w.owner_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- Creative briefs
-- ---------------------------------------------------------------------------
create table if not exists public.creative_briefs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  angle_id uuid references public.marketing_angles(id) on delete set null,
  format_type text not null,
  platform text,
  aspect_ratio text not null default '1:1',
  concept_name text,
  composition text,
  background_style text,
  product_treatment text,
  headline text,
  subheadline text,
  cta_label text,
  badge_text text,
  scene_description text,
  design_notes text,
  image_prompt text,
  created_at timestamptz not null default now()
);

create index if not exists idx_briefs_project on public.creative_briefs(project_id);
create index if not exists idx_briefs_angle on public.creative_briefs(angle_id);

alter table public.creative_briefs enable row level security;

create policy "creative briefs via project"
  on public.creative_briefs for all
  using (
    project_id in (
      select p.id from public.projects p
      join public.workspaces w on w.id = p.workspace_id
      where w.owner_id = auth.uid()
    )
  )
  with check (
    project_id in (
      select p.id from public.projects p
      join public.workspaces w on w.id = p.workspace_id
      where w.owner_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- Generations: link to brief
-- ---------------------------------------------------------------------------
alter table public.generations
  add column if not exists brief_id uuid references public.creative_briefs(id) on delete set null;

alter table public.generations
  add column if not exists provider text;

alter table public.generations
  add column if not exists model text;

alter table public.generations
  add column if not exists prompt_sent text;

alter table public.generations
  add column if not exists started_at timestamptz;

alter table public.generations
  add column if not exists completed_at timestamptz;

-- ---------------------------------------------------------------------------
-- Assets: project scope + spec fields
-- ---------------------------------------------------------------------------
alter table public.assets
  add column if not exists project_id uuid references public.projects(id) on delete cascade;

update public.assets a
set project_id = g.project_id
from public.generations g
where a.generation_id = g.id and a.project_id is null;

alter table public.assets
  add column if not exists storage_path text;

alter table public.assets
  add column if not exists aspect_ratio text;

alter table public.assets
  add column if not exists file_size_bytes int;

alter table public.assets
  add column if not exists format text default 'png';

alter table public.assets
  add column if not exists is_favorite boolean not null default false;

alter table public.assets
  add column if not exists qa_score numeric(4,2);

alter table public.assets
  add column if not exists qa_notes jsonb;

alter table public.assets
  add column if not exists metadata jsonb;

-- ---------------------------------------------------------------------------
-- Export sets
-- ---------------------------------------------------------------------------
alter table public.export_sets
  add column if not exists created_by uuid references auth.users(id) on delete set null;

alter table public.export_sets
  add column if not exists storage_path text;

alter table public.export_sets
  add column if not exists asset_ids uuid[] not null default '{}';

alter table public.export_sets
  add column if not exists manifest jsonb;

-- ---------------------------------------------------------------------------
-- Timestamps trigger
-- ---------------------------------------------------------------------------
create or replace function public.update_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_workspaces_updated_at on public.workspaces;
create trigger trg_workspaces_updated_at
  before update on public.workspaces
  for each row execute function public.update_updated_at();

drop trigger if exists trg_projects_updated_at on public.projects;
create trigger trg_projects_updated_at
  before update on public.projects
  for each row execute function public.update_updated_at();

drop trigger if exists trg_brand_kits_updated_at on public.brand_kits;
create trigger trg_brand_kits_updated_at
  before update on public.brand_kits
  for each row execute function public.update_updated_at();

-- ---------------------------------------------------------------------------
-- Storage buckets (brand-kits, exports)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'brand-kits',
  'brand-kits',
  false,
  10485760,
  array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']::text[]
)
on conflict (id) do update set public = excluded.public;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'exports',
  'exports',
  false,
  104857600,
  array['application/zip']::text[]
)
on conflict (id) do update set public = excluded.public;

create policy "brand kit upload by authenticated"
  on storage.objects for insert
  with check (
    bucket_id = 'brand-kits'
    and auth.role() = 'authenticated'
  );

create policy "brand kit read by authenticated"
  on storage.objects for select
  using (
    bucket_id = 'brand-kits'
    and auth.role() = 'authenticated'
  );

create policy "export read by authenticated"
  on storage.objects for select
  using (
    bucket_id = 'exports'
    and auth.role() = 'authenticated'
  );
