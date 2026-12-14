-- LBC-27 QA: the MEM-06 write rules and the member list through the GraphQL API itself (graphql.resolve as a real
-- role with JWT claims), plus a staff member who is both an area leader and the head of the children's ministry.
-- The SQL-level suites (areas-and-area-leaders, member-list-search) prove the rules; this one proves the API path the
-- dashboard uses returns the same codes and rows. All names and numbers are invented.

begin;

select plan(24);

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

create temp table actors (label text primary key, staff_id uuid not null);
insert into actors (label, staff_id)
values
  ('super_admin', '52000000-0000-4000-8000-000000000001'),
  ('pastor', '52000000-0000-4000-8000-000000000002'),
  ('secretary', '52000000-0000-4000-8000-000000000003'),
  ('head_children', '52000000-0000-4000-8000-000000000004'),
  ('head_choir', '52000000-0000-4000-8000-000000000005'),
  ('area_leader', '52000000-0000-4000-8000-000000000006'),
  ('leader_and_kids', '52000000-0000-4000-8000-000000000007');

insert into public.departments (id, name, is_childrens_ministry)
values
  ('42000000-0000-4000-8000-000000000001', 'Choir', false),
  ('42000000-0000-4000-8000-000000000002', 'Children''s Ministry', true);

insert into auth.users (id, aud, role, email)
select staff_id, 'authenticated', 'authenticated', label || '@test.invalid' from actors;
insert into public.staff (id, full_name) select staff_id, label from actors;
insert into public.staff_roles (staff_id, role, department_id)
select actors.staff_id, roles.role::public.app_role, roles.department_id
from (values
  ('super_admin', 'super_admin', null::uuid),
  ('pastor', 'pastor', null),
  ('secretary', 'secretary', null),
  ('head_children', 'department_head', '42000000-0000-4000-8000-000000000002'),
  ('head_choir', 'department_head', '42000000-0000-4000-8000-000000000001'),
  ('area_leader', 'area_leader', null),
  ('leader_and_kids', 'area_leader', null),
  ('leader_and_kids', 'department_head', '42000000-0000-4000-8000-000000000002')
) as roles (label, role, department_id)
join actors using (label);

-- North is led by area_leader, East by leader_and_kids. West has no leader.
insert into public.areas (id, name, location, leader_staff_id)
values
  ('73000000-0000-4000-8000-000000000001', 'North QA Area', 'QA Junction', '52000000-0000-4000-8000-000000000006'),
  ('73000000-0000-4000-8000-000000000002', 'East QA Area', 'QA Market', '52000000-0000-4000-8000-000000000007'),
  ('73000000-0000-4000-8000-000000000003', 'West QA Area', 'QA Estate', null);

insert into public.members (id, first_name, last_name, date_of_birth, status, area_id, membership_number, archived_at)
values
  ('62000000-0000-4000-8000-000000000001', 'Kwame', 'Northadult', '1980-01-01', 'active', '73000000-0000-4000-8000-000000000001', '0001', null),
  ('62000000-0000-4000-8000-000000000002', 'Kofi', 'Northchild', current_date - interval '9 years', 'active', '73000000-0000-4000-8000-000000000001', null, null),
  ('62000000-0000-4000-8000-000000000003', 'Esi', 'Eastadult', '1985-01-01', 'active', '73000000-0000-4000-8000-000000000002', '0002', null),
  ('62000000-0000-4000-8000-000000000004', 'Yaa', 'Eastarchived', '1970-01-01', 'transferred', '73000000-0000-4000-8000-000000000002', null, '2025-06-01'),
  ('62000000-0000-4000-8000-000000000005', 'Ekow', 'Eastyouth', current_date - interval '15 years', 'active', '73000000-0000-4000-8000-000000000002', null, null),
  ('62000000-0000-4000-8000-000000000006', 'Afua', 'Westchild', current_date - interval '8 years', 'active', '73000000-0000-4000-8000-000000000003', null, null),
  ('62000000-0000-4000-8000-000000000007', 'Abena', 'Westadult', '1990-01-01', 'active', '73000000-0000-4000-8000-000000000003', null, null);

-- Kofi and Afua are in the children's ministry; Ekow, a minor, is not (youth). Kwame and Abena sing in the Choir.
insert into public.member_departments (member_id, department_id)
values
  ('62000000-0000-4000-8000-000000000002', '42000000-0000-4000-8000-000000000002'),
  ('62000000-0000-4000-8000-000000000006', '42000000-0000-4000-8000-000000000002'),
  ('62000000-0000-4000-8000-000000000001', '42000000-0000-4000-8000-000000000001'),
  ('62000000-0000-4000-8000-000000000007', '42000000-0000-4000-8000-000000000001');

