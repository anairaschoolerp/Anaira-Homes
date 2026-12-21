-- Date-based property unit booking lifecycle.
-- Pending requests expire after 24 hours; confirmed and live pending requests block overlapping dates.
create table if not exists public.property_unit_bookings (
 id uuid primary key default gen_random_uuid(),
 property_id uuid not null references public.properties(id) on delete restrict,
 unit_id uuid not null references public.property_units(id) on delete restrict,
 customer_user_id uuid not null references auth.users(id) on delete restrict,
 owner_business_id uuid not null references public.owner_businesses(id) on delete restrict,
 check_in date not null,
 check_out date not null,
 guest_count smallint not null default 1 check (guest_count between 1 and 100),
 rent_amount numeric(12,2) not null check (rent_amount >= 0),
 rent_period text not null check (rent_period in ('day','week','month','year')),
 security_deposit numeric(12,2) not null default 0 check (security_deposit >= 0),
 total_amount numeric(12,2) not null check (total_amount >= 0),
 status text not null default 'pending' check (status in ('pending','confirmed','rejected','cancelled','completed','expired')),
 customer_note text,
 owner_note text,
 expires_at timestamptz not null default (now() + interval '24 hours'),
 decided_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint property_unit_booking_dates check (check_out > check_in)
);
create index if not exists property_unit_bookings_unit_dates_idx on public.property_unit_bookings(unit_id,check_in,check_out) where status in ('pending','confirmed');
create index if not exists property_unit_bookings_customer_idx on public.property_unit_bookings(customer_user_id,created_at desc);
create index if not exists property_unit_bookings_owner_idx on public.property_unit_bookings(owner_business_id,status,created_at desc);
alter table public.property_unit_bookings enable row level security;
grant select on public.property_unit_bookings to authenticated;
drop policy if exists property_unit_bookings_customer_read on public.property_unit_bookings;
create policy property_unit_bookings_customer_read on public.property_unit_bookings for select to authenticated using(customer_user_id=(select auth.uid()));
drop policy if exists property_unit_bookings_owner_read on public.property_unit_bookings;
create policy property_unit_bookings_owner_read on public.property_unit_bookings for select to authenticated using(exists(select 1 from owner_businesses ob where ob.id=owner_business_id and ob.owner_user_id=(select auth.uid())) or exists(select 1 from user_roles ur where ur.user_id=(select auth.uid()) and ur.role in ('admin','super_admin')));

create or replace function public.request_property_unit_booking(
 p_unit_id uuid,p_check_in date,p_check_out date,p_guest_count smallint default 1,p_customer_note text default null
) returns uuid language plpgsql security definer set search_path=public as $$
declare v_uid uuid:=auth.uid();v_property uuid;v_business uuid;v_capacity smallint;v_rent numeric;v_period text;v_deposit numeric;v_days integer;v_total numeric;v_id uuid;
begin
 if v_uid is null then raise exception 'Authentication required';end if;
 if p_check_in is null or p_check_out is null or p_check_in<current_date or p_check_out<=p_check_in then raise exception 'Invalid booking dates';end if;
 select u.property_id,p.owner_business_id,u.capacity,coalesce(u.rent_amount,p.rent_amount),case when u.rent_amount is null then p.rent_period else u.rent_period end,u.security_deposit
 into v_property,v_business,v_capacity,v_rent,v_period,v_deposit
 from property_units u join properties p on p.id=u.property_id
 where u.id=p_unit_id and u.is_active and u.availability_status='available'
 and p.listing_status='published' and p.verification_status='verified' and p.availability_status='available'
 for update of u;
 if not found then raise exception 'Unit is not bookable';end if;
 if p_guest_count<1 or p_guest_count>v_capacity then raise exception 'Guest count exceeds unit capacity';end if;
 if exists(select 1 from property_rental_periods r where r.unit_id=p_unit_id and r.status='active' and daterange(r.start_date,coalesce(r.actual_end_date,r.expected_end_date,'infinity'::date),'[]') && daterange(p_check_in,p_check_out,'[)')) then raise exception 'Unit is occupied for selected dates';end if;
 if exists(select 1 from property_unit_bookings b where b.unit_id=p_unit_id and b.status in ('pending','confirmed') and (b.status='confirmed' or b.expires_at>now()) and daterange(b.check_in,b.check_out,'[)') && daterange(p_check_in,p_check_out,'[)')) then raise exception 'Selected dates are no longer available';end if;
 v_days:=p_check_out-p_check_in;
 v_total:=case v_period when 'day' then v_rent*v_days when 'week' then v_rent*ceil(v_days/7.0) when 'month' then v_rent*ceil(v_days/30.0) else v_rent*ceil(v_days/365.0) end;
 insert into property_unit_bookings(property_id,unit_id,customer_user_id,owner_business_id,check_in,check_out,guest_count,rent_amount,rent_period,security_deposit,total_amount,customer_note)
 values(v_property,p_unit_id,v_uid,v_business,p_check_in,p_check_out,p_guest_count,v_rent,v_period,v_deposit,v_total,nullif(btrim(p_customer_note),'')) returning id into v_id;
 return v_id;
