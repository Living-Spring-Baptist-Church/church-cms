-- LBC-63: extended member profile. updateMemberProfileDetails, setMemberPhoto and the member-photos bucket,
-- member_medical_notes, member_pastoral_notes and listMemberActivity. Every role is tried, allowed and denied, with
-- anon and aal1 where they matter. Fixtures are added inside the transaction; nothing is deleted.
begin;

select * from no_plan();

create temp table actors (label text primary key, staff_id uuid);
create temp table actor_roles (label text not null, role public.app_role not null, department_id uuid);

-- Returns 'ok:<rows>', the catalogued code of a P0001 error, or the SQLSTATE.
create function pg_temp.try_as(p_label text, p_statement text, p_aal text default 'aal2')
returns text
language plpgsql
as $$
declare
  v_original name := current_user;
  v_db_role name := case p_label when 'anon' then 'anon' else 'authenticated' end;
  v_rows bigint;
  v_result text;
begin
  perform set_config('request.jwt.claims', json_build_object('aal', p_aal, 'role', v_db_role, 'sub', (select staff_id from actors where label = p_label))::text, true);
  perform set_config('role', v_db_role::text, true);
  begin
    execute p_statement;
    get diagnostics v_rows = row_count;
    v_result := 'ok:' || v_rows;
  exception when others then
    v_result := case when sqlstate = 'P0001' then sqlerrm else sqlstate end;
  end;
  perform set_config('role', v_original::text, true);
  perform set_config('request.jwt.claims', '', true);
  return v_result;
end;
$$;

-- Returns the single value a query yields as text, as the caller.
create function pg_temp.value_as(p_label text, p_query text, p_aal text default 'aal2')
returns text
language plpgsql
as $$
declare
  v_original name := current_user;
  v_db_role name := case p_label when 'anon' then 'anon' else 'authenticated' end;
  v_value text;
begin
  perform set_config('request.jwt.claims', json_build_object('aal', p_aal, 'role', v_db_role, 'sub', (select staff_id from actors where label = p_label))::text, true);
  perform set_config('role', v_db_role::text, true);
  begin
    execute p_query into v_value;
  exception when others then
    v_value := case when sqlstate = 'P0001' then sqlerrm else sqlstate end;
  end;
  perform set_config('role', v_original::text, true);
  perform set_config('request.jwt.claims', '', true);
  return v_value;
end;
$$;

insert into public.departments (id, name, is_childrens_ministry)
values
  ('f6300000-0000-4000-8000-0000000000d1', 'LBC-63 Choir', false),
  ('f6300000-0000-4000-8000-0000000000d2', 'LBC-63 Children', true);

insert into actors (label)
values
  ('super_admin'), ('pastor'), ('secretary'), ('head_choir'), ('head_children'), ('area_leader'), ('usher'),
  ('treasurer'), ('content_editor'), ('no_role'), ('anon');

insert into actor_roles (label, role, department_id)
values
  ('super_admin', 'super_admin', null),
  ('pastor', 'pastor', null),
  ('secretary', 'secretary', null),
  ('head_choir', 'department_head', 'f6300000-0000-4000-8000-0000000000d1'),
  ('head_children', 'department_head', 'f6300000-0000-4000-8000-0000000000d2'),
  ('area_leader', 'area_leader', null),
  ('usher', 'usher', null),
  ('treasurer', 'treasurer', null),
  ('content_editor', 'content_editor', null);

update actors
set staff_id = ('f6300000-0000-4000-8000-' || lpad(numbered.position::text, 12, '0'))::uuid
from (select label, row_number() over (order by label) as position from actors where label <> 'anon') as numbered
where actors.label = numbered.label;

insert into auth.users (id, aud, role, email)
select staff_id, 'authenticated', 'authenticated', 'lbc63-' || label || '@test.invalid' from actors where label <> 'anon';
insert into public.staff (id, full_name, is_active)
select staff_id, 'LBC-63 ' || label, true from actors where label <> 'anon';
insert into public.staff_roles (staff_id, role, department_id)
select actors.staff_id, actor_roles.role, actor_roles.department_id from actor_roles join actors using (label);

