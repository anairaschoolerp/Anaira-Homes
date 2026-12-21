-- ANAIRA HOMES: repeatable rental lifecycle without recreating property listings.
create table if not exists public.property_rental_periods (
 id uuid primary key default gen_random_uuid(),
 property_id uuid not null references public.properties(id) on delete restrict,
 owner_business_id uuid references public.owner_businesses(id) on delete restrict,
 tenant_name text not null check (char_length(btrim(tenant_name)) between 2 and 120),
 tenant_phone text,
 start_date date not null,
 expected_end_date date,
 actual_end_date date,
 status text not null default 'active' check (status in ('active','completed','cancelled')),
 notes text,
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check (expected_end_date is null or expected_end_date >= start_date),
 check (actual_end_date is null or actual_end_date >= start_date)
);
create unique index if not exists property_one_active_rental_idx on public.property_rental_periods(property_id) where status='active';
create index if not exists property_rental_history_idx on public.property_rental_periods(property_id,start_date desc);
alter table public.property_rental_periods enable row level security;
grant select, insert, update on public.property_rental_periods to authenticated;
drop policy if exists property_rentals_owner_read on public.property_rental_periods;
create policy property_rentals_owner_read on public.property_rental_periods for select to authenticated using (
 exists(select 1 from public.properties p join public.owner_businesses ob on ob.id=p.owner_business_id
 where p.id=property_id and ob.owner_user_id=(select auth.uid()))
 or exists(select 1 from public.user_roles ur where ur.user_id=(select auth.uid()) and ur.role in ('admin','super_admin'))
);
drop policy if exists property_rentals_admin_manage on public.property_rental_periods;
create policy property_rentals_admin_manage on public.property_rental_periods for all to authenticated using (
 exists(select 1 from public.user_roles ur where ur.user_id=(select auth.uid()) and ur.role in ('admin','super_admin'))
) with check (
 exists(select 1 from public.user_roles ur where ur.user_id=(select auth.uid()) and ur.role in ('admin','super_admin'))
);

create or replace function public.start_property_rental(
 p_property_id uuid, p_tenant_name text, p_tenant_phone text,
 p_start_date date, p_expected_end_date date, p_notes text default null
) returns uuid language plpgsql security definer set search_path=public as $$
declare v_uid uuid:=auth.uid(); v_business uuid; v_rental uuid;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 select p.owner_business_id into v_business from properties p
 where p.id=p_property_id and (
  exists(select 1 from owner_businesses ob where ob.id=p.owner_business_id and ob.owner_user_id=v_uid)
  or exists(select 1 from user_roles ur where ur.user_id=v_uid and ur.role in ('admin','super_admin'))
 ) for update;
 if not found then raise exception 'Property not found or access denied'; end if;
 if char_length(btrim(coalesce(p_tenant_name,'')))<2 then raise exception 'Tenant name is required'; end if;
 if p_start_date is null or (p_expected_end_date is not null and p_expected_end_date<p_start_date) then raise exception 'Invalid rental dates'; end if;
 if exists(select 1 from property_rental_periods where property_id=p_property_id and status='active') then raise exception 'This property already has an active rental'; end if;
 if exists(select 1 from properties where id=p_property_id and listing_status<>'published') then raise exception 'Only published properties can be marked rented'; end if;
 insert into property_rental_periods(property_id,owner_business_id,tenant_name,tenant_phone,start_date,expected_end_date,notes,created_by)
 values(p_property_id,v_business,btrim(p_tenant_name),nullif(btrim(p_tenant_phone),''),p_start_date,p_expected_end_date,nullif(btrim(p_notes),''),v_uid)
 returning id into v_rental;
 update properties set availability_status='rented',updated_at=now() where id=p_property_id;
 return v_rental;
end $$;
revoke all on function public.start_property_rental(uuid,text,text,date,date,text) from public;
grant execute on function public.start_property_rental(uuid,text,text,date,date,text) to authenticated;

create or replace function public.finish_property_rental(
 p_property_id uuid, p_actual_end_date date, p_next_availability text default 'available', p_notes text default null
) returns uuid language plpgsql security definer set search_path=public as $$
declare v_uid uuid:=auth.uid(); v_rental uuid; v_start date;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if p_next_availability not in ('available','unavailable') then raise exception 'Invalid next availability'; end if;
 if not exists(select 1 from properties p where p.id=p_property_id and (
  exists(select 1 from owner_businesses ob where ob.id=p.owner_business_id and ob.owner_user_id=v_uid)
  or exists(select 1 from user_roles ur where ur.user_id=v_uid and ur.role in ('admin','super_admin'))
 )) then raise exception 'Property not found or access denied'; end if;
 select id,start_date into v_rental,v_start from property_rental_periods
 where property_id=p_property_id and status='active' for update;
 if not found then raise exception 'No active rental found'; end if;
 if p_actual_end_date is null or p_actual_end_date<v_start then raise exception 'Invalid checkout date'; end if;
 update property_rental_periods set status='completed',actual_end_date=p_actual_end_date,
 notes=case when nullif(btrim(p_notes),'') is null then notes else concat_ws(E'\n',notes,btrim(p_notes)) end,updated_at=now()
 where id=v_rental;
 update properties set availability_status=p_next_availability,available_from=case when p_next_availability='available' then p_actual_end_date else available_from end,updated_at=now()
 where id=p_property_id;
 return v_rental;
end $$;
revoke all on function public.finish_property_rental(uuid,date,text,text) from public;
grant execute on function public.finish_property_rental(uuid,date,text,text) to authenticated;
