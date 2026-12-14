create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create unique index if not exists user_roles_one_role_per_user_uidx
  on public.user_roles (user_id);

create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role)
  values (new.id, 'customer')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke all on function private.handle_new_auth_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_anaira_homes on auth.users;
create trigger on_auth_user_created_anaira_homes
after insert on auth.users
for each row execute function private.handle_new_auth_user();