-- Adult: an adult in the choir. Child: a child in the children's ministry. Youth: a minor in the choir only,
-- hidden from the secretary.
insert into public.members (id, first_name, last_name, date_of_birth, status)
values
  ('f6300000-0000-4000-8000-00000000000a', 'Adult', 'Mensah', '1985-01-01', 'active'),
  ('f6300000-0000-4000-8000-00000000000c', 'Child', 'Owusu', current_date - interval '8 years', 'active'),
  ('f6300000-0000-4000-8000-00000000000e', 'Youth', 'Asante', current_date - interval '15 years', 'active');

insert into public.member_departments (member_id, department_id)
values
  ('f6300000-0000-4000-8000-00000000000a', 'f6300000-0000-4000-8000-0000000000d1'),
  ('f6300000-0000-4000-8000-00000000000c', 'f6300000-0000-4000-8000-0000000000d2'),
  ('f6300000-0000-4000-8000-00000000000e', 'f6300000-0000-4000-8000-0000000000d1');

-- updateMemberProfileDetails

select is(pg_temp.try_as('secretary', $$select public.update_member_profile_details('f6300000-0000-4000-8000-00000000000a',
  p_preferred_name => ' Nana ', p_second_phone => '024 555 0102', p_preferred_contact_method => 'whatsapp',
  p_occupation => 'Teacher', p_employer => 'Ghana Education Service', p_nationality => 'Ghanaian', p_primary_language => 'Twi',
  p_emergency_contact_name => 'Esi Mensah', p_emergency_contact_relationship => 'Sister', p_emergency_contact_phone => '+233 20 555 0103',
  p_married_on => '2010-05-01', p_saved_on => '2000-01-01', p_baptised_on => '2001-01-01', p_baptism_place => 'Accra',
  p_how_joined => 'baptism', p_leadership_titles => array[' Deacon ', 'Choir Leader'])$$), 'ok:1',
  'should let the secretary save the profile details of an adult');

select is(
  (select row(preferred_name, second_phone, preferred_contact_method::text, emergency_contact_phone, how_joined::text, leadership_titles::text)::text
   from public.members where id = 'f6300000-0000-4000-8000-00000000000a'),
  row('Nana', '+233245550102', 'whatsapp', '+233205550103', 'baptism', '{Deacon,"Choir Leader"}')::text,
  'should trim texts, normalise both phones and cast the enums');

select is(pg_temp.try_as('super_admin', $$select public.update_member_profile_details('f6300000-0000-4000-8000-00000000000e', p_occupation => 'Student')$$), 'ok:1',
  'should let the super admin save the details of any minor');
select is(pg_temp.try_as('super_admin', $$select public.update_member_profile_details('f6300000-0000-4000-8000-00000000000a')$$, 'aal1'), 'AUTH_FORBIDDEN',
  'should refuse the super admin before the second factor');
select is(pg_temp.try_as(label, $$select public.update_member_profile_details('f6300000-0000-4000-8000-00000000000a')$$), 'AUTH_FORBIDDEN',
  format('should refuse %s saving profile details', label))
from (values ('pastor'), ('head_choir'), ('head_children'), ('area_leader'), ('usher'), ('treasurer'), ('content_editor'), ('no_role')) as denied (label);
select is(pg_temp.try_as('anon', $$select public.update_member_profile_details('f6300000-0000-4000-8000-00000000000a')$$), '42501',
  'should refuse anonymous callers');
select is(pg_temp.try_as('secretary', $$select public.update_member_profile_details('f6300000-0000-4000-8000-00000000000e', p_occupation => 'Student')$$), 'NOT_FOUND',
  'should hide a minor outside the children''s ministry from the secretary');

