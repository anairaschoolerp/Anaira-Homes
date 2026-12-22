-- ANAIRA HOMES offline owner-collection booking workflow.
create or replace function public.partner_review_vehicle_booking(p_booking_id uuid,p_decision text,p_note text default null)
returns void language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid();
begin
 if v_uid is null or p_decision not in ('accept','reject') then raise exception 'Invalid request'; end if;
 update public.vehicle_bookings b set status=case when p_decision='accept' then 'confirmed' else 'rejected' end,
 owner_note=case when p_note is null then b.owner_note else left(p_note,1000) end,updated_at=now()
 where b.id=p_booking_id and b.owner_user_id=v_uid and b.status='pending';
 if not found then raise exception 'Booking not found or already processed'; end if;
end $$;
create or replace function public.admin_review_vehicle(p_vehicle_id uuid,p_listing_status text,p_verification_status text,p_insurance_status text,p_puc_status text,p_permit_status text,p_reason text default null)
returns void language plpgsql security definer set search_path='' as $$
declare v_rc boolean;v_ins boolean;v_puc boolean;v_permit boolean;v_owner_verified boolean;
begin
 if auth.uid() is null or not private.is_admin() then raise exception 'not_authorized'; end if;
 if p_listing_status not in('draft','pending_review','published','rejected','archived') or p_verification_status not in('pending','verified','rejected','suspended') or p_insurance_status not in('pending','verified','expired','rejected') or p_puc_status not in('pending','verified','expired','rejected') or p_permit_status not in('pending','verified','expired','rejected','not_required') then raise exception 'Invalid review decision'; end if;
 select ob.verification_status='verified',
 exists(select 1 from public.vehicle_documents d where d.vehicle_id=v.id and d.document_type='registration_certificate' and d.verification_status='verified' and (d.valid_until is null or d.valid_until>=current_date)),
 exists(select 1 from public.vehicle_documents d where d.vehicle_id=v.id and d.document_type='insurance' and d.verification_status='verified' and d.valid_until>=current_date),
 exists(select 1 from public.vehicle_documents d where d.vehicle_id=v.id and d.document_type='pollution_certificate' and d.verification_status='verified' and d.valid_until>=current_date),
 exists(select 1 from public.vehicle_documents d where d.vehicle_id=v.id and d.document_type='permit' and d.verification_status='verified' and d.valid_until>=current_date)
 into v_owner_verified,v_rc,v_ins,v_puc,v_permit from public.vehicles v join public.owner_businesses ob on ob.id=v.owner_business_id where v.id=p_vehicle_id;
 if not found then raise exception 'Vehicle not found'; end if;
 if p_listing_status='published' and (not v_owner_verified or p_verification_status<>'verified' or p_insurance_status<>'verified' or p_puc_status<>'verified' or not v_rc or not v_ins or not v_puc or (p_permit_status<>'not_required' and not v_permit)) then raise exception 'Verified owner, valid RC, insurance, PUC and applicable permit are required before publishing'; end if;
 update public.vehicles set listing_status=p_listing_status,verification_status=p_verification_status,insurance_status=p_insurance_status,puc_status=p_puc_status,permit_status=p_permit_status,published_at=case when p_listing_status='published' then coalesce(published_at,now()) else null end,updated_at=now() where id=p_vehicle_id;
 insert into public.admin_audit_logs(actor_user_id,action,entity_type,entity_id,details) values(auth.uid(),'vehicle.review','vehicle',p_vehicle_id,jsonb_build_object('listing_status',p_listing_status,'verification_status',p_verification_status,'insurance_status',p_insurance_status,'puc_status',p_puc_status,'permit_status',p_permit_status,'reason',p_reason));
end $$;