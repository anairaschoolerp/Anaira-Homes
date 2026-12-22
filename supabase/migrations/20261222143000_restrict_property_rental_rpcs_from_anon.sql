-- Restrict property rental lifecycle RPCs to signed-in callers.
-- Each function also validates auth.uid() and ownership/admin permissions internally.
REVOKE EXECUTE ON FUNCTION public.assign_property_unit_parent(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.cancel_property_unit_booking(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.create_property_unit(uuid, text, text, text, smallint, smallint, numeric, text, numeric, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.finish_property_rental(uuid, date, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.finish_property_unit_rental(uuid, date, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.request_property_unit_booking(uuid, date, date, smallint, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.review_property_unit_booking(uuid, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.start_property_rental(uuid, text, text, date, date, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.start_property_unit_rental(uuid, text, text, date, date, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.assign_property_unit_parent(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cancel_property_unit_booking(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_property_unit(uuid, text, text, text, smallint, smallint, numeric, text, numeric, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.finish_property_rental(uuid, date, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.finish_property_unit_rental(uuid, date, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.request_property_unit_booking(uuid, date, date, smallint, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.review_property_unit_booking(uuid, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.start_property_rental(uuid, text, text, date, date, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.start_property_unit_rental(uuid, text, text, date, date, text) TO authenticated, service_role;