select is(pg_temp.try_as('secretary', format($$select public.update_member_profile_details('f6300000-0000-4000-8000-00000000000a', %s)$$, args)), 'VALIDATION_FAILED', reason)
from (values
  ($$p_second_phone => '+44 20 7946 0000'$$, 'should refuse a second phone that is not a Ghana number'),
  ($$p_emergency_contact_phone => '12345'$$, 'should refuse a bad emergency contact phone'),
  ($$p_preferred_contact_method => 'pigeon'$$, 'should refuse an unknown contact method'),
  ($$p_how_joined => 'walked_in'$$, 'should refuse an unknown way of joining'),
  ($$p_baptised_on => current_date + 400$$, 'should refuse a future baptism date'),
  ($$p_occupation => repeat('x', 201)$$, 'should refuse a text over 200 characters'),
  ($$p_leadership_titles => array['Deacon', ' ']$$, 'should refuse a blank leadership title'),
  ($$p_leadership_titles => array_fill('Elder'::text, array[11])$$, 'should refuse more than 10 leadership titles')
) as invalid (args, reason);

select is(pg_temp.try_as('secretary', $$select public.update_member_profile_details('f6300000-0000-4000-8000-00000000000a', p_occupation => 'Nurse')$$), 'ok:1',
  'should save again with only one field');
select is((select row(occupation, preferred_name, leadership_titles)::text from public.members where id = 'f6300000-0000-4000-8000-00000000000a'),
  row('Nurse', null::text, null::text[])::text, 'should clear every omitted field (replace-all)');

select is(pg_temp.value_as('head_choir', $$select occupation from public.members where id = 'f6300000-0000-4000-8000-00000000000a'$$), 'Nurse',
  'should show profile details to anyone who may read the member');

-- setMemberPhoto and the photo path rule

select is(pg_temp.try_as('secretary', $$select public.set_member_photo('f6300000-0000-4000-8000-00000000000a', 'f6300000-0000-4000-8000-00000000000a/face.webp')$$), 'ok:1',
  'should let the secretary set a photo under the member id');
select is(pg_temp.try_as('secretary', format($$select public.set_member_photo('f6300000-0000-4000-8000-00000000000a', %L)$$, bad_path)), 'VALIDATION_FAILED', reason)
from (values
  ('f6300000-0000-4000-8000-00000000000c/face.webp', 'should refuse a photo path under another member'),
  ('f6300000-0000-4000-8000-00000000000a/../x.png', 'should refuse a path with a double dot'),
  ('https://example.invalid/face.png', 'should refuse a URL')
) as invalid (bad_path, reason);
select is(pg_temp.try_as(label, $$select public.set_member_photo('f6300000-0000-4000-8000-00000000000a')$$), 'AUTH_FORBIDDEN',
  format('should refuse %s changing a photo', label))
from (values ('pastor'), ('head_choir'), ('usher'), ('treasurer')) as denied (label);
select is(pg_temp.try_as('secretary', $$select public.set_member_photo('f6300000-0000-4000-8000-00000000000e', 'f6300000-0000-4000-8000-00000000000e/a.png')$$), 'NOT_FOUND',
  'should hide a minor outside the children''s ministry from the secretary when setting a photo');
select is(pg_temp.try_as('super_admin', $$update public.members set photo_path = 'other/face.png' where id = 'f6300000-0000-4000-8000-00000000000a'$$), '23514',
  'should refuse a direct write of a photo path outside the member folder');
select is(pg_temp.try_as('secretary', $$select public.set_member_photo('f6300000-0000-4000-8000-00000000000a', null)$$), 'ok:1',
  'should let the secretary remove a photo');

-- The member-photos bucket

select is((select format('%s %s %s', public, file_size_limit, allowed_mime_types::text) from storage.buckets where id = 'member-photos'),
  'f 2097152 {image/png,image/jpeg,image/webp}', 'should keep member photos private, at most 2 MiB, png, jpeg or webp');

