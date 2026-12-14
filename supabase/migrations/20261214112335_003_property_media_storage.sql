-- Applied on ANAIRA HOMES project: 20261214112335
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('property-media','property-media',true,10485760,array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do nothing;
drop policy if exists property_media_upload_own on storage.objects;
create policy property_media_upload_own on storage.objects for insert to authenticated with check (bucket_id='property-media' and (storage.foldername(name))[1]=(select auth.uid())::text and exists(select 1 from public.properties p join public.owner_businesses ob on ob.id=p.owner_business_id where p.id::text=(storage.foldername(name))[2] and ob.owner_user_id=(select auth.uid())));
drop policy if exists property_media_update_own on storage.objects;
create policy property_media_update_own on storage.objects for update to authenticated using (bucket_id='property-media' and (storage.foldername(name))[1]=(select auth.uid())::text and exists(select 1 from public.properties p join public.owner_businesses ob on ob.id=p.owner_business_id where p.id::text=(storage.foldername(name))[2] and ob.owner_user_id=(select auth.uid()))) with check (bucket_id='property-media' and (storage.foldername(name))[1]=(select auth.uid())::text and exists(select 1 from public.properties p join public.owner_businesses ob on ob.id=p.owner_business_id where p.id::text=(storage.foldername(name))[2] and ob.owner_user_id=(select auth.uid())));
drop policy if exists property_media_delete_own on storage.objects;
create policy property_media_delete_own on storage.objects for delete to authenticated using (bucket_id='property-media' and (storage.foldername(name))[1]=(select auth.uid())::text and exists(select 1 from public.properties p join public.owner_businesses ob on ob.id=p.owner_business_id where p.id::text=(storage.foldername(name))[2] and ob.owner_user_id=(select auth.uid())));
