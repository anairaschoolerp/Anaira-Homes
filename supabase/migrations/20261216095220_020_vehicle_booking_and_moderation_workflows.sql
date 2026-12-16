create or replace function public.request_vehicle_booking(p_vehicle_id uuid,p_pickup_at timestamptz,p_return_at timestamptz,p_pickup_location text,p_return_location text,p_customer_note text default null)
returns table(booking_id uuid,booking_reference text,total_amount numeric) language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid();v_owner uuid;v_rate numeric;v_deposit numeric;v_delivery numeric;v_delivery_enabled boolean;v_days integer;v_rent numeric;v_booking public.vehicle_bookings%rowtype;
begin
 if v_uid is null then raise exception 'Sign in required';end if;
 if p_return_at<=p_pickup_at or p_pickup_at<=now() or p_return_at-p_pickup_at>interval '30 days' then raise exception 'Invalid rental period';end if;
 if length(trim(coalesce(p_pickup_location,'')))<2 or length(trim(coalesce(p_return_location,'')))<2 then raise exception 'Pickup and return locations are required';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_vehicle_id::text,0));
 select ob.owner_user_id,v.rent_day,v.security_deposit,v.delivery_fee,v.delivery_available into v_owner,v_rate,v_deposit,v_delivery,v_delivery_enabled from public.vehicles v join public.owner_businesses ob on ob.id=v.owner_business_id where v.id=p_vehicle_id and v.listing_status='published' and v.verification_status='verified' and v.availability_status='available' and ob.verification_status='verified';
 if not found then raise exception 'Vehicle is not available for booking';end if;
 if v_owner=v_uid then raise exception 'You cannot book your own vehicle';end if;
 if exists(select 1 from public.vehicle_bookings b where b.vehicle_id=p_vehicle_id and b.status not in ('cancelled','rejected','completed','no_show') and tstzrange(b.pickup_at,b.return_at,'[)') && tstzrange(p_pickup_at,p_return_at,'[)')) then raise exception 'Vehicle is already booked for these dates';end if;
 if exists(select 1 from public.vehicle_availability a where a.vehicle_id=p_vehicle_id and a.availability_type in ('blocked','maintenance','partner_hold') and tstzrange(a.starts_at,a.ends_at,'[)') && tstzrange(p_pickup_at,p_return_at,'[)')) then raise exception 'Vehicle is blocked for these dates';end if;
 v_days:=greatest(1,ceil(extract(epoch from(p_return_at-p_pickup_at))/86400.0)::integer);v_rent:=v_days*v_rate;
 insert into public.vehicle_bookings(vehicle_id,customer_user_id,owner_user_id,pickup_at,return_at,pickup_location,return_location,rental_amount,security_deposit,delivery_fee,tax_amount,total_amount,status,payment_status,customer_note)
 values(p_vehicle_id,v_uid,v_owner,p_pickup_at,p_return_at,trim(p_pickup_location),trim(p_return_location),v_rent,v_deposit,case when v_delivery_enabled then v_delivery else 0 end,0,v_rent+v_deposit+case when v_delivery_enabled then v_delivery else 0 end,'pending','unpaid',nullif(left(coalesce(p_customer_note,''),1000),''))
 returning * into v_booking;return query select v_booking.id,v_booking.booking_reference,v_booking.total_amount;
end $$;
revoke all on function public.request_vehicle_booking(uuid,timestamptz,timestamptz,text,text,text) from public,anon;grant execute on function public.request_vehicle_booking(uuid,timestamptz,timestamptz,text,text,text) to authenticated;
create or replace function public.partner_review_vehicle_booking(p_booking_id uuid,p_decision text,p_note text default null) returns void language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid();begin if v_uid is null or p_decision not in('accept','reject') then raise exception 'Invalid request';end if;
update public.vehicle_bookings b set status=case when p_decision='accept' then 'payment_pending' else 'rejected' end,owner_note=case when p_note is null then b.owner_note else left(p_note,1000) end,updated_at=now() where b.id=p_booking_id and b.owner_user_id=v_uid and b.status='pending';
if not found then raise exception 'Booking not found or already processed';end if;end $$;
revoke all on function public.partner_review_vehicle_booking(uuid,text,text) from public,anon;grant execute on function public.partner_review_vehicle_booking(uuid,text,text) to authenticated;
