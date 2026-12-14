-- LBC-27 (MEM-04, owner request 14 Dec 2026): numbered pages for listMembers.
-- Proves that totalCount equals the number of rows each role may read for the same search and filters (never a row
-- RLS hides), that first + offset pages of 10, 20 and 30 are stable, complete and do not overlap, that offset and
-- cursor paging agree, and the edges: offset at or past the end, negative or huge offset (pg_graphql refuses a
-- negative one and answers an empty page with the total for any huge one), and page sizes outside
-- the 30 row cap.

begin;

select plan(52);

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

create function pg_temp.claims(p_label text, p_aal text)
returns text
language sql
as $$
  select json_build_object('aal', p_aal, 'role', 'authenticated', 'sub', (select staff_id from actors where label = p_label))::text;
$$;

create function pg_temp.graphql_as(p_label text, p_query text, p_aal text default 'aal2')
returns jsonb
language plpgsql
as $$
declare
  v_original name := current_user;
  v_result jsonb;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(p_label, p_aal), true);
  perform set_config('role', 'authenticated', true);
  v_result := graphql.resolve(p_query);
  perform set_config('role', v_original::text, true);
  perform set_config('request.jwt.claims', '', true);
  return v_result;
end;
$$;

-- One text value read as the actor through plain SQL, so RLS on the table is the independent reference.
create function pg_temp.value_as(p_label text, p_query text)
returns text
language plpgsql
as $$
declare
  v_original name := current_user;
  v_result text;
begin
  perform set_config('request.jwt.claims', pg_temp.claims(p_label, 'aal2'), true);
  perform set_config('role', 'authenticated', true);
  execute p_query into v_result;
  perform set_config('role', v_original::text, true);
  perform set_config('request.jwt.claims', '', true);
  return v_result;
end;
$$;

-- totalCount of listMembers as the actor, for the given extra arguments (written as GraphQL arguments).
create function pg_temp.total_as(p_label text, p_arguments text default '', p_aal text default 'aal2')
returns text
language sql
as $$
  select pg_temp.graphql_as(p_label, format('query { listMembers(first: 1 %s) { totalCount } }', p_arguments), p_aal)
    #>> '{data,listMembers,totalCount}';
$$;

-- One numbered page as the actor: first = page size, offset = (page - 1) * page size, in the fixed order.
create function pg_temp.page_as(p_label text, p_size integer, p_offset bigint)
returns jsonb
language sql
as $$
  select pg_temp.graphql_as(p_label, format(
    'query { listMembers(first: %s, offset: %s, orderBy: [{ lastName: AscNullsLast }, { firstName: AscNullsLast }]) { totalCount edges { node { id } } } }',
    p_size, p_offset));
$$;

-- Walks every numbered page of the given size and returns '<page lengths>|<all ids in page order>'.
create function pg_temp.walk_as(p_label text, p_size integer)
returns text
language plpgsql
as $$
declare
  v_offset integer := 0;
  v_page jsonb;
  v_lengths text[] := '{}';
  v_ids text[] := '{}';
