-- ANAIRA HOMES migration 010
-- Protect enquiry ownership, owner verification and automatic owner/dealer role sync.
create or replace function private.assign_enquiry_owner()
returns trigger language plpgsql security definer set search_path=''
as $$
declare owner_id uuid;
begin
 if auth.uid() is null or new.customer_user_id <> auth.uid() then
   raise exception 'customer_identity_mismatch';
 end if;
 select ob.owner_user_id into owner_id
 from public.properties p
 join public.owner_businesses ob on ob.id=p.owner_business_id
 where p.id=new.property_id
   and p.listing_status='published'
   and p.verification_status='verified'
   and p.availability_status='available';
 if owner_id is null then raise exception 'property_not_enquirable'; end if;
 new.owner_user_id := owner_id;
 new.status := 'NEW';
 return new;
end;
$$;
revoke all on function private.assign_enquiry_owner() from public,anon,authenticated;
drop trigger if exists property_enquiries_assign_owner on public.property_enquiries;
create trigger property_enquiries_assign_owner before insert on public.property_enquiries
for each row execute function private.assign_enquiry_owner();

revoke all on public.property_enquiries from anon,authenticated;
grant select on public.property_enquiries to authenticated;
grant insert(property_id,customer_user_id,customer_name,customer_phone,customer_email,message,preferred_visit_date) on public.property_enquiries to authenticated;
grant update(status,owner_note,preferred_visit_date) on public.property_enquiries to authenticated;

drop policy if exists enquiries_owner_update on public.property_enquiries;
drop policy if exists enquiries_owner_update_assigned on public.property_enquiries;
create policy enquiries_owner_update_assigned on public.property_enquiries
 for update to authenticated using (owner_user_id=(select auth.uid()))
 with check (owner_user_id=(select auth.uid()) and status in ('NEW','CONTACTED','VISIT_REQUESTED','VISIT_SCHEDULED','VISITED','NEGOTIATION','CONVERTED','CLOSED'));

create or replace function private.protect_owner_verification()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if new.verification_status is distinct from old.verification_status and not private.is_admin() then
   raise exception 'owner_verification_is_admin_managed';
 end if;
 return new;
end;
$$;
revoke all on function private.protect_owner_verification() from public,anon,authenticated;
drop trigger if exists owner_business_verification_guard on public.owner_businesses;
create trigger owner_business_verification_guard before update on public.owner_businesses for each row execute function private.protect_owner_verification();

create or replace function private.sync_owner_business_role()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 update public.user_roles set role=case when new.business_type='property_dealer' then 'dealer' else 'owner' end
 where user_id=new.owner_user_id and role='customer';
 return new;
end;
$$;
revoke all on function private.sync_owner_business_role() from public,anon,authenticated;
drop trigger if exists owner_business_role_sync on public.owner_businesses;
create trigger owner_business_role_sync after insert on public.owner_businesses for each row execute function private.sync_owner_business_role();

create index if not exists admin_audit_logs_actor_created_idx on public.admin_audit_logs(actor_user_id,created_at desc);
drop index if exists public.property_enquiries_customer_created_idx;
drop index if exists public.property_enquiries_property_created_idx;
