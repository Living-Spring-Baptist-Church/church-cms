-- LBC-27 (MEM-04): totalCount on the shared Members connection, outside listMembers.
-- Enabling totalCount on public.members adds it to every Members connection: Query.membersCollection,
-- Areas.membersCollection and Households.membersCollection as well as listMembers. Proves, as every role, that each of
-- those counts equals the rows RLS lets that role read (never a hidden child, never another area), and that anon gets
-- no Members type and no count at all.

begin;

select plan(25);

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

create temp table actors (label text primary key, staff_id uuid);

create function pg_temp.graphql_as(p_label text, p_query text)
returns jsonb
language plpgsql
as $$
declare
  v_original name := current_user;
  v_db_role text := case p_label when 'anon' then 'anon' else 'authenticated' end;
  v_result jsonb;
begin
  perform set_config('request.jwt.claims', json_build_object('aal', 'aal2', 'role', v_db_role, 'sub', (select staff_id from actors where label = p_label))::text, true);
  perform set_config('role', v_db_role, true);
  v_result := graphql.resolve(p_query);
  perform set_config('role', v_original::text, true);
  perform set_config('request.jwt.claims', '', true);
  return v_result;
end;
$$;

-- One jsonb value read as the actor through plain SQL, so RLS on the tables is the independent reference.
create function pg_temp.sql_as(p_label text, p_query text)
returns jsonb
language plpgsql
as $$
declare
  v_original name := current_user;
  v_result jsonb;
begin
  perform set_config('request.jwt.claims', json_build_object('aal', 'aal2', 'role', 'authenticated', 'sub', (select staff_id from actors where label = p_label))::text, true);
  perform set_config('role', 'authenticated', true);
  execute p_query into v_result;
  perform set_config('role', v_original::text, true);
  perform set_config('request.jwt.claims', '', true);
  return v_result;
end;
$$;

