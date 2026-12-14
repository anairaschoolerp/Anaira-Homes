-- Applied to ANAIRA HOMES Supabase on 2026-12-14.
create table if not exists public.admin_audit_logs (
 id uuid primary key default gen_random_uuid(),
 actor_user_id uuid not null references auth.users(id) on delete restrict,
 action text not null,
 entity_type text not null,
 entity_id uuid,
 details jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
alter table public.admin_audit_logs enable row level security;
drop policy if exists admin_audit_logs_read on public.admin_audit_logs;
create policy admin_audit_logs_read on public.admin_audit_logs
 for select to authenticated using (private.is_super_admin());

create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path=''
as $$
 select exists(select 1 from public.user_roles ur where ur.user_id=(select auth.uid()) and ur.role in ('admin','super_admin'));
$$;
revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

drop policy if exists admin_read_owner_businesses on public.owner_businesses;
create policy admin_read_owner_businesses on public.owner_businesses
 for select to authenticated using (private.is_admin());
drop policy if exists admin_update_owner_businesses on public.owner_businesses;
create policy admin_update_owner_businesses on public.owner_businesses
 for update to authenticated using (private.is_admin()) with check (private.is_admin());

create or replace function public.admin_review_property(
 p_property_id uuid, p_listing_status text, p_verification_status text,
 p_is_featured boolean default false, p_reason text default null
) returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid := auth.uid();
begin
 if actor is null or not private.is_admin() then raise exception 'not_authorized'; end if;
 if p_listing_status not in ('draft','pending_review','published','rejected','archived') then raise exception 'invalid_listing_status'; end if;
 if p_verification_status not in ('pending','verified','rejected') then raise exception 'invalid_verification_status'; end if;
 if p_listing_status='published' and p_verification_status<>'verified' then raise exception 'published_property_must_be_verified'; end if;
 update public.properties set listing_status=p_listing_status, verification_status=p_verification_status,
   is_featured=coalesce(p_is_featured,false),
   published_at=case when p_listing_status='published' then coalesce(published_at,now()) else null end,
   updated_at=now()
 where id=p_property_id;
 if not found then raise exception 'property_not_found'; end if;
 insert into public.admin_audit_logs(actor_user_id,action,entity_type,entity_id,details)
 values(actor,'property.review','property',p_property_id,jsonb_build_object('listing_status',p_listing_status,'verification_status',p_verification_status,'is_featured',p_is_featured,'reason',p_reason));
end;
$$;

create or replace function public.admin_verify_owner(
 p_business_id uuid, p_status text, p_reason text default null
) returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid := auth.uid();
begin
 if actor is null or not private.is_admin() then raise exception 'not_authorized'; end if;
 if p_status not in ('pending','submitted','verified','rejected','suspended') then raise exception 'invalid_owner_status'; end if;
 update public.owner_businesses set verification_status=p_status,updated_at=now()
 where id=p_business_id;
 if not found then raise exception 'owner_business_not_found'; end if;
 insert into public.admin_audit_logs(actor_user_id,action,entity_type,entity_id,details)
 values(actor,'owner.verification','owner_business',p_business_id,jsonb_build_object('verification_status',p_status,'reason',p_reason));
end;
$$;

create or replace function public.admin_set_user_role(p_user_id uuid,p_role text)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid := auth.uid();
begin
 if actor is null or not private.is_super_admin() then raise exception 'not_authorized'; end if;
 if p_role not in ('customer','owner','dealer','admin') then raise exception 'invalid_role'; end if;
 if p_user_id=actor and p_role<>'super_admin' then raise exception 'cannot_demote_self'; end if;
 insert into public.user_roles(user_id,role) values(p_user_id,p_role)
 on conflict(user_id) do update set role=excluded.role;
 insert into public.admin_audit_logs(actor_user_id,action,entity_type,entity_id,details)
 values(actor,'user.role_change','user',p_user_id,jsonb_build_object('role',p_role));
end;
$$;

create or replace function public.admin_save_location(
 p_name text,p_slug text,p_level text,p_parent_id uuid default null,p_country_code text default null
) returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid := auth.uid(); new_id uuid;
begin
 if actor is null or not private.is_admin() then raise exception 'not_authorized'; end if;
 if length(trim(p_name))<2 or p_level not in ('country','state','district','city','locality') then raise exception 'invalid_location'; end if;
 insert into public.locations(name,slug,level,parent_id,country_code,is_active)
 values(trim(p_name),trim(p_slug),p_level,p_parent_id,p_country_code,true)
 returning id into new_id;
 insert into public.admin_audit_logs(actor_user_id,action,entity_type,entity_id,details)
 values(actor,'location.create','location',new_id,jsonb_build_object('name',p_name,'slug',p_slug,'level',p_level));
 return new_id;
end;
$$;

create or replace function public.admin_save_category(
 p_name text,p_slug text,p_description text default null
) returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid := auth.uid(); new_id uuid;
begin
 if actor is null or not private.is_admin() then raise exception 'not_authorized'; end if;
 if length(trim(p_name))<2 then raise exception 'invalid_category'; end if;
 insert into public.property_categories(name,slug,description,is_active)
 values(trim(p_name),trim(p_slug),nullif(trim(p_description),''),true)
 returning id into new_id;
 insert into public.admin_audit_logs(actor_user_id,action,entity_type,entity_id,details)
 values(actor,'category.create','property_category',new_id,jsonb_build_object('name',p_name,'slug',p_slug));
 return new_id;
end;
$$;

revoke all on function public.admin_review_property(uuid,text,text,boolean,text) from public,anon;
revoke all on function public.admin_verify_owner(uuid,text,text) from public,anon;
revoke all on function public.admin_set_user_role(uuid,text) from public,anon;
revoke all on function public.admin_save_location(text,text,text,uuid,text) from public,anon;
revoke all on function public.admin_save_category(text,text,text) from public,anon;
grant execute on function public.admin_review_property(uuid,text,text,boolean,text) to authenticated;
grant execute on function public.admin_verify_owner(uuid,text,text) to authenticated;
grant execute on function public.admin_set_user_role(uuid,text) to authenticated;
grant execute on function public.admin_save_location(text,text,text,uuid,text) to authenticated;
grant execute on function public.admin_save_category(text,text,text) to authenticated;
