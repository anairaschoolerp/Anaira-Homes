create or replace function public.admin_list_users(p_limit integer default 100)
returns table(user_id uuid,email text,email_confirmed boolean,full_name text,phone text,role text,created_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not private.is_super_admin() then
    raise exception 'not_authorized';
  end if;
  return query
  select u.id,u.email,(u.email_confirmed_at is not null),p.full_name,p.phone,coalesce(ur.role,'customer'),u.created_at
  from auth.users u
  left join public.profiles p on p.id=u.id
  left join public.user_roles ur on ur.user_id=u.id
  order by u.created_at desc
  limit greatest(1,least(coalesce(p_limit,100),200));
end;
$$;