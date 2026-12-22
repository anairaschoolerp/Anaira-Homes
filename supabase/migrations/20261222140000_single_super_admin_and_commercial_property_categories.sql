-- Single-owner Super Admin governance and commercial property categories.
alter table public.properties drop constraint if exists properties_property_type_check;
alter table public.properties add constraint properties_property_type_check
 check (property_type = any (array['room','flat','house','pg','sharing','shop','showroom','office','warehouse','restaurant','commercial_building']));

insert into public.property_categories(name,slug,description,is_active)
values
 ('Shops & retail spaces','shop','Retail shops, market units and storefronts.',true),
 ('Showrooms','showroom','Showrooms and customer-facing commercial spaces.',true),
 ('Offices & workspaces','office','Private offices, coworking and business premises.',true),
 ('Warehouses & godowns','warehouse','Storage, warehouse and godown rentals.',true),
 ('Restaurants & cafes','restaurant','Restaurants, cafes and food-service premises.',true),
 ('Commercial buildings','commercial_building','Commercial buildings and larger business premises.',true)
on conflict (slug) do update set name=excluded.name,description=excluded.description,is_active=true;

create or replace function private.is_super_admin()
returns boolean language sql stable security definer set search_path=''
as $$
 select exists(select 1 from public.user_roles ur join auth.users u on u.id=ur.user_id
 where ur.user_id=(select auth.uid()) and ur.role='super_admin' and lower(coalesce(u.email,''))='techanaira@gmail.com');
$$;
revoke all on function private.is_super_admin() from public,anon;
grant execute on function private.is_super_admin() to authenticated;

create or replace function private.enforce_single_super_admin_role()
returns trigger language plpgsql security definer set search_path=''
as $$
declare target_email text;
begin
 select lower(coalesce(email,'')) into target_email from auth.users where id=new.user_id;
 if new.role='super_admin' and target_email is distinct from 'techanaira@gmail.com' then raise exception 'only_designated_super_admin_allowed'; end if;
 if tg_op='UPDATE' and old.role='super_admin' and target_email='techanaira@gmail.com' and new.role<>'super_admin' then raise exception 'designated_super_admin_cannot_be_demoted'; end if;
 return new;
end;
$$;
drop trigger if exists enforce_single_super_admin_role on public.user_roles;
create trigger enforce_single_super_admin_role before insert or update of role,user_id on public.user_roles
for each row execute function private.enforce_single_super_admin_role();
revoke all on function private.enforce_single_super_admin_role() from public,anon,authenticated;

update public.user_roles ur set role='admin' from auth.users u
where u.id=ur.user_id and ur.role='super_admin' and lower(coalesce(u.email,''))<>'techanaira@gmail.com';
update public.user_roles ur set role='super_admin' from auth.users u
where u.id=ur.user_id and lower(coalesce(u.email,''))='techanaira@gmail.com';

create or replace function public.admin_set_user_role(p_user_id uuid,p_role text)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid := auth.uid(); declare target_email text;
begin
 if actor is null or not private.is_super_admin() then raise exception 'not_authorized'; end if;
 if p_role not in ('customer','owner','dealer','admin') then raise exception 'invalid_role'; end if;
 select lower(coalesce(email,'')) into target_email from auth.users where id=p_user_id;
 if not found then raise exception 'user_not_found'; end if;
 if target_email='techanaira@gmail.com' then raise exception 'designated_super_admin_role_is_locked'; end if;
 insert into public.user_roles(user_id,role) values(p_user_id,p_role) on conflict(user_id) do update set role=excluded.role;
 insert into public.admin_audit_logs(actor_user_id,action,entity_type,entity_id,details)
 values(actor,'user.role_change','user',p_user_id,jsonb_build_object('role',p_role));
end;
$$;
revoke all on function public.admin_set_user_role(uuid,text) from public,anon;
grant execute on function public.admin_set_user_role(uuid,text) to authenticated;