select is(pg_temp.try_as('secretary', $$insert into storage.objects (bucket_id, name) values ('member-photos', 'f6300000-0000-4000-8000-00000000000a/sec.png')$$), 'ok:1',
  'should let the secretary upload a photo of an adult');
select is(pg_temp.try_as('super_admin', $$insert into storage.objects (bucket_id, name) values ('member-photos', 'f6300000-0000-4000-8000-00000000000e/sa.png')$$), 'ok:1',
  'should let the super admin upload a photo of any minor');
select is(pg_temp.try_as('secretary', $$insert into storage.objects (bucket_id, name) values ('member-photos', 'f6300000-0000-4000-8000-00000000000e/sec.png')$$), '42501',
  'should refuse the secretary uploading a photo of a minor she cannot see');
select is(pg_temp.try_as('super_admin', $$insert into storage.objects (bucket_id, name) values ('member-photos', 'f6300000-0000-4000-8000-00000000000a/aal1.png')$$, 'aal1'), '42501',
  'should refuse a super admin upload before the second factor');
select is(pg_temp.try_as('super_admin', $$insert into storage.objects (bucket_id, name) values ('member-photos', 'not-a-member/x.png')$$), '42501',
  'should refuse an upload outside a member folder');
select is(pg_temp.try_as(label, format($$insert into storage.objects (bucket_id, name) values ('member-photos', 'f6300000-0000-4000-8000-00000000000a/%s.png')$$, label)), '42501',
  format('should refuse %s uploading a photo', label))
from (values ('pastor'), ('head_choir'), ('head_children'), ('area_leader'), ('usher'), ('treasurer'), ('content_editor'), ('no_role'), ('anon')) as denied (label);

select is(pg_temp.value_as(label, $$select count(*) from storage.objects where bucket_id = 'member-photos' and name like 'f6300000-%'$$), expected,
  format('should show %s only the photos of members they may read', label))
from (values ('super_admin', '2'), ('pastor', '2'), ('secretary', '1'), ('head_choir', '1'), ('area_leader', '0'),
  ('usher', '0'), ('treasurer', '0'), ('content_editor', '0'), ('no_role', '0'), ('anon', '0')) as expected_counts (label, expected);
select is(pg_temp.value_as('super_admin', $$select count(*) from storage.objects where bucket_id = 'member-photos' and name like 'f6300000-%'$$, 'aal1'), '0',
  'should show the super admin no photos before the second factor');

select is(pg_temp.try_as('pastor', $$update storage.objects set name = 'f6300000-0000-4000-8000-00000000000a/moved.png' where bucket_id = 'member-photos' and name like 'f6300000-%'$$), 'ok:0',
  'should refuse the pastor replacing a photo');
select is(pg_temp.try_as('secretary', $$update storage.objects set name = 'f6300000-0000-4000-8000-00000000000e/moved.png' where name = 'f6300000-0000-4000-8000-00000000000a/sec.png'$$), '42501',
  'should refuse the secretary moving a photo into a hidden member folder');
set local storage.allow_delete_query = 'true';
select is(pg_temp.try_as(label, $$delete from storage.objects where bucket_id = 'member-photos' and name like 'f6300000-%'$$), 'ok:0',
  format('should refuse %s deleting a photo', label))
from (values ('pastor'), ('head_choir'), ('usher'), ('anon')) as denied (label);
select is(pg_temp.try_as('secretary', $$delete from storage.objects where bucket_id = 'member-photos' and name like 'f6300000-%'$$), 'ok:1',
  'should let the secretary delete only the photos of members she may read');

-- member_medical_notes

select is(pg_temp.try_as('super_admin', $$select public.save_member_medical_notes('f6300000-0000-4000-8000-00000000000a', ' Penicillin ', 'Asthma')$$), 'ok:1',
  'should let the super admin save medical notes of an adult');