create function pg_temp.graphql_as(p_label text, p_query text)
returns jsonb
language plpgsql
as $$
declare
  v_original name := current_user;
  v_result jsonb;
begin
  perform set_config('request.jwt.claims', json_build_object(
    'aal', 'aal2', 'role', 'authenticated', 'sub', (select staff_id from actors where label = p_label)
  )::text, true);
  perform set_config('role', 'authenticated', true);
  v_result := graphql.resolve(p_query);
  perform set_config('role', v_original::text, true);
  perform set_config('request.jwt.claims', '', true);
  return v_result;
end;
$$;

-- The first names listMembers returns over GraphQL, sorted and comma separated.
create function pg_temp.listed(p_label text, p_arguments text default 'first: 30')
returns text
language sql
as $$
  select coalesce(string_agg(edge #>> '{node,firstName}', ',' order by edge #>> '{node,firstName}'), '')
  from jsonb_array_elements(
    pg_temp.graphql_as(p_label, format('query { listMembers(%s) { edges { node { firstName } } } }', p_arguments))
      #> '{data,listMembers,edges}'
  ) as edge;
$$;

create function pg_temp.error_of(p_result jsonb)
returns text
language sql
as $$
  select coalesce(p_result #>> '{errors,0,message}', 'no error');
$$;

-- Combined roles: area leader of East plus head of the children's ministry

select is(pg_temp.listed('area_leader'), 'Kwame', 'should list only the North adult to the North leader through GraphQL');
select is(pg_temp.listed('area_leader', 'first: 30, pIncludeArchived: true, pAreaId: "73000000-0000-4000-8000-000000000002"'), '', 'should list nothing to the North leader asking for archived East members');
select is(pg_temp.listed('leader_and_kids'), 'Afua,Esi,Kofi', 'should list the East adult plus the children''s ministry children when a leader also heads the children''s ministry');
select is(pg_temp.listed('leader_and_kids', 'first: 30, pIncludeArchived: true'), 'Afua,Esi,Kofi', 'should never add the archived East member or the East youth minor for the combined role');
select is(pg_temp.listed('leader_and_kids', 'first: 30, pSearch: "eastyouth"'), '', 'should not find the youth minor of their own area for the combined role');
select is(pg_temp.listed('leader_and_kids', 'first: 30, pAreaId: "73000000-0000-4000-8000-000000000001"'), 'Kofi', 'should show the combined role only the North child they reach as children''s head, never the North adult');
select is(
  pg_temp.graphql_as('leader_and_kids', $$query { listMembers(first: 30, pSearch: "Kofi") { edges { node { memberDepartmentsCollection { edges { node { department { name } } } } } } } }$$)
    #> '{data,listMembers,edges,0,node,memberDepartmentsCollection,edges}',
  '[{"node": {"department": {"name": "Children''s Ministry"}}}]'::jsonb,
  'should show the combined role the children''s ministry link of a child'
);
select is(pg_temp.listed('head_choir'), 'Abena,Kwame', 'should list only Choir members to the Choir head through GraphQL');

-- Writes to area_id and membership_number through GraphQL mutations

select is(
  pg_temp.error_of(pg_temp.graphql_as('head_children', $$mutation { updateMembersCollection(set: { membershipNumber: "0999" }, filter: { firstName: { eq: "Kofi" } }) { affectedCount } }$$)),
  'AUTH_FORBIDDEN',
  'should refuse the children''s head setting a membership number through GraphQL'
);
select is(
  pg_temp.error_of(pg_temp.graphql_as('head_children', $$mutation { updateMembersCollection(set: { areaId: "73000000-0000-4000-8000-000000000003" }, filter: { firstName: { eq: "Kofi" } }) { affectedCount } }$$)),
  'AUTH_FORBIDDEN',
  'should refuse the children''s head moving a child to another area through GraphQL'
);
select is(
  pg_temp.error_of(pg_temp.graphql_as('leader_and_kids', $$mutation { updateMembersCollection(set: { areaId: "73000000-0000-4000-8000-000000000002" }, filter: { firstName: { eq: "Kofi" } }) { affectedCount } }$$)),
  'AUTH_FORBIDDEN',
  'should refuse the combined role moving a child into the area they lead through GraphQL'
);
select is(
  pg_temp.error_of(pg_temp.graphql_as('head_children', $$mutation { insertIntoMembersCollection(objects: [{ firstName: "New", lastName: "Child", status: "active", dateOfBirth: "2018-01-01", membershipNumber: "0500" }]) { affectedCount } }$$)),
  'AUTH_FORBIDDEN',
  'should refuse the children''s head creating a member with a membership number through GraphQL'
);
select is(
  pg_temp.error_of(pg_temp.graphql_as('area_leader', $$mutation { insertIntoMembersCollection(objects: [{ firstName: "New", lastName: "Adult", status: "active", areaId: "73000000-0000-4000-8000-000000000001" }]) { affectedCount } }$$)),
  'AUTH_FORBIDDEN',
  'should refuse the area leader creating a member in their area through GraphQL'
);
select is(
  pg_temp.error_of(pg_temp.graphql_as('head_choir', $$mutation { insertIntoMembersCollection(objects: [{ firstName: "New", lastName: "Singer", status: "active", membershipNumber: "0501" }]) { affectedCount } }$$)),
  'AUTH_FORBIDDEN',
  'should refuse a department head creating a member with a membership number through GraphQL'
);
select is(
  pg_temp.graphql_as('area_leader', $$mutation { updateMembersCollection(set: { membershipNumber: "0777" }, filter: { firstName: { eq: "Kwame" } }) { affectedCount } }$$) #>> '{data,updateMembersCollection,affectedCount}',
  '0',
  'should change nothing when the area leader sets a membership number in their own area through GraphQL'
);
select is(
  (select membership_number from public.members where first_name = 'Kwame'),
  '0001',
  'should leave the membership number as it was after the area leader tried'
);

select is(
  pg_temp.error_of(pg_temp.graphql_as('secretary', $$mutation { updateMembersCollection(set: { membershipNumber: "0001" }, filter: { firstName: { eq: "Esi" } }) { affectedCount } }$$)),
  'MEMBER_NUMBER_TAKEN',
  'should return MEMBER_NUMBER_TAKEN through GraphQL when the secretary reuses a number'
);
select is(
  pg_temp.error_of(pg_temp.graphql_as('secretary', $$mutation { updateMembersCollection(set: { membershipNumber: "  0001 " }, filter: { firstName: { eq: "Esi" } }) { affectedCount } }$$)),
  'MEMBER_NUMBER_TAKEN',
  'should return MEMBER_NUMBER_TAKEN for a reused number typed with spaces around it'
);
select is(
  pg_temp.graphql_as('secretary', $$mutation { updateMembersCollection(set: { membershipNumber: "0100", areaId: "73000000-0000-4000-8000-000000000003" }, filter: { firstName: { eq: "Esi" } }) { records { membershipNumber } } }$$) #>> '{data,updateMembersCollection,records,0,membershipNumber}',
  '0100',
  'should let the secretary set a membership number with leading zeros and an area through GraphQL'
);

-- Only the super admin sets an area leader

select is(
  pg_temp.error_of(pg_temp.graphql_as('secretary', $$mutation { updateAreasCollection(set: { leaderStaffId: "52000000-0000-4000-8000-000000000006" }, filter: { name: { eq: "West QA Area" } }) { affectedCount } }$$)),
  'AUTH_FORBIDDEN',
  'should refuse the secretary setting an area leader through GraphQL'
);
select is(
  pg_temp.graphql_as('pastor', $$mutation { updateAreasCollection(set: { leaderStaffId: "52000000-0000-4000-8000-000000000006" }, filter: { name: { eq: "West QA Area" } }) { affectedCount } }$$) #>> '{data,updateAreasCollection,affectedCount}',
  '0',
  'should change no area when the pastor sets a leader through GraphQL'
);
select is(
  pg_temp.graphql_as('area_leader', $$mutation { updateAreasCollection(set: { leaderStaffId: "52000000-0000-4000-8000-000000000006" }, filter: { name: { eq: "East QA Area" } }) { affectedCount } }$$) #>> '{data,updateAreasCollection,affectedCount}',
  '0',
  'should change no area when an area leader takes over another area through GraphQL'
);
select is(
  pg_temp.graphql_as('super_admin', $$mutation { updateAreasCollection(set: { leaderStaffId: "52000000-0000-4000-8000-000000000006" }, filter: { name: { eq: "West QA Area" } }) { affectedCount } }$$) #>> '{data,updateAreasCollection,affectedCount}',
  '1',
  'should let the super admin set an area leader through GraphQL'
);
select is(pg_temp.listed('area_leader'), 'Abena,Esi,Kwame', 'should add the West adults (Esi was just moved there), never the West child, once the super admin gives the leader West');

select * from finish();

rollback;
