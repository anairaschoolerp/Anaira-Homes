-- Hybrid property inventory: property -> rentable unit -> bed.
-- Existing properties and property-level rental records remain intact.
create table if not exists public.property_units (
 id uuid primary key default gen_random_uuid(),
 property_id uuid not null references public.properties(id) on delete restrict,
 unit_code text not null,
 unit_name text not null,
 unit_type text not null check (unit_type in ('entire_property','independent_flat','studio','room','pg_room','bed')),
 floor_number smallint,
 capacity smallint not null default 1 check (capacity between 1 and 100),
 rent_amount numeric(12,2) check (rent_amount is null or rent_amount >= 0),
 rent_period text not null default 'month' check (rent_period in ('day','week','month','year')),
 security_deposit numeric(12,2) not null default 0 check (security_deposit >= 0),
 availability_status text not null default 'available' check (availability_status in ('available','rented','unavailable','maintenance')),
 is_active boolean not null default true,
 notes text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(property_id,unit_code)
);
create index if not exists property_units_property_status_idx on public.property_units(property_id,availability_status) where is_active;
alter table public.property_units enable row level security;
grant select,insert,update on public.property_units to authenticated;
drop policy if exists property_units_owner_read on public.property_units;
create policy property_units_owner_read on public.property_units for select to authenticated using (
 exists(select 1 from properties p join owner_businesses ob on ob.id=p.owner_business_id where p.id=property_id and ob.owner_user_id=(select auth.uid()))
 or exists(select 1 from user_roles ur where ur.user_id=(select auth.uid()) and ur.role in ('admin','super_admin'))
);
drop policy if exists property_units_owner_insert on public.property_units;
create policy property_units_owner_insert on public.property_units for insert to authenticated with check (
 exists(select 1 from properties p join owner_businesses ob on ob.id=p.owner_business_id where p.id=property_id and ob.owner_user_id=(select auth.uid()) and p.listing_status in ('draft','pending_review','published'))
 or exists(select 1 from user_roles ur where ur.user_id=(select auth.uid()) and ur.role in ('admin','super_admin'))
);
drop policy if exists property_units_owner_update on public.property_units;
create policy property_units_owner_update on public.property_units for update to authenticated using (
 exists(select 1 from properties p join owner_businesses ob on ob.id=p.owner_business_id where p.id=property_id and ob.owner_user_id=(select auth.uid()))
 or exists(select 1 from user_roles ur where ur.user_id=(select auth.uid()) and ur.role in ('admin','super_admin'))
) with check (
 exists(select 1 from properties p join owner_businesses ob on ob.id=p.owner_business_id where p.id=property_id and ob.owner_user_id=(select auth.uid()))
 or exists(select 1 from user_roles ur where ur.user_id=(select auth.uid()) and ur.role in ('admin','super_admin'))
);

alter table public.property_rental_periods add column if not exists unit_id uuid references public.property_units(id) on delete restrict;
drop index if exists public.property_one_active_rental_idx;
create unique index if not exists property_one_active_legacy_rental_idx on public.property_rental_periods(property_id) where status='active' and unit_id is null;
create unique index if not exists property_one_active_unit_rental_idx on public.property_rental_periods(unit_id) where status='active' and unit_id is not null;
create index if not exists property_unit_rental_history_idx on public.property_rental_periods(unit_id,start_date desc) where unit_id is not null;

