-- Optional owner association and Super Admin managed property listings.
alter table public.properties alter column owner_business_id drop not null;
alter table public.property_enquiries alter column owner_user_id drop not null;

alter table public.properties
  add column if not exists contact_name text,
  add column if not exists contact_phone text,
  add column if not exists contact_whatsapp text,
  add column if not exists managed_by_admin boolean not null default false;

alter table public.properties
  add constraint properties_contact_phone_length_check
  check (contact_phone is null or char_length(contact_phone) between 7 and 20),
  add constraint properties_contact_whatsapp_length_check
  check (contact_whatsapp is null or char_length(contact_whatsapp) between 7 and 20);

create or replace function private.assign_enquiry_owner()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  matched_property uuid;
  resolved_owner uuid;
begin
  if auth.uid() is null or new.customer_user_id <> auth.uid() then
    raise exception 'customer_identity_mismatch';
  end if;
  select p.id, ob.owner_user_id into matched_property, resolved_owner
  from public.properties p
  left join public.owner_businesses ob on ob.id = p.owner_business_id
  where p.id = new.property_id
    and p.listing_status = 'published'
    and p.verification_status = 'verified'
    and p.availability_status = 'available';
  if matched_property is null then
    raise exception 'property_not_enquirable';
  end if;
  new.owner_user_id := resolved_owner;
  new.status := 'NEW';
  return new;
end;
$function$;

drop policy if exists property_media_admin_unassigned_upload on storage.objects;
create policy property_media_admin_unassigned_upload on storage.objects
for insert to authenticated with check (
  bucket_id = 'property-media'
  and (storage.foldername(name))[1] = 'admin'
  and exists (
    select 1 from public.user_roles ur
    join public.properties p on p.id::text = (storage.foldername(name))[2]
    where ur.user_id = (select auth.uid()) and ur.role = 'super_admin'
      and p.owner_business_id is null and p.managed_by_admin = true
  )
);

drop policy if exists property_media_admin_unassigned_update on storage.objects;
create policy property_media_admin_unassigned_update on storage.objects
for update to authenticated
using (
  bucket_id = 'property-media'
  and (storage.foldername(name))[1] = 'admin'
  and exists (
    select 1 from public.user_roles ur
    join public.properties p on p.id::text = (storage.foldername(name))[2]
    where ur.user_id = (select auth.uid()) and ur.role = 'super_admin'
      and p.owner_business_id is null and p.managed_by_admin = true
  )
)
with check (
  bucket_id = 'property-media'
  and (storage.foldername(name))[1] = 'admin'
  and exists (
    select 1 from public.user_roles ur
    join public.properties p on p.id::text = (storage.foldername(name))[2]
    where ur.user_id = (select auth.uid()) and ur.role = 'super_admin'
      and p.owner_business_id is null and p.managed_by_admin = true
  )
);

drop policy if exists property_media_admin_unassigned_delete on storage.objects;
create policy property_media_admin_unassigned_delete on storage.objects
for delete to authenticated using (
  bucket_id = 'property-media'
  and (storage.foldername(name))[1] = 'admin'
  and exists (
    select 1 from public.user_roles ur
    join public.properties p on p.id::text = (storage.foldername(name))[2]
    where ur.user_id = (select auth.uid()) and ur.role = 'super_admin'
      and p.owner_business_id is null and p.managed_by_admin = true
  )
);
