-- Prevent direct owner rental records from overlapping confirmed date bookings.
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
 if exists(select 1 from property_unit_bookings b where b.unit_id=p_unit_id and b.status='confirmed' and daterange(b.check_in,b.check_out,'[)') && daterange(p_start_date,coalesce(p_expected_end_date,'infinity'::date),'[)')) then raise exception 'Unit has a confirmed date booking in this period';end if;
 insert into property_rental_periods(property_id,unit_id,owner_business_id,tenant_name,tenant_phone,start_date,expected_end_date,notes,created_by)
 values(v_property,p_unit_id,v_business,btrim(p_tenant_name),nullif(btrim(p_tenant_phone),''),p_start_date,p_expected_end_date,nullif(btrim(p_notes),''),v_uid) returning id into v_rental;
 update property_units set availability_status='rented',updated_at=now() where id=p_unit_id;
 if not exists(select 1 from property_units where property_id=v_property and is_active and availability_status='available') then update properties set availability_status='rented',updated_at=now() where id=v_property; end if;
 return v_rental;
end $$;
revoke all on function public.start_property_unit_rental(uuid,text,text,date,date,text) from public;
grant execute on function public.start_property_unit_rental(uuid,text,text,date,date,text) to authenticated;