select is(pg_temp.try_as('head_children', $$select public.save_member_medical_notes('f6300000-0000-4000-8000-00000000000c', 'Peanuts', null)$$), 'ok:1',
  'should let the children''s ministry head save medical notes of a child in that ministry');
select is(pg_temp.try_as('head_children', $$select public.save_member_medical_notes('f6300000-0000-4000-8000-00000000000c', null, 'Carries an inhaler')$$), 'ok:1',
  'should replace the notes on a second save');
select is((select row(allergies, medical_notes)::text from public.member_medical_notes where member_id = 'f6300000-0000-4000-8000-00000000000c'),
  row(null::text, 'Carries an inhaler')::text, 'should clear an omitted field (replace-all)');
select is((select allergies from public.member_medical_notes where member_id = 'f6300000-0000-4000-8000-00000000000a'), 'Penicillin',
  'should trim the notes');

select is(pg_temp.try_as(label, format($$select public.save_member_medical_notes(%L, 'x')$$, member_id)), 'AUTH_FORBIDDEN', reason)
from (values
  ('head_children', 'f6300000-0000-4000-8000-00000000000a', 'should refuse the children''s ministry head on an adult'),
  ('head_choir', 'f6300000-0000-4000-8000-00000000000e', 'should refuse another department head on a minor of their department'),
  ('secretary', 'f6300000-0000-4000-8000-00000000000c', 'should refuse the secretary on a child of the ministry'),
  ('secretary', 'f6300000-0000-4000-8000-00000000000a', 'should refuse the secretary on an adult'),
  ('pastor', 'f6300000-0000-4000-8000-00000000000c', 'should refuse the pastor'),
  ('area_leader', 'f6300000-0000-4000-8000-00000000000a', 'should refuse an area leader'),
  ('usher', 'f6300000-0000-4000-8000-00000000000a', 'should refuse an usher'),
  ('treasurer', 'f6300000-0000-4000-8000-00000000000a', 'should refuse the treasurer'),
  ('content_editor', 'f6300000-0000-4000-8000-00000000000a', 'should refuse the content editor'),
  ('no_role', 'f6300000-0000-4000-8000-00000000000a', 'should refuse staff with no role')
) as denied (label, member_id, reason);
select is(pg_temp.try_as('super_admin', $$select public.save_member_medical_notes('f6300000-0000-4000-8000-00000000000a', 'x')$$, 'aal1'), 'AUTH_FORBIDDEN',
  'should refuse the super admin before the second factor');
select is(pg_temp.try_as('anon', $$select public.save_member_medical_notes('f6300000-0000-4000-8000-00000000000a', 'x')$$), '42501',
  'should refuse anonymous callers saving medical notes');
select is(pg_temp.try_as('super_admin', $$select public.save_member_medical_notes('f6300000-0000-4000-8000-00000000000a', repeat('x', 4001))$$), 'VALIDATION_FAILED',
  'should refuse medical notes over 4000 characters');
select is(pg_temp.try_as('super_admin', $$select public.save_member_medical_notes('f6300000-0000-4000-8000-0000000000ff', 'x')$$), 'NOT_FOUND',
  'should report a missing member');

select is(pg_temp.value_as(label, $$select count(*) from public.member_medical_notes where member_id::text like 'f6300000-%'$$), expected,
  format('should show %s only the medical notes they may read', label))
from (values ('super_admin', '2'), ('head_children', '1'), ('secretary', '0'), ('pastor', '0'), ('head_choir', '0'),
  ('area_leader', '0'), ('usher', '0'), ('treasurer', '0'), ('content_editor', '0'), ('no_role', '0'), ('anon', '42501')) as expected_counts (label, expected);
select is(pg_temp.value_as('super_admin', $$select count(*) from public.member_medical_notes where member_id::text like 'f6300000-%'$$, 'aal1'), '0',
  'should show the super admin no medical notes before the second factor');
