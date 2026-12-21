-- Razorpay payment records for confirmed property unit bookings.
alter table public.property_unit_bookings add column if not exists payment_status text not null default 'unpaid' check(payment_status in ('unpaid','paid','refund_pending','refunded'));
alter table public.property_unit_bookings add column if not exists paid_at timestamptz;
create table if not exists public.property_unit_booking_payments (
 id uuid primary key default gen_random_uuid(),
 booking_id uuid not null references public.property_unit_bookings(id) on delete restrict,
 provider text not null default 'razorpay',
 provider_order_id text not null unique,
 provider_payment_id text unique,
 amount numeric(12,2) not null check(amount>0),
 currency text not null default 'INR',
 status text not null default 'created' check(status in ('created','captured','failed','refund_pending','refunded')),
 provider_payload jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists property_unit_booking_payments_booking_idx on public.property_unit_booking_payments(booking_id,created_at desc);
alter table public.property_unit_booking_payments enable row level security;
grant select on public.property_unit_booking_payments to authenticated;
drop policy if exists property_unit_booking_payments_customer_read on public.property_unit_booking_payments;
create policy property_unit_booking_payments_customer_read on public.property_unit_booking_payments for select to authenticated using(exists(select 1 from property_unit_bookings b where b.id=booking_id and b.customer_user_id=(select auth.uid())));
drop policy if exists property_unit_booking_payments_owner_read on public.property_unit_booking_payments;
create policy property_unit_booking_payments_owner_read on public.property_unit_booking_payments for select to authenticated using(exists(select 1 from property_unit_bookings b join owner_businesses ob on ob.id=b.owner_business_id where b.id=booking_id and ob.owner_user_id=(select auth.uid())) or exists(select 1 from user_roles ur where ur.user_id=(select auth.uid()) and ur.role in ('admin','super_admin')));
