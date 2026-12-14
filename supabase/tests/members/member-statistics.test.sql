-- LBC-61 phase B (OVR-01): public.get_member_statistics and public.list_member_group_counts, the dashboard number
-- cards and charts. Proves that both run as the caller (security invoker functions over security_invoker views), so
-- every number equals what that caller can read row by row: hardcoded expectations per role from a fixture that
-- holds minors, unknown ages, an archived person, multi-department people, empty groups and month edges, plus an
-- oracle that collects the readable rows as the role and groups them as the owner. Also proves that archived people
-- never count, that empty groups are left out, the unassigned buckets, the church month whatever the session time
-- zone, two-factor fail closed, anon denied at the grant, the GraphQL operations and the 100 row page.

begin;

select plan(94);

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

-- The first day of this church month and of the next one, read once so every case uses the same clock.
create temp table clock (month_start date not null, next_month_start date not null);
insert into clock (month_start, next_month_start)
select this_month.month_start, (this_month.month_start + interval '1 month')::date
from (
  select date_trunc('month', (now() at time zone private.church_time_zone())::timestamp)::date as month_start
) as this_month;

create temp table actors (label text primary key, staff_id uuid, is_active boolean not null default true);
create temp table actor_roles (label text not null, role public.app_role not null, department_id uuid);

-- Runs one query that returns a single value as a real database role with JWT claims. Returns the value as text,
-- or '<sqlstate> <message>' when the statement is refused.
create function pg_temp.query_as(p_label text, p_query text, p_aal text default 'aal2')
returns text
language plpgsql
as $$
declare
  v_original name := current_user;
  v_db_role text := case p_label when 'anon' then 'anon' else 'authenticated' end;
  v_result text;
begin
  perform set_config('request.jwt.claims', json_build_object('aal', p_aal, 'role', v_db_role, 'sub', (select staff_id from actors where label = p_label))::text, true);
  perform set_config('role', v_db_role, true);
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

-- The number cards as the actor sees them, in one readable line.
create function pg_temp.statistics_as(p_label text, p_aal text default 'aal2')
returns text
language sql
as $$
  select pg_temp.query_as(p_label, $query$
    select format('total=%s active=%s visitors=%s new_members=%s new_visitors=%s',
      total_count, active_count, visitor_count, new_member_count, new_visitor_count)
    from public.get_member_statistics()
  $query$, p_aal);
$$;

-- The chart groups as the actor sees them: breakdown/name=count, unassigned groups named unassigned, sorted.
create function pg_temp.groups_as(p_label text, p_aal text default 'aal2')
returns text
language sql
as $$
  select pg_temp.query_as(p_label, $query$
    select coalesce(string_agg(
      format('%s/%s=%s', breakdown, coalesce(group_name, 'unassigned'), member_count), ', '
      order by breakdown::text collate "C", coalesce(group_name, 'unassigned') collate "C"
    ), '')
    from public.list_member_group_counts()
  $query$, p_aal);
$$;

-- Oracle for the cards: the same counts taken straight from the members table as the actor, under RLS.
create function pg_temp.rls_statistics_as(p_label text, p_aal text default 'aal2')
returns text
language plpgsql
as $$
declare
  v_original name := current_user;
  v_month_start date := (select month_start from clock);
  v_next_month_start date := (select next_month_start from clock);
  v_result text;
begin
  perform set_config('request.jwt.claims', json_build_object('aal', p_aal, 'role', 'authenticated', 'sub', (select staff_id from actors where label = p_label))::text, true);
  perform set_config('role', 'authenticated', true);
  select format('total=%s active=%s visitors=%s new_members=%s new_visitors=%s',
    count(*),
    count(*) filter (where members.status = 'active'),
    count(*) filter (where members.status = 'visitor'),
    count(*) filter (where members.joined_on >= v_month_start and members.joined_on < v_next_month_start),
    count(*) filter (where members.first_visit_on >= v_month_start and members.first_visit_on < v_next_month_start))
  into v_result
  from public.members
  where members.archived_at is null;
  perform set_config('role', v_original::text, true);
  perform set_config('request.jwt.claims', '', true);
  return v_result;
end;
$$;

