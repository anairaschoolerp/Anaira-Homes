create or replace function public.finalize_property_unit_booking_payment(
  p_booking_id uuid,
  p_order_id text,
  p_payment_id text,
  p_amount_paise bigint
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_payment public.property_unit_booking_payments%rowtype;
  v_booking public.property_unit_bookings%rowtype;
  v_expected_paise bigint;
begin
  if p_booking_id is null or nullif(trim(p_order_id),'') is null
     or nullif(trim(p_payment_id),'') is null or p_amount_paise <= 0 then
    raise exception 'Invalid payment verification payload';
  end if;
  select * into v_booking from public.property_unit_bookings where id = p_booking_id for update;
  if not found then raise exception 'Booking not found'; end if;
  select * into v_payment from public.property_unit_booking_payments
   where booking_id = p_booking_id and provider_order_id = p_order_id for update;
  if not found then raise exception 'Payment order not found'; end if;
  v_expected_paise := round((coalesce(v_booking.total_amount,0) + coalesce(v_booking.security_deposit,0)) * 100)::bigint;
  if v_payment.provider <> 'razorpay' or round(v_payment.amount * 100)::bigint <> p_amount_paise
     or v_expected_paise <> p_amount_paise then
    raise exception 'Payment amount or provider does not match booking';
  end if;
  if v_booking.payment_status = 'paid' then
    if v_payment.provider_payment_id = p_payment_id and v_payment.status = 'captured' then return true; end if;
    raise exception 'Booking already paid with a different payment';
  end if;
  if v_booking.status <> 'confirmed' or v_booking.payment_status <> 'unpaid' or v_payment.status <> 'created' then
    raise exception 'Booking is not awaiting this payment';
  end if;
  update public.property_unit_booking_payments
   set provider_payment_id = p_payment_id, status = 'captured',
       provider_payload = coalesce(provider_payload,'{}'::jsonb) ||
         jsonb_build_object('razorpay_payment_id',p_payment_id,'razorpay_order_id',p_order_id,'signature_verified',true),
       updated_at = now()
   where id = v_payment.id;
  update public.property_unit_bookings set payment_status = 'paid', paid_at = now(), updated_at = now()
   where id = p_booking_id;
  return true;
end;
$$;
revoke all on function public.finalize_property_unit_booking_payment(uuid,text,text,bigint) from public, anon, authenticated;
grant execute on function public.finalize_property_unit_booking_payment(uuid,text,text,bigint) to service_role;
