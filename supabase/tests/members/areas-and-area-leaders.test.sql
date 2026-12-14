-- LBC-27 (MEM-06): areas, the membership number and the area leader role.
-- Proves who reads and writes areas (every staff role reads, super admin and secretary write, only the super admin
-- chooses a leader and only an active area leader qualifies, nobody deletes), that
-- an area leader reads only the non-archived adults of the active areas they lead and those members' department
-- links, and nothing else, that the role and the leader column are both needed, and that the membership number is
-- trimmed, keeps leading zeros, stays unique ignoring case, is refused with a catalogued code when malformed, and
-- together with the area may be set by super admin and secretary only (review round 1).

begin;

select plan(92);

set local session_replication_role = replica;
delete from public.visitor_followups;
delete from public.attendance_checkins;
delete from public.program_participants;
delete from public.member_departments;
delete from public.members;
delete from public.households;
delete from public.areas;
delete from public.staff_roles;
delete from public.staff;
delete from public.departments;
set local session_replication_role = origin;

create temp table actors (label text primary key, staff_id uuid, is_active boolean not null default true);
create temp table actor_roles (label text not null, role public.app_role not null, department_id uuid);

-- Runs one statement as a real database role with JWT claims. Returns the row count, or '<sqlstate> <message>'.
create function pg_temp.run_as(p_label text, p_statement text, p_aal text default 'aal2')
returns text
language plpgsql
as $$
declare
  v_original name := current_user;
  v_db_role text := case p_label when 'anon' then 'anon' else 'authenticated' end;
  v_result text;
  v_rows bigint;
begin
  perform set_config('request.jwt.claims', json_build_object('aal', p_aal, 'role', v_db_role, 'sub', (select staff_id from actors where label = p_label))::text, true);
  perform set_config('role', v_db_role, true);
  begin
    execute p_statement;
    get diagnostics v_rows = row_count;
    v_result := v_rows::text;
  exception when others then
    v_result := sqlstate || ' ' || sqlerrm;
  end;
  perform set_config('role', v_original::text, true);
  perform set_config('request.jwt.claims', '', true);
  return v_result;
end;
$$;

-- The first names (or another text column) the actor can read from a relation, sorted and comma separated.
create function pg_temp.seen_as(p_label text, p_query text, p_aal text default 'aal2')
returns text
language plpgsql
as $$
declare
  v_original name := current_user;
  v_db_role text := case p_label when 'anon' then 'anon' else 'authenticated' end;
  v_seen text;
begin
  perform set_config('request.jwt.claims', json_build_object('aal', p_aal, 'role', v_db_role, 'sub', (select staff_id from actors where label = p_label))::text, true);
  perform set_config('role', v_db_role, true);
  begin
    execute format('select coalesce(string_agg(seen::text, %L order by seen::text), %L) from (%s) as rows (seen)', ',', '', p_query) into v_seen;
  exception when others then
    v_seen := sqlstate;
  end;
  perform set_config('role', v_original::text, true);
  perform set_config('request.jwt.claims', '', true);
  return v_seen;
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

insert into public.departments (id, name, is_childrens_ministry)
values
  ('42000000-0000-4000-8000-000000000001', 'MENS', false),
  ('42000000-0000-4000-8000-000000000002', 'WMU', false),
  ('42000000-0000-4000-8000-000000000003', 'Children''s Ministry', true);

insert into actors (label, is_active)
values ('super_admin', true), ('pastor', true), ('treasurer', true), ('secretary', true), ('usher', true),
  ('content_editor', true), ('head_mens', true), ('leader_north', true), ('leader_archived_area', true),
  ('leader_without_role', true), ('area_leader_not_named', true), ('inactive_leader', false),
  ('leader_and_head_wmu', true), ('head_kids', true), ('leader_and_head_kids', true), ('no_role', true), ('anon', true);

