-- Content media bucket (LBC-33 AC5): public storage bucket for announcement, quote, page and activity images.
-- Matches the security rules of content_items (private.can_edit_content()) and church-logo (no SVG).
-- File size limit is 2 MiB (2097152 bytes), fitting the dashboard server action bodySizeLimit of 3mb.
-- Touches only private and storage schemas, so graphql/schema.graphql and graphql/dashboard.schema.graphql stay unchanged.

create function private.content_media_bucket()
returns text
language sql
immutable
set search_path = ''
as $$
  select 'content-media';
$$;

comment on function private.content_media_bucket() is 'Name of the public storage bucket holding images for content items.';

revoke execute on function private.content_media_bucket() from public, anon, authenticated;
grant execute on function private.content_media_bucket() to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  private.content_media_bucket(),
  private.content_media_bucket(),
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp']
);

create policy content_media_select_everyone on storage.objects for select to anon, authenticated
  using (bucket_id = private.content_media_bucket());

create policy content_media_insert_editors on storage.objects for insert to authenticated
  with check (bucket_id = private.content_media_bucket() and (select private.can_edit_content()));

create policy content_media_update_editors on storage.objects for update to authenticated
  using (bucket_id = private.content_media_bucket() and (select private.can_edit_content()))
  with check (bucket_id = private.content_media_bucket() and (select private.can_edit_content()));

create policy content_media_delete_editors on storage.objects for delete to authenticated
  using (bucket_id = private.content_media_bucket() and (select private.can_edit_content()));
