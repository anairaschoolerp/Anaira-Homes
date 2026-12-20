grant insert on public.vehicle_categories to authenticated;
create policy "Super admins manage vehicle categories"
on public.vehicle_categories for insert to authenticated
with check ((select private.is_super_admin()));
