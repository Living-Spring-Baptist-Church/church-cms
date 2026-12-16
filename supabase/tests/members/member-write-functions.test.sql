-- LBC-28 (MEM-01, MEM-05): createMember, updateMember, setMemberDepartments, archiveMember, restoreMember and
-- listMemberDuplicates. Every role is tried, allowed and denied; minors stay hidden from the secretary outside the
-- children's ministry; consent is required; phones are stored as +233 and 9 digits; the archive reason reaches the
-- audit log; only a super admin restores; the duplicate check returns only rows the caller may read.
begin;

select * from no_plan();

set local session_replication_role = replica;
delete from public.visitor_followups;
delete from public.member_departments;
delete from public.members;
delete from public.households;
update public.areas set leader_staff_id = null;
delete from public.areas;
delete from public.staff_roles;
delete from public.staff;
delete from public.departments;
set local session_replication_role = origin;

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

-- Returns the first names a query yields, sorted and comma separated, as the caller.
create function pg_temp.names_as(p_label text, p_query text)
returns text
language plpgsql
as $$
declare
  v_original name := current_user;
  v_db_role name := case p_label when 'anon' then 'anon' else 'authenticated' end;
  v_names text;
begin
  perform set_config('request.jwt.claims', json_build_object('aal', 'aal2', 'role', v_db_role, 'sub', (select staff_id from actors where label = p_label))::text, true);
  perform set_config('role', v_db_role::text, true);
  begin
    execute format('select coalesce(string_agg(first_name, %L order by first_name), %L) from (%s) as found', ',', '', p_query) into v_names;
  exception when others then
    v_names := case when sqlstate = 'P0001' then sqlerrm else sqlstate end;
  end;
  perform set_config('role', v_original::text, true);
  perform set_config('request.jwt.claims', '', true);
  return v_names;
end;
$$;

create function pg_temp.graphql_as(p_label text, p_query text)
returns jsonb
language plpgsql
as $$
declare
  v_original name := current_user;
  v_result jsonb;
begin
  perform set_config('request.jwt.claims', json_build_object('aal', 'aal2', 'role', 'authenticated', 'sub', (select staff_id from actors where label = p_label))::text, true);
  perform set_config('role', 'authenticated', true);
  v_result := graphql.resolve(p_query);
  perform set_config('role', v_original::text, true);
  perform set_config('request.jwt.claims', '', true);
  return v_result;
end;
$$;

insert into public.departments (id, name, is_childrens_ministry, archived_at)
values
  ('e1000000-0000-4000-8000-000000000001', 'Choir', false, null),
  ('e1000000-0000-4000-8000-000000000002', 'Youth', false, null),
  ('e1000000-0000-4000-8000-000000000003', 'Children''s Ministry', true, null),
  ('e1000000-0000-4000-8000-000000000004', 'Retired Band', false, '2025-01-01');

insert into actors (label)
values
  ('super_admin'), ('pastor'), ('secretary'), ('head_choir'), ('head_children'), ('area_leader'), ('usher'),
  ('treasurer'), ('content_editor'), ('anon');

insert into actor_roles (label, role, department_id)
values
  ('super_admin', 'super_admin', null),
  ('pastor', 'pastor', null),
  ('secretary', 'secretary', null),
  ('head_choir', 'department_head', 'e1000000-0000-4000-8000-000000000001'),
  ('head_children', 'department_head', 'e1000000-0000-4000-8000-000000000003'),
  ('area_leader', 'area_leader', null),
  ('usher', 'usher', null),
  ('treasurer', 'treasurer', null),
  ('content_editor', 'content_editor', null);

update actors
set staff_id = ('e2000000-0000-4000-8000-' || lpad(numbered.position::text, 12, '0'))::uuid
from (select label, row_number() over (order by label) as position from actors where label <> 'anon') as numbered
where actors.label = numbered.label;

insert into auth.users (id, aud, role, email)
select staff_id, 'authenticated', 'authenticated', label || '@test.invalid' from actors where label <> 'anon';
insert into public.staff (id, full_name, is_active)
select staff_id, label, true from actors where label <> 'anon';
insert into public.staff_roles (staff_id, role, department_id)
select actors.staff_id, actor_roles.role, actor_roles.department_id from actor_roles join actors using (label);