-- Oracle for the charts: the ids of the members and department links the actor reads, collected as the actor, then
-- grouped as the owner. Equal to groups_as only when the aggregate counts exactly the readable rows.
create function pg_temp.rls_groups_as(p_label text, p_aal text default 'aal2')
returns text
language sql
as $$
  with readable as materialized (
    select
      pg_temp.query_as(p_label, 'select coalesce(array_agg(id), ''{}'')::text from public.members where archived_at is null', p_aal)::uuid[] as member_ids,
      pg_temp.query_as(p_label, 'select coalesce(array_agg(id), ''{}'')::text from public.member_departments', p_aal)::uuid[] as link_ids
  ),
  people as (
    select members.* from public.members, readable where members.id = any (readable.member_ids)
  ),
  links as (
    select member_departments.* from public.member_departments, readable where member_departments.id = any (readable.link_ids)
  ),
  grouped as (
    select 'area' as breakdown, coalesce(areas.name, 'unassigned') as name, count(*) as people
    from people left join public.areas on areas.id = people.area_id
    group by 1, 2
    union all
    select 'department', coalesce(departments.name, 'unassigned'), count(*)
    from people
    left join links on links.member_id = people.id
    left join public.departments on departments.id = links.department_id
    group by 1, 2
    union all
    select 'gender', coalesce(nullif(lower(btrim(people.gender)), ''), 'unassigned'), count(*)
    from people
    group by 1, 2
  )
  select coalesce(string_agg(format('%s/%s=%s', breakdown, name, people), ', '
    order by breakdown collate "C", name collate "C"), '')
  from grouped;
$$;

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

-- Fixture: departments (MENS holds only an archived person), areas (West holds only that archived person), actors.

insert into public.departments (id, name, is_childrens_ministry)
values
  ('43000000-0000-4000-8000-000000000001', 'Choir', false),
  ('43000000-0000-4000-8000-000000000002', 'Youth', false),
  ('43000000-0000-4000-8000-000000000003', 'Children', true),
  ('43000000-0000-4000-8000-000000000004', 'MENS', false);

insert into actors (label, staff_id, is_active)
values
  ('super_admin', '53000000-0000-4000-8000-000000000001', true),
  ('pastor', '53000000-0000-4000-8000-000000000002', true),
  ('secretary', '53000000-0000-4000-8000-000000000003', true),
  ('usher', '53000000-0000-4000-8000-000000000004', true),
  ('treasurer', '53000000-0000-4000-8000-000000000005', true),
  ('content_editor', '53000000-0000-4000-8000-000000000006', true),
  ('choir_head', '53000000-0000-4000-8000-000000000007', true),
  ('children_head', '53000000-0000-4000-8000-000000000008', true),
  ('area_leader', '53000000-0000-4000-8000-000000000009', true),
  ('leader_and_choir_head', '53000000-0000-4000-8000-000000000010', true),
  ('no_role', '53000000-0000-4000-8000-000000000011', true),
  ('inactive_super_admin', '53000000-0000-4000-8000-000000000012', false),
  ('anon', null, true);

insert into actor_roles (label, role, department_id)
values
  ('super_admin', 'super_admin', null),
  ('pastor', 'pastor', null),
  ('secretary', 'secretary', null),
  ('usher', 'usher', null),
  ('treasurer', 'treasurer', null),
  ('content_editor', 'content_editor', null),
  ('choir_head', 'department_head', '43000000-0000-4000-8000-000000000001'),
  ('children_head', 'department_head', '43000000-0000-4000-8000-000000000003'),
  ('area_leader', 'area_leader', null),
  ('leader_and_choir_head', 'area_leader', null),
  ('leader_and_choir_head', 'department_head', '43000000-0000-4000-8000-000000000001'),
  ('inactive_super_admin', 'super_admin', null);

insert into auth.users (id, aud, role, email)
select staff_id, 'authenticated', 'authenticated', label || '@test.invalid' from actors where label <> 'anon';

insert into public.staff (id, full_name, is_active)
select staff_id, label, is_active from actors where label <> 'anon';

insert into public.staff_roles (staff_id, role, department_id)
select actors.staff_id, actor_roles.role, actor_roles.department_id
from actor_roles
join actors using (label);

insert into public.areas (id, name, location, leader_staff_id)
values
  ('73000000-0000-4000-8000-000000000001', 'North', 'Demo Junction', '53000000-0000-4000-8000-000000000009'),
  ('73000000-0000-4000-8000-000000000002', 'East', 'Demo Market', '53000000-0000-4000-8000-000000000010'),
  ('73000000-0000-4000-8000-000000000003', 'West', 'Demo Estate', null);

