-- ANAIRA HOMES: room configurations, property facilities and secure super-admin media uploads
alter table public.properties
  add column if not exists room_configuration text,
  add column if not exists bathroom_type text,
  add column if not exists kitchen_type text,
  add column if not exists floor_number smallint,
  add column if not exists total_floors smallint,
  add column if not exists area_sqft numeric(10,2),
  add column if not exists suitable_for text[] not null default '{}',
  add column if not exists gender_preference text,
  add column if not exists food_included boolean not null default false;

alter table public.properties
  add constraint properties_room_configuration_check check (room_configuration is null or room_configuration in ('single_room','double_room','triple_room','studio','1rk','1bhk','2bhk','3bhk','4bhk_plus','dormitory','private_room','shared_room')),
  add constraint properties_bathroom_type_check check (bathroom_type is null or bathroom_type in ('attached','shared','common','none')),
  add constraint properties_kitchen_type_check check (kitchen_type is null or kitchen_type in ('private','shared','not_available')),
  add constraint properties_floor_number_check check (floor_number is null or floor_number >= 0),
  add constraint properties_total_floors_check check (total_floors is null or total_floors >= 0),
  add constraint properties_area_sqft_check check (area_sqft is null or area_sqft > 0),
  add constraint properties_gender_preference_check check (gender_preference is null or gender_preference in ('any','male','female','family'));

create index if not exists idx_properties_room_configuration on public.properties(room_configuration) where listing_status='published';

drop policy if exists property_media_admin_upload on storage.objects;
create policy property_media_admin_upload on storage.objects for insert to authenticated with check (
 bucket_id='property-media' and exists (
  select 1 from public.user_roles ur
  join public.properties p on p.id::text=(storage.foldername(name))[2]
  join public.owner_businesses ob on ob.id=p.owner_business_id
  where ur.user_id=(select auth.uid()) and ur.role='super_admin'
    and ob.owner_user_id::text=(storage.foldername(name))[1]
 )
);
drop policy if exists property_media_admin_update on storage.objects;
create policy property_media_admin_update on storage.objects for update to authenticated
using (bucket_id='property-media' and exists (
 select 1 from public.user_roles ur join public.properties p on p.id::text=(storage.foldername(name))[2]
 join public.owner_businesses ob on ob.id=p.owner_business_id
 where ur.user_id=(select auth.uid()) and ur.role='super_admin' and ob.owner_user_id::text=(storage.foldername(name))[1]
))
with check (bucket_id='property-media' and exists (
 select 1 from public.user_roles ur join public.properties p on p.id::text=(storage.foldername(name))[2]
 join public.owner_businesses ob on ob.id=p.owner_business_id
 where ur.user_id=(select auth.uid()) and ur.role='super_admin' and ob.owner_user_id::text=(storage.foldername(name))[1]
));
drop policy if exists property_media_admin_delete on storage.objects;
create policy property_media_admin_delete on storage.objects for delete to authenticated using (
 bucket_id='property-media' and exists (
  select 1 from public.user_roles ur join public.properties p on p.id::text=(storage.foldername(name))[2]
  join public.owner_businesses ob on ob.id=p.owner_business_id
  where ur.user_id=(select auth.uid()) and ur.role='super_admin'
    and ob.owner_user_id::text=(storage.foldername(name))[1]
 )
);
