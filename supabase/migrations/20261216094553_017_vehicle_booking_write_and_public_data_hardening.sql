-- Do not permit direct client writes to booking/payment/inspection records before secure server RPCs are available.
drop policy if exists vehicle_bookings_customer_create on public.vehicle_bookings;
drop policy if exists vehicle_bookings_partner_update on public.vehicle_bookings;
revoke insert,update,delete on public.vehicle_bookings from authenticated;
revoke insert,update,delete on public.vehicle_booking_payments from authenticated;
revoke insert,update,delete on public.vehicle_handover_inspections from authenticated;
-- Registration number and document paths are not exposed through public vehicle discovery.
revoke select on public.vehicles from anon,authenticated;
grant select (id,category_id,location_id,title,slug,brand,model,variant,manufacture_year,engine_cc,fuel_type,transmission,colour,battery_range_km,rent_hour,rent_six_hours,rent_day,rent_week,rent_month,security_deposit,included_km_per_day,extra_km_charge,pickup_address,delivery_available,delivery_fee,helmet_count,insurance_status,puc_status,permit_status,listing_status,verification_status,availability_status,description,rules,published_at,created_at,updated_at) on public.vehicles to authenticated;
grant select (id,category_id,location_id,title,slug,brand,model,variant,manufacture_year,engine_cc,fuel_type,transmission,colour,battery_range_km,rent_hour,rent_six_hours,rent_day,rent_week,rent_month,security_deposit,included_km_per_day,extra_km_charge,pickup_address,delivery_available,delivery_fee,helmet_count,availability_status,description,rules,published_at,created_at,updated_at) on public.vehicles to anon;
create or replace view public.vehicle_public_listings with (security_invoker=true) as
select id,category_id,location_id,title,slug,brand,model,variant,manufacture_year,engine_cc,fuel_type,transmission,colour,battery_range_km,rent_hour,rent_six_hours,rent_day,rent_week,rent_month,security_deposit,included_km_per_day,extra_km_charge,pickup_address,delivery_available,delivery_fee,helmet_count,availability_status,description,rules,published_at,created_at,updated_at
from public.vehicles where listing_status='published' and verification_status='verified' and availability_status='available';
grant select on public.vehicle_public_listings to anon,authenticated;