-- People (63...01 to 63...12). Adults are born in 1980, minors ten years ago; an unknown age is a minor unless
-- adult_confirmed. The names say what each row tests. Month edges: joined on the first day (counts), on the last day
-- (counts), the day before (does not) and the first day of next month (does not).
insert into public.members (
  id, first_name, last_name, date_of_birth, adult_confirmed, gender, status, area_id, joined_on, first_visit_on
)
select v.id, v.first_name, 'Test', v.date_of_birth, v.adult_confirmed, v.gender, v.status, v.area_id, v.joined_on, v.first_visit_on
from clock
cross join lateral (
  values
    ('63000000-0000-4000-8000-000000000001'::uuid, 'AdultJoinedFirstDay', '1980-01-01'::date, false, 'female', 'active'::public.member_status, '73000000-0000-4000-8000-000000000001'::uuid, clock.month_start, null::date),
    ('63000000-0000-4000-8000-000000000002'::uuid, 'AdultJoinedNextMonth', '1980-01-01'::date, false, 'male', 'active'::public.member_status, '73000000-0000-4000-8000-000000000001'::uuid, clock.next_month_start, null::date),
    ('63000000-0000-4000-8000-000000000003'::uuid, 'AdultNoGenderVisitedThisMonth', '1980-01-01'::date, false, null, 'visitor'::public.member_status, '73000000-0000-4000-8000-000000000002'::uuid, null::date, clock.month_start + 2),
    ('63000000-0000-4000-8000-000000000004'::uuid, 'AdultTwoDepartmentsNoArea', '1980-01-01'::date, false, ' Female ', 'inactive'::public.member_status, null::uuid, '2016-01-01'::date, null::date),
    ('63000000-0000-4000-8000-000000000005'::uuid, 'AdultVisitedLastMonth', '1980-01-01'::date, false, 'MALE', 'visitor'::public.member_status, null::uuid, null::date, clock.month_start - 1),
    ('63000000-0000-4000-8000-000000000006'::uuid, 'MinorChildrenJoinedLastDay', (current_date - interval '10 years')::date, false, 'male', 'active'::public.member_status, '73000000-0000-4000-8000-000000000001'::uuid, clock.next_month_start - 1, null::date),
    ('63000000-0000-4000-8000-000000000007'::uuid, 'MinorYouth', (current_date - interval '10 years')::date, false, 'female', 'active'::public.member_status, '73000000-0000-4000-8000-000000000002'::uuid, null::date, null::date),
    ('63000000-0000-4000-8000-000000000008'::uuid, 'UnknownAgeVisitedThisMonth', null::date, false, 'female', 'visitor'::public.member_status, '73000000-0000-4000-8000-000000000001'::uuid, null::date, clock.month_start + 4),
    ('63000000-0000-4000-8000-000000000009'::uuid, 'ArchivedAdultJoinedThisMonth', '1980-01-01'::date, false, 'female', 'active'::public.member_status, '73000000-0000-4000-8000-000000000003'::uuid, clock.month_start + 5, null::date),
    ('63000000-0000-4000-8000-000000000010'::uuid, 'AdultBlankGender', '1980-01-01'::date, false, '', 'deceased'::public.member_status, '73000000-0000-4000-8000-000000000001'::uuid, null::date, null::date),
    ('63000000-0000-4000-8000-000000000011'::uuid, 'ConfirmedAdultJoinedLastMonth', null::date, true, 'male', 'active'::public.member_status, '73000000-0000-4000-8000-000000000002'::uuid, clock.month_start - 1, null::date),
    ('63000000-0000-4000-8000-000000000012'::uuid, 'AdultGenderTypedUnassigned', '1980-01-01'::date, false, 'Unassigned', 'transferred'::public.member_status, null::uuid, null::date, null::date)
) as v (id, first_name, date_of_birth, adult_confirmed, gender, status, area_id, joined_on, first_visit_on);

update public.members set archived_at = now() where id = '63000000-0000-4000-8000-000000000009';