insert into public.areas (id, name, location, leader_staff_id)
values
  ('e4000000-0000-4000-8000-000000000001', 'North Test', 'North', (select staff_id from actors where label = 'area_leader')),
  ('e4000000-0000-4000-8000-000000000002', 'South Test', 'South', null);

-- AdultA (Choir, North), AdultB (no area), ChildK (children's ministry), YouthY (a minor in Youth only: hidden from the
-- secretary), ArchivedZ (an archived adult).
insert into public.members (id, first_name, last_name, phone, date_of_birth, status, area_id, consent_recorded_at, archived_at, archive_reason)
values
  ('e3000000-0000-4000-8000-00000000000a', 'AdultA', 'Mensah', '+233241234567', '1980-01-01', 'active', 'e4000000-0000-4000-8000-000000000001', '2025-02-02 10:00:00+00', null, null),
  ('e3000000-0000-4000-8000-00000000000b', 'AdultB', 'Owusu', '+233201110000', '1985-05-05', 'active', null, null, null, null),
  ('e3000000-0000-4000-8000-00000000000c', 'ChildK', 'Mensah', null, current_date - interval '8 years', 'active', null, null, null, null),
  ('e3000000-0000-4000-8000-00000000000d', 'YouthY', 'Boateng', '+233559990000', current_date - interval '15 years', 'active', null, null, null, null),
  ('e3000000-0000-4000-8000-00000000000e', 'ArchivedZ', 'Darko', '+233208887777', '1970-03-03', 'transferred', null, null, '2025-06-01 09:00:00+00', 'Moved abroad');

insert into public.member_departments (member_id, department_id)
values
  ('e3000000-0000-4000-8000-00000000000a', 'e1000000-0000-4000-8000-000000000001'),
  ('e3000000-0000-4000-8000-00000000000c', 'e1000000-0000-4000-8000-000000000003'),
  ('e3000000-0000-4000-8000-00000000000d', 'e1000000-0000-4000-8000-000000000002');

-- Phone normalisation, the one rule

select is(private.normalise_phone('0241234567'), '+233241234567', 'should turn a local number into +233 and 9 digits');
select is(private.normalise_phone('024 123 4567'), '+233241234567', 'should ignore spaces in a local number');
select is(private.normalise_phone('+233 24 123 4567'), '+233241234567', 'should keep an international number');
select is(private.normalise_phone('+233 (0)24-123-4567'), '+233241234567', 'should drop a trunk 0, brackets and hyphens after +233');
select is(private.normalise_phone('00233241234567'), '+233241234567', 'should accept the 00 international prefix');
select is(private.normalise_phone('233241234567'), '+233241234567', 'should accept the country code without +');
select is(private.normalise_phone('024123456'), null, 'should refuse a local number one digit short');
select is(private.normalise_phone('02412345678'), null, 'should refuse a local number one digit long');
select is(private.normalise_phone('0041234567'), null, 'should refuse a national number starting with 0');
select is(private.normalise_phone('+44 20 7946 0000'), null, 'should refuse a number from another country');
select is(private.normalise_phone('call me'), null, 'should refuse text');
select is(private.normalise_phone('   '), null, 'should treat a blank phone as none');

-- createMember: who may call it

select is(pg_temp.try_as('super_admin', $$select public.create_member('NewSa', 'Test', 'active', true)$$), 'ok:1', 'should let the super admin create a member');
select is(pg_temp.try_as('secretary', $$select public.create_member('NewSec', 'Test', 'visitor', true, p_phone => '024 555 0001', p_date_of_birth => '1990-01-01')$$), 'ok:1', 'should let the secretary create an adult');
select is(pg_temp.try_as('secretary', $$select public.create_member('NewSecAal1', 'Test', 'active', true, p_date_of_birth => '1991-01-01')$$, 'aal1'), 'ok:1', 'should let the secretary create a member at aal1, as hers is not a two-factor role');
select is(pg_temp.try_as('super_admin', $$select public.create_member('NewSaAal1', 'Test', 'active', true)$$, 'aal1'), 'AUTH_FORBIDDEN', 'should refuse the super admin before the second factor');