insert into actor_roles (label, role, department_id)
values
  ('super_admin', 'super_admin', null), ('pastor', 'pastor', null), ('treasurer', 'treasurer', null),
  ('secretary', 'secretary', null), ('usher', 'usher', null), ('content_editor', 'content_editor', null),
  ('head_mens', 'department_head', '42000000-0000-4000-8000-000000000001'),
  ('leader_north', 'area_leader', null), ('leader_archived_area', 'area_leader', null),
  ('area_leader_not_named', 'area_leader', null), ('inactive_leader', 'area_leader', null),
  ('leader_and_head_wmu', 'area_leader', null),
  ('leader_and_head_wmu', 'department_head', '42000000-0000-4000-8000-000000000002'),
  ('head_kids', 'department_head', '42000000-0000-4000-8000-000000000003'),
  ('leader_and_head_kids', 'area_leader', null),
  ('leader_and_head_kids', 'department_head', '42000000-0000-4000-8000-000000000003');

update actors
set staff_id = ('52000000-0000-4000-8000-' || lpad(numbered.position::text, 12, '0'))::uuid
from (select label, row_number() over (order by label) as position from actors where label <> 'anon') as numbered
where actors.label = numbered.label;

insert into auth.users (id, aud, role, email)
select staff_id, 'authenticated', 'authenticated', label || '@test.invalid' from actors where label <> 'anon';
insert into public.staff (id, full_name, is_active) select staff_id, label, is_active from actors where label <> 'anon';
insert into public.staff_roles (staff_id, role, department_id)
select actors.staff_id, actor_roles.role, actor_roles.department_id from actor_roles join actors using (label);

create function pg_temp.staff_of(p_label text) returns uuid language sql as $$ select staff_id from actors where label = p_label; $$;

