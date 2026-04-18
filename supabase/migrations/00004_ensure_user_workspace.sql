-- Backfill profile + workspace + default brand kit when the auth signup trigger
-- did not run (e.g. legacy users, local dev, or partial migrations).

create or replace function public.ensure_user_workspace()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  ws_id uuid;
begin
  if uid is null then
    raise exception 'Not authenticated';
  end if;

  insert into public.profiles (id, email, full_name)
  select u.id, u.email, coalesce(u.raw_user_meta_data->>'full_name', '')
  from auth.users u
  where u.id = uid
  on conflict (id) do nothing;

  select id into ws_id from public.workspaces where owner_id = uid limit 1;

  if ws_id is null then
    insert into public.workspaces (owner_id, name)
    values (uid, 'My workspace')
    returning id into ws_id;
  end if;

  insert into public.brand_kits (workspace_id, tone)
  values (ws_id, 'clean')
  on conflict (workspace_id) do nothing;

  return ws_id;
end;
$$;

revoke all on function public.ensure_user_workspace() from public;
grant execute on function public.ensure_user_workspace() to authenticated;