select is(pg_temp.try_as('secretary', $$insert into public.member_medical_notes (member_id, allergies) values ('f6300000-0000-4000-8000-00000000000e', 'x')$$), '42501',
  'should refuse the secretary inserting medical notes directly');
select is(pg_temp.try_as('secretary', $$update public.member_medical_notes set allergies = 'x'$$), 'ok:0',
  'should refuse the secretary updating medical notes directly');
select is(pg_temp.try_as('super_admin', $$delete from public.member_medical_notes$$), '42501',
  'should refuse deleting medical notes, even for the super admin');

update public.members set archived_at = now(), archive_reason = 'Moved' where id = 'f6300000-0000-4000-8000-00000000000c';
select is(pg_temp.try_as('head_children', $$select public.save_member_medical_notes('f6300000-0000-4000-8000-00000000000c', 'x')$$), 'AUTH_FORBIDDEN',
  'should refuse the children''s ministry head on an archived child');
select is(pg_temp.value_as('head_children', $$select count(*) from public.member_medical_notes where member_id::text like 'f6300000-%'$$), '0',
  'should hide the medical notes of an archived child from the children''s ministry head');
update public.members set archived_at = null, archive_reason = null where id = 'f6300000-0000-4000-8000-00000000000c';

-- member_pastoral_notes

select is(pg_temp.try_as('pastor', $$select public.add_member_pastoral_note('f6300000-0000-4000-8000-00000000000a', ' Visited at home ')$$), 'ok:1',
  'should let the pastor add a pastoral note');
select is((select row(body, author_id)::text from public.member_pastoral_notes where member_id = 'f6300000-0000-4000-8000-00000000000a'),
  row('Visited at home', (select staff_id from actors where label = 'pastor'))::text, 'should trim the note and record the pastor as author');
select is(pg_temp.try_as('pastor', $$select public.add_member_pastoral_note('f6300000-0000-4000-8000-00000000000a', 'x')$$, 'aal1'), 'AUTH_FORBIDDEN',
  'should refuse the pastor before the second factor');
select is(pg_temp.try_as(label, $$select public.add_member_pastoral_note('f6300000-0000-4000-8000-00000000000a', 'x')$$), 'AUTH_FORBIDDEN',
  format('should refuse %s adding a pastoral note', label))
from (values ('super_admin'), ('secretary'), ('head_choir'), ('head_children'), ('area_leader'), ('usher'), ('treasurer'), ('content_editor'), ('no_role')) as denied (label);
select is(pg_temp.try_as('anon', $$select public.add_member_pastoral_note('f6300000-0000-4000-8000-00000000000a', 'x')$$), '42501',
  'should refuse anonymous callers adding a pastoral note');
select is(pg_temp.try_as('pastor', $$select public.add_member_pastoral_note('f6300000-0000-4000-8000-00000000000a', '  ')$$), 'VALIDATION_FAILED',
  'should refuse a blank pastoral note');
select is(pg_temp.try_as('pastor', $$select public.add_member_pastoral_note('f6300000-0000-4000-8000-00000000000a', repeat('x', 4001))$$), 'VALIDATION_FAILED',
  'should refuse a pastoral note over 4000 characters');
select is(pg_temp.try_as('pastor', $$select public.add_member_pastoral_note('f6300000-0000-4000-8000-0000000000ff', 'x')$$), 'NOT_FOUND',
  'should report a missing member for a pastoral note');

select is(pg_temp.value_as(label, $$select count(*) from public.member_pastoral_notes where member_id::text like 'f6300000-%'$$), expected,
  format('should show pastoral notes to %s only when they are the pastor', label))
from (values ('pastor', '1'), ('super_admin', '0'), ('secretary', '0'), ('head_choir', '0'), ('head_children', '0'),
  ('area_leader', '0'), ('usher', '0'), ('treasurer', '0'), ('content_editor', '0'), ('no_role', '0'), ('anon', '42501')) as expected_counts (label, expected);
