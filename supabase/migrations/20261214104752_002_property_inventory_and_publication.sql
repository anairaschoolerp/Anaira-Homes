-- Applied on ANAIRA HOMES project: 20261214104752
create table if not exists public.properties (
 id uuid primary key default gen_random_uuid(),
 owner_business_id uuid not null references public.owner_businesses(id) on delete restrict,
 category_id uuid not null references public.property_categories(id) on delete restrict,
 location_id uuid not null references public.locations(id) on delete restrict,
 title text not null check (char_length(btrim(title)) between 8 and 140),
 slug text not null unique,
 description text,
 property_type text not null check (property_type in ('room','flat','house','pg','sharing')),
 address_text text,
 rent_amount numeric(12,2) not null check (rent_amount >= 0),
 rent_period text not null default 'month' check (rent_period in ('day','week','month','year')),
 security_deposit numeric(12,2) not null default 0 check (security_deposit >= 0),
 bedrooms smallint check (bedrooms is null or bedrooms >= 0),
 bathrooms smallint check (bathrooms is null or bathrooms >= 0),
 furnishing_status text check (furnishing_status is null or furnishing_status in ('unfurnished','semi_furnished','furnished')),
 amenities text[] not null default '{}',
 availability_status text not null default 'available' check (availability_status in ('available','unavailable','rented')),
 listing_status text not null default 'draft' check (listing_status in ('draft','pending_review','published','rejected','archived')),
 verification_status text not null default 'pending' check (verification_status in ('pending','verified','rejected')),
 available_from date,
 is_featured boolean not null default false,
 published_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists idx_properties_public_discovery on public.properties(location_id,property_type,rent_amount) where listing_status='published' and verification_status='verified' and availability_status='available';
create index if not exists idx_properties_owner_business on public.properties(owner_business_id);
create index if not exists idx_properties_category on public.properties(category_id);
create index if not exists idx_properties_created_at on public.properties(created_at desc);
create table if not exists public.property_media (
 id uuid primary key default gen_random_uuid(),
 property_id uuid not null references public.properties(id) on delete cascade,
 storage_path text not null unique,
 alt_text text,
 is_cover boolean not null default false,
 sort_order integer not null default 0,
 created_at timestamptz not null default now()
);
create index if not exists idx_property_media_property_order on public.property_media(property_id,is_cover desc,sort_order asc);
alter table public.properties enable row level security;
alter table public.property_media enable row level security;
grant select on public.properties to anon,authenticated;
grant insert,update,delete on public.properties to authenticated;
grant select on public.property_media to anon,authenticated;
grant insert,update,delete on public.property_media to authenticated;
drop policy if exists properties_public_read on public.properties;
create policy properties_public_read on public.properties for select to anon,authenticated using (listing_status='published' and verification_status='verified' and availability_status='available');
drop policy if exists properties_owner_read on public.properties;
create policy properties_owner_read on public.properties for select to authenticated using (exists(select 1 from public.owner_businesses ob where ob.id=owner_business_id and ob.owner_user_id=(select auth.uid())));
drop policy if exists properties_admin_read on public.properties;
create policy properties_admin_read on public.properties for select to authenticated using (exists(select 1 from public.user_roles ur where ur.user_id=(select auth.uid()) and ur.role in ('admin','super_admin')));
drop policy if exists properties_owner_insert on public.properties;
create policy properties_owner_insert on public.properties for insert to authenticated with check (exists(select 1 from public.owner_businesses ob where ob.id=owner_business_id and ob.owner_user_id=(select auth.uid()) and ob.verification_status<>'suspended') and listing_status in ('draft','pending_review') and verification_status='pending' and is_featured=false);
drop policy if exists properties_owner_update on public.properties;
create policy properties_owner_update on public.properties for update to authenticated using (exists(select 1 from public.owner_businesses ob where ob.id=owner_business_id and ob.owner_user_id=(select auth.uid()))) with check (exists(select 1 from public.owner_businesses ob where ob.id=owner_business_id and ob.owner_user_id=(select auth.uid())) and verification_status in ('pending','verified') and is_featured=false);
drop policy if exists properties_admin_manage on public.properties;
create policy properties_admin_manage on public.properties for all to authenticated using (exists(select 1 from public.user_roles ur where ur.user_id=(select auth.uid()) and ur.role in ('admin','super_admin'))) with check (exists(select 1 from public.user_roles ur where ur.user_id=(select auth.uid()) and ur.role in ('admin','super_admin')));
drop policy if exists property_media_public_read on public.property_media;
create policy property_media_public_read on public.property_media for select to anon,authenticated using (exists(select 1 from public.properties p where p.id=property_id and p.listing_status='published' and p.verification_status='verified' and p.availability_status='available'));
drop policy if exists property_media_owner_read on public.property_media;
create policy property_media_owner_read on public.property_media for select to authenticated using (exists(select 1 from public.properties p join public.owner_businesses ob on ob.id=p.owner_business_id where p.id=property_id and ob.owner_user_id=(select auth.uid())));
drop policy if exists property_media_owner_insert on public.property_media;
create policy property_media_owner_insert on public.property_media for insert to authenticated with check (exists(select 1 from public.properties p join public.owner_businesses ob on ob.id=p.owner_business_id where p.id=property_id and ob.owner_user_id=(select auth.uid())));
drop policy if exists property_media_owner_update on public.property_media;
create policy property_media_owner_update on public.property_media for update to authenticated using (exists(select 1 from public.properties p join public.owner_businesses ob on ob.id=p.owner_business_id where p.id=property_id and ob.owner_user_id=(select auth.uid()))) with check (exists(select 1 from public.properties p join public.owner_businesses ob on ob.id=p.owner_business_id where p.id=property_id and ob.owner_user_id=(select auth.uid())));
drop policy if exists property_media_owner_delete on public.property_media;
create policy property_media_owner_delete on public.property_media for delete to authenticated using (exists(select 1 from public.properties p join public.owner_businesses ob on ob.id=p.owner_business_id where p.id=property_id and ob.owner_user_id=(select auth.uid())));
drop policy if exists property_media_admin_manage on public.property_media;
create policy property_media_admin_manage on public.property_media for all to authenticated using (exists(select 1 from public.user_roles ur where ur.user_id=(select auth.uid()) and ur.role in ('admin','super_admin'))) with check (exists(select 1 from public.user_roles ur where ur.user_id=(select auth.uid()) and ur.role in ('admin','super_admin')));
