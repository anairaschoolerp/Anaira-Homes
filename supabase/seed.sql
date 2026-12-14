-- ANAIRA HOMES master data seed. Safe to run repeatedly; does not create demo properties.
insert into public.locations (level,name,slug,country_code,is_active)
select 'country','India','india','IN',true
where not exists (select 1 from public.locations where level='country' and slug='india');

insert into public.locations (parent_id,level,name,slug,country_code,is_active)
select p.id,'state','Himachal Pradesh','himachal-pradesh','IN',true
from public.locations p where p.level='country' and p.slug='india'
and not exists (select 1 from public.locations x where x.level='state' and x.slug='himachal-pradesh' and x.parent_id=p.id);

insert into public.locations (parent_id,level,name,slug,country_code,is_active)
select p.id,'district','Kullu','kullu','IN',true
from public.locations p where p.level='state' and p.slug='himachal-pradesh'
and not exists (select 1 from public.locations x where x.level='district' and x.slug='kullu' and x.parent_id=p.id);

insert into public.locations (parent_id,level,name,slug,country_code,is_active)
select p.id,'city',v.name,v.slug,'IN',true
from public.locations p
cross join (values ('Manali','manali'),('Kullu','kullu-town'),('Bhuntar','bhuntar'),('Naggar','naggar'),('Kasol','kasol')) v(name,slug)
where p.level='district' and p.slug='kullu'
and not exists (select 1 from public.locations x where x.level='city' and x.slug=v.slug and x.parent_id=p.id);

insert into public.property_categories (name,slug,description,is_active,sort_order)
values
 ('Rooms & private stays','room','Private rooms for rent.',true,1),
 ('Flats & apartments','flat','Independent flats and apartments.',true,2),
 ('Houses & cottages','house','Independent houses, cottages and homes.',true,3),
 ('PG accommodation','pg','Paying guest accommodation.',true,4),
 ('Shared accommodation','sharing','Shared rooms and co-living spaces.',true,5)
on conflict (slug) do update set name=excluded.name,description=excluded.description,is_active=true,sort_order=excluded.sort_order;
