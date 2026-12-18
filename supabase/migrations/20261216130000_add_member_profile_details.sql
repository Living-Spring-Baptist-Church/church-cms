-- LBC-63 (owner approved 16 Dec 2026): the extended member profile with role-gated sections.
-- Source: docs/prd.md MEM-01 and the children's records rules; docs/system-design.md "Congregation"; backend.md 4 to 8.
--   * members gains optional profile details (preferred name, second phone, contact preference, work, nationality,
--     language, emergency contact, wedding, salvation and baptism dates, how joined, leadership titles) and a photo
--     path. They follow member visibility and are saved by updateMemberProfileDetails (replace-all, like
--     updateMember) and setMemberPhoto, super admin or secretary, as the caller so the minors rules hold.
--   * member-photos: a private storage bucket. Objects live under <member id>/ and are read by whoever may read that
--     member (the members policies run inside the storage policy) and written by super admin or secretary.
--   * member_medical_notes: allergies and medical notes in their own table, so no members query can leak them.
--     Super admin, and the head of a children's ministry for the non-archived children of the department they head.
--   * member_pastoral_notes: append-only notes, pastor only (aal2). The PRD says nothing; owner to confirm.
--   * member_activity and listMemberActivity: the audit history of a member (action, actor name, time, changed
--     field names only, never values), super admin and secretary, for members they may read.

-- Rule values

create function private.member_profile_text_max_length()
returns integer
language sql
immutable
set search_path = ''
as $$
  select 200;
$$;

comment on function private.member_profile_text_max_length() is 'Longest short profile text accepted (preferred name, occupation, emergency contact, baptism place, a leadership title), in characters.';

create function private.member_leadership_titles_max_count()
returns integer
language sql
immutable
set search_path = ''
as $$
  select 10;
$$;

comment on function private.member_leadership_titles_max_count() is 'Most leadership titles one member may hold.';

create function private.member_note_max_length()
returns integer
language sql
immutable
set search_path = ''
as $$
  select 4000;
$$;

comment on function private.member_note_max_length() is 'Longest medical note, allergy list or pastoral note accepted, in characters.';

create function private.member_photo_bucket()
returns text
language sql
immutable
set search_path = ''
as $$
  select 'member-photos';
$$;

comment on function private.member_photo_bucket() is 'Storage bucket of member profile photos. Objects live under <member id>/.';

create function private.is_valid_leadership_titles(p_titles text[])
returns boolean
language sql
immutable
security definer
set search_path = ''
as $$
  select p_titles is null or (
    pg_catalog.cardinality(p_titles) <= private.member_leadership_titles_max_count()
    and not exists (
      select 1 from pg_catalog.unnest(p_titles) as title
      where title is null or pg_catalog.btrim(title) = ''
        or pg_catalog.char_length(title) > private.member_profile_text_max_length()
    )
  );
$$;

comment on function private.is_valid_leadership_titles(text[]) is 'True when the list is null, or holds at most member_leadership_titles_max_count non-blank titles of at most member_profile_text_max_length characters.';

-- Profile details on members

create type public.contact_method as enum ('phone', 'sms', 'email', 'whatsapp');

comment on type public.contact_method is 'How a member prefers to be contacted.';

create type public.member_how_joined as enum ('transfer', 'baptism', 'profession_of_faith', 'other');

comment on type public.member_how_joined is 'How a member joined the church.';

