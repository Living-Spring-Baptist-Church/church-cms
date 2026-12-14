-- LBC-27 (MEM-04): listMembers, the member list with search, filters and cursor pagination.
-- Proves that the list shows each role exactly the rows RLS lets it read (department heads their own department,
-- the secretary no minor outside the children's ministry, nothing for ushers, the treasurer and the content editor),
-- that archived rows need the flag and a role allowed to read them, that names and phones match partially (local
-- 024... against stored +23324...), that the filters combine, that pages are 30 rows with a stable cursor, and that
-- bad input is refused with VALIDATION_FAILED before anything is read.

begin;

select plan(89);

-- Fixture: start from an empty congregation and identity model so the demo seed cannot influence the results.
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
create temp table actor_roles (label text not null, role public.app_role not null, department_id uuid);

create function pg_temp.claims(p_label text, p_aal text)
returns text
language sql
as $$
  select json_build_object(
    'aal', p_aal,
    'role', case p_label when 'anon' then 'anon' else 'authenticated' end,
    'sub', (select staff_id from actors where label = p_label)
  )::text;
$$;

-- Runs a query returning one text value as a real database role with JWT claims, so RLS and grants are exercised.
-- A refused statement returns '<sqlstate> <message>' instead.
create function pg_temp.value_as(p_label text, p_query text, p_aal text default 'aal2')
returns text
language plpgsql
as $$
declare
  v_original name := current_user;
  v_result text;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(p_label, p_aal), true);
  perform set_config('role', case p_label when 'anon' then 'anon' else 'authenticated' end, true);
  begin
    execute p_query into v_result;
  exception when others then
    v_result := sqlstate || ' ' || sqlerrm;
  end;
  perform set_config('role', v_original::text, true);
  perform set_config('request.jwt.claims', '', true);
  return v_result;
end;
$$;

-- The distinct first names list_members returns to the actor for the given arguments, sorted and comma separated.
create function pg_temp.listed(p_label text, p_arguments text default '', p_aal text default 'aal2')
returns text
language sql
as $$
  select pg_temp.value_as(
    p_label,
    format('select coalesce(string_agg(distinct first_name, %L order by first_name), %L) from public.list_members(%s)', ',', '', p_arguments),
    p_aal
  );
$$;

create function pg_temp.graphql_as(p_label text, p_query text)
returns jsonb
language plpgsql
as $$
declare
  v_original name := current_user;
  v_result jsonb;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(p_label, 'aal2'), true);
  perform set_config('role', case p_label when 'anon' then 'anon' else 'authenticated' end, true);
  v_result := graphql.resolve(p_query);
  perform set_config('role', v_original::text, true);
  perform set_config('request.jwt.claims', '', true);
  return v_result;
end;
$$;

-- Departments: 41...01 Choir, 41...02 Youth, 41...03 Children's Ministry (the only children's ministry).
insert into public.departments (id, name, is_childrens_ministry)
values
  ('41000000-0000-4000-8000-000000000001', 'Choir', false),
  ('41000000-0000-4000-8000-000000000002', 'Youth', false),
  ('41000000-0000-4000-8000-000000000003', 'Children''s Ministry', true);

insert into actors (label)
values ('super_admin'), ('pastor'), ('treasurer'), ('secretary'), ('usher'), ('content_editor'),
  ('head_choir'), ('head_children'), ('area_leader'), ('no_role'), ('anon');

insert into actor_roles (label, role, department_id)
values
  ('super_admin', 'super_admin', null),
  ('pastor', 'pastor', null),
  ('treasurer', 'treasurer', null),
  ('secretary', 'secretary', null),
  ('usher', 'usher', null),
  ('content_editor', 'content_editor', null),
  ('head_choir', 'department_head', '41000000-0000-4000-8000-000000000001'),
  ('head_children', 'department_head', '41000000-0000-4000-8000-000000000003'),
  ('area_leader', 'area_leader', null);

update actors
set staff_id = ('51000000-0000-4000-8000-' || lpad(numbered.position::text, 12, '0'))::uuid
from (select label, row_number() over (order by label) as position from actors where label <> 'anon') as numbered
where actors.label = numbered.label;

insert into auth.users (id, aud, role, email)
select staff_id, 'authenticated', 'authenticated', label || '@test.invalid' from actors where label <> 'anon';

