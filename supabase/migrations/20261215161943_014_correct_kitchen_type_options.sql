alter table public.properties drop constraint if exists properties_kitchen_type_check;
alter table public.properties add constraint properties_kitchen_type_check
check (kitchen_type is null or kitchen_type in ('private','shared','not_available'));