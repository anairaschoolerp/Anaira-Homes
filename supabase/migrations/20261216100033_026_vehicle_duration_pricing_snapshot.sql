alter table public.vehicle_bookings add column if not exists pricing_snapshot jsonb not null default '{}'::jsonb;
create or replace function public.request_vehicle_booking(p_vehicle_id uuid,p_pickup_at timestamptz,p_return_at timestamptz,p_pickup_location text,p_return_location text,p_customer_note text default null,p_delivery_requested boolean default false)
returns table(booking_id uuid,booking_reference text,total_amount numeric)
language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid();v_owner uuid;v_day numeric;v_week numeric;v_month numeric;v_hour numeric;v_six numeric;v_deposit numeric;v_delivery numeric;v_delivery_enabled boolean;
 v_hours integer;v_days integer;v_rent numeric;v_delivery_fee numeric;v_months integer;v_weeks integer;v_remaining integer;v_booking public.vehicle_bookings%rowtype;v_breakdown jsonb;
begin
 if v_uid is null then raise exception 'Sign in required';end if;
 if p_return_at<=p_pickup_at or p_pickup_at<=now() or p_return_at-p_pickup_at>interval '30 days' then raise exception 'Invalid rental period';end if;
 if length(trim(coalesce(p_pickup_location,'')))<2 or length(trim(coalesce(p_return_location,'')))<2 then raise exception 'Pickup and return locations are required';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_vehicle_id::text,0));
 select ob.owner_user_id,v.rent_day,v.rent_week,v.rent_month,v.rent_hour,v.rent_six_hours,v.security_deposit,v.delivery_fee,v.delivery_available
 into v_owner,v_day,v_week,v_month,v_hour,v_six,v_deposit,v_delivery,v_delivery_enabled
 from public.vehicles v join public.owner_businesses ob on ob.id=v.owner_business_id
 where v.id=p_vehicle_id and v.listing_status='published' and v.verification_status='verified' and v.availability_status='available' and ob.verification_status='verified';
 if not found then raise exception 'Vehicle is not available for booking';end if;
 if v_owner=v_uid then raise exception 'You cannot book your own vehicle';end if;
 if p_delivery_requested and not v_delivery_enabled then raise exception 'Delivery is not available for this vehicle';end if;
 if exists(select 1 from public.vehicle_bookings b where b.vehicle_id=p_vehicle_id and b.status not in('cancelled','rejected','completed','no_show') and tstzrange(b.pickup_at,b.return_at,'[)') && tstzrange(p_pickup_at,p_return_at,'[)')) then raise exception 'Vehicle is already booked for these dates';end if;
 if exists(select 1 from public.vehicle_availability a where a.vehicle_id=p_vehicle_id and a.availability_type in('blocked','maintenance','partner_hold') and tstzrange(a.starts_at,a.ends_at,'[)') && tstzrange(p_pickup_at,p_return_at,'[)')) then raise exception 'Vehicle is blocked for these dates';end if;
 v_hours:=greatest(1,ceil(extract(epoch from(p_return_at-p_pickup_at))/3600.0)::integer);
 v_days:=greatest(1,ceil(v_hours/24.0)::integer);
 if v_hours<=6 and v_six is not null then v_rent:=v_six;v_breakdown:=jsonb_build_object('duration_hours',v_hours,'pricing_mode','six_hour','unit_price',v_six);
 elsif v_hours<24 and v_hour is not null then v_rent:=v_hours*v_hour;v_breakdown:=jsonb_build_object('duration_hours',v_hours,'pricing_mode','hourly','hours',v_hours,'hour_rate',v_hour);
 elsif v_days>=30 and v_month is not null then v_months:=v_days/30;v_remaining:=v_days%30;v_weeks:=case when v_week is not null then v_remaining/7 else 0 end;v_remaining:=v_remaining-(v_weeks*7);v_rent:=(v_months*v_month)+(v_weeks*coalesce(v_week,0))+(v_remaining*v_day);v_breakdown:=jsonb_build_object('duration_days',v_days,'pricing_mode','monthly','months',v_months,'weeks',v_weeks,'days',v_remaining,'month_rate',v_month,'week_rate',v_week,'day_rate',v_day);
 elsif v_days>=7 and v_week is not null then v_weeks:=v_days/7;v_remaining:=v_days%7;v_rent:=(v_weeks*v_week)+(v_remaining*v_day);v_breakdown:=jsonb_build_object('duration_days',v_days,'pricing_mode','weekly','weeks',v_weeks,'days',v_remaining,'week_rate',v_week,'day_rate',v_day);
 else v_rent:=v_days*v_day;v_breakdown:=jsonb_build_object('duration_days',v_days,'pricing_mode','daily','days',v_days,'day_rate',v_day);end if;
 v_delivery_fee:=case when p_delivery_requested then v_delivery else 0 end;
 insert into public.vehicle_bookings(vehicle_id,customer_user_id,owner_user_id,pickup_at,return_at,pickup_location,return_location,rental_amount,security_deposit,delivery_fee,delivery_requested,tax_amount,total_amount,status,payment_status,customer_note,pricing_snapshot)
 values(p_vehicle_id,v_uid,v_owner,p_pickup_at,p_return_at,trim(p_pickup_location),trim(p_return_location),v_rent,v_deposit,v_delivery_fee,p_delivery_requested,0,v_rent+v_deposit+v_delivery_fee,'pending','unpaid',nullif(left(coalesce(p_customer_note,''),1000),''),v_breakdown)
 returning * into v_booking;
 return query select v_booking.id,v_booking.booking_reference,v_booking.total_amount;
end $$;
revoke all on function public.request_vehicle_booking(uuid,timestamptz,timestamptz,text,text,text,boolean) from public,anon;
grant execute on function public.request_vehicle_booking(uuid,timestamptz,timestamptz,text,text,text,boolean) to authenticated;
