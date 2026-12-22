alter table public.properties
  add column if not exists frontage_ft numeric(10,2),
  add column if not exists power_load_kw numeric(10,2),
  add column if not exists parking_spaces smallint,
  add column if not exists washroom_count smallint,
  add column if not exists commercial_use text;

alter table public.properties
  drop constraint if exists properties_frontage_ft_nonnegative,
  add constraint properties_frontage_ft_nonnegative check (frontage_ft is null or frontage_ft >= 0),
  drop constraint if exists properties_power_load_kw_nonnegative,
  add constraint properties_power_load_kw_nonnegative check (power_load_kw is null or power_load_kw >= 0),
  drop constraint if exists properties_parking_spaces_nonnegative,
  add constraint properties_parking_spaces_nonnegative check (parking_spaces is null or parking_spaces >= 0),
  drop constraint if exists properties_washroom_count_nonnegative,
  add constraint properties_washroom_count_nonnegative check (washroom_count is null or washroom_count >= 0);

comment on column public.properties.frontage_ft is 'Commercial unit frontage measured in feet.';
comment on column public.properties.power_load_kw is 'Sanctioned electrical load in kilowatts.';
comment on column public.properties.parking_spaces is 'Dedicated parking spaces available.';
comment on column public.properties.washroom_count is 'Number of washrooms.';
comment on column public.properties.commercial_use is 'Intended or permitted commercial use.';