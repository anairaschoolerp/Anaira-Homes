-- Add covering indexes for foreign keys identified by the Supabase performance advisor.
create index if not exists property_rental_periods_owner_business_fk_idx on public.property_rental_periods(owner_business_id);
create index if not exists property_unit_bookings_property_fk_idx on public.property_unit_bookings(property_id);
create index if not exists vehicle_availability_created_by_fk_idx on public.vehicle_availability(created_by);
create index if not exists vehicle_damage_reports_reported_by_fk_idx on public.vehicle_damage_reports(reported_by);
create index if not exists vehicle_documents_verified_by_fk_idx on public.vehicle_documents(verified_by);
create index if not exists vehicle_handover_inspections_recorded_by_fk_idx on public.vehicle_handover_inspections(recorded_by);
create index if not exists vehicle_maintenance_logs_created_by_fk_idx on public.vehicle_maintenance_logs(created_by);
create index if not exists vehicles_category_fk_idx on public.vehicles(category_id);