alter table public.members
  add column preferred_name text,
  add column photo_path text,
  add column second_phone text,
  add column preferred_contact_method public.contact_method,
  add column occupation text,
  add column employer text,
  add column nationality text,
  add column primary_language text,
  add column emergency_contact_name text,
  add column emergency_contact_relationship text,
  add column emergency_contact_phone text,
  add column married_on date,
  add column saved_on date,
  add column baptised_on date,
  add column baptism_place text,
  add column how_joined public.member_how_joined,
  add column leadership_titles text[],
  add constraint members_profile_text_length_check check (
    greatest(
      pg_catalog.char_length(preferred_name), pg_catalog.char_length(occupation), pg_catalog.char_length(employer),
      pg_catalog.char_length(nationality), pg_catalog.char_length(primary_language),
      pg_catalog.char_length(emergency_contact_name), pg_catalog.char_length(emergency_contact_relationship),
      pg_catalog.char_length(baptism_place)
    ) <= private.member_profile_text_max_length()
  ),
  add constraint members_leadership_titles_check check (private.is_valid_leadership_titles(leadership_titles)),
  add constraint members_photo_path_check check (
    photo_path is null or (private.is_safe_storage_path(photo_path) and starts_with(photo_path, id::text || '/'))
  );

comment on column public.members.preferred_name is 'The name the member likes to be called, for example "Nana Ama" (LBC-63).';
comment on column public.members.photo_path is 'Path of the profile photo in the private member-photos bucket, under <member id>/. Set with setMemberPhoto (LBC-63).';
comment on column public.members.second_phone is 'Another phone number, stored as +233 and 9 digits like phone (LBC-63).';
comment on column public.members.preferred_contact_method is 'How the member prefers to be contacted: phone, sms, email or whatsapp (LBC-63).';
comment on column public.members.occupation is 'The member''s occupation (LBC-63).';
comment on column public.members.employer is 'The member''s employer (LBC-63).';
comment on column public.members.nationality is 'The member''s nationality (LBC-63).';
comment on column public.members.primary_language is 'The language the member speaks best (LBC-63).';
comment on column public.members.emergency_contact_name is 'Who to call in an emergency (LBC-63).';
comment on column public.members.emergency_contact_relationship is 'How the emergency contact is related to the member, for example "Sister" (LBC-63).';
comment on column public.members.emergency_contact_phone is 'Phone of the emergency contact, stored as +233 and 9 digits (LBC-63).';
comment on column public.members.married_on is 'Wedding day, for the anniversary (LBC-63).';
comment on column public.members.saved_on is 'Salvation date (LBC-63).';
comment on column public.members.baptised_on is 'Baptism date (LBC-63).';
comment on column public.members.baptism_place is 'Where the member was baptised (LBC-63).';
comment on column public.members.how_joined is 'How the member joined: transfer, baptism, profession_of_faith or other. how_heard is how a visitor heard about the church (LBC-63).';
comment on column public.members.leadership_titles is 'Leadership titles, for example "Deacon" or "Choir Leader": at most 10, each at most 200 characters (LBC-63).';

grant select (
  preferred_name, photo_path, second_phone, preferred_contact_method, occupation, employer, nationality,
  primary_language, emergency_contact_name, emergency_contact_relationship, emergency_contact_phone, married_on,
  saved_on, baptised_on, baptism_place, how_joined, leadership_titles
), update (
  preferred_name, photo_path, second_phone, preferred_contact_method, occupation, employer, nationality,
  primary_language, emergency_contact_name, emergency_contact_relationship, emergency_contact_phone, married_on,
  saved_on, baptised_on, baptism_place, how_joined, leadership_titles
) on public.members to authenticated;

-- Profile photos

-- 2 MiB; svg is left out because it can carry script.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (private.member_photo_bucket(), private.member_photo_bucket(), false, 2097152, array['image/png', 'image/jpeg', 'image/webp']);

-- The members policies run inside these subqueries as the caller, so a photo is exactly as visible as its member.
create policy member_photos_select_member_readers on storage.objects for select to authenticated
  using (
    bucket_id = private.member_photo_bucket()
    and exists (select 1 from public.members where members.id::text = (storage.foldername(objects.name))[1])
  );

create policy member_photos_insert_office on storage.objects for insert to authenticated
  with check (
    bucket_id = private.member_photo_bucket()
    and (select private.can_manage_members())
    and exists (select 1 from public.members where members.id::text = (storage.foldername(objects.name))[1])
  );

