create or replace function private.protect_vehicle_moderation_fields()
returns trigger language plpgsql set search_path = '' as $$
begin
 if not private.is_admin() and (
 new.listing_status is distinct from old.listing_status or
 new.verification_status is distinct from old.verification_status or
 new.insurance_status is distinct from old.insurance_status or
 new.puc_status is distinct from old.puc_status or
 new.permit_status is distinct from old.permit_status
 ) then raise exception 'Vehicle publication and verification fields are administrator-controlled'; end if;
 return new;
end; $$;
drop trigger if exists protect_vehicle_moderation_fields on public.vehicles;
create trigger protect_vehicle_moderation_fields before update on public.vehicles for each row execute function private.protect_vehicle_moderation_fields();
drop policy if exists vehicle_docs_partner_manage on public.vehicle_documents;
create policy vehicle_docs_partner_read on public.vehicle_documents for select to authenticated
using(exists(select 1 from public.vehicles v join public.owner_businesses ob on ob.id=v.owner_business_id where v.id=vehicle_id and ob.owner_user_id=(select auth.uid())));
create policy vehicle_docs_partner_insert on public.vehicle_documents for insert to authenticated
with check(verification_status='pending' and verified_by is null and verified_at is null and exists(select 1 from public.vehicles v join public.owner_businesses ob on ob.id=v.owner_business_id where v.id=vehicle_id and ob.owner_user_id=(select auth.uid())));
