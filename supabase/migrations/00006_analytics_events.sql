create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  event_name text not null,
  user_id uuid references auth.users(id) on delete set null,
  workspace_id uuid references public.workspaces(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  properties jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_events_event_name
  on public.analytics_events (event_name);

create index if not exists idx_events_user_id
  on public.analytics_events (user_id);

create index if not exists idx_events_workspace_id
  on public.analytics_events (workspace_id);

create index if not exists idx_events_created_at
  on public.analytics_events (created_at desc);

create index if not exists idx_events_name_date
  on public.analytics_events (event_name, created_at desc);

alter table public.analytics_events enable row level security;

revoke all on table public.analytics_events from anon;
revoke all on table public.analytics_events from authenticated;
grant insert on table public.analytics_events to authenticated;
grant all on table public.analytics_events to service_role;

drop policy if exists "Authenticated insert own analytics events"
  on public.analytics_events;
create policy "Authenticated insert own analytics events"
  on public.analytics_events
  for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "Service role full access analytics events"
  on public.analytics_events;
create policy "Service role full access analytics events"
  on public.analytics_events
  for all
  to service_role
  using (true)
  with check (true);