create policy member_photos_update_office on storage.objects for update to authenticated
  using (
    bucket_id = private.member_photo_bucket()
    and (select private.can_manage_members())
    and exists (select 1 from public.members where members.id::text = (storage.foldername(objects.name))[1])
  )
  with check (
    bucket_id = private.member_photo_bucket()
    and (select private.can_manage_members())
    and exists (select 1 from public.members where members.id::text = (storage.foldername(objects.name))[1])
  );

create policy member_photos_delete_office on storage.objects for delete to authenticated
  using (
    bucket_id = private.member_photo_bucket()
    and (select private.can_manage_members())
    and exists (select 1 from public.members where members.id::text = (storage.foldername(objects.name))[1])
  );

-- Medical notes

create function private.can_access_member_medical_notes(p_member_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_role('super_admin') or exists (
    select 1 from public.members
    where members.id = p_member_id
      and members.archived_at is null
      and private.is_minor(members.date_of_birth, members.adult_confirmed)
      and private.heads_department_of_member(members.id, true)
  );
$$;

comment on function private.can_access_member_medical_notes(uuid) is 'True for a super admin (aal2), or for the head of a children''s ministry department when the member is a non-archived child of a department they head. Nobody else reads or writes medical notes.';

create table public.member_medical_notes (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id),
  allergies text,
  medical_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint member_medical_notes_member_id_key unique (member_id),
  constraint member_medical_notes_length_check check (
    greatest(pg_catalog.char_length(allergies), pg_catalog.char_length(medical_notes))
      <= private.member_note_max_length()
  )
);

comment on table public.member_medical_notes is 'Allergies and medical notes of a member, at most one row each (LBC-63). Sensitive: only a super admin and the head of a children''s ministry department (for the non-archived children of that department) read or write them. Save with saveMemberMedicalNotes.';
comment on column public.member_medical_notes.member_id is 'The member the notes describe.';
comment on column public.member_medical_notes.allergies is 'Known allergies, at most 4000 characters.';
comment on column public.member_medical_notes.medical_notes is 'Medical conditions or care instructions, at most 4000 characters.';
comment on constraint member_medical_notes_member_id_fkey on public.member_medical_notes is
  e'@graphql({"foreign_name": "member", "local_name": "medicalNotes"})';

create trigger member_medical_notes_updated_at
  before update on public.member_medical_notes
  for each row execute function private.set_updated_at();

create trigger audit_member_medical_notes
  after insert or update or delete on public.member_medical_notes
  for each row execute function audit.record_change();

alter table public.member_medical_notes enable always trigger audit_member_medical_notes;
alter table public.member_medical_notes enable row level security;

create policy member_medical_notes_select_carers on public.member_medical_notes for select to authenticated
  using (private.can_access_member_medical_notes(member_id));

create policy member_medical_notes_insert_carers on public.member_medical_notes for insert to authenticated
  with check (private.can_access_member_medical_notes(member_id));

create policy member_medical_notes_update_carers on public.member_medical_notes for update to authenticated
  using (private.can_access_member_medical_notes(member_id))
  with check (private.can_access_member_medical_notes(member_id));

revoke all on table public.member_medical_notes from public, anon, authenticated;
grant select, insert (member_id, allergies, medical_notes), update (allergies, medical_notes)
  on public.member_medical_notes to authenticated;

-- Pastoral notes

create table public.member_pastoral_notes (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id),
  author_id uuid not null default auth.uid() references public.staff (id),
  body text not null,
  created_at timestamptz not null default now(),
  constraint member_pastoral_notes_body_check check (
    pg_catalog.btrim(body) <> '' and pg_catalog.char_length(body) <= private.member_note_max_length()
  )
);