select is(pg_temp.try_as(label, $$select public.create_member('Denied', 'Test', 'active', true, p_date_of_birth => '1990-01-01')$$), 'AUTH_FORBIDDEN', format('should refuse %s creating a member', label))
from (values ('pastor'), ('head_choir'), ('head_children'), ('area_leader'), ('usher'), ('treasurer'), ('content_editor')) as denied (label);
select is(pg_temp.try_as('anon', $$select public.create_member('Denied', 'Test', 'active', true)$$), '42501', 'should refuse anon creating a member');
select is((select count(*) from public.members where first_name = 'Denied'), 0::bigint, 'should leave no record from a refused create');

select is((select phone from public.members where first_name = 'NewSec'), '+233245550001', 'should store the phone as +233 and 9 digits');
select ok((select consent_recorded_at is not null from public.members where first_name = 'NewSec'), 'should record when consent was given');
select is((select status::text from public.members where first_name = 'NewSec'), 'visitor', 'should store the chosen status');

-- createMember: validation

select is(pg_temp.try_as('secretary', $$select public.create_member('NoConsent', 'Test', 'active', false, p_date_of_birth => '1990-01-01')$$), 'VALIDATION_FAILED', 'should refuse saving without consent');
select is(pg_temp.try_as('secretary', $$select public.create_member('NullConsent', 'Test', 'active', null, p_date_of_birth => '1990-01-01')$$), 'VALIDATION_FAILED', 'should refuse saving with no consent answer');
select is(pg_temp.try_as('secretary', $$select public.create_member('  ', 'Test', 'active', true, p_date_of_birth => '1990-01-01')$$), 'VALIDATION_FAILED', 'should refuse a blank first name');
select is(pg_temp.try_as('secretary', $$select public.create_member('BadStatus', 'Test', 'member', true, p_date_of_birth => '1990-01-01')$$), 'VALIDATION_FAILED', 'should refuse an unknown status');
select is(pg_temp.try_as('secretary', $$select public.create_member('BadPhone', 'Test', 'active', true, p_phone => '12345', p_date_of_birth => '1990-01-01')$$), 'VALIDATION_FAILED', 'should refuse a phone that is not a Ghana number');
select is(pg_temp.try_as('secretary', $$select public.create_member('BadEmail', 'Test', 'active', true, p_email => 'not-an-email', p_date_of_birth => '1990-01-01')$$), 'VALIDATION_FAILED', 'should refuse a malformed email');
select is(pg_temp.try_as('secretary', $$select public.create_member('Future', 'Test', 'active', true, p_date_of_birth => current_date + 1)$$), 'VALIDATION_FAILED', 'should refuse a date of birth in the future');
select is(pg_temp.try_as('pastor', $$select public.create_member('PastorNoConsent', 'Test', 'active', false)$$), 'AUTH_FORBIDDEN', 'should check the role before the input');
select is(pg_temp.try_as('secretary', $$select public.create_member('BlankPhone', 'Test', 'active', true, p_phone => ' ', p_email => ' ', p_date_of_birth => '1990-01-01')$$), 'ok:1', 'should accept a blank phone and email as none');
select is((select coalesce(phone, 'null') || ',' || coalesce(email, 'null') from public.members where first_name = 'BlankPhone'), 'null,null', 'should store a blank phone and email as null');

-- createMember: minors

select is(pg_temp.try_as('secretary', $$select public.create_member('KidBySec', 'Test', 'active', true, p_date_of_birth => (current_date - interval '10 years')::date)$$), 'AUTH_FORBIDDEN', 'should refuse the secretary creating a minor here (registerChild is her path)');
select is(pg_temp.try_as('secretary', $$select public.create_member('UnknownAge', 'Test', 'active', true)$$), 'AUTH_FORBIDDEN', 'should treat an unknown age as a minor for the secretary');
select is(pg_temp.try_as('secretary', $$select public.create_member('ConfirmedAdult', 'Test', 'active', true, p_adult_confirmed => true)$$), 'ok:1', 'should let the secretary create a confirmed adult with no date of birth');
select is(pg_temp.try_as('super_admin', $$select public.create_member('KidBySa', 'Test', 'active', true, p_date_of_birth => (current_date - interval '10 years')::date)$$), 'ok:1', 'should let the super admin create a minor');

