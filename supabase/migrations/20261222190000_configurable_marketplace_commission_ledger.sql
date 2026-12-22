-- Configurable commission rules and idempotent booking commission ledger.
create table if not exists public.marketplace_commission_settings (
 id uuid primary key default gen_random_uuid(),
 booking_type text not null check (booking_type in ('property','vehicle')),
 owner_business_id uuid null references public.owner_businesses(id) on delete cascade,
 commission_type text not null check (commission_type in ('percentage','fixed')),
 commission_value numeric(12,2) not null check (commission_value >= 0 and commission_value <= 10000000),
 is_active boolean not null default true,
 effective_from timestamptz not null default now(),
 created_by uuid null references auth.users(id) on delete set null,
 updated_by uuid null references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 constraint marketplace_commission_scope_unique unique nulls not distinct (booking_type,owner_business_id),
 constraint marketplace_commission_percentage_limit check (commission_type <> 'percentage' or commission_value <= 100)
);
create table if not exists public.marketplace_commission_ledger (
 id uuid primary key default gen_random_uuid(),
 booking_type text not null check (booking_type in ('property','vehicle')),
 booking_id uuid not null,booking_reference text null,
 owner_business_id uuid null references public.owner_businesses(id) on delete set null,
 owner_user_id uuid null references auth.users(id) on delete set null,
 customer_user_id uuid null references auth.users(id) on delete set null,
 booking_status text not null,commission_type text null check (commission_type in ('percentage','fixed')),
 commission_value numeric(12,2) null,commission_base numeric(12,2) not null default 0 check (commission_base>=0),
 commission_amount numeric(12,2) not null default 0 check (commission_amount>=0),
 currency text not null default 'INR',
 status text not null default 'unconfigured' check (status in ('unconfigured','due','paid','waived','void')),
 payment_reference text null,paid_at timestamptz null,notes text null,
 settings_snapshot jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 constraint marketplace_commission_booking_unique unique (booking_type,booking_id)
);
create index if not exists marketplace_commission_ledger_owner_status_idx on public.marketplace_commission_ledger(owner_business_id,status,created_at desc);
create index if not exists marketplace_commission_ledger_created_idx on public.marketplace_commission_ledger(created_at desc);
create index if not exists marketplace_commission_settings_owner_idx on public.marketplace_commission_settings(owner_business_id,booking_type);
alter table public.marketplace_commission_settings enable row level security;
alter table public.marketplace_commission_ledger enable row level security;
revoke all on public.marketplace_commission_settings from anon,authenticated;
revoke all on public.marketplace_commission_ledger from anon,authenticated;
grant select,insert,update,delete on public.marketplace_commission_settings to authenticated;
grant select,update on public.marketplace_commission_ledger to authenticated;
drop policy if exists commission_settings_admin_all on public.marketplace_commission_settings;
create policy commission_settings_admin_all on public.marketplace_commission_settings for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
drop policy if exists commission_ledger_admin_all on public.marketplace_commission_ledger;
create policy commission_ledger_admin_all on public.marketplace_commission_ledger for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
drop policy if exists commission_ledger_owner_read on public.marketplace_commission_ledger;
create policy commission_ledger_owner_read on public.marketplace_commission_ledger for select to authenticated using (
 owner_user_id=(select auth.uid()) or exists(select 1 from public.owner_businesses ob where ob.id=marketplace_commission_ledger.owner_business_id and ob.owner_user_id=(select auth.uid()))
);
create or replace function public.record_marketplace_commission()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare v_owner_business_id uuid;v_owner_user_id uuid;v_customer_user_id uuid;v_reference text;v_base numeric(12,2);v_cfg public.marketplace_commission_settings%rowtype;v_amount numeric(12,2);v_status text;v_snapshot jsonb;v_type text;
begin
 v_type:=case when tg_table_name='property_unit_bookings' then 'property' else 'vehicle' end;
 if tg_table_name='property_unit_bookings' then
  v_owner_business_id:=new.owner_business_id;v_customer_user_id:=new.customer_user_id;
  v_reference:='PR-'||upper(substr(replace(new.id::text,'-',''),1,10));
  v_base:=greatest(coalesce(new.total_amount,0)-coalesce(new.security_deposit,0),0);
 else
  select v.owner_business_id into v_owner_business_id from public.vehicles v where v.id=new.vehicle_id;
  v_owner_user_id:=new.owner_user_id;v_customer_user_id:=new.customer_user_id;v_reference:=new.booking_reference;
  v_base:=greatest(coalesce(new.rental_amount,0),0);
 end if;
 if v_owner_business_id is not null then select ob.owner_user_id into v_owner_user_id from public.owner_businesses ob where ob.id=v_owner_business_id;end if;
 if new.status='confirmed' then
  select * into v_cfg from public.marketplace_commission_settings s where s.booking_type=v_type and s.owner_business_id=v_owner_business_id and s.is_active and s.effective_from<=now() limit 1;
  if not found then select * into v_cfg from public.marketplace_commission_settings s where s.booking_type=v_type and s.owner_business_id is null and s.is_active and s.effective_from<=now() limit 1;end if;
  if found then
   v_amount:=case when v_cfg.commission_type='percentage' then round(v_base*v_cfg.commission_value/100,2) else round(v_cfg.commission_value,2) end;
   v_status:='due';v_snapshot:=jsonb_build_object('settings_id',v_cfg.id,'scope',case when v_cfg.owner_business_id is null then 'global' else 'owner' end,'commission_type',v_cfg.commission_type,'commission_value',v_cfg.commission_value,'effective_from',v_cfg.effective_from);
  else v_amount:=0;v_status:='unconfigured';v_snapshot:=jsonb_build_object('reason','No active commission rule at booking confirmation');end if;
  insert into public.marketplace_commission_ledger(booking_type,booking_id,booking_reference,owner_business_id,owner_user_id,customer_user_id,booking_status,commission_type,commission_value,commission_base,commission_amount,status,settings_snapshot)
  values(v_type,new.id,v_reference,v_owner_business_id,v_owner_user_id,v_customer_user_id,new.status,case when v_status='due' then v_cfg.commission_type end,case when v_status='due' then v_cfg.commission_value end,v_base,v_amount,v_status,v_snapshot)
  on conflict(booking_type,booking_id) do nothing;
 elsif new.status in ('cancelled','canceled','rejected','expired') then
  update public.marketplace_commission_ledger set booking_status=new.status,status=case when status in ('due','unconfigured') then 'void' else status end,notes=coalesce(notes,'Booking cancelled/rejected after commission snapshot.'),updated_at=now() where booking_type=v_type and booking_id=new.id;
 else update public.marketplace_commission_ledger set booking_status=new.status,updated_at=now() where booking_type=v_type and booking_id=new.id;
 end if;
 return new;