comment on table public.member_pastoral_notes is 'Pastoral care notes about a member (LBC-63). Append-only: never updated or deleted, so it has no updated_at. Read and written by the pastor (aal2) only. Add with addMemberPastoralNote.';
comment on column public.member_pastoral_notes.member_id is 'The member the note is about.';
comment on column public.member_pastoral_notes.author_id is 'The pastor who wrote the note; always the signed-in user.';
comment on column public.member_pastoral_notes.body is 'The note, at most 4000 characters.';
comment on column public.member_pastoral_notes.created_at is 'When the note was written.';
comment on constraint member_pastoral_notes_member_id_fkey on public.member_pastoral_notes is
  e'@graphql({"foreign_name": "member", "local_name": "pastoralNotesCollection"})';
comment on constraint member_pastoral_notes_author_id_fkey on public.member_pastoral_notes is
  e'@graphql({"foreign_name": "author", "local_name": "authoredPastoralNotesCollection"})';

create index member_pastoral_notes_member_id_created_at_idx on public.member_pastoral_notes (member_id, created_at desc);
create index member_pastoral_notes_author_id_idx on public.member_pastoral_notes (author_id);

create trigger audit_member_pastoral_notes
  after insert or update or delete on public.member_pastoral_notes
  for each row execute function audit.record_change();

alter table public.member_pastoral_notes enable always trigger audit_member_pastoral_notes;
alter table public.member_pastoral_notes enable row level security;

create policy member_pastoral_notes_select_pastor on public.member_pastoral_notes for select to authenticated
  using ((select private.has_role('pastor')));

create policy member_pastoral_notes_insert_pastor on public.member_pastoral_notes for insert to authenticated
  with check ((select private.has_role('pastor')) and author_id = (select auth.uid()));

revoke all on table public.member_pastoral_notes from public, anon, authenticated;
grant select, insert (member_id, body) on public.member_pastoral_notes to authenticated;

-- Activity: the audit history of a member

create function private.can_read_member_activity()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_any_role(array['super_admin', 'secretary']::public.app_role[]);
$$;

comment on function private.can_read_member_activity() is 'True for an active super admin (aal2) or secretary, who may read the change history of the members they can read.';

-- SECURITY DEFINER because app roles cannot read audit.log. It returns field names, never values, and only for the
-- activity roles; the member_activity view calls it per member the caller can already read.
create function private.member_audit_entries(p_member_id uuid)
returns table (id bigint, action text, actor_name text, occurred_at timestamptz, changed_fields text[])
language sql
stable
security definer
set search_path = ''
as $$
  select log.id, log.action, staff.full_name, log.occurred_at, log.changed_fields
  from audit.log
  left join public.staff on staff.id = log.actor_id
  where log.table_name = 'members'
    and log.record_id = p_member_id
    and private.can_read_member_activity();
$$;

comment on function private.member_audit_entries(uuid) is 'Audit rows of one member without old or new values, for super admin and secretary only (empty for others). Read through public.member_activity, never directly.';

create view public.member_activity
with (security_invoker = true)
as
select entry.id, members.id as member_id, entry.action, entry.actor_name, entry.occurred_at, entry.changed_fields
from public.members
cross join lateral private.member_audit_entries(members.id) as entry;

comment on view public.member_activity is e'@graphql({"primary_key_columns": ["id"], "description": "Change history of the members the signed-in user may read (LBC-63): what happened, who did it and which fields changed, never the values. Super admin and secretary only; empty for every other role. Read it through listMemberActivity."})';
comment on column public.member_activity.id is 'The audit entry id; higher is later.';
comment on column public.member_activity.member_id is 'The member that changed.';
comment on column public.member_activity.action is 'INSERT, UPDATE or DELETE.';
comment on column public.member_activity.actor_name is 'Full name of the staff member who made the change. Null for a system change.';
comment on column public.member_activity.occurred_at is 'When the change happened.';
comment on column public.member_activity.changed_fields is 'Names of the changed columns (snake_case) for an UPDATE; null otherwise.';