-- createMember: office fields still go through their triggers

select is(pg_temp.try_as('secretary', $$select public.create_member('TakenNumber', 'Test', 'active', true, p_date_of_birth => '1990-01-01', p_membership_number => 'LS-1')$$), 'ok:1', 'should let the secretary set a membership number');
select is(pg_temp.try_as('secretary', $$select public.create_member('TakenAgain', 'Test', 'active', true, p_date_of_birth => '1990-01-01', p_membership_number => 'ls-1')$$), 'MEMBER_NUMBER_TAKEN', 'should refuse a membership number already in use');

-- updateMember

select is(pg_temp.try_as('secretary', $$select public.update_member('e3000000-0000-4000-8000-00000000000a', 'AdultA', 'Mensah-Ofori', 'inactive', true, p_phone => '+233 20 111 2222', p_date_of_birth => '1980-01-01', p_area_id => 'e4000000-0000-4000-8000-000000000001')$$), 'ok:1', 'should let the secretary edit an adult');
select is((select last_name || ',' || status::text || ',' || phone from public.members where first_name = 'AdultA'), 'Mensah-Ofori,inactive,+233201112222', 'should save the edited details with the phone normalised');
select is((select consent_recorded_at from public.members where first_name = 'AdultA'), '2025-02-02 10:00:00+00'::timestamptz, 'should keep the time consent was first given');
select ok((select consent_recorded_at is not null from public.members where first_name = 'AdultA'), 'should keep consent recorded');
select is(pg_temp.try_as('secretary', $$select public.update_member('e3000000-0000-4000-8000-00000000000b', 'AdultB', 'Owusu', 'active', true, p_date_of_birth => '1985-05-05')$$), 'ok:1', 'should let the secretary edit an adult who had no consent yet');
select ok((select consent_recorded_at is not null from public.members where first_name = 'AdultB'), 'should record consent on the first save that gives it');
select is(pg_temp.try_as('secretary', $$select public.update_member('e3000000-0000-4000-8000-00000000000b', 'AdultB', 'Owusu', 'active', false, p_date_of_birth => '1985-05-05')$$), 'VALIDATION_FAILED', 'should refuse an edit without consent');
select is(pg_temp.try_as('secretary', $$select public.update_member('e3000000-0000-4000-8000-00000000000a', 'AdultA', 'Mensah', 'active', true, p_phone => '0201', p_date_of_birth => '1980-01-01', p_area_id => 'e4000000-0000-4000-8000-000000000001')$$), 'VALIDATION_FAILED', 'should refuse an edit with a bad phone');

select is(pg_temp.try_as('secretary', $$select public.update_member('e3000000-0000-4000-8000-00000000000c', 'ChildK', 'Mensah', 'active', true, p_date_of_birth => (current_date - interval '8 years')::date, p_gender => 'male')$$), 'ok:1', 'should let the secretary edit a child of the children''s ministry');
select is(pg_temp.try_as('secretary', $$select public.update_member('e3000000-0000-4000-8000-00000000000c', 'ChildK', 'Mensah', 'active', true, p_date_of_birth => '1990-01-01')$$), 'AUTH_FORBIDDEN', 'should refuse the secretary turning a child into an adult');
select is(pg_temp.try_as('secretary', $$select public.update_member('e3000000-0000-4000-8000-00000000000d', 'YouthY', 'Boateng', 'active', true, p_date_of_birth => (current_date - interval '15 years')::date)$$), 'NOT_FOUND', 'should refuse the secretary editing a minor outside the children''s ministry, as if it did not exist');
select is(pg_temp.try_as('super_admin', $$select public.update_member('e3000000-0000-4000-8000-00000000000d', 'YouthY', 'Boateng', 'active', true, p_date_of_birth => (current_date - interval '15 years')::date, p_phone => '0559990000')$$), 'ok:1', 'should let the super admin edit any child');
select is(pg_temp.try_as('secretary', $$select public.update_member('e3000000-0000-4000-8000-00000000000e', 'ArchivedZ', 'Darko', 'active', true, p_date_of_birth => '1970-03-03')$$), 'NOT_FOUND', 'should refuse editing an archived member');
select is(pg_temp.try_as('secretary', $$select public.update_member('e3000000-0000-4000-8000-0000000000ff', 'Nobody', 'Test', 'active', true)$$), 'NOT_FOUND', 'should refuse editing a member that does not exist');

