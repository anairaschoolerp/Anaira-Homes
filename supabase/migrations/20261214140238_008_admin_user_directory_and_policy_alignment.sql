-- Applied to ANAIRA HOMES Supabase on 2026-12-14.
drop policy if exists super_admin_read_profiles on public.profiles;
drop policy if exists admin_read_profiles on public.profiles;
create policy admin_read_profiles on public.profiles
 for select to authenticated using (private.is_admin());

drop policy if exists super_admin_read_owner_businesses on public.owner_businesses;
drop policy if exists admin_read_owner_businesses on public.owner_businesses;
create policy admin_read_owner_businesses on public.owner_businesses
 for select to authenticated using (private.is_admin());

create or replace function public.admin_list_users(p_limit integer default 100)
returns table(user_id uuid,email text,email_confirmed boolean,full_name text,phone text,role text,created_at timestamptz)
language plpgsql stable security definer set search_path=''
as $$
begin
 if auth.uid() is null or not private.is_admin() then raise exception 'not_authorized'; end if;
 return query
 select u.id,u.email,(u.email_confirmed_at is not null),p.full_name,p.phone,coalesce(ur.role,'customer'),u.created_at
 from auth.users u
 left join public.profiles p on p.id=u.id
 left join public.user_roles ur on ur.user_id=u.id
 order by u.created_at desc
 limit greatest(1,least(coalesce(p_limit,100),200));
end;
$$;
revoke all on function public.admin_list_users(integer) from public,anon;
grant execute on function public.admin_list_users(integer) to authenticated;