revoke all on table public.member_activity from public, anon, authenticated;
grant select on table public.member_activity to authenticated;

-- Grants on the helpers

revoke execute on function
  private.member_profile_text_max_length(),
  private.member_leadership_titles_max_count(),
  private.member_note_max_length(),
  private.member_photo_bucket(),
  private.is_valid_leadership_titles(text[]),
  private.can_access_member_medical_notes(uuid),
  private.can_read_member_activity(),
  private.member_audit_entries(uuid)
from public, anon, authenticated;

-- Constraints, policies, the view and the SQL-standard bodies below run as the caller.
grant execute on function
  private.member_profile_text_max_length(),
  private.member_leadership_titles_max_count(),
  private.member_note_max_length(),
  private.member_photo_bucket(),
  private.is_valid_leadership_titles(text[]),
  private.can_access_member_medical_notes(uuid),
  private.member_audit_entries(uuid)
to authenticated;

-- API. Enum values arrive as text: pg_graphql drops a function with an enum parameter.

create function public.update_member_profile_details(
  p_member_id uuid,
  p_preferred_name text default null,
  p_second_phone text default null,
  p_preferred_contact_method text default null,
  p_occupation text default null,
  p_employer text default null,
  p_nationality text default null,
  p_primary_language text default null,
  p_emergency_contact_name text default null,
  p_emergency_contact_relationship text default null,
  p_emergency_contact_phone text default null,
  p_married_on date default null,
  p_saved_on date default null,
  p_baptised_on date default null,
  p_baptism_place text default null,
  p_how_joined text default null,
  p_leadership_titles text[] default null
)
returns public.members
language sql
volatile
security invoker
begin atomic
  select private.raise_unless(private.can_manage_members(), 'AUTH_FORBIDDEN',
    'Only a super admin or secretary can save member details');
  select private.raise_unless(
    coalesce(pg_catalog.btrim(p_second_phone), '') = '' or private.normalise_phone(p_second_phone) is not null,
    'VALIDATION_FAILED', 'second_phone must be a Ghana number such as 024 123 4567');
  select private.raise_unless(
    coalesce(pg_catalog.btrim(p_emergency_contact_phone), '') = '' or private.normalise_phone(p_emergency_contact_phone) is not null,
    'VALIDATION_FAILED', 'emergency_contact_phone must be a Ghana number such as 024 123 4567');
  select private.raise_unless(
    coalesce(pg_catalog.btrim(p_preferred_contact_method), '') = ''
      or pg_catalog.btrim(p_preferred_contact_method) = any (pg_catalog.enum_range(null::public.contact_method)::text[]),
    'VALIDATION_FAILED', 'preferred_contact_method must be phone, sms, email or whatsapp');
  select private.raise_unless(
    coalesce(pg_catalog.btrim(p_how_joined), '') = ''
      or pg_catalog.btrim(p_how_joined) = any (pg_catalog.enum_range(null::public.member_how_joined)::text[]),
    'VALIDATION_FAILED', 'how_joined must be transfer, baptism, profession_of_faith or other');
  select private.raise_unless(
    coalesce(greatest(
      pg_catalog.char_length(pg_catalog.btrim(p_preferred_name)), pg_catalog.char_length(pg_catalog.btrim(p_occupation)),
      pg_catalog.char_length(pg_catalog.btrim(p_employer)), pg_catalog.char_length(pg_catalog.btrim(p_nationality)),
      pg_catalog.char_length(pg_catalog.btrim(p_primary_language)),
      pg_catalog.char_length(pg_catalog.btrim(p_emergency_contact_name)),
      pg_catalog.char_length(pg_catalog.btrim(p_emergency_contact_relationship)),
      pg_catalog.char_length(pg_catalog.btrim(p_baptism_place))
    ), 0) <= private.member_profile_text_max_length(),
    'VALIDATION_FAILED', format('text fields must be at most %s characters', private.member_profile_text_max_length()));
  select private.raise_unless(private.is_valid_leadership_titles(p_leadership_titles), 'VALIDATION_FAILED',
    format('leadership_titles must be at most %s non-blank titles of at most %s characters',
      private.member_leadership_titles_max_count(), private.member_profile_text_max_length()));
  select private.raise_unless(
    coalesce(greatest(p_married_on, p_saved_on, p_baptised_on) <= private.church_today(), true),
    'VALIDATION_FAILED', 'married_on, saved_on and baptised_on cannot be in the future');
  select private.raise_unless(
    exists (select 1 from public.members where members.id = p_member_id and members.archived_at is null),
    'NOT_FOUND', 'No active member with that id');
  update public.members
  set preferred_name = nullif(pg_catalog.btrim(p_preferred_name), ''),
    second_phone = private.normalise_phone(p_second_phone),
    preferred_contact_method = nullif(pg_catalog.btrim(p_preferred_contact_method), '')::public.contact_method,
    occupation = nullif(pg_catalog.btrim(p_occupation), ''),
    employer = nullif(pg_catalog.btrim(p_employer), ''),
    nationality = nullif(pg_catalog.btrim(p_nationality), ''),
    primary_language = nullif(pg_catalog.btrim(p_primary_language), ''),
    emergency_contact_name = nullif(pg_catalog.btrim(p_emergency_contact_name), ''),
    emergency_contact_relationship = nullif(pg_catalog.btrim(p_emergency_contact_relationship), ''),
    emergency_contact_phone = private.normalise_phone(p_emergency_contact_phone),
    married_on = p_married_on,
    saved_on = p_saved_on,
    baptised_on = p_baptised_on,
    baptism_place = nullif(pg_catalog.btrim(p_baptism_place), ''),
    how_joined = nullif(pg_catalog.btrim(p_how_joined), '')::public.member_how_joined,
    leadership_titles = nullif(array(select pg_catalog.btrim(title) from unnest(p_leadership_titles) as title), '{}')
  where members.id = p_member_id
  returning members;