select is(pg_temp.value_as('pastor', $$select count(*) from public.member_pastoral_notes where member_id::text like 'f6300000-%'$$, 'aal1'), '0',
  'should show the pastor no pastoral notes before the second factor');
select is(pg_temp.try_as('pastor', $$update public.member_pastoral_notes set body = 'changed'$$), '42501',
  'should refuse editing a pastoral note');
select is(pg_temp.try_as('pastor', $$delete from public.member_pastoral_notes$$), '42501',
  'should refuse deleting a pastoral note');
select is(pg_temp.try_as('pastor', format($$insert into public.member_pastoral_notes (member_id, body, author_id) values ('f6300000-0000-4000-8000-00000000000a', 'x', %L)$$,
  (select staff_id from actors where label = 'secretary'))), '42501', 'should refuse a pastoral note written in someone else''s name');
select is(pg_temp.try_as('pastor', $$insert into public.member_pastoral_notes (member_id, body) values ('f6300000-0000-4000-8000-00000000000a', 'Direct')$$), 'ok:1',
  'should let the pastor add a note through the collection insert as the author');

-- listMemberActivity

select is(
  (select array_agg(attname::text order by attnum) from pg_attribute where attrelid = 'public.member_activity'::regclass and attnum > 0),
  array['id', 'member_id', 'action', 'actor_name', 'occurred_at', 'changed_fields'],
  'should expose no old or new values in member_activity');
select is(
  pg_temp.value_as('super_admin', $$select count(*) from public.list_member_activity('f6300000-0000-4000-8000-00000000000a')
    where action = 'UPDATE' and actor_name = 'LBC-63 secretary' and 'occupation' = any (changed_fields)$$),
  '2', 'should list the secretary''s profile updates with the actor name and changed field names');
select is(pg_temp.value_as('secretary', $$select count(*) > 0 from public.list_member_activity('f6300000-0000-4000-8000-00000000000a')$$), 'true',
  'should let the secretary read the activity of a member she may read');
select is(pg_temp.value_as('secretary', $$select count(*) > 0 from public.list_member_activity('f6300000-0000-4000-8000-00000000000a')$$, 'aal1'), 'true',
  'should let the secretary read activity at aal1, as her role needs no second factor');
select is(pg_temp.value_as('secretary', $$select count(*) from public.list_member_activity('f6300000-0000-4000-8000-00000000000e')$$), '0',
  'should hide the activity of a minor the secretary cannot read');
select is(pg_temp.value_as('super_admin', $$select count(*) > 0 from public.list_member_activity('f6300000-0000-4000-8000-00000000000e')$$), 'true',
  'should let the super admin read the activity of any member');
select is(pg_temp.value_as(label, $$select count(*) from public.list_member_activity('f6300000-0000-4000-8000-00000000000a')$$), '0',
  format('should give %s no activity', label))
from (values ('pastor'), ('head_choir'), ('head_children'), ('area_leader'), ('usher'), ('treasurer'), ('content_editor'), ('no_role')) as denied (label);
select is(pg_temp.value_as('super_admin', $$select count(*) from public.list_member_activity('f6300000-0000-4000-8000-00000000000a')$$, 'aal1'), '0',
  'should give the super admin no activity before the second factor');
select is(pg_temp.value_as('anon', $$select count(*) from public.list_member_activity('f6300000-0000-4000-8000-00000000000a')$$), '42501',
  'should refuse anonymous callers reading activity');
select is(pg_temp.value_as('secretary', $$select count(*) from public.member_activity where member_id = 'f6300000-0000-4000-8000-00000000000e'$$), '0',
  'should hide a hidden member''s activity from the secretary in the collection too');
select is(pg_temp.try_as('secretary', $$select private.member_audit_entries('f6300000-0000-4000-8000-00000000000e')$$), '42501',
  'should refuse calling the audit helper directly');

select * from finish();

rollback;