insert into public.staff (id, full_name)
select staff_id, label from actors where label <> 'anon';

insert into public.staff_roles (staff_id, role, department_id)
select actors.staff_id, actor_roles.role, actor_roles.department_id
from actor_roles
join actors using (label);

-- Members, keyed by first name. Ten years old is a minor, 1980 an adult. Phones are stored in international form.
insert into public.members (id, first_name, last_name, phone, date_of_birth, status, archived_at)
values
  ('61000000-0000-4000-8000-000000000001', 'Kwame', 'Mensah', '+233244111222', '1980-01-01', 'active', null),
  ('61000000-0000-4000-8000-000000000002', 'Ama', 'Mensah', '+233201234567', '1980-01-01', 'visitor', null),
  ('61000000-0000-4000-8000-000000000003', 'Esi', 'Owusu', null, '1980-01-01', 'inactive', null),
  ('61000000-0000-4000-8000-000000000004', 'Akosua', 'Darko', '+233244555666', '1980-01-01', 'transferred', '2025-06-01'),
  ('61000000-0000-4000-8000-000000000005', 'Kofi', 'Boateng', null, current_date - interval '10 years', 'active', null),
  ('61000000-0000-4000-8000-000000000006', 'Yaw', 'Asante', '+233209999999', current_date - interval '10 years', 'active', null),
  ('61000000-0000-4000-8000-000000000007', 'Adjoa', 'Boateng', null, current_date - interval '10 years', 'inactive', '2025-06-01');

insert into public.member_departments (member_id, department_id)
values
  ('61000000-0000-4000-8000-000000000001', '41000000-0000-4000-8000-000000000001'),
  ('61000000-0000-4000-8000-000000000001', '41000000-0000-4000-8000-000000000002'),
  ('61000000-0000-4000-8000-000000000003', '41000000-0000-4000-8000-000000000001'),
  ('61000000-0000-4000-8000-000000000004', '41000000-0000-4000-8000-000000000001'),
  ('61000000-0000-4000-8000-000000000005', '41000000-0000-4000-8000-000000000003'),
  ('61000000-0000-4000-8000-000000000006', '41000000-0000-4000-8000-000000000002'),
  ('61000000-0000-4000-8000-000000000007', '41000000-0000-4000-8000-000000000003');

-- 35 adults with the same name, so the cursor has to break the tie by id. The secretary then sees 39 rows:
-- Kwame, Ama, Esi, the child Kofi of the children's ministry and the 35 Twins.
insert into public.members (id, first_name, last_name, date_of_birth, status)
select ('61000000-0000-4000-8000-' || lpad((100 + position)::text, 12, '0'))::uuid, 'Twin', 'Zwin', '1980-01-01', 'active'
from generate_series(1, 35) as position;

-- Areas and membership numbers (MEM-06): Kwame, Ama, the child Kofi and the archived Akosua live in the North area
-- the area leader leads; Esi lives in the South area, which has no leader.
insert into public.areas (id, name, location, leader_staff_id)
values
  ('71000000-0000-4000-8000-000000000001', 'North Test Area', 'Test Junction', (select staff_id from actors where label = 'area_leader')),
  ('71000000-0000-4000-8000-000000000002', 'South Test Area', 'Test Market', null);

update public.members set area_id = '71000000-0000-4000-8000-000000000001' where first_name in ('Kwame', 'Ama', 'Kofi', 'Akosua');
update public.members set area_id = '71000000-0000-4000-8000-000000000002', membership_number = '0042' where first_name = 'Esi';
update public.members set membership_number = '0014', gender = 'male' where first_name = 'Kwame';
update public.members set membership_number = 'LS/2014' where first_name = 'Ama';

-- Contract