select is(pg_temp.try_as(label, $$select public.update_member('e3000000-0000-4000-8000-00000000000a', 'Hacked', 'Test', 'active', true, p_date_of_birth => '1980-01-01')$$), 'AUTH_FORBIDDEN', format('should refuse %s editing a member', label))
from (values ('pastor'), ('head_choir'), ('head_children'), ('area_leader'), ('usher'), ('treasurer'), ('content_editor')) as denied (label);
select is(pg_temp.try_as('anon', $$select public.update_member('e3000000-0000-4000-8000-00000000000a', 'Hacked', 'Test', 'active', true)$$), '42501', 'should refuse anon editing a member');
select is((select count(*) from public.members where first_name = 'Hacked'), 0::bigint, 'should leave the record untouched after refused edits');

-- setMemberDepartments

select is(pg_temp.try_as('secretary', $$select public.set_member_departments('e3000000-0000-4000-8000-00000000000a', array['e1000000-0000-4000-8000-000000000002', 'e1000000-0000-4000-8000-000000000002']::uuid[])$$), 'ok:1', 'should let the secretary set the departments of an adult');
select is((select string_agg(departments.name, ',' order by departments.name) from public.member_departments join public.departments on departments.id = department_id where member_id = 'e3000000-0000-4000-8000-00000000000a'), 'Youth', 'should replace the departments with exactly the given ones, once each');
select is(pg_temp.try_as('secretary', $$select public.set_member_departments('e3000000-0000-4000-8000-00000000000a', '{}')$$), 'ok:1', 'should accept an empty list');
select is((select count(*) from public.member_departments where member_id = 'e3000000-0000-4000-8000-00000000000a'), 0::bigint, 'should remove every link for an empty list');
select is(pg_temp.try_as('secretary', $$select public.set_member_departments('e3000000-0000-4000-8000-00000000000a', null)$$), 'VALIDATION_FAILED', 'should refuse a missing list');
select is(pg_temp.try_as('secretary', $$select public.set_member_departments('e3000000-0000-4000-8000-00000000000a', array['e1000000-0000-4000-8000-000000000004']::uuid[])$$), 'VALIDATION_FAILED', 'should refuse an archived department');
select is(pg_temp.try_as('secretary', $$select public.set_member_departments('e3000000-0000-4000-8000-00000000000a', array['e1000000-0000-4000-8000-0000000000ff']::uuid[])$$), 'VALIDATION_FAILED', 'should refuse an unknown department');
select is(pg_temp.try_as('secretary', $$select public.set_member_departments('e3000000-0000-4000-8000-00000000000c', array['e1000000-0000-4000-8000-000000000001']::uuid[])$$), 'AUTH_FORBIDDEN', 'should refuse the secretary removing a child from the children''s ministry');
select is(pg_temp.try_as('secretary', $$select public.set_member_departments('e3000000-0000-4000-8000-00000000000c', array['e1000000-0000-4000-8000-000000000003', 'e1000000-0000-4000-8000-000000000001']::uuid[])$$), 'ok:1', 'should let the secretary add a department to a child while keeping the ministry');
select is(pg_temp.try_as('secretary', $$select public.set_member_departments('e3000000-0000-4000-8000-00000000000d', array['e1000000-0000-4000-8000-000000000001']::uuid[])$$), 'NOT_FOUND', 'should refuse the secretary touching a minor she cannot see');
select is(pg_temp.try_as('super_admin', $$select public.set_member_departments('e3000000-0000-4000-8000-00000000000c', array['e1000000-0000-4000-8000-000000000001']::uuid[])$$), 'ok:1', 'should let the super admin remove a child from the children''s ministry');
select is(pg_temp.try_as('super_admin', $$select public.set_member_departments('e3000000-0000-4000-8000-00000000000c', array['e1000000-0000-4000-8000-000000000003']::uuid[])$$), 'ok:1', 'should let the super admin put the child back in the children''s ministry');
select is(pg_temp.try_as(label, $$select public.set_member_departments('e3000000-0000-4000-8000-00000000000b', array['e1000000-0000-4000-8000-000000000001']::uuid[])$$), 'AUTH_FORBIDDEN', format('should refuse %s setting departments', label))
from (values ('pastor'), ('head_choir'), ('head_children'), ('area_leader'), ('usher'), ('treasurer'), ('content_editor')) as denied (label);
select is(pg_temp.try_as('anon', $$select public.set_member_departments('e3000000-0000-4000-8000-00000000000b', '{}')$$), '42501', 'should refuse anon setting departments');

