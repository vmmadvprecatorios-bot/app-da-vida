-- Lugar privado para fotos e PDFs. Cada pessoa só alcança a própria pasta (<id do login>/...).
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('arquivos','arquivos',false,10485760,array['image/jpeg','application/pdf']) on conflict(id) do nothing;
create policy arquivos_dono on storage.objects for all to authenticated using(bucket_id='arquivos' and (storage.foldername(name))[1]=(select auth.uid())::text) with check(bucket_id='arquivos' and (storage.foldername(name))[1]=(select auth.uid())::text);