select is(
  (select format('%s %s %s', provolatile, prosecdef, proretset) from pg_proc where oid = 'public.list_members(text, text, uuid, uuid, boolean)'::regprocedure),
  's f t',
  'should make list_members a stable security invoker function returning a set, so it is a query and RLS decides'
);
select is(has_function_privilege('anon', 'public.list_members(text, text, uuid, uuid, boolean)', 'execute'), false, 'should not let anon run list_members');
select is(has_function_privilege('authenticated', 'public.list_members(text, text, uuid, uuid, boolean)', 'execute'), true, 'should let authenticated run list_members');
select is(
  (select string_agg(proname, ',' order by proname) from pg_proc join pg_namespace on pg_namespace.oid = pronamespace
   where nspname = 'private' and proname in ('member_search_max_length', 'phone_country_code', 'normalise_member_search', 'phone_search_digits', 'member_name_search_pattern', 'member_phone_search_pattern', 'check_member_list_filters')
     and has_function_privilege('authenticated', pg_proc.oid, 'execute') and not has_function_privilege('anon', pg_proc.oid, 'execute')),
  'check_member_list_filters,member_name_search_pattern,member_phone_search_pattern,phone_search_digits',
  'should open to authenticated only the helpers the invoker body calls, keep the rule values closed and give anon nothing'
);
select is(private.member_search_max_length(), 100, 'should accept a search of at most 100 characters');
select is(private.phone_country_code(), '233', 'should treat 233 (Ghana) as the local country code');
select is(
  (select string_agg(coalesce(private.phone_search_digits(phone), 'null'), ',')
   from unnest(array['+233244111222', '00233 24 411 1222', '+233 024 411 1222', '0244111222', '(024) 411-1222', null]) as phone),
  '0244111222,0244111222,0244111222,0244111222,0244111222,null',
  'should reduce every way of writing a Ghanaian number to the same local digits'
);

select is(
  pg_temp.graphql_as('secretary', $$query { __type(name: "Query") { fields { name args { name } } } }$$) #> '{data,__type}',
  null,
  'should keep introspection off outside the schema export'
);

do $enable_introspection$
begin
  execute format(
    'comment on schema public is %L',
    regexp_replace(obj_description('public'::regnamespace, 'pg_namespace'), '^@graphql[(][{]', '@graphql({"introspection": true, ')
  );
end
$enable_introspection$;