end;$$;
revoke all on function public.record_marketplace_commission() from public,anon,authenticated;
drop trigger if exists property_booking_commission_ledger on public.property_unit_bookings;
create trigger property_booking_commission_ledger after insert or update of status on public.property_unit_bookings for each row when(new.status in ('confirmed','cancelled','canceled','rejected','expired')) execute function public.record_marketplace_commission();
drop trigger if exists vehicle_booking_commission_ledger on public.vehicle_bookings;
create trigger vehicle_booking_commission_ledger after insert or update of status on public.vehicle_bookings for each row when(new.status in ('confirmed','cancelled','canceled','rejected','expired')) execute function public.record_marketplace_commission();
create or replace function public.admin_mark_commission_paid(p_ledger_id uuid,p_payment_reference text default null,p_notes text default null)
returns void language plpgsql security definer set search_path=public,private,pg_temp as $$
begin
 if auth.uid() is null or not private.is_admin() then raise exception 'not_authorized';end if;
 update public.marketplace_commission_ledger set status='paid',payment_reference=nullif(left(coalesce(p_payment_reference,''),120),''),notes=coalesce(nullif(left(coalesce(p_notes,''),1000),''),notes),paid_at=now(),updated_at=now() where id=p_ledger_id and status='due';
 if not found then raise exception 'Commission entry not found or not due';end if;
 insert into public.admin_audit_logs(actor_user_id,action,entity_type,entity_id,details) values(auth.uid(),'commission.mark_paid','commission_ledger',p_ledger_id,jsonb_build_object('payment_reference',nullif(left(coalesce(p_payment_reference,''),120),'')));
end;$$;
revoke all on function public.admin_mark_commission_paid(uuid,text,text) from public,anon;
grant execute on function public.admin_mark_commission_paid(uuid,text,text) to authenticated;
