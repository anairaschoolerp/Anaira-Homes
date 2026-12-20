drop policy if exists "Super admins manage site configuration" on public.site_settings;
create policy "Super admins insert site configuration" on public.site_settings
for insert to authenticated with check ((select private.is_super_admin()));
create policy "Super admins update site configuration" on public.site_settings
for update to authenticated using ((select private.is_super_admin())) with check ((select private.is_super_admin()));
create policy "Super admins delete site configuration" on public.site_settings
for delete to authenticated using ((select private.is_super_admin()));
create index if not exists site_settings_updated_by_idx on public.site_settings(updated_by);