-- archiveMember

select is(pg_temp.try_as('secretary', $$select public.archive_member('e3000000-0000-4000-8000-00000000000b', null)$$), 'VALIDATION_FAILED', 'should refuse archiving without a reason');
select is(pg_temp.try_as('secretary', $$select public.archive_member('e3000000-0000-4000-8000-00000000000b', '   ')$$), 'VALIDATION_FAILED', 'should refuse a blank reason');
select is(pg_temp.try_as('secretary', format('select public.archive_member(%L, %L)', 'e3000000-0000-4000-8000-00000000000b', repeat('x', private.member_archive_reason_max_length() + 1))), 'VALIDATION_FAILED', 'should refuse a reason that is too long');
select is(pg_temp.try_as(label, $$select public.archive_member('e3000000-0000-4000-8000-00000000000b', 'Left')$$), 'AUTH_FORBIDDEN', format('should refuse %s archiving a member', label))
from (values ('pastor'), ('head_choir'), ('head_children'), ('area_leader'), ('usher'), ('treasurer'), ('content_editor')) as denied (label);
select is(pg_temp.try_as('anon', $$select public.archive_member('e3000000-0000-4000-8000-00000000000b', 'Left')$$), '42501', 'should refuse anon archiving a member');
select is(pg_temp.try_as('secretary', $$select public.archive_member('e3000000-0000-4000-8000-00000000000d', 'Left')$$), 'NOT_FOUND', 'should refuse the secretary archiving a minor she cannot see');
select is((select archived_at from public.members where first_name = 'AdultB'), null, 'should leave the record active after refused archives');

select is(pg_temp.try_as('secretary', $$select public.archive_member('e3000000-0000-4000-8000-00000000000b', '  Moved to Kumasi  ')$$), 'ok:1', 'should let the secretary archive an adult with a reason');
select is((select archive_reason from public.members where first_name = 'AdultB' and archived_at is not null), 'Moved to Kumasi', 'should store the trimmed reason with the archive time');
select is(
  (select new_data ->> 'archive_reason' from audit.log where record_id = 'e3000000-0000-4000-8000-00000000000b' and action = 'UPDATE' and new_data ->> 'archived_at' is not null and old_data ->> 'archived_at' is null),
  'Moved to Kumasi',
  'should show the archive reason in the audit log');
select is(
  (select actor_id from audit.log where record_id = 'e3000000-0000-4000-8000-00000000000b' and action = 'UPDATE' and new_data ->> 'archive_reason' is not null),
  (select staff_id from actors where label = 'secretary'),
  'should record the secretary as the actor of the archive');
select is(pg_temp.try_as('secretary', $$select public.archive_member('e3000000-0000-4000-8000-00000000000b', 'Again')$$), 'VALIDATION_FAILED', 'should refuse archiving an archived member again');
select is(pg_temp.try_as('secretary', $$update public.members set archive_reason = 'Rewritten' where first_name = 'AdultB'$$), 'VALIDATION_FAILED', 'should refuse changing the reason on its own');
select is(pg_temp.try_as('secretary', $$select public.archive_member('e3000000-0000-4000-8000-00000000000c', 'Moved away')$$), 'ok:1', 'should let the secretary archive a child of the children''s ministry');

-- The table path keeps the same rules

