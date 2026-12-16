create or replace function public.admin_review_vehicle(p_vehicle_id uuid,p_listing_status text,p_verification_status text,p_insurance_status text,p_puc_status text,p_permit_status text,p_reason text default null)
returns void language plpgsql security definer set search_path='' as $$
declare v_rc boolean;v_ins boolean;v_puc boolean;v_permit boolean;begin
if not private.is_admin() then raise exception 'Admin access required';end if;
if p_listing_status not in('draft','pending_review','published','rejected','archived') or p_verification_status not in('pending','verified','rejected','suspended') or p_insurance_status not in('pending','verified','expired','rejected') or p_puc_status not in('pending','verified','expired','rejected') or p_permit_status not in('pending','verified','expired','rejected','not_required') then raise exception 'Invalid review decision';end if;
select exists(select 1 from public.vehicle_documents where vehicle_id=p_vehicle_id and document_type='registration_certificate' and verification_status='verified' and(valid_until is null or valid_until>=current_date)),
exists(select 1 from public.vehicle_documents where vehicle_id=p_vehicle_id and document_type='insurance' and verification_status='verified' and valid_until>=current_date),
exists(select 1 from public.vehicle_documents where vehicle_id=p_vehicle_id and document_type='pollution_certificate' and verification_status='verified' and valid_until>=current_date),
exists(select 1 from public.vehicle_documents where vehicle_id=p_vehicle_id and document_type='permit' and verification_status='verified' and valid_until>=current_date)
into v_rc,v_ins,v_puc,v_permit;
if p_listing_status='published' and(p_verification_status<>'verified' or p_insurance_status<>'verified' or p_puc_status<>'verified' or not v_rc or not v_ins or not v_puc or(p_permit_status<>'not_required' and not v_permit)) then raise exception 'Valid RC, insurance, PUC and any applicable permit must be verified before publishing';end if;
update public.vehicles set listing_status=p_listing_status,verification_status=p_verification_status,insurance_status=p_insurance_status,puc_status=p_puc_status,permit_status=p_permit_status,published_at=case when p_listing_status='published' then coalesce(published_at,now()) else null end,updated_at=now() where id=p_vehicle_id;
if not found then raise exception 'Vehicle not found';end if;end $$;
revoke all on function public.admin_review_vehicle(uuid,text,text,text,text,text,text) from public,anon;grant execute on function public.admin_review_vehicle(uuid,text,text,text,text,text,text) to authenticated;