select is(
  (select jsonb_agg(arg ->> 'name' order by arg ->> 'name')
   from jsonb_array_elements(pg_temp.graphql_as('secretary', $$query { __type(name: "Query") { fields { name args { name } } } }$$) #> '{data,__type,fields}') as field,
        jsonb_array_elements(field -> 'args') as arg
   where field ->> 'name' = 'listMembers'),
  '["after", "before", "filter", "first", "last", "offset", "orderBy", "pAreaId", "pDepartmentId", "pIncludeArchived", "pSearch", "pStatus"]'::jsonb,
  'should offer listMembers as a query with the five filters and the pagination and ordering arguments'
);
select is(
  pg_temp.graphql_as('secretary', $$query { __type(name: "Mutation") { fields { name } } }$$) #> '{data,__type,fields}' @> '[{"name": "listMembers"}]'::jsonb,
  false,
  'should not offer listMembers as a mutation'
);
select is(
  pg_temp.graphql_as('anon', $$query { __type(name: "Query") { fields { name } } }$$) #> '{data,__type,fields}' @> '[{"name": "listMembers"}]'::jsonb,
  false,
  'should not offer listMembers to anon'
);

-- Who sees whom (default: archived left out)

select is(pg_temp.listed('super_admin'), 'Ama,Esi,Kofi,Kwame,Twin,Yaw', 'should list every non-archived person, minors included, to the super admin');
select is(pg_temp.listed('pastor'), 'Ama,Esi,Kofi,Kwame,Twin,Yaw', 'should list every non-archived person, minors included, to the pastor');
select is(pg_temp.listed('secretary'), 'Ama,Esi,Kofi,Kwame,Twin', 'should list adults and the child of the children''s ministry to the secretary, never the youth minor');
select is(pg_temp.listed('head_choir'), 'Esi,Kwame', 'should list only the Choir members to the Choir head');
select is(pg_temp.listed('head_children'), 'Kofi', 'should list only the children''s ministry child to its head');
select is(pg_temp.listed('usher'), '', 'should list nobody to the usher');
select is(pg_temp.listed('treasurer'), '', 'should list nobody to the treasurer');
select is(pg_temp.listed('content_editor'), '', 'should list nobody to the content editor');
select is(pg_temp.listed('no_role'), '', 'should list nobody to staff with no role');
select is(pg_temp.listed('area_leader'), 'Ama,Kwame', 'should list only the adults of the North area to its leader, never the child');
select is(pg_temp.listed('area_leader', 'p_include_archived => true'), 'Ama,Kwame', 'should never show the area leader the archived member of their area');
select is(pg_temp.listed('area_leader', $$p_area_id => '71000000-0000-4000-8000-000000000002'$$), '', 'should list nothing to the area leader filtering on another area');
select is(pg_temp.listed('area_leader', $$'kofi'$$), '', 'should not find the child of their area for the area leader by name');
select is(pg_temp.listed('pastor', '', 'aal1'), '', 'should list nobody to the pastor before the second factor');
select is(
  pg_temp.value_as('anon', 'select count(*)::text from public.list_members()'),
  '42501 permission denied for function list_members',
  'should refuse anon running list_members'
);

-- Archived

select is(pg_temp.listed('super_admin', 'p_include_archived => true'), 'Adjoa,Akosua,Ama,Esi,Kofi,Kwame,Twin,Yaw', 'should add the archived adult and child for the super admin when asked');
select is(pg_temp.listed('pastor', 'p_include_archived => true'), 'Adjoa,Akosua,Ama,Esi,Kofi,Kwame,Twin,Yaw', 'should add the archived adult and child for the pastor when asked');
select is(pg_temp.listed('secretary', 'p_include_archived => true'), 'Adjoa,Akosua,Ama,Esi,Kofi,Kwame,Twin', 'should add the archived adult and the archived children''s ministry child for the secretary when asked');
select is(pg_temp.listed('head_choir', 'p_include_archived => true'), 'Esi,Kwame', 'should never show the Choir head the archived Choir member');
select is(pg_temp.listed('head_children', 'p_include_archived => true'), 'Kofi', 'should never show the children''s ministry head the archived child');
select is(pg_temp.listed('usher', 'p_include_archived => true'), '', 'should still list nobody to the usher when archived rows are asked for');
select is(pg_temp.listed('super_admin', 'p_include_archived => null'), 'Ama,Esi,Kofi,Kwame,Twin,Yaw', 'should treat a null archived flag as false');

-- Search by name

select is(pg_temp.listed('secretary', $$'mensah'$$), 'Ama,Kwame', 'should match part of a last name whatever the case');
select is(pg_temp.listed('secretary', $$'WAME MEN'$$), 'Kwame', 'should match across the first and last name');
select is(pg_temp.listed('secretary', $$'mensah kw'$$), 'Kwame', 'should match the name written last name first');
select is(pg_temp.listed('secretary', $$'   Kwame    Mensah  '$$), 'Kwame', 'should ignore surrounding and repeated spaces');
select is(pg_temp.listed('secretary', $$'A_a'$$), '', 'should match an underscore literally, not as a wildcard');
select is(pg_temp.listed('secretary', $$'%'$$), '', 'should match a percent sign literally, not as a wildcard');
select is(pg_temp.listed('secretary', $$'\'$$), '', 'should accept a backslash and match it literally');
select is(pg_temp.listed('secretary', $$''''' or 1=1 --'$$), '', 'should treat SQL in the search as plain text');
select is(pg_temp.listed('secretary', $$''$$), 'Ama,Esi,Kofi,Kwame,Twin', 'should treat an empty search as no search');
select is(pg_temp.listed('secretary', $$'yaw'$$), '', 'should not find the youth minor for the secretary by name');
select is(pg_temp.listed('pastor', $$'yaw'$$), 'Yaw', 'should find the youth minor for the pastor by name');

-- Search by phone

select is(pg_temp.listed('secretary', $$'0244111'$$), 'Kwame', 'should match a local number with the leading zero against the stored international number');
select is(pg_temp.listed('secretary', $$'+233 24 411'$$), 'Kwame', 'should match a typed international number with spaces');
select is(pg_temp.listed('secretary', $$'4111222'$$), 'Kwame', 'should match the end of a number');
select is(pg_temp.listed('secretary', $$'024'$$), 'Kwame', 'should match the 024 prefix and not the 020 number');
select is(pg_temp.listed('secretary', $$'(020) 123-4567'$$), 'Ama', 'should match a number typed with brackets and a dash');
select is(pg_temp.listed('secretary', $$'Kwame 024'$$), '', 'should not treat text mixing letters and digits as a phone number');
select is(pg_temp.listed('secretary', $$'233'$$), '', 'should not match every number for a bare 233');
select is(pg_temp.listed('secretary', $$'+233'$$), '', 'should not match every number for a bare +233');
select is(pg_temp.listed('pastor', $$'0'$$), 'Ama,Esi,Kwame', 'should not match every number for a lone 0 (Yaw has only a phone), just the membership numbers that contain it');
select is(pg_temp.listed('secretary', $$'+233 0244'$$), 'Kwame', 'should match +233 followed by the trunk 0 and local digits');
select is(private.member_phone_search_pattern('00'), null, 'should build no phone pattern for zeros only');
select is(private.phone_search_digits('+233'), '233', 'should leave a bare country code as it is');
select is(pg_temp.listed('secretary', $$'0209999999'$$), '', 'should not find the youth minor for the secretary by phone');
select is(pg_temp.listed('head_choir', $$'0244555666'$$), '', 'should not find the archived member for the Choir head by phone');

-- Filters, alone and combined

select is(pg_temp.listed('secretary', $$p_status => 'visitor'$$), 'Ama', 'should keep only visitors');
select is(pg_temp.listed('secretary', $$p_status => 'inactive'$$), 'Esi', 'should keep only inactive members');
select is(pg_temp.listed('secretary', $$p_status => 'transferred'$$), '', 'should leave the archived transferred member out by default');
select is(pg_temp.listed('secretary', $$p_status => 'transferred', p_include_archived => true$$), 'Akosua', 'should find the archived transferred member with the flag');
select is(pg_temp.listed('super_admin', $$p_department_id => '41000000-0000-4000-8000-000000000001'$$), 'Esi,Kwame', 'should keep only Choir members');
select is(pg_temp.listed('super_admin', $$p_department_id => '41000000-0000-4000-8000-000000000002'$$), 'Kwame,Yaw', 'should keep only Youth members');
select is(pg_temp.listed('secretary', $$p_department_id => '41000000-0000-4000-8000-000000000002'$$), 'Kwame', 'should keep the youth minor out of the Youth filter for the secretary');
select is(pg_temp.listed('head_choir', $$p_department_id => '41000000-0000-4000-8000-000000000002'$$), '', 'should list nothing to the Choir head filtering on another department');
select is(pg_temp.listed('super_admin', $$p_department_id => '41000000-0000-4000-8000-0000000000ff'$$), '', 'should list nothing for an unknown department');
select is(pg_temp.listed('secretary', $$'mensah', 'active', '41000000-0000-4000-8000-000000000001'$$), 'Kwame', 'should combine search, status and department');
select is(pg_temp.listed('super_admin', $$p_area_id => '71000000-0000-4000-8000-000000000001'$$), 'Ama,Kofi,Kwame', 'should keep only the North area');
select is(pg_temp.listed('super_admin', $$p_area_id => '71000000-0000-4000-8000-000000000001', p_include_archived => true$$), 'Akosua,Ama,Kofi,Kwame', 'should add the archived North member with the flag');
select is(pg_temp.listed('secretary', $$p_area_id => '71000000-0000-4000-8000-000000000002'$$), 'Esi', 'should keep only the South area');
select is(pg_temp.listed('secretary', $$'mensah', p_department_id => '41000000-0000-4000-8000-000000000002', p_area_id => '71000000-0000-4000-8000-000000000001'$$), 'Kwame', 'should combine search, department and area');

-- Search by membership number

select is(pg_temp.listed('secretary', $$'0014'$$), 'Kwame', 'should match a membership number with its leading zeros');
select is(pg_temp.listed('secretary', $$'ls/20'$$), 'Ama', 'should match part of a membership number whatever the case');
select is(pg_temp.listed('secretary', $$'42'$$), 'Esi', 'should match the end of a membership number');

-- Departments come with each member in the same query, limited to what the reader may see

select is(
  pg_temp.graphql_as('super_admin', $$query { listMembers(pSearch: "kwame") { edges { node { firstName phone status gender membershipNumber area { name } memberDepartmentsCollection(orderBy: [{ departmentId: AscNullsLast }]) { edges { node { department { name } } } } } } } }$$) #> '{data,listMembers,edges}',
  '[{"node": {"area": {"name": "North Test Area"}, "phone": "+233244111222", "gender": "male", "status": "active", "firstName": "Kwame", "membershipNumber": "0014", "memberDepartmentsCollection": {"edges": [{"node": {"department": {"name": "Choir"}}}, {"node": {"department": {"name": "Youth"}}}]}}}]'::jsonb,
  'should return name, phone, status, gender, membership number, area and both departments of a member in one GraphQL query'
);
select is(
  pg_temp.graphql_as('head_choir', $$query { listMembers(pSearch: "kwame") { edges { node { memberDepartmentsCollection { edges { node { department { name } } } } } } } }$$) #> '{data,listMembers,edges,0,node,memberDepartmentsCollection,edges}',
  '[{"node": {"department": {"name": "Choir"}}}]'::jsonb,
  'should show the Choir head only the Choir link of a member, never the member''s other departments'
);

-- Pagination: 30 rows a page, ordered by last name, first name, then id

create temp table pages (page integer primary key, result jsonb);

insert into pages
select 1, pg_temp.graphql_as('secretary', $$query { listMembers(first: 30, orderBy: [{ lastName: AscNullsLast }, { firstName: AscNullsLast }]) { pageInfo { hasNextPage endCursor } edges { node { id } } } }$$);

insert into pages
select 2, pg_temp.graphql_as('secretary', format(
  $$query { listMembers(first: 30, after: "%s", orderBy: [{ lastName: AscNullsLast }, { firstName: AscNullsLast }]) { pageInfo { hasNextPage } edges { node { id } } } }$$,
  (select result #>> '{data,listMembers,pageInfo,endCursor}' from pages where page = 1)
));

select is(jsonb_array_length((select result #> '{data,listMembers,edges}' from pages where page = 1)), 30, 'should return 30 rows on the first page');
select is((select result #>> '{data,listMembers,pageInfo,hasNextPage}' from pages where page = 1), 'true', 'should say there is a next page after the first');
select is(jsonb_array_length((select result #> '{data,listMembers,edges}' from pages where page = 2)), 9, 'should return the remaining 9 of 39 rows on the second page');
select is((select result #>> '{data,listMembers,pageInfo,hasNextPage}' from pages where page = 2), 'false', 'should say there is no page after the last');
select is(
  (select string_agg(edge #>> '{node,id}', ',' order by pages.page, edge_position)
   from pages, jsonb_array_elements(result #> '{data,listMembers,edges}') with ordinality as edges (edge, edge_position)),
  pg_temp.value_as('secretary', $$select string_agg(id::text, ',' order by last_name, first_name, id) from public.list_members()$$),
  'should walk every visible row exactly once in last name, first name, id order, across 35 rows that share a name'
);
select is(
  jsonb_array_length(pg_temp.graphql_as('secretary', $$query { listMembers(first: 100) { edges { node { id } } } }$$) #> '{data,listMembers,edges}'),
  30,
  'should cap a page at 30 rows even when more are asked for'
);
select isnt(
  pg_temp.graphql_as('secretary', $$query { listMembers(first: 30, after: "not-a-cursor") { edges { node { id } } } }$$) -> 'errors',
  null,
  'should refuse a malformed cursor with an error and no data'
);

-- Validation, before anything is read

select is(
  pg_temp.value_as('secretary', format('select count(*)::text from public.list_members(%L)', repeat('a', 101))),
  'P0001 VALIDATION_FAILED',
  'should refuse a search longer than 100 characters'
);
select is(
  pg_temp.value_as('secretary', format('select count(*)::text from public.list_members(%L)', repeat('a', 100))),
  '0',
  'should accept a search of exactly 100 characters'
);
select is(
  pg_temp.value_as('usher', format('select count(*)::text from public.list_members(%L)', repeat('a', 101))),
  'P0001 VALIDATION_FAILED',
  'should refuse an overlong search even for a role that would see no rows'
);
select is(
  pg_temp.value_as('secretary', $$select count(*)::text from public.list_members(p_status => 'archived')$$),
  'P0001 VALIDATION_FAILED',
  'should refuse a status that is not a member status'
);
select is(
  pg_temp.graphql_as('secretary', format($$query { listMembers(pSearch: "%s") { edges { node { id } } } }$$, repeat('a', 101))),
  '{"data": null, "errors": [{"message": "VALIDATION_FAILED"}]}'::jsonb,
  'should return VALIDATION_FAILED as the GraphQL error message for an overlong search'
);

select * from finish();

rollback;