select is(pg_temp.try_as('secretary', $$update public.members set archived_at = now() where first_name = 'NewSec'$$), 'VALIDATION_FAILED', 'should refuse a direct archive without a reason');
select is(pg_temp.try_as('secretary', $$update public.members set archived_at = now(), archive_reason = 'Duplicate record' where first_name = 'NewSec'$$), 'ok:1', 'should accept a direct archive with a reason');
select is(pg_temp.try_as('secretary', $$update public.members set archived_at = null where first_name = 'NewSec'$$), 'AUTH_FORBIDDEN', 'should refuse the secretary restoring through the table');
select is(pg_temp.try_as('head_children', $$update public.members set archived_at = now(), archive_reason = 'x' where first_name = 'KidBySa'$$), 'ok:0', 'should let a ministry head archive no one they cannot see');

-- restoreMember

select is(pg_temp.try_as(label, $$select public.restore_member('e3000000-0000-4000-8000-00000000000b')$$), 'AUTH_FORBIDDEN', format('should refuse %s restoring a member', label))
from (values ('secretary'), ('pastor'), ('head_choir'), ('head_children'), ('area_leader'), ('usher'), ('treasurer'), ('content_editor')) as denied (label);
select is(pg_temp.try_as('anon', $$select public.restore_member('e3000000-0000-4000-8000-00000000000b')$$), '42501', 'should refuse anon restoring a member');
select is(pg_temp.try_as('super_admin', $$select public.restore_member('e3000000-0000-4000-8000-00000000000b')$$, 'aal1'), 'AUTH_FORBIDDEN', 'should refuse the super admin restoring before the second factor');
select is(pg_temp.try_as('super_admin', $$select public.restore_member('e3000000-0000-4000-8000-00000000000a')$$), 'NOT_FOUND', 'should refuse restoring a member who is not archived');
select is(pg_temp.try_as('super_admin', $$select public.restore_member('e3000000-0000-4000-8000-00000000000b')$$), 'ok:1', 'should let the super admin restore an archived member');
select is((select coalesce(archived_at::text, 'null') || ',' || coalesce(archive_reason, 'null') from public.members where first_name = 'AdultB'), 'null,null', 'should clear the archive time and reason on restore');
select is(
  (select old_data ->> 'archive_reason' from audit.log where record_id = 'e3000000-0000-4000-8000-00000000000b' and action = 'UPDATE' and new_data ->> 'archived_at' is null and old_data ->> 'archived_at' is not null),
  'Moved to Kumasi',
  'should keep the old reason in the audit row of the restore');
select is(pg_temp.try_as('super_admin', $$update public.members set archived_at = null where first_name = 'NewSec'$$), 'ok:1', 'should let the super admin restore through the table');

-- listMemberDuplicates

