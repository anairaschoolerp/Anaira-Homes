create unique index if not exists property_unit_booking_one_created_payment_idx
on public.property_unit_booking_payments (booking_id)
where status = 'created';