insert into public.member_departments (member_id, department_id)
values
  ('63000000-0000-4000-8000-000000000001', '43000000-0000-4000-8000-000000000001'),
  ('63000000-0000-4000-8000-000000000003', '43000000-0000-4000-8000-000000000001'),
  ('63000000-0000-4000-8000-000000000004', '43000000-0000-4000-8000-000000000001'),
  ('63000000-0000-4000-8000-000000000004', '43000000-0000-4000-8000-000000000002'),
  ('63000000-0000-4000-8000-000000000006', '43000000-0000-4000-8000-000000000003'),
  ('63000000-0000-4000-8000-000000000007', '43000000-0000-4000-8000-000000000002'),
  ('63000000-0000-4000-8000-000000000009', '43000000-0000-4000-8000-000000000001'),
  ('63000000-0000-4000-8000-000000000009', '43000000-0000-4000-8000-000000000004');

-- Shape, security mode and grants.

select has_view('public', 'member_statistics', 'should have the member_statistics view');
select has_view('public', 'member_group_counts', 'should have the member_group_counts view');
select ok((select 'security_invoker=true' = any (reloptions) from pg_class where oid = 'public.member_statistics'::regclass), 'should run member_statistics as the caller, so the members policies apply');
select ok((select 'security_invoker=true' = any (reloptions) from pg_class where oid = 'public.member_group_counts'::regclass), 'should run member_group_counts as the caller, so the members and member_departments policies apply');
select function_returns('public', 'get_member_statistics', 'member_statistics', 'should return one member_statistics row');
select function_returns('public', 'list_member_group_counts', 'setof member_group_counts', 'should return a set of member_group_counts rows');
select ok((select not prosecdef and provolatile = 's' from pg_proc where oid = 'public.get_member_statistics()'::regprocedure), 'should make get_member_statistics a stable security invoker read');
select ok((select not prosecdef and provolatile = 's' from pg_proc where oid = 'public.list_member_group_counts()'::regprocedure), 'should make list_member_group_counts a stable security invoker read');
select ok(
  obj_description('public.get_member_statistics()'::regprocedure, 'pg_proc') is not null
  and obj_description('public.list_member_group_counts()'::regprocedure, 'pg_proc') is not null
  and obj_description('public.member_statistics'::regclass, 'pg_class') is not null
  and obj_description('public.member_group_counts'::regclass, 'pg_class') is not null,
  'should document both functions and both views for the API'
);
select is(enum_range(null::public.member_breakdown)::text, '{area,department,gender}', 'should offer the area, department and gender breakdowns');
select ok(has_type_privilege('authenticated', 'public.member_breakdown', 'USAGE') and not has_type_privilege('anon', 'public.member_breakdown', 'USAGE'), 'should keep the breakdown type out of anon''s reach, so it stays out of the public GraphQL schema');
select ok(has_table_privilege('authenticated', 'public.member_statistics', 'SELECT') and has_table_privilege('authenticated', 'public.member_group_counts', 'SELECT'), 'should let authenticated read both views, which pg_graphql needs to expose the functions');
select ok(not has_table_privilege('anon', 'public.member_statistics', 'SELECT') and not has_table_privilege('anon', 'public.member_group_counts', 'SELECT'), 'should not let anon read either view');
select ok(
  not has_table_privilege('authenticated', 'public.member_statistics', 'INSERT, UPDATE, DELETE, TRUNCATE')
  and not has_table_privilege('authenticated', 'public.member_group_counts', 'INSERT, UPDATE, DELETE, TRUNCATE'),
  'should give authenticated no write privilege on either view'
);
select ok(has_function_privilege('authenticated', 'public.get_member_statistics()', 'EXECUTE') and has_function_privilege('authenticated', 'public.list_member_group_counts()', 'EXECUTE'), 'should let authenticated call both functions');
select ok(not has_function_privilege('anon', 'public.get_member_statistics()', 'EXECUTE') and not has_function_privilege('anon', 'public.list_member_group_counts()', 'EXECUTE'), 'should not let anon call either function');
select ok(
  not has_function_privilege('anon', 'private.unassigned_group_key()', 'EXECUTE')
  and not has_function_privilege('anon', 'private.normalise_gender(text)', 'EXECUTE')
  and not has_function_privilege('anon', 'private.church_month_start()', 'EXECUTE'),
  'should keep the new helpers closed to anon'
);
select ok(not has_function_privilege('authenticated', 'private.church_time_zone()', 'EXECUTE'), 'should keep the church time zone rule value closed to app roles');
select ok((select prosecdef from pg_proc where oid = 'private.church_month_start()'::regprocedure), 'should run church_month_start as definer, the only way to reach the closed time zone value');

