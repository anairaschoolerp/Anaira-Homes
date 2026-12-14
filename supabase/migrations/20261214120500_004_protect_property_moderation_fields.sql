-- Applied on ANAIRA HOMES project: 20261214120500
create schema if not exists private;
revoke all on schema private from public,anon,authenticated;
create or replace function private.guard_property_moderation_fields()
returns trigger language plpgsql security invoker set search_path=''
as $$
begin
 if (select auth.uid()) is not null and not exists (
  select 1 from public.user_roles ur where ur.user_id=(select auth.uid()) and ur.role in ('admin','super_admin')
 ) then
  if new.listing_status is distinct from old.listing_status
   or new.verification_status is distinct from old.verification_status
   or new.is_featured is distinct from old.is_featured then
   raise exception 'Only an authorized administrator can change listing publication, verification, or featured status.' using errcode='42501';
  end if;
 end if;
 return new;
end;
$$;
revoke all on function private.guard_property_moderation_fields() from public,anon,authenticated;
drop trigger if exists guard_property_moderation_fields on public.properties;
create trigger guard_property_moderation_fields before update on public.properties for each row execute function private.guard_property_moderation_fields();
