-- Paid property bookings cannot be cancelled without a refund review.
create or replace function public.cancel_property_unit_booking(p_booking_id uuid)
returns uuid language plpgsql security definer set search_path=public as $$
declare v_uid uuid:=auth.uid();v_status text;v_payment text;
begin
 if v_uid is null then raise exception 'Authentication required';end if;
 select status,payment_status into v_status,v_payment from property_unit_bookings where id=p_booking_id and customer_user_id=v_uid for update;
 if not found then raise exception 'Booking not found';end if;
 if v_status not in ('pending','confirmed') then raise exception 'Booking cannot be cancelled';end if;
 if v_payment='paid' then raise exception 'Paid booking cancellation requires refund review by ANAIRA HOMES support';end if;
 update property_unit_bookings set status='cancelled',updated_at=now() where id=p_booking_id;
 return p_booking_id;
end $$;
revoke all on function public.cancel_property_unit_booking(uuid) from public;
grant execute on function public.cancel_property_unit_booking(uuid) to authenticated;