select is(pg_temp.names_as('secretary', $$select * from public.list_member_duplicates(p_phone => '020 111 2222')$$), 'AdultA', 'should find a member with the same phone typed in local form');
select is(pg_temp.names_as('secretary', $$select * from public.list_member_duplicates(p_first_name => ' adulta ', p_last_name => 'MENSAH-OFORI', p_date_of_birth => '1980-01-01')$$), 'AdultA', 'should find a member with the same full name and date of birth, ignoring case and spaces');
select is(pg_temp.names_as('secretary', $$select * from public.list_member_duplicates(p_first_name => 'AdultA', p_last_name => 'Mensah-Ofori', p_date_of_birth => '1980-01-02')$$), '', 'should not match the same name with another date of birth');
select is(pg_temp.names_as('secretary', $$select * from public.list_member_duplicates(p_first_name => 'AdultA', p_last_name => 'Mensah-Ofori')$$), '', 'should not match on a name alone');
select is(pg_temp.names_as('secretary', $$select * from public.list_member_duplicates(p_phone => '+233201112222', p_exclude_member_id => 'e3000000-0000-4000-8000-00000000000a')$$), '', 'should leave out the record being edited');
select is(pg_temp.names_as('secretary', $$select * from public.list_member_duplicates(p_phone => '0208887777')$$), 'ArchivedZ', 'should include an archived adult the secretary may read');
select is(pg_temp.names_as('secretary', $$select * from public.list_member_duplicates(p_phone => '0559990000', p_first_name => 'YouthY', p_last_name => 'Boateng', p_date_of_birth => (current_date - interval '15 years')::date)$$), '', 'should not reveal a minor the secretary may not read');
select is(pg_temp.names_as('super_admin', $$select * from public.list_member_duplicates(p_phone => '0559990000')$$), 'YouthY', 'should show the super admin the minor');
select is(pg_temp.names_as('pastor', $$select * from public.list_member_duplicates(p_phone => '0208887777')$$), 'ArchivedZ', 'should show the pastor what the pastor may read');
select is(pg_temp.names_as('area_leader', $$select * from public.list_member_duplicates(p_phone => '0201112222')$$), 'AdultA', 'should show an area leader the adults of their area');
select is(pg_temp.names_as('area_leader', $$select * from public.list_member_duplicates(p_phone => '0208887777')$$), '', 'should hide records outside the area leader''s area');
select is(pg_temp.names_as('head_choir', $$select * from public.list_member_duplicates(p_phone => '0208887777')$$), '', 'should hide records from a department head who may not read them');
select is(pg_temp.names_as(label, $$select * from public.list_member_duplicates(p_phone => '0201112222')$$), '', format('should return nothing to %s', label))
from (values ('usher'), ('treasurer'), ('content_editor')) as denied (label);
select is(pg_temp.names_as('anon', $$select * from public.list_member_duplicates(p_phone => '0201112222')$$), '42501', 'should refuse anon');
select is(pg_temp.names_as('secretary', $$select * from public.list_member_duplicates(p_phone => 'not a phone')$$), '', 'should match nothing for a phone that is not a Ghana number');

-- GraphQL contract

select is(
  pg_temp.graphql_as('secretary', $$mutation { createMember(pFirstName: "GqlNew", pLastName: "Test", pStatus: "active", pConsentGiven: true, pPhone: "0244 000 111", pDateOfBirth: "1992-02-02") { firstName phone status consentRecordedAt } }$$) #>> '{data,createMember,phone}',
  '+233244000111',
  'should create a member through GraphQL and return the normalised phone');
select is(
  pg_temp.graphql_as('secretary', format($$mutation { setMemberDepartments(pMemberId: "%s", pDepartmentIds: ["e1000000-0000-4000-8000-000000000001"]) { firstName } }$$, (select id from public.members where first_name = 'GqlNew'))) #>> '{data,setMemberDepartments,firstName}',
  'GqlNew',
  'should set departments through GraphQL and return the member');
select is(
  (select string_agg(departments.name, ',') from public.member_departments join public.departments on departments.id = department_id where member_id = (select id from public.members where first_name = 'GqlNew')),
  'Choir',
  'should have linked the department given through GraphQL');
select is(
  pg_temp.graphql_as('secretary', format($$mutation { archiveMember(pMemberId: "%s", pReason: "Test archive") { archiveReason } }$$, (select id from public.members where first_name = 'GqlNew'))) #>> '{data,archiveMember,archiveReason}',
  'Test archive',
  'should archive through GraphQL and return the reason');
select is(
  pg_temp.graphql_as('secretary', format($$mutation { restoreMember(pMemberId: "%s") { id } }$$, (select id from public.members where first_name = 'GqlNew'))) #>> '{errors,0,message}',
  'AUTH_FORBIDDEN',
  'should return the catalogued code when the secretary restores through GraphQL');
select is(
  pg_temp.graphql_as('secretary', $${ listMemberDuplicates(pPhone: "020 111 2222") { edges { node { firstName } } } }$$) #>> '{data,listMemberDuplicates,edges,0,node,firstName}',
  'AdultA',
  'should run the duplicate check as a GraphQL query');
select is(
  pg_temp.graphql_as('secretary', format($$mutation { updateMember(pMemberId: "%s", pFirstName: "GqlEdit", pLastName: "Test", pStatus: "visitor", pConsentGiven: true, pAdultConfirmed: true) { firstName status } }$$, 'e3000000-0000-4000-8000-00000000000a')) #>> '{data,updateMember,status}',
  'visitor',
  'should update a member through GraphQL');

select * from finish();

rollback;