end;

comment on function public.update_member_profile_details(uuid, text, text, text, text, text, text, text, text, text, text, date, date, date, text, text, text[]) is 'Saves the extended profile details of an active member and returns the row (LBC-63). Send every field: an omitted one is cleared. Super admin or secretary, on records they may edit. Phones are stored as +233 and 9 digits; pPreferredContactMethod is phone, sms, email or whatsapp; pHowJoined is transfer, baptism, profession_of_faith or other; dates cannot be in the future; texts at most 200 characters; at most 10 leadership titles. Errors: AUTH_FORBIDDEN, VALIDATION_FAILED, NOT_FOUND.';

create function public.set_member_photo(p_member_id uuid, p_photo_path text default null)
returns public.members
language sql
volatile
security invoker
begin atomic
  select private.raise_unless(private.can_manage_members(), 'AUTH_FORBIDDEN',
    'Only a super admin or secretary can change a member photo');
  select private.raise_unless(
    p_photo_path is null
      or (private.is_safe_storage_path(p_photo_path) and starts_with(p_photo_path, p_member_id::text || '/')),
    'VALIDATION_FAILED', 'photo_path must be a safe path under the member id');
  select private.raise_unless(
    exists (select 1 from public.members where members.id = p_member_id and members.archived_at is null),
    'NOT_FOUND', 'No active member with that id');
  update public.members
  set photo_path = p_photo_path
  where members.id = p_member_id
  returning members;
end;

comment on function public.set_member_photo(uuid, text) is 'Sets or clears (null) the profile photo path of an active member and returns the row (LBC-63). Upload the file to the member-photos bucket under <member id>/ first (png, jpeg or webp, at most 2 MiB). Super admin or secretary. Errors: AUTH_FORBIDDEN, VALIDATION_FAILED, NOT_FOUND.';