select is((select count(*)::integer from public.members), 12, 'should hold twelve people, one of them archived, before any role reads them');

-- Allowed roles: the exact numbers. Archived people never count; groups with no readable person are left out.

select is(pg_temp.statistics_as('super_admin'), 'total=11 active=5 visitors=3 new_members=2 new_visitors=2', 'should count every non-archived person for the super admin, minors and unknown ages included, month edges respected');
select is(pg_temp.groups_as('super_admin'), 'area/East=3, area/North=5, area/unassigned=3, department/Children=1, department/Choir=3, department/Youth=2, department/unassigned=6, gender/female=4, gender/male=4, gender/unassigned=3', 'should group everyone for the super admin, leave out West and MENS that hold only an archived person, and count a two-department person in both');
select is(pg_temp.statistics_as('pastor'), 'total=11 active=5 visitors=3 new_members=2 new_visitors=2', 'should count every non-archived person for the pastor');
select is(pg_temp.groups_as('pastor'), 'area/East=3, area/North=5, area/unassigned=3, department/Children=1, department/Choir=3, department/Youth=2, department/unassigned=6, gender/female=4, gender/male=4, gender/unassigned=3', 'should group every non-archived person for the pastor');
select is(pg_temp.statistics_as('secretary'), 'total=9 active=4 visitors=2 new_members=2 new_visitors=1', 'should count adults and the children of a children''s ministry for the secretary, never the youth minor or the unknown age');
select is(pg_temp.groups_as('secretary'), 'area/East=2, area/North=4, area/unassigned=3, department/Children=1, department/Choir=3, department/Youth=1, department/unassigned=5, gender/female=2, gender/male=4, gender/unassigned=3', 'should leave the youth minor and the unknown age out of every chart for the secretary');
select is(pg_temp.statistics_as('secretary', 'aal1'), 'total=9 active=4 visitors=2 new_members=2 new_visitors=1', 'should count the same for the secretary at aal1, a role that does not need two-factor');
select is(pg_temp.statistics_as('choir_head'), 'total=3 active=1 visitors=1 new_members=1 new_visitors=1', 'should count only the non-archived Choir for its head');
select is(pg_temp.groups_as('choir_head'), 'area/East=1, area/North=1, area/unassigned=1, department/Choir=3, gender/female=2, gender/unassigned=1', 'should show the Choir head only the Choir in the department chart, not a member''s other department');
select is(pg_temp.statistics_as('children_head'), 'total=1 active=1 visitors=0 new_members=1 new_visitors=0', 'should count the children of the ministry for its head');
select is(pg_temp.groups_as('children_head'), 'area/North=1, department/Children=1, gender/male=1', 'should group only the ministry child for the children''s ministry head');
select is(pg_temp.statistics_as('area_leader'), 'total=3 active=2 visitors=0 new_members=1 new_visitors=0', 'should count only the non-archived adults of the area leader''s own area');
select is(pg_temp.groups_as('area_leader'), 'area/North=3, department/Choir=1, department/unassigned=2, gender/female=1, gender/male=1, gender/unassigned=1', 'should show the area leader only their own area, no minor, no unknown age and no other area as zero');
select is(pg_temp.statistics_as('leader_and_choir_head'), 'total=4 active=2 visitors=1 new_members=1 new_visitors=1', 'should count the union of the Choir and the adults of the led area for a leader who also heads the Choir');
select is(pg_temp.groups_as('leader_and_choir_head'), 'area/East=2, area/North=1, area/unassigned=1, department/Choir=3, department/unassigned=1, gender/female=2, gender/male=1, gender/unassigned=1', 'should group that union, with only the department links the combined roles may read');

-- Roles that read no members get one row of zeros and no groups; two-factor roles at aal1 fail closed.

select is(pg_temp.statistics_as(cases.label, cases.aal), 'total=0 active=0 visitors=0 new_members=0 new_visitors=0', format('should give %s at %s one row of zeros', cases.label, cases.aal))
from (values ('usher', 'aal2'), ('treasurer', 'aal2'), ('content_editor', 'aal2'), ('no_role', 'aal2'), ('inactive_super_admin', 'aal2'), ('super_admin', 'aal1'), ('pastor', 'aal1')) as cases (label, aal);

