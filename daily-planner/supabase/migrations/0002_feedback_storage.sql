-- Закрытое хранилище снимков экрана для отзывов.
-- Файл кладётся в папку <id пользователя>/..., читать и класть может только он сам.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('feedback', 'feedback', false, 5242880, array['image/png','image/jpeg','image/webp','image/heic'])
on conflict (id) do nothing;

create policy "feedback_upload_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'feedback' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "feedback_read_own" on storage.objects for select to authenticated
  using (bucket_id = 'feedback' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "feedback_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'feedback' and (storage.foldername(name))[1] = auth.uid()::text);