create function public.save_member_medical_notes(p_member_id uuid, p_allergies text default null, p_medical_notes text default null)
returns public.member_medical_notes
language sql
volatile
security invoker
begin atomic
  select private.raise_unless(private.can_access_member_medical_notes(p_member_id), 'AUTH_FORBIDDEN',
    'Only a super admin or the head of the child''s children''s ministry can save medical notes');
  select private.raise_unless(
    coalesce(greatest(pg_catalog.char_length(pg_catalog.btrim(p_allergies)),
      pg_catalog.char_length(pg_catalog.btrim(p_medical_notes))), 0) <= private.member_note_max_length(),
    'VALIDATION_FAILED', format('allergies and medical_notes must be at most %s characters', private.member_note_max_length()));
  select private.raise_unless(exists (select 1 from public.members where members.id = p_member_id),
    'NOT_FOUND', 'No member with that id');
  insert into public.member_medical_notes (member_id, allergies, medical_notes)
  values (p_member_id, nullif(pg_catalog.btrim(p_allergies), ''), nullif(pg_catalog.btrim(p_medical_notes), ''))
  on conflict (member_id) do update
  set allergies = excluded.allergies, medical_notes = excluded.medical_notes
  returning member_medical_notes;
end;

comment on function public.save_member_medical_notes(uuid, text, text) is 'Creates or replaces the allergies and medical notes of a member and returns them (LBC-63). Send both fields: an omitted one is cleared. Super admin, or the head of a children''s ministry department for a non-archived child of that department. Errors: AUTH_FORBIDDEN, VALIDATION_FAILED, NOT_FOUND.';

create function public.add_member_pastoral_note(p_member_id uuid, p_body text)
returns public.member_pastoral_notes
language sql
volatile
security invoker
begin atomic
  select private.raise_unless(private.has_role('pastor'), 'AUTH_FORBIDDEN', 'Only a pastor can write pastoral notes');
  select private.raise_unless(
    coalesce(pg_catalog.btrim(p_body), '') <> ''
      and pg_catalog.char_length(pg_catalog.btrim(p_body)) <= private.member_note_max_length(),
    'VALIDATION_FAILED', format('body is required and at most %s characters', private.member_note_max_length()));
  select private.raise_unless(exists (select 1 from public.members where members.id = p_member_id),
    'NOT_FOUND', 'No member with that id');
  insert into public.member_pastoral_notes (member_id, body)
  values (p_member_id, pg_catalog.btrim(p_body))
  returning member_pastoral_notes;
end;

comment on function public.add_member_pastoral_note(uuid, text) is 'Adds a pastoral note about a member, written by the signed-in pastor, and returns it (LBC-63). Notes are never edited or deleted. Pastor (aal2) only. Errors: AUTH_FORBIDDEN, VALIDATION_FAILED, NOT_FOUND.';

create function public.list_member_activity(p_member_id uuid)
returns setof public.member_activity
language sql
stable
security invoker
begin atomic
  select member_activity from public.member_activity where member_activity.member_id = p_member_id;
end;

comment on function public.list_member_activity(uuid) is 'Change history of one member, newest first when ordered by id descending (LBC-63): action, actor name, time and changed field names, never values. Super admin and secretary, for members they may read; empty otherwise.';

revoke execute on function
  public.update_member_profile_details(uuid, text, text, text, text, text, text, text, text, text, text, date, date, date, text, text, text[]),
  public.set_member_photo(uuid, text),
  public.save_member_medical_notes(uuid, text, text),
  public.add_member_pastoral_note(uuid, text),
  public.list_member_activity(uuid)
from public, anon;

grant execute on function
  public.update_member_profile_details(uuid, text, text, text, text, text, text, text, text, text, text, date, date, date, text, text, text[]),
  public.set_member_photo(uuid, text),
  public.save_member_medical_notes(uuid, text, text),
  public.add_member_pastoral_note(uuid, text),
  public.list_member_activity(uuid)
to authenticated;
