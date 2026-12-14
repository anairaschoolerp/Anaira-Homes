create or replace function private.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    where ur.user_id = (select auth.uid())
      and ur.role = 'super_admin'
  );
$$;

revoke all on function private.is_super_admin() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_super_admin() to authenticated;

drop policy if exists super_admin_read_profiles on public.profiles;
create policy super_admin_read_profiles on public.profiles
for select to authenticated using (private.is_super_admin());

drop policy if exists super_admin_read_user_roles on public.user_roles;
create policy super_admin_read_user_roles on public.user_roles
for select to authenticated using (private.is_super_admin());

drop policy if exists super_admin_read_owner_businesses on public.owner_businesses;
create policy super_admin_read_owner_businesses on public.owner_businesses
for select to authenticated using (private.is_super_admin());

drop policy if exists super_admin_read_properties on public.properties;
create policy super_admin_read_properties on public.properties
for select to authenticated using (private.is_super_admin());

drop policy if exists super_admin_read_property_media on public.property_media;
create policy super_admin_read_property_media on public.property_media
for select to authenticated using (private.is_super_admin());