select is(pg_temp.groups_as(cases.label, cases.aal), '', format('should give %s at %s no chart groups', cases.label, cases.aal))
from (values ('usher', 'aal2'), ('treasurer', 'aal2'), ('content_editor', 'aal2'), ('no_role', 'aal2'), ('inactive_super_admin', 'aal2'), ('super_admin', 'aal1'), ('pastor', 'aal1')) as cases (label, aal);

-- anon is refused at the grant, for the functions and for the views.

select is(pg_temp.query_as('anon', 'select total_count::text from public.get_member_statistics()'), '42501 permission denied for function get_member_statistics', 'should refuse anon the number cards at the grant');
select is(pg_temp.query_as('anon', 'select count(*)::text from public.list_member_group_counts()'), '42501 permission denied for function list_member_group_counts', 'should refuse anon the chart groups at the grant');
select is(pg_temp.query_as('anon', 'select total_count::text from public.member_statistics'), '42501 permission denied for view member_statistics', 'should refuse anon the member_statistics view');
select is(pg_temp.query_as('anon', 'select count(*)::text from public.member_group_counts'), '42501 permission denied for view member_group_counts', 'should refuse anon the member_group_counts view');

-- The aggregate never widens or narrows access: for every role it equals the rows that role reads from the tables.

select is(pg_temp.statistics_as(cases.label, cases.aal), pg_temp.rls_statistics_as(cases.label, cases.aal), format('should match the cards to the rows %s at %s reads from members', cases.label, cases.aal))
from (values ('super_admin', 'aal2'), ('pastor', 'aal2'), ('secretary', 'aal2'), ('choir_head', 'aal2'), ('children_head', 'aal2'), ('area_leader', 'aal2'), ('leader_and_choir_head', 'aal2'), ('usher', 'aal2'), ('treasurer', 'aal2'), ('content_editor', 'aal2'), ('no_role', 'aal2'), ('inactive_super_admin', 'aal2'), ('pastor', 'aal1')) as cases (label, aal);

select is(pg_temp.groups_as(cases.label, cases.aal), pg_temp.rls_groups_as(cases.label, cases.aal), format('should match the charts to the rows %s at %s reads from members and member_departments', cases.label, cases.aal))
from (values ('super_admin', 'aal2'), ('pastor', 'aal2'), ('secretary', 'aal2'), ('choir_head', 'aal2'), ('children_head', 'aal2'), ('area_leader', 'aal2'), ('leader_and_choir_head', 'aal2'), ('usher', 'aal2'), ('treasurer', 'aal2'), ('content_editor', 'aal2'), ('no_role', 'aal2'), ('inactive_super_admin', 'aal2'), ('pastor', 'aal1')) as cases (label, aal);

select is(pg_temp.query_as('secretary', 'select count(*)::text from public.list_members()'), '9', 'should give the secretary the same total as the member list with its default filters');
select is(pg_temp.query_as('area_leader', 'select count(*)::text from public.list_members()'), '3', 'should give the area leader the same total as the member list with its default filters');

-- Group rows: keys, names and the unassigned flag agree, and no group has a zero count.

select is(
  pg_temp.query_as('super_admin', $query$
    select bool_and(is_unassigned = (group_key = 'unassigned') and is_unassigned = (group_name is null) and member_count >= 1)::text
    from public.list_member_group_counts()
  $query$),
  'true',
  'should flag exactly the unassigned groups, name every other group, and never return a zero count'
);
select is(pg_temp.query_as('super_admin', $query$select string_agg(group_key, ',' order by group_key) from public.list_member_group_counts() where breakdown = 'area'$query$), '73000000-0000-4000-8000-000000000001,73000000-0000-4000-8000-000000000002,unassigned', 'should key area groups by area id and the unassigned group by the unassigned key');
select is(pg_temp.query_as('super_admin', $query$select string_agg(group_key, ',' order by group_key) from public.list_member_group_counts() where breakdown = 'gender'$query$), 'female,male,unassigned', 'should key gender groups by the trimmed lower case gender, with blank, null and a typed Unassigned in the unassigned group');

-- The month: the church month, whatever the session time zone.