begin
  loop
    v_page := pg_temp.page_as(p_label, p_size, v_offset) #> '{data,listMembers,edges}';
    exit when v_page is null or jsonb_array_length(v_page) = 0 or v_offset > 1000;
    v_lengths := v_lengths || jsonb_array_length(v_page)::text;
    v_ids := v_ids || array(select edge #>> '{node,id}' from jsonb_array_elements(v_page) with ordinality as edges (edge, position) order by position);
    v_offset := v_offset + p_size;
  end loop;
  return array_to_string(v_lengths, ',') || '|' || array_to_string(v_ids, ',');
end;
$$;

insert into public.departments (id, name, is_childrens_ministry)
values
  ('43000000-0000-4000-8000-000000000001', 'Choir', false),
  ('43000000-0000-4000-8000-000000000002', 'Children''s Ministry', true);

insert into actors (label)
values ('super_admin'), ('pastor'), ('secretary'), ('treasurer'), ('usher'), ('content_editor'), ('head_choir'), ('area_leader');

update actors
set staff_id = ('53000000-0000-4000-8000-' || lpad(numbered.position::text, 12, '0'))::uuid
from (select label, row_number() over (order by label) as position from actors) as numbered
where actors.label = numbered.label;

insert into auth.users (id, aud, role, email)
select staff_id, 'authenticated', 'authenticated', label || '@test.invalid' from actors;
insert into public.staff (id, full_name) select staff_id, label from actors;
insert into public.staff_roles (staff_id, role, department_id)
select staff_id, label::public.app_role, null::uuid from actors where label not in ('head_choir')
union all
select staff_id, 'department_head'::public.app_role, '43000000-0000-4000-8000-000000000001'::uuid from actors where label = 'head_choir';

insert into public.areas (id, name, location, leader_staff_id)
values ('73000000-0000-4000-8000-000000000001', 'North Page Area', 'Test Junction', (select staff_id from actors where label = 'area_leader'));

-- 45 adults: numbers 1 to 25 all share the name Twin Zwin, so only the id orders them; the rest are AdultNN Test.
-- 43, 44 and 45 are archived. Multiples of 3 sing in the Choir; even numbers live in the North area.
insert into public.members (id, first_name, last_name, date_of_birth, status, area_id, archived_at)
select
  ('63000000-0000-4000-8000-' || lpad(position::text, 12, '0'))::uuid,
  case when position <= 25 then 'Twin' else 'Adult' || lpad(position::text, 2, '0') end,
  case when position <= 25 then 'Zwin' else 'Test' end,
  '1980-01-01',
  'active',
  case when position % 2 = 0 then '73000000-0000-4000-8000-000000000001'::uuid end,
  case when position > 42 then timestamptz '2025-06-01 00:00:00+00' end
from generate_series(1, 45) as position;

insert into public.member_departments (member_id, department_id)
select ('63000000-0000-4000-8000-' || lpad(position::text, 12, '0'))::uuid, '43000000-0000-4000-8000-000000000001'
from generate_series(3, 45, 3) as position;

-- Three children in the North area: two in the children's ministry (the secretary sees them), one in the Choir
-- (nobody but super admin and pastor sees that one).
insert into public.members (id, first_name, last_name, date_of_birth, status, area_id)
values
  ('63000000-0000-4000-8000-000000000101', 'KidOne', 'Kids', current_date - interval '9 years', 'active', '73000000-0000-4000-8000-000000000001'),
  ('63000000-0000-4000-8000-000000000102', 'KidTwo', 'Kids', current_date - interval '9 years', 'active', '73000000-0000-4000-8000-000000000001'),
  ('63000000-0000-4000-8000-000000000103', 'KidChoir', 'Kids', current_date - interval '9 years', 'active', '73000000-0000-4000-8000-000000000001');

insert into public.member_departments (member_id, department_id)
values
  ('63000000-0000-4000-8000-000000000101', '43000000-0000-4000-8000-000000000002'),
  ('63000000-0000-4000-8000-000000000102', '43000000-0000-4000-8000-000000000002'),
  ('63000000-0000-4000-8000-000000000103', '43000000-0000-4000-8000-000000000001');

-- Contract

-- The regex only matches because the schema comment starts with @graphql({, so the flag lands inside that directive.
do $enable_introspection$
begin
  execute format(
    'comment on schema public is %L',
    regexp_replace(obj_description('public'::regnamespace, 'pg_namespace'), '^@graphql[(][{]', '@graphql({"introspection": true, ')
  );
end
$enable_introspection$;

select is(
  pg_temp.graphql_as('secretary', $$query { __type(name: "MembersConnection") { fields { name } } }$$) #> '{data,__type,fields}' @> '[{"name": "totalCount"}]'::jsonb,
  true,
  'should offer totalCount on the Members connection that listMembers returns'
);
select is(
  (select count(*) from jsonb_array_elements(pg_temp.graphql_as('secretary', $$query { __type(name: "Query") { fields { name args { name } } } }$$) #> '{data,__type,fields}') as field,
          jsonb_array_elements(field -> 'args') as arg
   where field ->> 'name' = 'listMembers' and arg ->> 'name' in ('first', 'offset')),
  2::bigint,
  'should offer first and offset on listMembers'
);
select is(
  obj_description('public.members'::regclass, 'pg_class') ~ '^@graphql[(][{]"totalCount": [{]"enabled": true[}], "description": ".+"[}][)]$',
  true,
  'should enable totalCount on members and keep its description inside the directive'
);

-- totalCount equals what each role may read: hard numbers, and the same count read through the table with RLS

select is(pg_temp.total_as('super_admin'), '45', 'should count the 42 active adults and 3 children for the super admin');
select is(pg_temp.total_as('pastor'), '45', 'should count the 42 active adults and 3 children for the pastor');
select is(pg_temp.total_as('secretary'), '44', 'should count the 42 active adults and the 2 ministry children for the secretary, never the Choir child');
select is(pg_temp.total_as('secretary', ', pIncludeArchived: true'), '47', 'should add the 3 archived adults for the secretary when asked');
select is(pg_temp.total_as('super_admin', ', pIncludeArchived: true'), '48', 'should add the 3 archived adults for the super admin when asked');
select is(pg_temp.total_as('head_choir'), '14', 'should count only the 14 active adult Choir members for the Choir head');
select is(pg_temp.total_as('head_choir', ', pIncludeArchived: true'), '14', 'should not count the archived Choir member for the Choir head even with the flag');
select is(pg_temp.total_as('area_leader'), '21', 'should count only the 21 active adults of the North area for its leader, never its children');
select is(pg_temp.total_as('area_leader', ', pIncludeArchived: true'), '21', 'should not count the archived North member for the area leader even with the flag');
select is(pg_temp.total_as('usher'), '0', 'should count nobody for the usher');
select is(pg_temp.total_as('treasurer'), '0', 'should count nobody for the treasurer');
select is(pg_temp.total_as('content_editor'), '0', 'should count nobody for the content editor');
select is(pg_temp.total_as('pastor', '', 'aal1'), '0', 'should count nobody for the pastor before the second factor');

select is(
  (select array_agg(pg_temp.total_as(label) order by label) from actors),
  (select array_agg(pg_temp.value_as(label, 'select count(*)::text from public.members where archived_at is null') order by label) from actors),
  'should give every role a totalCount equal to the active rows RLS lets it read from members'
);
select is(
  (select array_agg(pg_temp.total_as(label, ', pIncludeArchived: true') order by label) from actors),
  (select array_agg(pg_temp.value_as(label, 'select count(*)::text from public.members') order by label) from actors),
  'should give every role a totalCount with archived rows equal to all rows RLS lets it read from members'
);

-- totalCount follows the search and filters, and not the page

select is(pg_temp.total_as('secretary', ', pSearch: "twin"'), '25', 'should count the 25 matches of a name search');
select is(pg_temp.total_as('secretary', ', pDepartmentId: "43000000-0000-4000-8000-000000000001"'), '14', 'should count the Choir filter without the hidden Choir child for the secretary');
select is(pg_temp.total_as('super_admin', ', pDepartmentId: "43000000-0000-4000-8000-000000000001"'), '15', 'should count the Choir child in the Choir filter for the super admin');
select is(pg_temp.total_as('secretary', ', pAreaId: "73000000-0000-4000-8000-000000000001"'), '23', 'should count the 21 North adults and 2 ministry children in the area filter for the secretary');
select is(pg_temp.total_as('area_leader', ', pAreaId: "73000000-0000-4000-8000-000000000001", pSearch: "adult"'), '9', 'should count search and area together for the area leader (Adult26 to Adult42, even)');
select is(pg_temp.total_as('secretary', ', pStatus: "visitor"'), '0', 'should count zero for a filter nothing matches');
select is(
  (select array_agg(distinct (pg_temp.page_as('secretary', 10, page_offset) #>> '{data,listMembers,totalCount}')) from unnest(array[0, 10, 40, 100]) as page_offset),
  array['44'],
  'should give the same totalCount on every page, including past the end'
);
select is(
  pg_temp.graphql_as('secretary', format('query { listMembers(first: 10, pSearch: "%s") { totalCount } }', repeat('a', 101))),
  '{"data": null, "errors": [{"message": "VALIDATION_FAILED"}]}'::jsonb,
  'should refuse an overlong search before counting'
);

-- Numbered pages of 10, 20 and 30: complete, in order, never overlapping

create temp table expected_order as
select pg_temp.value_as('secretary', $$select string_agg(id::text, ',' order by last_name, first_name, id) from public.list_members()$$) as ids;

select is(split_part(pg_temp.walk_as('secretary', 10), '|', 1), '10,10,10,10,4', 'should split 44 rows into four pages of 10 and one of 4');
select is(split_part(pg_temp.walk_as('secretary', 20), '|', 1), '20,20,4', 'should split 44 rows into two pages of 20 and one of 4');
select is(split_part(pg_temp.walk_as('secretary', 30), '|', 1), '30,14', 'should split 44 rows into one page of 30 and one of 14');
select is(split_part(pg_temp.walk_as('secretary', 10), '|', 2), (select ids from expected_order), 'should walk every row exactly once in last name, first name, id order with pages of 10');
select is(split_part(pg_temp.walk_as('secretary', 20), '|', 2), (select ids from expected_order), 'should walk every row exactly once in order with pages of 20');
select is(split_part(pg_temp.walk_as('secretary', 30), '|', 2), (select ids from expected_order), 'should walk every row exactly once in order with pages of 30');
select is(
  (select count(*) from unnest(string_to_array(split_part(pg_temp.walk_as('secretary', 10), '|', 2), ',')) as walked (id))
    - (select count(distinct id) from unnest(string_to_array(split_part(pg_temp.walk_as('secretary', 10), '|', 2), ',')) as walked (id)),
  0::bigint,
  'should never repeat a row across pages, even among the 25 rows that share a name'
);
select is(split_part(pg_temp.walk_as('secretary', 10), '|', 2), split_part(pg_temp.walk_as('secretary', 10), '|', 2), 'should give the same pages on a second walk');
select is(split_part(pg_temp.walk_as('area_leader', 10), '|', 1), '10,10,1', 'should page only the 21 rows the area leader may read');
select is(split_part(pg_temp.walk_as('head_choir', 20), '|', 1), '14', 'should fit the Choir head''s 14 rows on one page of 20');
select is(pg_temp.walk_as('usher', 10), '|', 'should give the usher no page at all');
select is(
  pg_temp.page_as('secretary', 10, 10) #> '{data,listMembers,edges}',
  pg_temp.graphql_as('secretary', format(
    'query { listMembers(first: 10, after: "%s", orderBy: [{ lastName: AscNullsLast }, { firstName: AscNullsLast }]) { edges { node { id } } } }',
    pg_temp.graphql_as('secretary', 'query { listMembers(first: 10, orderBy: [{ lastName: AscNullsLast }, { firstName: AscNullsLast }]) { pageInfo { endCursor } } }') #>> '{data,listMembers,pageInfo,endCursor}'
  )) #> '{data,listMembers,edges}',
  'should give the same second page by offset as by cursor'
);
select is(
  (select jsonb_agg(edge #> '{node,id}') from jsonb_array_elements(pg_temp.page_as('secretary', 20, 20) #> '{data,listMembers,edges}') as edge),
  (select jsonb_agg(edge #> '{node,id}') from (
     select edge from jsonb_array_elements(pg_temp.page_as('secretary', 10, 20) #> '{data,listMembers,edges}') as edge
     union all
     select edge from jsonb_array_elements(pg_temp.page_as('secretary', 10, 30) #> '{data,listMembers,edges}') as edge) as halves),
  'should give page 2 of 20 as pages 3 and 4 of 10'
);

-- Edges

select is(jsonb_array_length(pg_temp.page_as('secretary', 10, 44) #> '{data,listMembers,edges}'), 0, 'should return no rows for an offset equal to the total');
select is(jsonb_array_length(pg_temp.page_as('secretary', 10, 43) #> '{data,listMembers,edges}'), 1, 'should return the last row for an offset one before the total');
select is(jsonb_array_length(pg_temp.page_as('secretary', 10, 1000) #> '{data,listMembers,edges}'), 0, 'should return no rows for an offset far past the end');
select is(pg_temp.page_as('secretary', 10, 1000) #>> '{data,listMembers,totalCount}', '44', 'should still return the total for an offset past the end, so the page can offer the last page');
select is(jsonb_array_length(pg_temp.page_as('secretary', 10, 2147483647) #> '{data,listMembers,edges}'), 0, 'should return no rows for the largest offset');
select is(
  pg_temp.page_as('secretary', 10, -10),
  '{"data": null, "errors": [{"message": "`offset` must be an unsigned integer"}]}'::jsonb,
  'should refuse a negative offset'
);
select is(jsonb_array_length(pg_temp.page_as('secretary', 10, 2147483648) #> '{data,listMembers,edges}'), 0, 'should return no rows for an offset beyond a 32 bit integer (pg_graphql reads it as unsigned)');
select is(pg_temp.page_as('secretary', 10, 2147483648) #>> '{data,listMembers,totalCount}', '44', 'should still return the total for an offset beyond a 32 bit integer');
select is(jsonb_array_length(pg_temp.page_as('secretary', 31, 0) #> '{data,listMembers,edges}'), 30, 'should cap a page at 30 rows when 31 are asked for');
select is(jsonb_array_length(pg_temp.page_as('secretary', 1000, 0) #> '{data,listMembers,edges}'), 30, 'should cap a page at 30 rows when 1000 are asked for');
select is(jsonb_array_length(pg_temp.page_as('secretary', 0, 0) #> '{data,listMembers,edges}'), 0, 'should return no rows for a page size of 0');
select is(
  pg_temp.page_as('secretary', -1, 0),
  '{"data": null, "errors": [{"message": "`first` must be an unsigned integer"}]}'::jsonb,
  'should refuse a negative page size'
);
select is(jsonb_array_length(pg_temp.page_as('secretary', 15, 0) #> '{data,listMembers,edges}'), 15, 'should serve a page size outside 10, 20 and 30 as asked (the frontend offers only those three)');

select * from finish();

rollback;
