-- ANAIRA HOMES: vehicle rental marketplace foundation.
-- Applied to Supabase project rraljemjlcajdfdgwvay as migration 016.
-- Keep vehicle inventory and lifecycle separate from property inventory.
create table if not exists public.vehicle_categories (
 id uuid primary key default gen_random_uuid(), name text not null unique, slug text not null unique,
 vehicle_class text not null check(vehicle_class in ('scooter','motorcycle','electric_scooter','electric_motorcycle')),
 is_active boolean not null default true, sort_order integer not null default 0, created_at timestamptz not null default now()
);
create table if not exists public.vehicles (
 id uuid primary key default gen_random_uuid(), owner_business_id uuid not null references public.owner_businesses(id) on delete restrict,
 category_id uuid not null references public.vehicle_categories(id), location_id uuid not null references public.locations(id),
 title text not null check(char_length(btrim(title)) between 5 and 140), slug text not null unique,
 brand text not null, model text not null, variant text, manufacture_year smallint check(manufacture_year between 1980 and 2100),
 registration_number text, engine_cc integer check(engine_cc is null or engine_cc>0),
 fuel_type text not null check(fuel_type in ('petrol','electric','hybrid')),
 transmission text check(transmission in ('automatic','manual')), colour text,
 battery_range_km integer check(battery_range_km is null or battery_range_km>0),
 rent_hour numeric(12,2) check(rent_hour is null or rent_hour>=0),
 rent_six_hours numeric(12,2) check(rent_six_hours is null or rent_six_hours>=0),
 rent_day numeric(12,2) not null check(rent_day>=0), rent_week numeric(12,2) check(rent_week is null or rent_week>=0),
 rent_month numeric(12,2) check(rent_month is null or rent_month>=0),
 security_deposit numeric(12,2) not null default 0 check(security_deposit>=0),
 included_km_per_day integer check(included_km_per_day is null or included_km_per_day>=0),
 extra_km_charge numeric(12,2) check(extra_km_charge is null or extra_km_charge>=0),
 pickup_address text not null, delivery_available boolean not null default false,
 delivery_fee numeric(12,2) not null default 0 check(delivery_fee>=0),
 helmet_count smallint not null default 0 check(helmet_count between 0 and 4),
 insurance_status text not null default 'pending' check(insurance_status in ('pending','verified','expired','rejected')),
 puc_status text not null default 'pending' check(puc_status in ('pending','verified','expired','rejected')),
 permit_status text not null default 'not_required' check(permit_status in ('pending','verified','expired','rejected','not_required')),
 listing_status text not null default 'draft' check(listing_status in ('draft','pending_review','published','rejected','archived')),
 verification_status text not null default 'pending' check(verification_status in ('pending','verified','rejected','suspended')),
 availability_status text not null default 'available' check(availability_status in ('available','unavailable','maintenance')),
 description text, rules text, published_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.vehicle_media (
 id uuid primary key default gen_random_uuid(), vehicle_id uuid not null references public.vehicles(id) on delete cascade,
 storage_path text not null unique, alt_text text, is_cover boolean not null default false, sort_order integer not null default 0, created_at timestamptz not null default now()
);
create table if not exists public.vehicle_documents (
 id uuid primary key default gen_random_uuid(), vehicle_id uuid not null references public.vehicles(id) on delete cascade,
 document_type text not null check(document_type in ('registration_certificate','insurance','pollution_certificate','permit','fitness','other')),
 storage_path text not null unique, document_number_last4 text, valid_until date,
 verification_status text not null default 'pending' check(verification_status in ('pending','verified','rejected','expired')),
 verified_by uuid references auth.users(id), verified_at timestamptz, rejection_reason text, created_at timestamptz not null default now()
);
create table if not exists public.vehicle_availability (
 id uuid primary key default gen_random_uuid(), vehicle_id uuid not null references public.vehicles(id) on delete cascade,
 starts_at timestamptz not null, ends_at timestamptz not null,
 availability_type text not null check(availability_type in ('blocked','maintenance','partner_hold')), note text,
 created_by uuid references auth.users(id), created_at timestamptz not null default now(), check(ends_at>starts_at)
);
create table if not exists public.vehicle_pricing_rules (
 id uuid primary key default gen_random_uuid(), vehicle_id uuid not null references public.vehicles(id) on delete cascade,
 label text not null, duration_minutes integer not null check(duration_minutes>0), price numeric(12,2) not null check(price>=0),
 valid_from date, valid_until date, is_active boolean not null default true, created_at timestamptz not null default now(),
 check(valid_until is null or valid_from is null or valid_until>=valid_from)
);
create table if not exists public.vehicle_bookings (
 id uuid primary key default gen_random_uuid(), booking_reference text not null unique default ('VR-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,10))),
 vehicle_id uuid not null references public.vehicles(id) on delete restrict, customer_user_id uuid not null references auth.users(id) on delete restrict,
 owner_user_id uuid not null references auth.users(id) on delete restrict, pickup_at timestamptz not null, return_at timestamptz not null,
 pickup_location text not null, return_location text not null, rental_amount numeric(12,2) not null check(rental_amount>=0),
 security_deposit numeric(12,2) not null default 0 check(security_deposit>=0), delivery_fee numeric(12,2) not null default 0 check(delivery_fee>=0),
 tax_amount numeric(12,2) not null default 0 check(tax_amount>=0), total_amount numeric(12,2) not null check(total_amount>=0),
 status text not null default 'pending' check(status in ('pending','payment_pending','confirmed','rejected','cancelled','ongoing','completed','no_show','disputed')),
 payment_status text not null default 'unpaid' check(payment_status in ('unpaid','pending','paid','partially_refunded','refunded','failed')),
 customer_note text, cancellation_reason text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), check(return_at>pickup_at)
);
create table if not exists public.vehicle_booking_payments (
 id uuid primary key default gen_random_uuid(), booking_id uuid not null references public.vehicle_bookings(id) on delete restrict,
 provider text not null default 'razorpay', provider_order_id text unique, provider_payment_id text unique,
 amount numeric(12,2) not null check(amount>=0), currency text not null default 'INR',
 payment_type text not null check(payment_type in ('rental','deposit','refund','adjustment')),
 status text not null default 'created' check(status in ('created','authorized','captured','failed','refunded','partially_refunded')),
 provider_payload jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);
create table if not exists public.vehicle_handover_inspections (
 id uuid primary key default gen_random_uuid(), booking_id uuid not null references public.vehicle_bookings(id) on delete cascade,
 inspection_type text not null check(inspection_type in ('pickup','return')), recorded_by uuid not null references auth.users(id),
 otp_verified_at timestamptz, odometer_km integer check(odometer_km is null or odometer_km>=0),
 fuel_level_percent smallint check(fuel_level_percent between 0 and 100), battery_level_percent smallint check(battery_level_percent between 0 and 100),
 condition_notes text, accessories jsonb not null default '[]'::jsonb, photos jsonb not null default '[]'::jsonb,
 customer_acknowledged_at timestamptz, created_at timestamptz not null default now(), unique(booking_id,inspection_type)
);
create table if not exists public.vehicle_damage_reports (
 id uuid primary key default gen_random_uuid(), booking_id uuid not null references public.vehicle_bookings(id) on delete cascade,
 reported_by uuid not null references auth.users(id), description text not null, estimated_charge numeric(12,2) check(estimated_charge is null or estimated_charge>=0),
 evidence jsonb not null default '[]'::jsonb, status text not null default 'reported' check(status in ('reported','under_review','accepted','rejected','resolved')),
 resolution_note text, created_at timestamptz not null default now(), resolved_at timestamptz
);
create table if not exists public.vehicle_maintenance_logs (
 id uuid primary key default gen_random_uuid(), vehicle_id uuid not null references public.vehicles(id) on delete cascade,
 maintenance_type text not null, description text, cost numeric(12,2) check(cost is null or cost>=0),
 starts_at timestamptz not null, ends_at timestamptz, created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(), check(ends_at is null or ends_at>=starts_at)
);
create index if not exists vehicles_owner_business_idx on public.vehicles(owner_business_id);
create index if not exists vehicles_location_status_idx on public.vehicles(location_id,listing_status,verification_status,availability_status);
create index if not exists vehicle_media_vehicle_idx on public.vehicle_media(vehicle_id,sort_order);
create index if not exists vehicle_documents_vehicle_idx on public.vehicle_documents(vehicle_id,document_type);
create index if not exists vehicle_availability_vehicle_time_idx on public.vehicle_availability(vehicle_id,starts_at,ends_at);
create index if not exists vehicle_pricing_vehicle_active_idx on public.vehicle_pricing_rules(vehicle_id,is_active);
create index if not exists vehicle_bookings_customer_idx on public.vehicle_bookings(customer_user_id,created_at desc);
create index if not exists vehicle_bookings_owner_idx on public.vehicle_bookings(owner_user_id,status,pickup_at);
create index if not exists vehicle_bookings_vehicle_time_idx on public.vehicle_bookings(vehicle_id,pickup_at,return_at);
create index if not exists vehicle_payments_booking_idx on public.vehicle_booking_payments(booking_id,created_at desc);
create index if not exists vehicle_inspections_booking_idx on public.vehicle_handover_inspections(booking_id);
create index if not exists vehicle_damage_booking_idx on public.vehicle_damage_reports(booking_id,status);
create index if not exists vehicle_maintenance_vehicle_time_idx on public.vehicle_maintenance_logs(vehicle_id,starts_at,ends_at);
alter table public.vehicle_categories enable row level security;
alter table public.vehicles enable row level security;
alter table public.vehicle_media enable row level security;
alter table public.vehicle_documents enable row level security;
alter table public.vehicle_availability enable row level security;
alter table public.vehicle_pricing_rules enable row level security;
alter table public.vehicle_bookings enable row level security;
alter table public.vehicle_booking_payments enable row level security;
alter table public.vehicle_handover_inspections enable row level security;
alter table public.vehicle_damage_reports enable row level security;
alter table public.vehicle_maintenance_logs enable row level security;
grant select on public.vehicle_categories to anon,authenticated;
grant select on public.vehicles,public.vehicle_media,public.vehicle_pricing_rules to anon,authenticated;
grant select,insert,update,delete on public.vehicles,public.vehicle_media,public.vehicle_documents,public.vehicle_availability,public.vehicle_pricing_rules,public.vehicle_bookings,public.vehicle_booking_payments,public.vehicle_handover_inspections,public.vehicle_damage_reports,public.vehicle_maintenance_logs to authenticated;
create policy vehicle_categories_public_read on public.vehicle_categories for select to anon,authenticated using(is_active);
create policy vehicles_public_read on public.vehicles for select to anon,authenticated using(listing_status='published' and verification_status='verified' and availability_status='available');
create policy vehicles_partner_read on public.vehicles for select to authenticated using(exists(select 1 from public.owner_businesses ob where ob.id=owner_business_id and ob.owner_user_id=(select auth.uid())));
create policy vehicles_partner_insert on public.vehicles for insert to authenticated with check(exists(select 1 from public.owner_businesses ob where ob.id=owner_business_id and ob.owner_user_id=(select auth.uid()) and ob.verification_status='verified') and listing_status in ('draft','pending_review') and verification_status='pending');
create policy vehicles_partner_update on public.vehicles for update to authenticated using(exists(select 1 from public.owner_businesses ob where ob.id=owner_business_id and ob.owner_user_id=(select auth.uid()))) with check(exists(select 1 from public.owner_businesses ob where ob.id=owner_business_id and ob.owner_user_id=(select auth.uid())) and verification_status in ('pending','verified'));
create policy vehicles_admin_manage on public.vehicles for all to authenticated using(private.is_admin()) with check(private.is_admin());
create policy vehicle_media_public_read on public.vehicle_media for select to anon,authenticated using(exists(select 1 from public.vehicles v where v.id=vehicle_id and v.listing_status='published' and v.verification_status='verified' and v.availability_status='available'));
create policy vehicle_media_partner_manage on public.vehicle_media for all to authenticated using(exists(select 1 from public.vehicles v join public.owner_businesses ob on ob.id=v.owner_business_id where v.id=vehicle_id and ob.owner_user_id=(select auth.uid()))) with check(exists(select 1 from public.vehicles v join public.owner_businesses ob on ob.id=v.owner_business_id where v.id=vehicle_id and ob.owner_user_id=(select auth.uid())));
create policy vehicle_media_admin_manage on public.vehicle_media for all to authenticated using(private.is_admin()) with check(private.is_admin());
create policy vehicle_docs_partner_manage on public.vehicle_documents for all to authenticated using(exists(select 1 from public.vehicles v join public.owner_businesses ob on ob.id=v.owner_business_id where v.id=vehicle_id and ob.owner_user_id=(select auth.uid()))) with check(exists(select 1 from public.vehicles v join public.owner_businesses ob on ob.id=v.owner_business_id where v.id=vehicle_id and ob.owner_user_id=(select auth.uid())));
create policy vehicle_docs_admin_manage on public.vehicle_documents for all to authenticated using(private.is_admin()) with check(private.is_admin());
create policy vehicle_availability_partner_manage on public.vehicle_availability for all to authenticated using(exists(select 1 from public.vehicles v join public.owner_businesses ob on ob.id=v.owner_business_id where v.id=vehicle_id and ob.owner_user_id=(select auth.uid()))) with check(exists(select 1 from public.vehicles v join public.owner_businesses ob on ob.id=v.owner_business_id where v.id=vehicle_id and ob.owner_user_id=(select auth.uid())));
create policy vehicle_availability_admin_manage on public.vehicle_availability for all to authenticated using(private.is_admin()) with check(private.is_admin());
create policy vehicle_pricing_public_read on public.vehicle_pricing_rules for select to anon,authenticated using(is_active and exists(select 1 from public.vehicles v where v.id=vehicle_id and v.listing_status='published' and v.verification_status='verified' and v.availability_status='available'));
create policy vehicle_pricing_partner_manage on public.vehicle_pricing_rules for all to authenticated using(exists(select 1 from public.vehicles v join public.owner_businesses ob on ob.id=v.owner_business_id where v.id=vehicle_id and ob.owner_user_id=(select auth.uid()))) with check(exists(select 1 from public.vehicles v join public.owner_businesses ob on ob.id=v.owner_business_id where v.id=vehicle_id and ob.owner_user_id=(select auth.uid())));
create policy vehicle_pricing_admin_manage on public.vehicle_pricing_rules for all to authenticated using(private.is_admin()) with check(private.is_admin());
create policy vehicle_bookings_customer_read on public.vehicle_bookings for select to authenticated using(customer_user_id=(select auth.uid()));
create policy vehicle_bookings_partner_read on public.vehicle_bookings for select to authenticated using(owner_user_id=(select auth.uid()));
create policy vehicle_bookings_customer_create on public.vehicle_bookings for insert to authenticated with check(customer_user_id=(select auth.uid()) and status='pending' and payment_status='unpaid');
create policy vehicle_bookings_partner_update on public.vehicle_bookings for update to authenticated using(owner_user_id=(select auth.uid())) with check(owner_user_id=(select auth.uid()));
create policy vehicle_bookings_admin_manage on public.vehicle_bookings for all to authenticated using(private.is_admin()) with check(private.is_admin());
create policy vehicle_payments_customer_read on public.vehicle_booking_payments for select to authenticated using(exists(select 1 from public.vehicle_bookings b where b.id=booking_id and b.customer_user_id=(select auth.uid())));
create policy vehicle_payments_partner_read on public.vehicle_booking_payments for select to authenticated using(exists(select 1 from public.vehicle_bookings b where b.id=booking_id and b.owner_user_id=(select auth.uid())));
create policy vehicle_payments_admin_manage on public.vehicle_booking_payments for all to authenticated using(private.is_admin()) with check(private.is_admin());
create policy vehicle_inspections_participant_read on public.vehicle_handover_inspections for select to authenticated using(exists(select 1 from public.vehicle_bookings b where b.id=booking_id and (b.customer_user_id=(select auth.uid()) or b.owner_user_id=(select auth.uid()))));
create policy vehicle_inspections_partner_manage on public.vehicle_handover_inspections for all to authenticated using(exists(select 1 from public.vehicle_bookings b where b.id=booking_id and b.owner_user_id=(select auth.uid()))) with check(exists(select 1 from public.vehicle_bookings b where b.id=booking_id and b.owner_user_id=(select auth.uid())) and recorded_by=(select auth.uid()));
create policy vehicle_inspections_admin_manage on public.vehicle_handover_inspections for all to authenticated using(private.is_admin()) with check(private.is_admin());
create policy vehicle_damage_participant_read on public.vehicle_damage_reports for select to authenticated using(exists(select 1 from public.vehicle_bookings b where b.id=booking_id and (b.customer_user_id=(select auth.uid()) or b.owner_user_id=(select auth.uid()))));
create policy vehicle_damage_report_participant on public.vehicle_damage_reports for insert to authenticated with check(reported_by=(select auth.uid()) and exists(select 1 from public.vehicle_bookings b where b.id=booking_id and (b.customer_user_id=(select auth.uid()) or b.owner_user_id=(select auth.uid()))));
create policy vehicle_damage_admin_manage on public.vehicle_damage_reports for all to authenticated using(private.is_admin()) with check(private.is_admin());
create policy vehicle_maintenance_partner_manage on public.vehicle_maintenance_logs for all to authenticated using(exists(select 1 from public.vehicles v join public.owner_businesses ob on ob.id=v.owner_business_id where v.id=vehicle_id and ob.owner_user_id=(select auth.uid()))) with check(exists(select 1 from public.vehicles v join public.owner_businesses ob on ob.id=v.owner_business_id where v.id=vehicle_id and ob.owner_user_id=(select auth.uid())) and created_by=(select auth.uid()));
create policy vehicle_maintenance_admin_manage on public.vehicle_maintenance_logs for all to authenticated using(private.is_admin()) with check(private.is_admin());
insert into public.vehicle_categories(name,slug,vehicle_class,sort_order) values
('Scooters','scooters','scooter',1),('Motorcycles','motorcycles','motorcycle',2),
('Electric Scooters','electric-scooters','electric_scooter',3),('Electric Motorcycles','electric-motorcycles','electric_motorcycle',4)
on conflict(slug) do nothing;