-- Areas: North (led by leader_north), South (led by the leader who also heads WMU), the archived Old area, and Kids
-- (led by the leader who also heads the children's ministry).
insert into public.areas (id, name, location, leader_staff_id, archived_at)
values
  ('72000000-0000-4000-8000-000000000001', 'North Test Area', 'Test Junction', pg_temp.staff_of('leader_north'), null),
  ('72000000-0000-4000-8000-000000000002', 'South Test Area', 'Test Market', pg_temp.staff_of('leader_and_head_wmu'), null),
  ('72000000-0000-4000-8000-000000000003', 'Old Test Area', 'Test Ruins', pg_temp.staff_of('leader_archived_area'), '2025-06-01'),
  ('72000000-0000-4000-8000-000000000006', 'Kids Test Area', 'Test Garden', pg_temp.staff_of('leader_and_head_kids'), null);

-- Two areas naming a leader who no longer qualifies, as if the role was revoked or the account deactivated after
-- the assignment. The leader trigger refuses such an assignment, so replica mode stands in for "earlier".
set local session_replication_role = replica;
insert into public.areas (id, name, location, leader_staff_id)
values
  ('72000000-0000-4000-8000-000000000004', 'Roleless Test Area', 'Test Field', pg_temp.staff_of('leader_without_role')),
  ('72000000-0000-4000-8000-000000000005', 'Inactive Test Area', 'Test Lane', pg_temp.staff_of('inactive_leader'));
set local session_replication_role = origin;

insert into public.members (id, first_name, last_name, date_of_birth, adult_confirmed, status, area_id, membership_number, archived_at)
values
  ('62000000-0000-4000-8000-000000000001', 'NorthAdult', 'Test', '1980-01-01', false, 'active', '72000000-0000-4000-8000-000000000001', '0014', null),
  ('62000000-0000-4000-8000-000000000002', 'NorthNoDob', 'Test', null, true, 'visitor', '72000000-0000-4000-8000-000000000001', null, null),
  ('62000000-0000-4000-8000-000000000003', 'NorthChild', 'Test', current_date - interval '10 years', false, 'active', '72000000-0000-4000-8000-000000000001', null, null),
  ('62000000-0000-4000-8000-000000000004', 'NorthUnknownAge', 'Test', null, false, 'active', '72000000-0000-4000-8000-000000000001', null, null),
  ('62000000-0000-4000-8000-000000000005', 'NorthArchived', 'Test', '1980-01-01', false, 'transferred', '72000000-0000-4000-8000-000000000001', null, '2025-06-01'),
  ('62000000-0000-4000-8000-000000000006', 'SouthAdult', 'Test', '1980-01-01', false, 'active', '72000000-0000-4000-8000-000000000002', null, null),
  ('62000000-0000-4000-8000-000000000007', 'OldAreaAdult', 'Test', '1980-01-01', false, 'active', '72000000-0000-4000-8000-000000000003', null, null),
  ('62000000-0000-4000-8000-000000000008', 'RolelessAreaAdult', 'Test', '1980-01-01', false, 'active', '72000000-0000-4000-8000-000000000004', null, null),
  ('62000000-0000-4000-8000-000000000009', 'InactiveAreaAdult', 'Test', '1980-01-01', false, 'active', '72000000-0000-4000-8000-000000000005', null, null),
  ('62000000-0000-4000-8000-000000000010', 'NoAreaAdult', 'Test', '1980-01-01', false, 'active', null, null, null),
  ('62000000-0000-4000-8000-000000000011', 'HiddenChild', 'Test', current_date - interval '10 years', false, 'active', null, 'KID-9', null),
  ('62000000-0000-4000-8000-000000000012', 'KidsAreaChild', 'Test', current_date - interval '9 years', false, 'active', '72000000-0000-4000-8000-000000000006', null, null);

-- NorthAdult sings in MENS and WMU; SouthAdult is in MENS; NoAreaAdult is in WMU; NorthChild in the children's ministry;
-- KidsAreaChild is in the children's ministry and MENS (the review round 1 leak: two links on a child).
insert into public.member_departments (member_id, department_id)
values
  ('62000000-0000-4000-8000-000000000012', '42000000-0000-4000-8000-000000000003'),
  ('62000000-0000-4000-8000-000000000012', '42000000-0000-4000-8000-000000000001'),
  ('62000000-0000-4000-8000-000000000001', '42000000-0000-4000-8000-000000000001'),
  ('62000000-0000-4000-8000-000000000001', '42000000-0000-4000-8000-000000000002'),
  ('62000000-0000-4000-8000-000000000006', '42000000-0000-4000-8000-000000000001'),
  ('62000000-0000-4000-8000-000000000010', '42000000-0000-4000-8000-000000000002'),
  ('62000000-0000-4000-8000-000000000003', '42000000-0000-4000-8000-000000000003');

-- Shape

select has_table('public', 'areas', 'should have the areas table');
select is((select relrowsecurity from pg_class where oid = 'public.areas'::regclass), true, 'should enable RLS on areas');
select is(
  (select count(*) from pg_trigger where tgrelid = 'public.areas'::regclass and tgname = 'audit_areas' and tgenabled = 'A'),
  1::bigint, 'should audit areas with an always enabled trigger');
select is(
  (select count(*) from pg_attribute where attrelid = 'public.areas'::regclass and attnum > 0 and not attisdropped and col_description(attrelid, attnum) is null),
  0::bigint, 'should comment every column of areas');
select isnt(col_description('public.members'::regclass, (select attnum from pg_attribute where attrelid = 'public.members'::regclass and attname = 'membership_number')), null, 'should comment members.membership_number');
select isnt(col_description('public.members'::regclass, (select attnum from pg_attribute where attrelid = 'public.members'::regclass and attname = 'area_id')), null, 'should comment members.area_id');
select is(
  (select count(*) from pg_constraint where conrelid in ('public.areas'::regclass, 'public.members'::regclass) and contype = 'f'
     and conname in ('areas_leader_staff_id_fkey', 'members_area_id_fkey')
     and obj_description(oid, 'pg_constraint') ~ '^@graphql[(][{]"foreign_name": ".+", "local_name": ".+"[}][)]$'),
  2::bigint, 'should name both ends of the two new foreign keys for GraphQL');
select has_index('public', 'members', 'members_area_id_idx', 'should index members.area_id');
select has_index('public', 'areas', 'areas_leader_staff_id_idx', 'should index areas.leader_staff_id');
select is(has_function_privilege('authenticated', 'private.led_area_ids()', 'execute'), true, 'should let policies call led_area_ids as authenticated');
select is(has_function_privilege('anon', 'private.led_area_ids()', 'execute'), false, 'should keep led_area_ids closed to anon');
select is(
  (select count(*) from pg_trigger where tgrelid = 'public.members'::regclass and tgname in ('members_guard_office_fields', 'members_normalise_membership_number'))
    + (select count(*) from pg_trigger where tgrelid = 'public.areas'::regclass and tgname = 'areas_guard_leader'),
  3::bigint, 'should guard the office-only member columns, normalise the membership number and guard the area leader');
select is(has_function_privilege('authenticated', 'private.membership_number_max_length()', 'execute'), false, 'should keep the membership number length closed to app roles');
select is(private.membership_number_max_length(), 20, 'should accept membership numbers of at most 20 characters');
select is(private.mfa_required_roles() @> array['area_leader']::public.app_role[], false, 'should not make area_leader a two-factor role');

-- Areas: who reads

select is(pg_temp.seen_as('super_admin', 'select name from public.areas'), 'Inactive Test Area,Kids Test Area,North Test Area,Old Test Area,Roleless Test Area,South Test Area', 'should show the super admin every area, archived included');
select is(pg_temp.seen_as('pastor', 'select count(*) from public.areas'), '6', 'should show the pastor every area');
select is(pg_temp.seen_as('secretary', 'select count(*) from public.areas'), '6', 'should show the secretary every area');
select is(pg_temp.seen_as('leader_north', 'select count(*) from public.areas'), '6', 'should show an area leader the list of areas, like departments');
select is(pg_temp.seen_as('usher', 'select count(*) from public.areas'), '6', 'should show the usher the list of areas, like departments');
select is(pg_temp.seen_as('no_role', 'select count(*) from public.areas'), '0', 'should show staff with no role no areas');
select is(pg_temp.seen_as('inactive_leader', 'select count(*) from public.areas'), '0', 'should show an inactive staff member no areas');
select is(pg_temp.seen_as('anon', 'select count(*) from public.areas'), '42501', 'should refuse anon reading areas');

-- Areas: who writes

select is(pg_temp.run_as('super_admin', $$insert into public.areas (name, location) values ('Area By Admin', 'Here')$$), '1', 'should let the super admin create an area');
select is(pg_temp.run_as('secretary', $$insert into public.areas (name, location) values ('Area By Secretary', 'There')$$), '1', 'should let the secretary create an area without a leader');
select is(pg_temp.run_as('secretary', format($$insert into public.areas (name, location, leader_staff_id) values ('Area Led By Secretary', 'There', %L)$$, pg_temp.staff_of('leader_north'))), 'P0001 AUTH_FORBIDDEN', 'should refuse the secretary choosing a leader when creating an area');
select is(pg_temp.run_as('secretary', format($$update public.areas set leader_staff_id = %L where name = 'Area By Secretary'$$, pg_temp.staff_of('leader_north'))), 'P0001 AUTH_FORBIDDEN', 'should refuse the secretary setting a leader');
select is(pg_temp.run_as('secretary', $$update public.areas set leader_staff_id = null where name = 'North Test Area'$$), 'P0001 AUTH_FORBIDDEN', 'should refuse the secretary removing a leader');
select is(pg_temp.run_as('secretary', $$update public.areas set name = 'North Test Area Renamed', location = 'Moved' where name = 'North Test Area'$$), '1', 'should let the secretary rename an area that has a leader, leaving the leader alone');
select is(pg_temp.run_as('secretary', $$update public.areas set name = 'North Test Area' where name = 'North Test Area Renamed'$$), '1', 'should let the secretary rename it back');
select is(pg_temp.run_as('super_admin', format($$update public.areas set leader_staff_id = %L where name = 'Area By Secretary'$$, pg_temp.staff_of('leader_north'))), '1', 'should let the super admin set an area leader');
select is(pg_temp.run_as('super_admin', $$update public.areas set leader_staff_id = null where name = 'Area By Secretary'$$), '1', 'should let the super admin remove an area leader');
select is(pg_temp.run_as('super_admin', format($$update public.areas set leader_staff_id = %L where name = 'Area By Secretary'$$, pg_temp.staff_of('head_mens'))), 'P0001 VALIDATION_FAILED', 'should refuse a leader who does not hold the area_leader role');
select is(pg_temp.run_as('super_admin', format($$update public.areas set leader_staff_id = %L where name = 'Area By Secretary'$$, pg_temp.staff_of('inactive_leader'))), 'P0001 VALIDATION_FAILED', 'should refuse a deactivated area leader');
select is(pg_temp.run_as('super_admin', format($$insert into public.areas (name, location, leader_staff_id) values ('Area Led By Admin', 'Here', %L)$$, pg_temp.staff_of('leader_north'))), '1', 'should let the super admin create an area with a leader');
select is(pg_temp.run_as('secretary', $$update public.areas set location = 'Moved' where name = 'North Test Area'$$), '1', 'should let the secretary edit an area');
select is(pg_temp.run_as('secretary', $$update public.areas set archived_at = now() where name = 'Area By Admin'$$), '1', 'should let the secretary archive an area');
select is(pg_temp.run_as('pastor', $$insert into public.areas (name, location) values ('Area By Pastor', 'Nowhere')$$), '42501 new row violates row-level security policy for table "areas"', 'should refuse the pastor creating an area');
select is(pg_temp.run_as('pastor', $$update public.areas set location = 'Pastor moved'$$), '0', 'should update nothing for the pastor');
select is(pg_temp.run_as('leader_north', $$update public.areas set location = 'Leader moved'$$), '0', 'should update nothing for an area leader, not even their own area');
select is(pg_temp.run_as('leader_north', $$insert into public.areas (name, location) values ('Area By Leader', 'Nowhere')$$), '42501 new row violates row-level security policy for table "areas"', 'should refuse an area leader creating an area');
select is(pg_temp.run_as('head_mens', $$update public.areas set location = 'Head moved'$$), '0', 'should update nothing for a department head');
select is(pg_temp.run_as('super_admin', $$delete from public.areas where name = 'Area By Admin'$$), '42501 permission denied for table areas', 'should refuse deleting an area even for the super admin');
select is(pg_temp.run_as('secretary', $$insert into public.areas (name, location) values ('  ', 'Here')$$), '23514 new row for relation "areas" violates check constraint "areas_name_check"', 'should refuse a blank area name');
select is(pg_temp.run_as('secretary', $$insert into public.areas (name, location) values ('north TEST area', 'Again')$$), '23505 duplicate key value violates unique constraint "areas_name_key"', 'should refuse a second area with the same name in another case');

-- Area leaders read only the active adults of the active areas they lead

select is(pg_temp.seen_as('leader_north', 'select first_name from public.members'), 'NorthAdult,NorthNoDob', 'should show the North leader its adults only: no child, no unknown age, no archived, no other area');
select is(pg_temp.seen_as('leader_north', 'select first_name from public.members', 'aal1'), 'NorthAdult,NorthNoDob', 'should not need two-factor for an area leader');
select is(pg_temp.seen_as('leader_archived_area', 'select first_name from public.members'), '', 'should show nothing to the leader of an archived area');
select is(pg_temp.seen_as('leader_without_role', 'select first_name from public.members'), '', 'should show nothing to a staff member named leader without the area_leader role');
select is(pg_temp.seen_as('area_leader_not_named', 'select first_name from public.members'), '', 'should show nothing to an area leader who leads no area');
select is(pg_temp.seen_as('inactive_leader', 'select first_name from public.members'), '', 'should show nothing to an inactive area leader');
select is(pg_temp.seen_as('leader_and_head_wmu', 'select first_name from public.members'), 'NoAreaAdult,NorthAdult,SouthAdult', 'should add the WMU members of a leader who also heads WMU, and only the South adults as area leader');
select is(pg_temp.seen_as('leader_north', 'select department_id from public.member_departments'), '42000000-0000-4000-8000-000000000001,42000000-0000-4000-8000-000000000002', 'should show the North leader both auxiliaries of their adult member and no other link');
select is(pg_temp.seen_as('leader_and_head_wmu', $$select member_id || ':' || department_id from public.member_departments$$),
  '62000000-0000-4000-8000-000000000001:42000000-0000-4000-8000-000000000002,62000000-0000-4000-8000-000000000006:42000000-0000-4000-8000-000000000001,62000000-0000-4000-8000-000000000010:42000000-0000-4000-8000-000000000002',
  'should show a leader who heads WMU all links of their area members but only the WMU links of other members');
select is(pg_temp.seen_as('leader_and_head_kids', 'select first_name from public.members'), 'KidsAreaChild,NorthChild', 'should show a leader who heads the children''s ministry the ministry children only through the ministry');
select is(pg_temp.seen_as('leader_and_head_kids', $$select member_id || ':' || department_id from public.member_departments$$),
  '62000000-0000-4000-8000-000000000003:42000000-0000-4000-8000-000000000003,62000000-0000-4000-8000-000000000012:42000000-0000-4000-8000-000000000003',
  'should show a leader who heads the children''s ministry only the ministry links of a child in their area, never the child''s other department');
select is(pg_temp.run_as('leader_north', $$insert into public.member_departments (member_id, department_id) values ('62000000-0000-4000-8000-000000000002', '42000000-0000-4000-8000-000000000001')$$), '42501 new row violates row-level security policy for table "member_departments"', 'should refuse an area leader adding a department link');
select is(pg_temp.run_as('leader_north', $$delete from public.member_departments$$), '0', 'should let an area leader remove no department link');
select is((select count(*) from public.member_departments where member_id = '62000000-0000-4000-8000-000000000001'), 2::bigint, 'should leave the links of the area member in place');
select is(pg_temp.graphql_as('leader_north', $$query { listMembers(orderBy: [{ firstName: AscNullsLast }]) { edges { node { firstName membershipNumber area { name } memberDepartmentsCollection(orderBy: [{ departmentId: AscNullsLast }]) { edges { node { department { name } } } } } } } }$$) #> '{data,listMembers,edges}',
  '[{"node": {"area": {"name": "North Test Area"}, "firstName": "NorthAdult", "membershipNumber": "0014", "memberDepartmentsCollection": {"edges": [{"node": {"department": {"name": "MENS"}}}, {"node": {"department": {"name": "WMU"}}}]}}}, {"node": {"area": {"name": "North Test Area"}, "firstName": "NorthNoDob", "membershipNumber": null, "memberDepartmentsCollection": {"edges": []}}}]'::jsonb,
  'should give the area leader, through GraphQL, their adults with area, membership number and auxiliaries');
select is(pg_temp.seen_as('leader_north', 'select count(*) from public.households'), '0', 'should show an area leader no households');
select is(pg_temp.seen_as('leader_north', 'select count(*) from public.visitor_followups'), '0', 'should show an area leader no follow-ups');
select is(pg_temp.seen_as('leader_north', 'select count(*) from public.member_names'), '0', 'should show an area leader nothing in member_names');
select is(pg_temp.seen_as('leader_north', 'select count(*) from public.attendance_checkins'), '0', 'should show an area leader no check-ins');
select is(pg_temp.seen_as('leader_north', 'select count(*) from audit.log'), '42501', 'should refuse an area leader the audit log');
select is(pg_temp.run_as('leader_north', $$update public.members set phone = '0200000000'$$), '0', 'should let an area leader change no member');
select is(pg_temp.run_as('leader_north', $$insert into public.members (first_name, last_name, date_of_birth) values ('New', 'ByLeader', '1980-01-01')$$), '42501 new row violates row-level security policy for table "members"', 'should refuse an area leader creating a member');
select is(pg_temp.seen_as('head_mens', 'select first_name from public.members'), 'NorthAdult,SouthAdult', 'should leave department heads on their department, whatever the area');

-- Area and membership number: office only

select is(pg_temp.run_as('head_kids', $$update public.members set phone = '0200000001' where first_name = 'NorthChild'$$), '1', 'should still let the children''s ministry head edit their child');
select is(pg_temp.run_as('head_kids', $$update public.members set membership_number = '0777' where first_name = 'NorthChild'$$), 'P0001 AUTH_FORBIDDEN', 'should refuse the children''s ministry head setting a child''s membership number');
select is(pg_temp.run_as('head_kids', $$update public.members set area_id = '72000000-0000-4000-8000-000000000002' where first_name = 'NorthChild'$$), 'P0001 AUTH_FORBIDDEN', 'should refuse the children''s ministry head moving a child to another area');
select is(pg_temp.run_as('head_kids', $$update public.members set area_id = null where first_name = 'NorthChild'$$), 'P0001 AUTH_FORBIDDEN', 'should refuse the children''s ministry head clearing a child''s area');
select is(pg_temp.run_as('head_mens', $$update public.members set membership_number = '0778' where first_name = 'NorthAdult'$$), '0', 'should let a department head set no membership number');
select is(pg_temp.run_as('leader_north', $$update public.members set area_id = null where first_name = 'NorthAdult'$$), '0', 'should let an area leader move nobody out of the area');
select is(pg_temp.run_as('super_admin', $$update public.members set membership_number = '0779', area_id = '72000000-0000-4000-8000-000000000002' where first_name = 'NorthChild'$$), '1', 'should let the super admin set a child''s membership number and area');
select is(pg_temp.run_as('secretary', $$update public.members set membership_number = '0780', area_id = '72000000-0000-4000-8000-000000000001' where first_name = 'NorthChild'$$), '1', 'should let the secretary set the membership number and area of a children''s ministry child');

-- Membership number

select is(pg_temp.run_as('secretary', $$update public.members set membership_number = '  0099  ', area_id = '72000000-0000-4000-8000-000000000002' where first_name = 'NoAreaAdult'$$), '1', 'should let the secretary set the membership number and area');
select is((select membership_number || '|' || area_id from public.members where first_name = 'NoAreaAdult'), '0099|72000000-0000-4000-8000-000000000002', 'should trim the membership number and keep its leading zeros');
select is(pg_temp.run_as('secretary', $$update public.members set membership_number = '   ' where first_name = 'NoAreaAdult'$$), '1', 'should accept a blank membership number');
select is((select membership_number from public.members where first_name = 'NoAreaAdult'), null, 'should store a blank membership number as null');
select is(pg_temp.run_as('secretary', $$update public.members set membership_number = '0014' where first_name = 'SouthAdult'$$), 'P0001 MEMBER_NUMBER_TAKEN', 'should refuse a membership number another member has');
select is(pg_temp.run_as('secretary', $$update public.members set membership_number = 'kid-9' where first_name = 'SouthAdult'$$), 'P0001 MEMBER_NUMBER_TAKEN', 'should refuse a number held by a record the secretary cannot see, ignoring case');
select is(pg_temp.run_as('secretary', $$update public.members set membership_number = '0014' where first_name = 'NorthAdult'$$), '1', 'should accept saving a member with their own number');
select is(pg_temp.run_as('secretary', $$update public.members set membership_number = '00 14' where first_name = 'SouthAdult'$$), 'P0001 VALIDATION_FAILED', 'should refuse a membership number with a space inside');
select is(pg_temp.run_as('secretary', format('update public.members set membership_number = %L where first_name = %L', repeat('1', 21), 'SouthAdult')), 'P0001 VALIDATION_FAILED', 'should refuse a membership number longer than 20 characters');
select is(pg_temp.run_as('secretary', format('update public.members set membership_number = %L where first_name = %L', repeat('1', 20), 'SouthAdult')), '1', 'should accept a membership number of exactly 20 characters');
select is(pg_temp.run_as('leader_north', $$update public.members set membership_number = '0500' where first_name = 'NorthAdult'$$), '0', 'should let an area leader set no membership number');

-- The constraint and the index hold even when the trigger is skipped (replica mode, as a bulk import might run).
set local session_replication_role = replica;
select throws_ok($$update public.members set membership_number = 'bad number' where first_name = 'SouthAdult'$$, '23514', null, 'should keep the check constraint as the last line for a malformed number');
select throws_ok($$update public.members set membership_number = '0014' where first_name = 'SouthAdult'$$, '23505', null, 'should keep the unique index as the last line for a duplicate number');
set local session_replication_role = origin;

-- GraphQL shape (review round 2): a whole-table expression unique index on areas made pg_graphql treat the leader
-- foreign key as unique, so Staff.ledAreasCollection became one object and failed for a leader of two areas.
-- Introspection is switched on for this rolled-back transaction only.
do $enable_introspection$
begin
  execute format(
    'comment on schema public is %L',
    regexp_replace(obj_description('public'::regnamespace, 'pg_namespace'), '^@graphql[(][{]', '@graphql({"introspection": true, ')
  );
end
$enable_introspection$;

select is(
  (select coalesce(field #>> '{type,name}', field #>> '{type,ofType,name}')
   from jsonb_array_elements(pg_temp.graphql_as('super_admin', $$query { __type(name: "Staff") { fields { name type { name ofType { name } } } } }$$) #> '{data,__type,fields}') as field
   where field ->> 'name' = 'ledAreasCollection'),
  'AreasConnection',
  'should expose Staff.ledAreasCollection as a connection, not a single area'
);
select is(
  (select string_agg(format('%s.%s', type_entry ->> 'name', field ->> 'name'), ',' order by type_entry ->> 'name', field ->> 'name')
   from jsonb_array_elements(pg_temp.graphql_as('super_admin', $$query { __schema { types { name fields { name type { name ofType { name } } } } } }$$) #> '{data,__schema,types}') as type_entry,
        jsonb_array_elements(case when jsonb_typeof(type_entry -> 'fields') = 'array' then type_entry -> 'fields' else '[]'::jsonb end) as field
   where type_entry ->> 'name' <> 'Mutation'
     and field ->> 'name' like '%Collection'
     and coalesce(field #>> '{type,name}', field #>> '{type,ofType,name}') not like '%Connection'),
  null,
  'should type every Collection relationship and query of the dashboard schema as a connection (mutations return responses)'
);
select is(
  pg_temp.graphql_as('super_admin', format(
    $$query { staffCollection(filter: { id: { eq: "%s" } }) { edges { node { ledAreasCollection(orderBy: [{ name: AscNullsLast }]) { edges { node { name } } } } } } }$$,
    pg_temp.staff_of('leader_north'))) #> '{data,staffCollection,edges,0,node,ledAreasCollection,edges}',
  '[{"node": {"name": "Area Led By Admin"}}, {"node": {"name": "North Test Area"}}]'::jsonb,
  'should list both areas of a leader of two areas to the super admin'
);

select * from finish();

rollback;
