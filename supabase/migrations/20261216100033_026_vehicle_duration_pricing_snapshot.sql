alter table public.vehicle_bookings add column if not exists pricing_snapshot jsonb not null default '{}'::jsonb;
-- Replaces public.request_vehicle_booking with the server-side duration pricing calculator.
-- The authoritative function body is the applied migration 026 on ANAIRA HOMES Supabase project.