select is(pg_temp.query_as('secretary', 'select month_starts_on::text from public.get_member_statistics()'), (select month_start::text from clock), 'should report the first day of the current church month');
set local timezone = 'Pacific/Kiritimati';
select is(pg_temp.statistics_as('super_admin') || ' ' || pg_temp.query_as('super_admin', 'select month_starts_on::text from public.get_member_statistics()'), 'total=11 active=5 visitors=3 new_members=2 new_visitors=2 ' || (select month_start::text from clock), 'should count the same month for the super admin when the session is at UTC+14');
set local timezone = 'Pacific/Pago_Pago';
select is(pg_temp.statistics_as('super_admin') || ' ' || pg_temp.query_as('super_admin', 'select month_starts_on::text from public.get_member_statistics()'), 'total=11 active=5 visitors=3 new_members=2 new_visitors=2 ' || (select month_start::text from clock), 'should count the same month for the super admin when the session is at UTC-11');
set local timezone to default;

-- GraphQL: the operations the dashboard calls.

select is(
  pg_temp.graphql_as('secretary', '{ getMemberStatistics { totalCount activeCount visitorCount newMemberCount newVisitorCount } }') -> 'data' -> 'getMemberStatistics',
  '{"totalCount": 9, "activeCount": 4, "visitorCount": 2, "newMemberCount": 2, "newVisitorCount": 1}'::jsonb,
  'should return the secretary''s cards through getMemberStatistics'
);
select is(
  pg_temp.graphql_as('area_leader', '{ listMemberGroupCounts(filter: { breakdown: { eq: area } }) { edges { node { groupName isUnassigned memberCount } } } }') -> 'data' -> 'listMemberGroupCounts' -> 'edges',
  '[{"node": {"groupName": "North", "isUnassigned": false, "memberCount": 3}}]'::jsonb,
  'should return only the area leader''s own area through listMemberGroupCounts filtered on breakdown'
);
select is(
  pg_temp.graphql_as('choir_head', '{ memberGroupCountsCollection(orderBy: [{ breakdown: AscNullsLast }, { groupKey: AscNullsLast }]) { edges { node { breakdown groupKey groupName isUnassigned memberCount } } } }') #> '{data,memberGroupCountsCollection,edges}',
  pg_temp.graphql_as('choir_head', '{ listMemberGroupCounts(orderBy: [{ breakdown: AscNullsLast }, { groupKey: AscNullsLast }]) { edges { node { breakdown groupKey groupName isUnassigned memberCount } } } }') #> '{data,listMemberGroupCounts,edges}',
  'should give the Choir head the same rows from the memberGroupCountsCollection view collection as from listMemberGroupCounts'
);
select is(
  pg_temp.graphql_as('anon', '{ getMemberStatistics { totalCount } }') #>> '{errors,0,message}',
  'Unknown field "getMemberStatistics" on type Query',
  'should not offer the number cards to anon through GraphQL'
);
select is(
  pg_temp.graphql_as('anon', '{ listMemberGroupCounts { edges { node { memberCount } } } }') #>> '{errors,0,message}',
  'Unknown field "listMemberGroupCounts" on type Query',
  'should not offer the chart groups to anon through GraphQL'
);
select isnt(
  pg_temp.graphql_as('super_admin', 'mutation { deleteFromMemberGroupCountsCollection(atMost: 1) { affectedCount } }') -> 'errors',
  null,
  'should offer no mutation on the statistics views'
);

-- Paging: more groups than pg_graphql's default 30 rows still come back in one page of up to 100.

insert into public.areas (id, name, location)
select ('73000000-0000-4000-8000-' || lpad((100 + extra.position)::text, 12, '0'))::uuid, 'Extra Area ' || extra.position, 'Demo Place'
from generate_series(1, 35) as extra (position);

insert into public.members (first_name, last_name, date_of_birth, status, area_id)
select 'ExtraAdult', 'Test', '1980-01-01', 'active', ('73000000-0000-4000-8000-' || lpad((100 + extra.position)::text, 12, '0'))::uuid
from generate_series(1, 35) as extra (position);

select is(
  jsonb_array_length(pg_temp.graphql_as('super_admin', '{ listMemberGroupCounts(filter: { breakdown: { eq: area } }) { edges { node { groupKey } } } }') -> 'data' -> 'listMemberGroupCounts' -> 'edges'),
  38,
  'should return all 38 area groups in one page, above the 30 row default'
);

select * from finish();

rollback;
