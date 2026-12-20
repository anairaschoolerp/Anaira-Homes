create table if not exists public.site_settings (
  setting_key text primary key,
  settings jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint site_settings_key_check check (setting_key ~ '^[a-z0-9_-]{2,80}$')
);
alter table public.site_settings enable row level security;
revoke all on public.site_settings from anon, authenticated;
grant select on public.site_settings to anon, authenticated;
grant insert, update, delete on public.site_settings to authenticated;
create policy "Public can read published site configuration"
on public.site_settings for select to anon, authenticated using (setting_key = 'public_site');
create policy "Super admins manage site configuration"
on public.site_settings for all to authenticated
using ((select private.is_super_admin()))
with check ((select private.is_super_admin()));
insert into public.site_settings(setting_key,settings)
values ('public_site', jsonb_build_object(
  'brand_name','ANAIRA HOMES','subtitle','RENT · STAY · RIDE · EXPLORE',
  'location_label','Kullu – Manali | Himachal Pradesh',
  'contact_phone_1','8626815783','contact_phone_2','9736500084',
  'support_label','Help & Support','support_whatsapp','',
  'hero_kicker','PROPERTY & VEHICLE RENTALS','hero_title','Stay · Ride · Explore',
  'hero_location','Kullu – Manali',
  'hero_description','Rent Homes, Cottages, Apartments, Bikes & Scooty all in one place with Anaira Homes.',
  'show_property_search',true,'show_vehicle_search',true,'show_categories',true,
  'show_owner_banners',true,'show_popular_stays',true,'show_popular_vehicles',true,
  'show_why_choose_us',true,'show_footer',true,
  'navigation',jsonb_build_array(
    jsonb_build_object('label','Home','href','/','enabled',true),
    jsonb_build_object('label','Stays','href','/search','enabled',true),
    jsonb_build_object('label','Vehicles','href','/vehicles','enabled',true),
    jsonb_build_object('label','Explore','href','/search','enabled',true),
    jsonb_build_object('label','How it Works','href','/#why','enabled',true)
  )
)) on conflict(setting_key) do nothing;