create or replace function public.create_property_unit(
 p_property_id uuid,p_unit_code text,p_unit_name text,p_unit_type text,p_floor_number smallint default null,
 p_capacity smallint default 1,p_rent_amount numeric default null,p_rent_period text default 'month',
 p_security_deposit numeric default 0,p_notes text default null
) returns uuid language plpgsql security definer set search_path=public as $$
declare v_uid uuid:=auth.uid();v_unit uuid;v_owner uuid;
begin
 if v_uid is null then raise exception 'Authentication required';end if;
 if char_length(btrim(coalesce(p_unit_code,'')))<1 or char_length(btrim(coalesce(p_unit_name,'')))<2 then raise exception 'Unit code and name are required';end if;
 if p_unit_type not in ('entire_property','independent_flat','studio','room','pg_room','bed') or p_rent_period not in ('day','week','month','year') or p_capacity<1 or p_capacity>100 or coalesce(p_security_deposit,0)<0 or (p_rent_amount is not null and p_rent_amount<0) then raise exception 'Invalid unit details';end if;
 select p.owner_business_id into v_owner from properties p where p.id=p_property_id and (
  exists(select 1 from owner_businesses ob where ob.id=p.owner_business_id and ob.owner_user_id=v_uid)
  or exists(select 1 from user_roles ur where ur.user_id=v_uid and ur.role in ('admin','super_admin'))
 ) for update;
 if not found then raise exception 'Property not found or access denied';end if;
 if exists(select 1 from property_rental_periods where property_id=p_property_id and status='active' and unit_id is null) then raise exception 'Finish the existing property-level rental before adding units';end if;
 insert into property_units(property_id,unit_code,unit_name,unit_type,floor_number,capacity,rent_amount,rent_period,security_deposit,notes)
 values(p_property_id,upper(btrim(p_unit_code)),btrim(p_unit_name),p_unit_type,p_floor_number,p_capacity,p_rent_amount,p_rent_period,coalesce(p_security_deposit,0),nullif(btrim(p_notes),'')) returning id into v_unit;
 update properties set availability_status='available',updated_at=now() where id=p_property_id and availability_status='rented';
 return v_unit;
end $$;
revoke all on function public.create_property_unit(uuid,text,text,text,smallint,smallint,numeric,text,numeric,text) from public;
grant execute on function public.create_property_unit(uuid,text,text,text,smallint,smallint,numeric,text,numeric,text) to authenticated;

create or replace function public.start_property_unit_rental(
 p_unit_id uuid,p_tenant_name text,p_tenant_phone text,p_start_date date,p_expected_end_date date,p_notes text default null
) returns uuid language plpgsql security definer set search_path=public as $$
declare v_uid uuid:=auth.uid();v_property uuid;v_business uuid;v_rental uuid;
begin
 if v_uid is null then raise exception 'Authentication required';end if;
 select u.property_id,p.owner_business_id into v_property,v_business from property_units u join properties p on p.id=u.property_id
 where u.id=p_unit_id and u.is_active and (
  exists(select 1 from owner_businesses ob where ob.id=p.owner_business_id and ob.owner_user_id=v_uid)
  or exists(select 1 from user_roles ur where ur.user_id=v_uid and ur.role in ('admin','super_admin'))
 ) for update of u,p;
 if not found then raise exception 'Unit not found or access denied';end if;
 if char_length(btrim(coalesce(p_tenant_name,'')))<2 or p_start_date is null or p_start_date<current_date or (p_expected_end_date is not null and p_expected_end_date<p_start_date) then raise exception 'Invalid tenant or rental dates';end if;
 if not exists(select 1 from properties where id=v_property and listing_status='published' and verification_status='verified') then raise exception 'Property must be published and verified';end if;
 if not exists(select 1 from property_units where id=p_unit_id and availability_status='available' and is_active) then raise exception 'Unit is not available';end if;
 if exists(select 1 from property_rental_periods where property_id=v_property and status='active' and unit_id is null) then raise exception 'Property has an active whole-property rental';end if;
 insert into property_rental_periods(property_id,unit_id,owner_business_id,tenant_name,tenant_phone,start_date,expected_end_date,notes,created_by)
 values(v_property,p_unit_id,v_business,btrim(p_tenant_name),nullif(btrim(p_tenant_phone),''),p_start_date,p_expected_end_date,nullif(btrim(p_notes),''),v_uid) returning id into v_rental;
 update property_units set availability_status='rented',updated_at=now() where id=p_unit_id;
 if not exists(select 1 from property_units where property_id=v_property and is_active and availability_status='available') then
  update properties set availability_status='rented',updated_at=now() where id=v_property;
 end if;
 return v_rental;
end $$;
revoke all on function public.start_property_unit_rental(uuid,text,text,date,date,text) from public;
grant execute on function public.start_property_unit_rental(uuid,text,text,date,date,text) to authenticated;

