-- LBC-43: an usher may record or change a service's headcount only until the end of the seventh church calendar day
-- after the service day (private.usher_edit_window_days(), in private.church_time_zone()). After that the call is
-- refused with AUTH_FORBIDDEN, also for a first count; the super admin and secretary are not limited; future services
-- stay open. Service times are computed from the transaction's now() in the church time zone, so the boundaries are
-- exact on any day. Every actor runs through pg_temp.error_as(), which returns 'ok <rows>' or '<sqlstate> <message>'.

begin;

select plan(32);

-- Fixture: start from an empty model so the demo seed cannot influence the results.
set local session_replication_role = replica;
delete from public.attendance_checkins;
delete from public.attendance_counts;
delete from public.program_participants;
delete from public.services;
delete from public.programs;
delete from public.staff_roles;
delete from public.staff;
set local session_replication_role = origin;

create temp table actors (label text primary key, staff_id uuid);
create temp table actor_roles (label text not null, role public.app_role not null);

insert into actors (label)
values ('super_admin'), ('secretary'), ('usher'), ('usher_and_pastor'), ('usher_and_secretary'), ('treasurer');

insert into actor_roles (label, role)
values
  ('super_admin', 'super_admin'), ('secretary', 'secretary'), ('usher', 'usher'), ('treasurer', 'treasurer'),
  ('usher_and_pastor', 'usher'), ('usher_and_pastor', 'pastor'),
  ('usher_and_secretary', 'usher'), ('usher_and_secretary', 'secretary');

update actors
set staff_id = ('5b000000-0000-4000-8000-' || lpad(numbered.position::text, 12, '0'))::uuid
from (select label, row_number() over (order by label) as position from actors) as numbered
where actors.label = numbered.label;

insert into auth.users (id, aud, role, email)
select staff_id, 'authenticated', 'authenticated', label || '@test.invalid' from actors;

insert into public.staff (id, full_name, is_active)
select staff_id, label, true from actors;

insert into public.staff_roles (staff_id, role)
select actors.staff_id, actor_roles.role
from actor_roles
join actors using (label);

create function pg_temp.run_as(p_label text, p_statement text)
returns bigint
language plpgsql
as $$
declare
  v_original name := current_user;
  v_rows bigint;
begin
  perform set_config('request.jwt.claims', json_build_object('aal', 'aal2', 'role', 'authenticated', 'sub', (select staff_id from actors where label = p_label))::text, true);
  perform set_config('role', 'authenticated', true);
  execute p_statement;
  get diagnostics v_rows = row_count;
  perform set_config('role', v_original::text, true);
  perform set_config('request.jwt.claims', '', true);
  return v_rows;
end;
$$;

create function pg_temp.error_as(p_label text, p_statement text)
returns text
language plpgsql
as $$
begin
  return 'ok ' || pg_temp.run_as(p_label, p_statement);
exception when others then
  return sqlstate || ' ' || sqlerrm;
end;
$$;

create function pg_temp.record_as(p_label text, p_service_name text, p_men integer)
returns text
language sql
as $$
  select pg_temp.error_as(p_label, format(
    'select * from public.record_attendance_counts(%L, %s, 1, 1, 1)',
    (select id from public.services where name = p_service_name), p_men));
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

-- The instant at p_local_time on the church calendar day p_days_ago days before today, in the church time zone.
create function pg_temp.church_instant(p_days_ago integer, p_local_time time)
returns timestamptz
language sql
stable
as $$
  select (((now() at time zone private.church_time_zone())::date - p_days_ago) + p_local_time)
    at time zone private.church_time_zone();
$$;

-- Services, keyed by name. Day 7 is the last day of the window, day 8 the first day after it.
insert into public.services (name, type, starts_at)
values
  ('Yesterday', 'special', pg_temp.church_instant(1, '10:00')),
  ('Day7Start', 'special', pg_temp.church_instant(7, '00:00')),
  ('Day7End', 'special', pg_temp.church_instant(7, '23:59:59.999999')),
  ('Day8End', 'special', pg_temp.church_instant(8, '23:59:59.999999')),
  ('Day8Start', 'special', pg_temp.church_instant(8, '00:00')),
  ('OldWithCount', 'sunday', pg_temp.church_instant(30, '08:00')),
  ('OldNoCount', 'sunday', pg_temp.church_instant(31, '08:00')),
  ('OldForSecretaryUsher', 'sunday', pg_temp.church_instant(32, '08:00')),
  ('NextMonth', 'special', now() + interval '30 days');

insert into public.attendance_counts (service_id, men, women, children, visitors, recorded_by)
select id, 10, 20, 30, 4, (select staff_id from actors where label = 'usher')
from public.services
where name = 'OldWithCount';

create temp table old_count as
select attendance_counts.id
from public.attendance_counts
join public.services on services.id = attendance_counts.service_id
where services.name = 'OldWithCount';

-- The rule value
select is(private.usher_edit_window_days(), 7, 'should keep the usher edit window at seven days');
select is((select provolatile from pg_proc where oid = 'private.usher_edit_window_days()'::regprocedure), 'i', 'should declare the window constant immutable');
select is(has_function_privilege('authenticated', 'private.is_within_usher_edit_window(timestamptz)', 'execute'), false, 'should not let app roles call the window helper directly');

