-- URL2Creative initial schema
-- Run via Supabase CLI or SQL editor

create extension if not exists "pgcrypto";

-- Profiles mirror auth.users
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  full_name text,
  created_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null default 'My workspace',
  created_at timestamptz not null default now()
);

create table public.brand_kits (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  brand_name text,
  primary_color text,
  secondary_color text,
  font_heading text,
  font_body text,
  logo_url text,
  tone text,
  notes text,
  created_at timestamptz not null default now(),
  unique (workspace_id)
);

create type public.project_status as enum (
  'draft',
  'scraping',
  'extracting',
  'ready',
  'generating',
  'completed',
  'failed'
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  source_url text not null,
  source_domain text,
  product_title text,
  status public.project_status not null default 'draft',
  output_types text[] not null default '{}',
  platforms text[] not null default '{}',
  brand_tone text,
  angles_json jsonb,
  selected_angle_ids jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.product_snapshots (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  raw_html text,
  extracted_text text,
  product_json jsonb,
  hero_image_url text,
  gallery_json jsonb,
  price_text text,
  metadata_json jsonb,
  created_at timestamptz not null default now()
);

create type public.generation_status as enum (
  'queued',
  'processing',
  'completed',
  'failed'
);

create table public.generations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  type text not null,
  platform text,
  aspect_ratio text not null,
  concept_name text,
  prompt_json jsonb,
  status public.generation_status not null default 'queued',
  angle_name text,
  error_message text,
  studio_json jsonb,
  created_at timestamptz not null default now()
);

create table public.assets (
  id uuid primary key default gen_random_uuid(),
  generation_id uuid not null references public.generations(id) on delete cascade,
  kind text not null default 'image',
  file_url text not null,
  width int,
  height int,
  metadata_json jsonb,
  created_at timestamptz not null default now()
);

create table public.export_sets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  zip_url text,
  manifest_json jsonb,
  created_at timestamptz not null default now()
);

-- RLS
alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.brand_kits enable row level security;
alter table public.projects enable row level security;
alter table public.product_snapshots enable row level security;
alter table public.generations enable row level security;
alter table public.assets enable row level security;
alter table public.export_sets enable row level security;

create policy "Users read own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users update own profile"
  on public.profiles for update
  using (auth.uid() = id);

create policy "Workspaces owner select"
  on public.workspaces for select
  using (owner_id = auth.uid());

create policy "Workspaces owner insert"
  on public.workspaces for insert
  with check (owner_id = auth.uid());

create policy "Workspaces owner update"
  on public.workspaces for update
  using (owner_id = auth.uid());

create policy "Workspaces owner delete"
  on public.workspaces for delete
  using (owner_id = auth.uid());

create policy "Brand kits via workspace"
  on public.brand_kits for all
  using (
    exists (
      select 1 from public.workspaces w
      where w.id = brand_kits.workspace_id and w.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.workspaces w
      where w.id = brand_kits.workspace_id and w.owner_id = auth.uid()
    )
  );

create policy "Projects via workspace"
  on public.projects for all
  using (
    exists (
      select 1 from public.workspaces w
      where w.id = projects.workspace_id and w.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.workspaces w
      where w.id = projects.workspace_id and w.owner_id = auth.uid()
    )
  );

create policy "Snapshots via project"
  on public.product_snapshots for all
  using (
    exists (
      select 1 from public.projects p
      join public.workspaces w on w.id = p.workspace_id
      where p.id = product_snapshots.project_id and w.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      join public.workspaces w on w.id = p.workspace_id
      where p.id = product_snapshots.project_id and w.owner_id = auth.uid()
    )
  );

create policy "Generations via project"
  on public.generations for all
  using (
    exists (
      select 1 from public.projects p
      join public.workspaces w on w.id = p.workspace_id
      where p.id = generations.project_id and w.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      join public.workspaces w on w.id = p.workspace_id
      where p.id = generations.project_id and w.owner_id = auth.uid()
    )
  );

create policy "Assets via generation"
  on public.assets for all
  using (
    exists (
      select 1 from public.generations g
      join public.projects p on p.id = g.project_id
      join public.workspaces w on w.id = p.workspace_id
      where g.id = assets.generation_id and w.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.generations g
      join public.projects p on p.id = g.project_id
      join public.workspaces w on w.id = p.workspace_id
      where g.id = assets.generation_id and w.owner_id = auth.uid()
    )
  );

create policy "Export sets via project"
  on public.export_sets for all
  using (
    exists (
      select 1 from public.projects p
      join public.workspaces w on w.id = p.workspace_id
      where p.id = export_sets.project_id and w.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      join public.workspaces w on w.id = p.workspace_id
      where p.id = export_sets.project_id and w.owner_id = auth.uid()
    )
  );

-- Auto-create profile + workspace on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''));
  insert into public.workspaces (owner_id, name)
  values (new.id, 'My workspace');
  insert into public.brand_kits (workspace_id, tone)
  select id, 'clean' from public.workspaces where owner_id = new.id limit 1;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Service role bypass: migrations use service role; app uses anon with RLS

create index idx_projects_workspace on public.projects(workspace_id);
create index idx_snapshots_project on public.product_snapshots(project_id);
create index idx_generations_project on public.generations(project_id);
create index idx_assets_generation on public.assets(generation_id);