create or replace function public.finish_property_unit_rental(
 p_unit_id uuid,p_actual_end_date date,p_next_availability text default 'available',p_notes text default null
) returns uuid language plpgsql security definer set search_path=public as $$
declare v_uid uuid:=auth.uid();v_property uuid;v_rental uuid;v_start date;
begin
 if v_uid is null then raise exception 'Authentication required';end if;
 if p_next_availability not in ('available','unavailable','maintenance') then raise exception 'Invalid next availability';end if;
 select u.property_id into v_property from property_units u join properties p on p.id=u.property_id where u.id=p_unit_id and (
  exists(select 1 from owner_businesses ob where ob.id=p.owner_business_id and ob.owner_user_id=v_uid)
  or exists(select 1 from user_roles ur where ur.user_id=v_uid and ur.role in ('admin','super_admin'))
 ) for update of u,p;
 if not found then raise exception 'Unit not found or access denied';end if;
 select id,start_date into v_rental,v_start from property_rental_periods where unit_id=p_unit_id and status='active' for update;
 if not found then raise exception 'No active rental found for this unit';end if;
 if p_actual_end_date is null or p_actual_end_date<v_start or p_actual_end_date>current_date then raise exception 'Invalid checkout date';end if;
 update property_rental_periods set status='completed',actual_end_date=p_actual_end_date,
 notes=case when nullif(btrim(p_notes),'') is null then notes else concat_ws(E'\n',notes,btrim(p_notes)) end,updated_at=now() where id=v_rental;
 update property_units set availability_status=p_next_availability,updated_at=now() where id=p_unit_id;
 if exists(select 1 from property_units where property_id=v_property and is_active and availability_status='available') then
  update properties set availability_status='available',updated_at=now() where id=v_property;
 elsif exists(select 1 from property_units where property_id=v_property and is_active and availability_status='rented') then
  update properties set availability_status='rented',updated_at=now() where id=v_property;
 else
  update properties set availability_status='unavailable',updated_at=now() where id=v_property;
 end if;
 return v_rental;
end $$;
revoke all on function public.finish_property_unit_rental(uuid,date,text,text) from public;
grant execute on function public.finish_property_unit_rental(uuid,date,text,text) to authenticated;

-- Do not allow legacy whole-property rental to overlap unit inventory.
create or replace function public.start_property_rental(
 p_property_id uuid,p_tenant_name text,p_tenant_phone text,p_start_date date,p_expected_end_date date,p_notes text default null
) returns uuid language plpgsql security definer set search_path=public as $$
declare v_uid uuid:=auth.uid();v_business uuid;v_rental uuid;
begin
 if v_uid is null then raise exception 'Authentication required';end if;
 select p.owner_business_id into v_business from properties p where p.id=p_property_id and (
  exists(select 1 from owner_businesses ob where ob.id=p.owner_business_id and ob.owner_user_id=v_uid)
  or exists(select 1 from user_roles ur where ur.user_id=v_uid and ur.role in ('admin','super_admin'))
 ) for update;
 if not found then raise exception 'Property not found or access denied';end if;
 if exists(select 1 from property_units where property_id=p_property_id and is_active) then raise exception 'Use unit-level rental because this property has rentable units';end if;
 if char_length(btrim(coalesce(p_tenant_name,'')))<2 or p_start_date is null or p_start_date<current_date or (p_expected_end_date is not null and p_expected_end_date<p_start_date) then raise exception 'Invalid tenant or rental dates';end if;
 if exists(select 1 from property_rental_periods where property_id=p_property_id and status='active' and unit_id is null) then raise exception 'This property already has an active rental';end if;
 if exists(select 1 from properties where id=p_property_id and (listing_status<>'published' or verification_status<>'verified')) then raise exception 'Only published and verified properties can be rented';end if;
 insert into property_rental_periods(property_id,owner_business_id,tenant_name,tenant_phone,start_date,expected_end_date,notes,created_by)
 values(p_property_id,v_business,btrim(p_tenant_name),nullif(btrim(p_tenant_phone),''),p_start_date,p_expected_end_date,nullif(btrim(p_notes),''),v_uid) returning id into v_rental;
 update properties set availability_status='rented',updated_at=now() where id=p_property_id;
 return v_rental;
end $$;
revoke all on function public.start_property_rental(uuid,text,text,date,date,text) from public;
grant execute on function public.start_property_rental(uuid,text,text,date,date,text) to authenticated;