-- Usher inside the window, the boundary and the future
select is(pg_temp.record_as('usher', 'Yesterday', 1), 'ok 1', 'should let an usher record a service from yesterday');
select is(pg_temp.record_as('usher', 'Yesterday', 2), 'ok 1', 'should let an usher change a count inside the window');
select is(pg_temp.record_as('usher', 'Day7Start', 1), 'ok 1', 'should let an usher record a service from the start of the seventh day before today');
select is(pg_temp.record_as('usher', 'Day7End', 1), 'ok 1', 'should let an usher record a service from the last instant of the seventh day before today');
select is(pg_temp.record_as('usher', 'NextMonth', 1), 'ok 1', 'should let an usher record a future service');

-- Usher outside the window
select is(pg_temp.record_as('usher', 'Day8End', 1), 'P0001 AUTH_FORBIDDEN', 'should refuse an usher for a service from the last instant of the eighth day before today');
select is(pg_temp.record_as('usher', 'Day8Start', 1), 'P0001 AUTH_FORBIDDEN', 'should refuse an usher for a service from the start of the eighth day before today');
select is(pg_temp.record_as('usher', 'OldNoCount', 1), 'P0001 AUTH_FORBIDDEN', 'should refuse an usher creating the first count of an old service');
select is(pg_temp.record_as('usher', 'OldWithCount', 99), 'P0001 AUTH_FORBIDDEN', 'should refuse an usher changing the count of an old service');
select is(pg_temp.record_as('usher_and_pastor', 'Day8End', 1), 'P0001 AUTH_FORBIDDEN', 'should refuse an usher who is also pastor outside the window');
select is(
  (select count(*) from public.attendance_counts join public.services on services.id = attendance_counts.service_id where services.name in ('Day8End', 'Day8Start', 'OldNoCount')),
  0::bigint, 'should create no count row for a refused usher');
select is((select men from public.attendance_counts where id = (select id from old_count)), 10, 'should keep the old count after a refused usher');
select is((select count(*) from audit.log where record_id = (select id from old_count) and action = 'UPDATE'), 0::bigint, 'should write no audit row for a refused usher');

-- The window follows the church time zone, not the session time zone
set local timezone = 'Pacific/Kiritimati';
select is(pg_temp.record_as('usher', 'Day7End', 2), 'ok 1', 'should keep the last day open when the session is UTC+14');
select is(pg_temp.record_as('usher', 'Day8End', 2), 'P0001 AUTH_FORBIDDEN', 'should keep the eighth day closed when the session is UTC+14');
set local timezone = 'Etc/GMT+12';
select is(pg_temp.record_as('usher', 'Day7Start', 2), 'ok 1', 'should keep the last day open when the session is UTC-12');
select is(pg_temp.record_as('usher', 'Day8End', 2), 'P0001 AUTH_FORBIDDEN', 'should keep the eighth day closed when the session is UTC-12');
reset timezone;

-- Secretary and super admin anywhere
select is(pg_temp.record_as('secretary', 'OldNoCount', 5), 'ok 1', 'should let the secretary create the first count of an old service');
select is(pg_temp.record_as('super_admin', 'OldWithCount', 11), 'ok 1', 'should let the super admin change the count of an old service');
select is(pg_temp.record_as('secretary', 'OldWithCount', 12), 'ok 1', 'should let the secretary change the count of an old service');
select is(pg_temp.record_as('usher_and_secretary', 'OldForSecretaryUsher', 1), 'ok 1', 'should let an usher who is also secretary record an old service');
select is(pg_temp.record_as('super_admin', 'NextMonth', 3), 'ok 1', 'should let the super admin record a future service');
select is(pg_temp.record_as('treasurer', 'Yesterday', 1), 'P0001 AUTH_FORBIDDEN', 'should still refuse the treasurer inside the window');

-- Audit history of the old count: the fixture insert, then the super admin and the secretary, nothing from the usher
select is(
  (select array_agg(action order by id) from audit.log where record_id = (select id from old_count)),
  array['INSERT', 'UPDATE', 'UPDATE'], 'should keep the full audit history of a count changed after the window');
select is(
  (select array_agg(actor_id order by id) from audit.log where record_id = (select id from old_count) and action = 'UPDATE'),
  array[(select staff_id from actors where label = 'super_admin'), (select staff_id from actors where label = 'secretary')],
  'should attribute each late change to the office user who made it');
select is(
  (select array_agg((old_data ->> 'men') || '>' || (new_data ->> 'men') order by id) from audit.log where record_id = (select id from old_count) and action = 'UPDATE'),
  array['10>11', '11>12'], 'should keep every earlier value in the audit log');

-- GraphQL surfaces the code
select is(
  pg_temp.graphql_as('usher', format('mutation { recordAttendanceCounts(pServiceId: "%s", pMen: 1, pWomen: 1, pChildren: 1, pVisitors: 1) { men } }', (select id from public.services where name = 'Day8End'))) #>> '{errors,0,message}',
  'AUTH_FORBIDDEN', 'should return AUTH_FORBIDDEN through recordAttendanceCounts to an usher outside the window');
select is(
  pg_temp.graphql_as('usher', format('mutation { recordAttendanceCounts(pServiceId: "%s", pMen: 4, pWomen: 1, pChildren: 1, pVisitors: 1) { men } }', (select id from public.services where name = 'Day7End'))) #>> '{data,recordAttendanceCounts,men}',
  '4', 'should record through recordAttendanceCounts for an usher inside the window');
select is(
  pg_temp.graphql_as('secretary', format('mutation { recordAttendanceCounts(pServiceId: "%s", pMen: 6, pWomen: 1, pChildren: 1, pVisitors: 1) { men } }', (select id from public.services where name = 'Day8End'))) #>> '{data,recordAttendanceCounts,men}',
  '6', 'should record through recordAttendanceCounts for the secretary outside the window');

select * from finish();
rollback;
