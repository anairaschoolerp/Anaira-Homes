drop policy if exists commission_settings_admin_all on public.marketplace_commission_settings;
create policy commission_settings_admin_all on public.marketplace_commission_settings for all to authenticated
using ((select private.is_super_admin())) with check ((select private.is_super_admin()));
drop policy if exists commission_ledger_admin_all on public.marketplace_commission_ledger;
create policy commission_ledger_admin_all on public.marketplace_commission_ledger for all to authenticated
using ((select private.is_super_admin())) with check ((select private.is_super_admin()));
create or replace function public.admin_mark_commission_paid(p_ledger_id uuid,p_payment_reference text default null,p_notes text default null)
returns void language plpgsql security definer set search_path=public,private,pg_temp as $$
begin
 if auth.uid() is null or not private.is_super_admin() then raise exception 'not_authorized';end if;
 update public.marketplace_commission_ledger set status='paid',
 payment_reference=nullif(left(coalesce(p_payment_reference,''),120),''),
 notes=coalesce(nullif(left(coalesce(p_notes,''),1000),''),notes),
 paid_at=now(),updated_at=now() where id=p_ledger_id and status='due';
 if not found then raise exception 'Commission entry not found or not due';end if;
 insert into public.admin_audit_logs(actor_user_id,action,entity_type,entity_id,details)
 values(auth.uid(),'commission.mark_paid','commission_ledger',p_ledger_id,jsonb_build_object('payment_reference',nullif(left(coalesce(p_payment_reference,''),120),'')));
end;$$;
revoke all on function public.admin_mark_commission_paid(uuid,text,text) from public,anon;
grant execute on function public.admin_mark_commission_paid(uuid,text,text) to authenticated;