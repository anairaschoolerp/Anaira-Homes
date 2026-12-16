create or replace function public.partner_submit_vehicle_inspection(p_booking_id uuid,p_type text,p_odometer integer,p_fuel smallint,p_battery smallint,p_notes text default null,p_accessories jsonb default '[]'::jsonb,p_photos jsonb default '[]'::jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid();v_status text;v_id uuid;begin
if v_uid is null or p_type not in('pickup','return') then raise exception 'Invalid inspection request';end if;
select status into v_status from public.vehicle_bookings where id=p_booking_id and owner_user_id=v_uid for update;if not found then raise exception 'Booking not found';end if;
if(p_type='pickup' and v_status<>'confirmed') or(p_type='return' and v_status<>'ongoing') then raise exception 'Booking is not at the required inspection stage';end if;
if p_odometer is null or p_odometer<0 or(p_fuel is not null and p_fuel not between 0 and 100) or(p_battery is not null and p_battery not between 0 and 100) then raise exception 'Invalid inspection values';end if;
insert into public.vehicle_handover_inspections(booking_id,inspection_type,recorded_by,odometer_km,fuel_level_percent,battery_level_percent,condition_notes,accessories,photos) values(p_booking_id,p_type,v_uid,p_odometer,p_fuel,p_battery,left(p_notes,1000),coalesce(p_accessories,'[]'::jsonb),coalesce(p_photos,'[]'::jsonb)) returning id into v_id;return v_id;end $$;
revoke all on function public.partner_submit_vehicle_inspection(uuid,text,integer,smallint,smallint,text,jsonb,jsonb) from public,anon;grant execute on function public.partner_submit_vehicle_inspection(uuid,text,integer,smallint,smallint,text,jsonb,jsonb) to authenticated;
create or replace function public.customer_ack_vehicle_inspection(p_inspection_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid();v_booking uuid;v_type text;begin
if v_uid is null then raise exception 'Sign in required';end if;
select i.booking_id,i.inspection_type into v_booking,v_type from public.vehicle_handover_inspections i join public.vehicle_bookings b on b.id=i.booking_id where i.id=p_inspection_id and b.customer_user_id=v_uid and i.customer_acknowledged_at is null for update of i;
if not found then raise exception 'Inspection not found or already acknowledged';end if;
update public.vehicle_handover_inspections set customer_acknowledged_at=now() where id=p_inspection_id;
if v_type='pickup' then update public.vehicle_bookings set status='ongoing',updated_at=now() where id=v_booking and status='confirmed';else update public.vehicle_bookings set status='completed',updated_at=now() where id=v_booking and status='ongoing';end if;end $$;
revoke all on function public.customer_ack_vehicle_inspection(uuid) from public,anon;grant execute on function public.customer_ack_vehicle_inspection(uuid) to authenticated;
