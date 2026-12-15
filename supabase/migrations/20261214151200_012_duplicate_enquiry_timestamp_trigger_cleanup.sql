-- Remove duplicate updated_at trigger created by the earlier enquiry workflow migration.
-- Keep property_enquiries_updated_at as the single timestamp trigger.
drop trigger if exists property_enquiry_updated_at on public.property_enquiries;