-- '{"<area or household name>": <membersCollection totalCount>}' as the actor; '{}' when it reads no parent row.
create function pg_temp.nested_counts_as(p_label text, p_collection text)
returns jsonb
language sql
as $$
  select coalesce(jsonb_object_agg(edge #>> '{node,name}', edge #> '{node,membersCollection,totalCount}'), '{}'::jsonb)
  from jsonb_array_elements(
    pg_temp.graphql_as(p_label, format('query { %s { edges { node { name membersCollection { totalCount } } } } }', p_collection))
      #> array['data', p_collection, 'edges']
  ) as edge;
$$;

-- The same shape as nested_counts_as, counted with plain SQL under the actor's RLS.
create function pg_temp.rls_counts_as(p_label text, p_parent text)
returns jsonb
language sql
as $$
  select coalesce(pg_temp.sql_as(p_label, format(
    'select jsonb_object_agg(parent.name, (select count(*) from public.members where members.%s_id = parent.id)) from public.%s as parent',
    p_parent, p_parent || 's')), '{}'::jsonb);
$$;

-- First names of the members nested under one area, as the actor.
create function pg_temp.nested_names_as(p_label text, p_area_name text)
returns text
language sql
as $$
  select string_agg(member_edge #>> '{node,firstName}', ',' order by member_edge #>> '{node,firstName}')
  from jsonb_array_elements(
    pg_temp.graphql_as(p_label, 'query { areasCollection { edges { node { name membersCollection { edges { node { firstName } } } } } } }')
      #> '{data,areasCollection,edges}') as area_edge,
    jsonb_array_elements(area_edge #> '{node,membersCollection,edges}') as member_edge
  where area_edge #>> '{node,name}' = p_area_name;
$$;

insert into public.departments (id, name, is_childrens_ministry)
values
  ('44000000-0000-4000-8000-000000000001', 'Choir', false),
  ('44000000-0000-4000-8000-000000000002', 'Children''s Ministry', true);

insert into actors (label)
values ('super_admin'), ('pastor'), ('secretary'), ('treasurer'), ('usher'), ('content_editor'), ('head_choir'), ('area_leader');

update actors
set staff_id = ('54000000-0000-4000-8000-' || lpad(numbered.position::text, 12, '0'))::uuid
from (select label, row_number() over (order by label) as position from actors) as numbered
where actors.label = numbered.label;

insert into auth.users (id, aud, role, email)
select staff_id, 'authenticated', 'authenticated', label || '@test.invalid' from actors;
insert into public.staff (id, full_name) select staff_id, label from actors;
insert into public.staff_roles (staff_id, role, department_id)
select staff_id, label::public.app_role, null::uuid from actors where label not in ('head_choir')
union all
select staff_id, 'department_head'::public.app_role, '44000000-0000-4000-8000-000000000001'::uuid from actors where label = 'head_choir';

insert into public.areas (id, name, location, leader_staff_id)
values
  ('74000000-0000-4000-8000-000000000001', 'North Count Area', 'Test Junction', (select staff_id from actors where label = 'area_leader')),
  ('74000000-0000-4000-8000-000000000002', 'South Count Area', 'Test Crossing', null);

insert into public.households (id, name)
values
  ('84000000-0000-4000-8000-000000000001', 'North Count Household'),
  ('84000000-0000-4000-8000-000000000002', 'South Count Household');

-- Ten adults: even numbers live in the North area and household, odd ones in the South. Adult10 is archived.
-- Adult03 and Adult06 sing in the Choir.
insert into public.members (id, first_name, last_name, date_of_birth, status, area_id, household_id, archived_at)
select
  ('64000000-0000-4000-8000-' || lpad(position::text, 12, '0'))::uuid,
  'Adult' || lpad(position::text, 2, '0'),
  'Count',
  '1980-01-01',
  'active',
  case when position % 2 = 0 then '74000000-0000-4000-8000-000000000001' else '74000000-0000-4000-8000-000000000002' end::uuid,
  case when position % 2 = 0 then '84000000-0000-4000-8000-000000000001' else '84000000-0000-4000-8000-000000000002' end::uuid,
  case when position = 10 then timestamptz '2025-06-01 00:00:00+00' end
from generate_series(1, 10) as position;

-- Three children in the North area and household: two in the children's ministry (the secretary sees them), one in
-- the Choir (only super admin and pastor see that one).
insert into public.members (id, first_name, last_name, date_of_birth, status, area_id, household_id)
values
  ('64000000-0000-4000-8000-000000000101', 'KidOne', 'Count', current_date - interval '9 years', 'active', '74000000-0000-4000-8000-000000000001', '84000000-0000-4000-8000-000000000001'),
  ('64000000-0000-4000-8000-000000000102', 'KidTwo', 'Count', current_date - interval '9 years', 'active', '74000000-0000-4000-8000-000000000001', '84000000-0000-4000-8000-000000000001'),
  ('64000000-0000-4000-8000-000000000103', 'KidChoir', 'Count', current_date - interval '9 years', 'active', '74000000-0000-4000-8000-000000000001', '84000000-0000-4000-8000-000000000001');

insert into public.member_departments (member_id, department_id)
values
  ('64000000-0000-4000-8000-000000000003', '44000000-0000-4000-8000-000000000001'),
  ('64000000-0000-4000-8000-000000000006', '44000000-0000-4000-8000-000000000001'),
  ('64000000-0000-4000-8000-000000000101', '44000000-0000-4000-8000-000000000002'),
  ('64000000-0000-4000-8000-000000000102', '44000000-0000-4000-8000-000000000002'),
  ('64000000-0000-4000-8000-000000000103', '44000000-0000-4000-8000-000000000001');

-- The regex only matches because the schema comment starts with @graphql({, so the flag lands inside that directive.
do $enable_introspection$
begin
  execute format(
    'comment on schema public is %L',
    regexp_replace(obj_description('public'::regnamespace, 'pg_namespace'), '^@graphql[(][{]', '@graphql({"introspection": true, ')
  );
end
$enable_introspection$;

-- Area leader: only the active adults of the area she leads, never its children, nothing elsewhere

select is(
  pg_temp.nested_counts_as('area_leader', 'areasCollection'),
  '{"North Count Area": 4, "South Count Area": 0}'::jsonb,
  'should count the 4 active North adults for the area leader, never the North children or archived adult, and 0 for the South'
);
select is(pg_temp.nested_counts_as('area_leader', 'householdsCollection'), '{}'::jsonb, 'should give the area leader no household to count');
select is(pg_temp.nested_names_as('area_leader', 'North Count Area'), 'Adult02,Adult04,Adult06,Adult08', 'should nest only the North adults under the area leader''s area');

-- Usher, treasurer, content editor: every area reads 0, no household at all

select is(pg_temp.nested_counts_as('usher', 'areasCollection'), '{"North Count Area": 0, "South Count Area": 0}'::jsonb, 'should count 0 on every area for the usher');
select is(pg_temp.nested_counts_as('treasurer', 'areasCollection'), '{"North Count Area": 0, "South Count Area": 0}'::jsonb, 'should count 0 on every area for the treasurer');
select is(pg_temp.nested_counts_as('content_editor', 'areasCollection'), '{"North Count Area": 0, "South Count Area": 0}'::jsonb, 'should count 0 on every area for the content editor');
select is(pg_temp.nested_counts_as('usher', 'householdsCollection'), '{}'::jsonb, 'should give the usher no household to count');
select is(pg_temp.nested_counts_as('treasurer', 'householdsCollection'), '{}'::jsonb, 'should give the treasurer no household to count');
select is(pg_temp.nested_counts_as('content_editor', 'householdsCollection'), '{}'::jsonb, 'should give the content editor no household to count');

-- Secretary: the children's ministry children count, the Choir child never does

select is(
  pg_temp.nested_counts_as('secretary', 'areasCollection'),
  '{"North Count Area": 7, "South Count Area": 5}'::jsonb,
  'should count the 5 North adults and 2 ministry children on the North area for the secretary, never the Choir child'
);
select is(
  pg_temp.nested_counts_as('secretary', 'householdsCollection'),
  '{"North Count Household": 7, "South Count Household": 5}'::jsonb,
  'should count the 5 North adults and 2 ministry children in the North household for the secretary, never the Choir child'
);
select is(
  pg_temp.nested_names_as('secretary', 'North Count Area'),
  'Adult02,Adult04,Adult06,Adult08,Adult10,KidOne,KidTwo',
  'should nest the ministry children and not the Choir child under the North area for the secretary'
);
select is(
  pg_temp.nested_counts_as('super_admin', 'areasCollection'),
  '{"North Count Area": 8, "South Count Area": 5}'::jsonb,
  'should count the Choir child on the North area for the super admin'
);

-- Every role: each count equals the rows RLS lets it read

select is(
  (select array_agg(pg_temp.graphql_as(label, 'query { membersCollection { totalCount } }') #> '{data,membersCollection,totalCount}' order by label) from actors),
  (select array_agg(pg_temp.sql_as(label, 'select to_jsonb(count(*)) from public.members') order by label) from actors),
  'should give every role a membersCollection totalCount equal to the rows RLS lets it read from members'
);
select is(
  (select array_agg((pg_temp.graphql_as(label, 'query { membersCollection { totalCount } }') #>> '{data,membersCollection,totalCount}')::integer order by label) from actors),
  array[4, 0, 2, 13, 12, 13, 0, 0],
  'should give membersCollection totalCounts of 4, 0, 2, 13, 12, 13, 0, 0 in actor label order'
);
select is(
  (select array_agg(pg_temp.nested_counts_as(label, 'areasCollection') order by label) from actors),
  (select array_agg(pg_temp.rls_counts_as(label, 'area') order by label) from actors),
  'should give every role an area membersCollection totalCount equal to the rows RLS lets it read in that area'
);
select is(
  (select array_agg(pg_temp.nested_counts_as(label, 'householdsCollection') order by label) from actors),
  (select array_agg(pg_temp.rls_counts_as(label, 'household') order by label) from actors),
  'should give every role a household membersCollection totalCount equal to the rows RLS lets it read in that household'
);
select is(
  (select array_agg(pg_temp.graphql_as(label, 'query { listMembers(first: 1, pIncludeArchived: true) { totalCount } }') #> '{data,listMembers,totalCount}' order by label) from actors),
  (select array_agg(pg_temp.graphql_as(label, 'query { membersCollection { totalCount } }') #> '{data,membersCollection,totalCount}' order by label) from actors),
  'should give every role the same total through listMembers with archived rows as through membersCollection'
);

-- Anon: no Members type, no count

select is(pg_temp.graphql_as('secretary', 'query { __type(name: "MembersConnection") { name } }') #>> '{data,__type,name}', 'MembersConnection', 'should offer staff the Members connection, so the anon checks below are not vacuous');
select is(pg_temp.graphql_as('anon', 'query { __type(name: "Members") { name } }'), '{"data": {"__type": null}}'::jsonb, 'should offer anon no Members type');
select is(pg_temp.graphql_as('anon', 'query { __type(name: "MembersConnection") { name } }'), '{"data": {"__type": null}}'::jsonb, 'should offer anon no Members connection, so no totalCount');
select is(
  pg_temp.graphql_as('anon', 'query { membersCollection { totalCount } }'),
  '{"data": null, "errors": [{"message": "Unknown field \"membersCollection\" on type Query"}]}'::jsonb,
  'should refuse anon membersCollection totalCount'
);
select is(
  pg_temp.graphql_as('anon', 'query { listMembers(first: 1) { totalCount } }'),
  '{"data": null, "errors": [{"message": "Unknown field \"listMembers\" on type Query"}]}'::jsonb,
  'should refuse anon listMembers totalCount'
);
select is(
  pg_temp.graphql_as('anon', 'query { areasCollection { edges { node { membersCollection { totalCount } } } } }'),
  '{"data": null, "errors": [{"message": "Unknown field \"areasCollection\" on type Query"}]}'::jsonb,
  'should refuse anon nested area counts'
);
select is(
  pg_temp.graphql_as('anon', 'query { householdsCollection { edges { node { membersCollection { totalCount } } } } }'),
  '{"data": null, "errors": [{"message": "Unknown field \"householdsCollection\" on type Query"}]}'::jsonb,
  'should refuse anon nested household counts'
);

select * from finish();

rollback;
