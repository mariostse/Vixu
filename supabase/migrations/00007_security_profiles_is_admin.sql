-- Prevent end users from self-granting admin via the Data API.
-- Service-role / SQL (no JWT) may still change is_admin.

create or replace function public.profiles_prevent_is_admin_client_change()
returns trigger
language plpgsql
as $$
declare
  jwt_role text := coalesce(auth.jwt() ->> 'role', '');
begin
  if tg_op = 'UPDATE' and new.is_admin is distinct from old.is_admin then
    if jwt_role in ('authenticated', 'anon') then
      new.is_admin := old.is_admin;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_prevent_is_admin_client_change on public.profiles;
create trigger trg_profiles_prevent_is_admin_client_change
  before update on public.profiles
  for each row
  execute function public.profiles_prevent_is_admin_client_change();