end $$;
revoke all on function public.request_property_unit_booking(uuid,date,date,smallint,text) from public;
grant execute on function public.request_property_unit_booking(uuid,date,date,smallint,text) to authenticated;

create or replace function public.review_property_unit_booking(p_booking_id uuid,p_decision text,p_owner_note text default null)
returns uuid language plpgsql security definer set search_path=public as $$
declare v_uid uuid:=auth.uid();v_business uuid;v_unit uuid;v_in date;v_out date;v_status text;v_expiry timestamptz;
begin
 if v_uid is null then raise exception 'Authentication required';end if;
 if p_decision not in ('confirm','reject') then raise exception 'Invalid decision';end if;
 select owner_business_id,unit_id,check_in,check_out,status,expires_at into v_business,v_unit,v_in,v_out,v_status,v_expiry
 from property_unit_bookings where id=p_booking_id for update;
 if not found or not (exists(select 1 from owner_businesses ob where ob.id=v_business and ob.owner_user_id=v_uid) or exists(select 1 from user_roles ur where ur.user_id=v_uid and ur.role in ('admin','super_admin'))) then raise exception 'Booking not found or access denied';end if;
 if v_status<>'pending' or v_expiry<=now() or (p_decision='confirm' and (v_in<current_date or exists(select 1 from property_unit_bookings b where b.unit_id=v_unit and b.id<>p_booking_id and b.status='confirmed' and daterange(b.check_in,b.check_out,'[)') && daterange(v_in,v_out,'[)')))) then raise exception 'Booking cannot be confirmed; request expired or dates conflict';end if;
 update property_unit_bookings set status=case when p_decision='confirm' then 'confirmed' else 'rejected' end,owner_note=nullif(btrim(p_owner_note),''),decided_at=now(),updated_at=now() where id=p_booking_id;
 return p_booking_id;
end $$;
revoke all on function public.review_property_unit_booking(uuid,text,text) from public;
grant execute on function public.review_property_unit_booking(uuid,text,text) to authenticated;
create or replace function public.cancel_property_unit_booking(p_booking_id uuid)
returns uuid language plpgsql security definer set search_path=public as $$
declare v_uid uuid:=auth.uid();v_status text;
begin
 if v_uid is null then raise exception 'Authentication required';end if;
 select status into v_status from property_unit_bookings where id=p_booking_id and customer_user_id=v_uid for update;
 if not found then raise exception 'Booking not found';end if;
 if v_status not in ('pending','confirmed') then raise exception 'Booking cannot be cancelled';end if;
 update property_unit_bookings set status='cancelled',updated_at=now() where id=p_booking_id;
 return p_booking_id;
end $$;
revoke all on function public.cancel_property_unit_booking(uuid) from public;
grant execute on function public.cancel_property_unit_booking(uuid) to authenticated;

alter table public.property_units add column if not exists parent_unit_id uuid references public.property_units(id) on delete restrict;
create index if not exists property_units_parent_idx on public.property_units(parent_unit_id) where parent_unit_id is not null;
create or replace function public.assign_property_unit_parent(p_unit_id uuid,p_parent_unit_id uuid default null)
returns uuid language plpgsql security definer set search_path=public as $$
declare v_uid uuid:=auth.uid();v_property uuid;v_type text;v_parent_property uuid;v_parent_type text;
begin
 if v_uid is null then raise exception 'Authentication required';end if;
 select u.property_id,u.unit_type into v_property,v_type from property_units u join properties p on p.id=u.property_id
 where u.id=p_unit_id and (exists(select 1 from owner_businesses ob where ob.id=p.owner_business_id and ob.owner_user_id=v_uid) or exists(select 1 from user_roles ur where ur.user_id=v_uid and ur.role in ('admin','super_admin'))) for update of u;
 if not found then raise exception 'Unit not found or access denied';end if;
 if p_parent_unit_id is not null then
  select property_id,unit_type into v_parent_property,v_parent_type from property_units where id=p_parent_unit_id and is_active;
  if not found or v_parent_property<>v_property or v_type<>'bed' or v_parent_type not in ('room','pg_room','independent_flat','studio') then raise exception 'Beds can only be assigned to an active room or residential unit in the same property';end if;
 end if;
 update property_units set parent_unit_id=p_parent_unit_id,updated_at=now() where id=p_unit_id;
 return p_unit_id;
end $$;
revoke all on function public.assign_property_unit_parent(uuid,uuid) from public;
grant execute on function public.assign_property_unit_parent(uuid,uuid) to authenticated;
