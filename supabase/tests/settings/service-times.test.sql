-- LBC-45 (SET-01, ATT-02): the service_times table, its constraints, RLS and MFA policies, audit trail,
-- generate_recurring_services_from_settings, and GraphQL access.
-- Every actor runs through pg_temp.as_actor(), which returns the single value of a query, 'ok <rows>' for other
-- statements, or '<sqlstate> <message>' when the statement is refused.

begin;

select plan(76);

-- 1. Demo seed rows exist before the test clears fixture tables.

select is(
  (select count(*) from public.service_times where is_active = true),
  3::bigint,
  'should seed three active demo service times'
);
select is(
  (select string_agg(name, ',' order by day_of_week, starts_at_time, name) from public.service_times),
  'Wednesday Bible Study,Sunday First Service,Sunday Second Service',
  'should seed the expected demo service time names'
);

-- Fixture reset inside the transaction so tests are deterministic and unaffected by prior runs.
set local session_replication_role = replica;
delete from public.attendance_checkins;
delete from public.attendance_counts;
delete from public.services;
delete from public.service_times;
set local session_replication_role = origin;

update public.settings set time_zone = 'Africa/Accra';

create temp table actors (label text primary key, staff_id uuid, is_active boolean not null default true);
create temp table actor_roles (label text not null, role public.app_role not null);

insert into actors (label, staff_id, is_active)
values
  ('super_admin', '5d000000-0000-4000-8000-000000000001', true),
  ('pastor', '5d000000-0000-4000-8000-000000000002', true),
  ('treasurer', '5d000000-0000-4000-8000-000000000003', true),
  ('secretary', '5d000000-0000-4000-8000-000000000004', true),
  ('usher', '5d000000-0000-4000-8000-000000000005', true),
  ('department_head', '5d000000-0000-4000-8000-000000000006', true),
  ('content_editor', '5d000000-0000-4000-8000-000000000007', true),
  ('area_leader', '5d000000-0000-4000-8000-000000000008', true),
  ('no_role', '5d000000-0000-4000-8000-000000000009', true),
  ('inactive_super_admin', '5d000000-0000-4000-8000-000000000010', false),
  ('outsider', '5d000000-0000-4000-8000-000000000011', true),
  ('anon', null, true);

insert into actor_roles (label, role)
values
  ('super_admin', 'super_admin'), ('pastor', 'pastor'), ('treasurer', 'treasurer'), ('secretary', 'secretary'),
  ('usher', 'usher'), ('department_head', 'department_head'), ('content_editor', 'content_editor'),
  ('area_leader', 'area_leader'), ('inactive_super_admin', 'super_admin');

insert into auth.users (id, aud, role, email)
select staff_id, 'authenticated', 'authenticated', 'lbc45-' || label || '@test.invalid'
from actors where staff_id is not null;

insert into public.staff (id, full_name, is_active)
select staff_id, label, is_active from actors where staff_id is not null and label <> 'outsider';

insert into public.departments (id, name) values ('5d000000-0000-4000-8000-0000000000d1', 'LBC-45 Test Department');

insert into public.staff_roles (staff_id, role, department_id)
select actors.staff_id, actor_roles.role,
  case when actor_roles.role = 'department_head' then '5d000000-0000-4000-8000-0000000000d1'::uuid end
from actor_roles
join actors using (label);

create function pg_temp.as_actor(p_label text, p_statement text, p_aal text default 'aal2')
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
    if p_statement ~* '^\s*(select|with)' then
      execute p_statement into v_result;
    else
      execute p_statement;
      get diagnostics v_rows = row_count;
      v_result := 'ok ' || v_rows;
    end if;
  exception when others then
    v_result := sqlstate || ' ' || sqlerrm;
  end;
  perform set_config('role', v_original::text, true);
  perform set_config('request.jwt.claims', '', true);
  return v_result;
end;
$$;

create function pg_temp.generate_as(p_label text, p_weeks text, p_aal text default 'aal2')
returns text
language sql
as $$
  select pg_temp.as_actor(p_label, format('select public.generate_recurring_services_from_settings(%s)::text', p_weeks), p_aal);
$$;

-- 2. Schema and CHECK constraints

select throws_ok(
  $$insert into public.service_times (name, day_of_week, starts_at_time, type) values ('   ', 7, '08:00', 'sunday')$$,
  '23514', null, 'should reject a blank service time name'
);
select throws_ok(
  format($$insert into public.service_times (name, day_of_week, starts_at_time, type) values (%L, 7, '08:00', 'sunday')$$, repeat('n', 201)),
  '23514', null, 'should reject a service time name longer than 200 characters'
);
select lives_ok(
  format($$insert into public.service_times (name, day_of_week, starts_at_time, type) values (%L, 7, '08:00', 'sunday')$$, repeat('n', 200)),
  'should accept a service time name of exactly 200 characters'
);
select throws_ok(
  $$insert into public.service_times (name, day_of_week, starts_at_time, type) values ('Zero day', 0, '18:00', 'midweek')$$,
  '23514', null, 'should reject day_of_week 0'
);
select throws_ok(
  $$insert into public.service_times (name, day_of_week, starts_at_time, type) values ('Eight day', 8, '18:00', 'midweek')$$,
  '23514', null, 'should reject day_of_week 8'
);
select lives_ok(
  $$insert into public.service_times (name, day_of_week, starts_at_time, type)
    select 'Midweek ' || d, d, '18:00', 'midweek' from generate_series(1, 7) as d$$,
  'should accept day_of_week 1 through 7 for midweek services'
);
select throws_ok(
  $$insert into public.service_times (name, day_of_week, starts_at_time, type) values ('Special', 7, '09:00', 'special')$$,
  '23514', null, 'should reject type special'
);
select throws_ok(
  $$insert into public.service_times (name, day_of_week, starts_at_time, type) values ('Program', 7, '09:00', 'program')$$,
  '23514', null, 'should reject type program'
);
select throws_ok(
  $$insert into public.service_times (name, day_of_week, starts_at_time, type) values ('Invalid', 7, '09:00', 'invalid_type')$$,
  '22P02', null, 'should reject an invalid service_type enum value'
);
select throws_ok(
  $$insert into public.service_times (name, day_of_week, starts_at_time, type) values ('Bad Sunday', 3, '08:00', 'sunday')$$,
  '23514', null, 'should reject a sunday service on a weekday other than 7'
);
select lives_ok(
  $$insert into public.service_times (id, name, day_of_week, starts_at_time, type)
    values ('5d000000-0000-4000-8000-000000000101', 'Good Sunday', 7, '09:30', 'sunday')$$,
  'should accept a sunday service on day_of_week 7'
);

set local session_replication_role = replica;
update public.service_times
set updated_at = '2020-01-01 00:00:00+00'
where id = '5d000000-0000-4000-8000-000000000101';
set local session_replication_role = origin;

update public.service_times
set name = 'Updated Sunday'
where id = '5d000000-0000-4000-8000-000000000101';

select ok(
  (select updated_at > '2020-01-01 00:00:00+00' from public.service_times where id = '5d000000-0000-4000-8000-000000000101'),
  'should maintain updated_at on update'
);

delete from public.service_times;

-- 3. RLS and MFA access matrix

insert into public.service_times (id, name, day_of_week, starts_at_time, type, is_active)
values ('5d000000-0000-4000-8000-000000000201', 'Fixture Sunday', 7, '08:00', 'sunday', true);

select results_eq(
  $$select label, pg_temp.as_actor(label, 'select count(*) from public.service_times')
    from actors where label in ('super_admin', 'pastor', 'treasurer', 'secretary', 'usher', 'department_head', 'content_editor', 'area_leader', 'no_role', 'inactive_super_admin', 'outsider')
    order by label$$,
  $$values ('area_leader', '0'), ('content_editor', '0'), ('department_head', '0'), ('inactive_super_admin', '0'),
      ('no_role', '0'), ('outsider', '0'), ('pastor', '1'), ('secretary', '1'), ('super_admin', '1'),
      ('treasurer', '0'), ('usher', '0')$$,
  'should let super_admin, secretary and pastor read service_times and hide them from every other role'
);

select is(pg_temp.as_actor('super_admin', 'select count(*) from public.service_times', 'aal1'), '0',
  'should hide service_times from a super admin at aal1');
select is(pg_temp.as_actor('pastor', 'select count(*) from public.service_times', 'aal1'), '0',
  'should hide service_times from a pastor at aal1');
select is(pg_temp.as_actor('secretary', 'select count(*) from public.service_times', 'aal1'), '1',
  'should let a secretary read service_times at aal1');

insert into public.service_times (id, name, day_of_week, starts_at_time, type, is_active)
values ('5d000000-0000-4000-8000-000000000209', 'Hidden Inactive Service', 5, '19:00', 'midweek', false);

select is(
  pg_temp.as_actor('anon', $$select format('%s|%s|%s|%s|%s', id, name, day_of_week, to_char(starts_at_time, 'HH24:MI'), type) from public.service_times$$),
  '5d000000-0000-4000-8000-000000000201|Fixture Sunday|7|08:00|sunday',
  'should let anon read public columns of active service times');
select is(pg_temp.as_actor('anon', 'select count(*) from public.service_times'), '1',
  'should hide inactive service times from anon');
select is(pg_temp.as_actor('anon', 'select is_active::text from public.service_times'),
  '42501 permission denied for table service_times',
  'should deny anon select on is_active');
select is(pg_temp.as_actor('anon', 'select created_at::text from public.service_times'),
  '42501 permission denied for table service_times',
  'should deny anon select on created_at');
select is(pg_temp.as_actor('anon', 'select updated_at::text from public.service_times'),
  '42501 permission denied for table service_times',
  'should deny anon select on updated_at');

delete from public.service_times where id = '5d000000-0000-4000-8000-000000000209';

-- INSERT matrix
select is(
  pg_temp.as_actor('super_admin', $$insert into public.service_times (id, name, day_of_week, starts_at_time, type) values ('5d000000-0000-4000-8000-000000000202', 'Admin Insert', 7, '10:30', 'sunday')$$),
  'ok 1', 'should let a super admin at aal2 insert a service time'
);
select is(
  pg_temp.as_actor('secretary', $$insert into public.service_times (id, name, day_of_week, starts_at_time, type) values ('5d000000-0000-4000-8000-000000000203', 'Secretary Insert', 3, '18:00', 'midweek')$$),
  'ok 1', 'should let a secretary at aal2 insert a service time'
);
select is(
  pg_temp.as_actor('secretary', $$insert into public.service_times (id, name, day_of_week, starts_at_time, type) values ('5d000000-0000-4000-8000-000000000204', 'Secretary AAL1', 5, '19:00', 'midweek')$$, 'aal1'),
  'ok 1', 'should let a secretary at aal1 insert a service time'
);
select results_eq(
  $$select label, pg_temp.as_actor(label, format('insert into public.service_times (name, day_of_week, starts_at_time, type) values (%L, 7, ''08:00'', ''sunday'')', label))
    from actors where label in ('pastor', 'treasurer', 'usher', 'department_head', 'content_editor', 'area_leader', 'no_role', 'inactive_super_admin', 'outsider')
    order by label$$,
  $$values
      ('area_leader', '42501 new row violates row-level security policy for table "service_times"'),
      ('content_editor', '42501 new row violates row-level security policy for table "service_times"'),
      ('department_head', '42501 new row violates row-level security policy for table "service_times"'),
      ('inactive_super_admin', '42501 new row violates row-level security policy for table "service_times"'),
      ('no_role', '42501 new row violates row-level security policy for table "service_times"'),
      ('outsider', '42501 new row violates row-level security policy for table "service_times"'),
      ('pastor', '42501 new row violates row-level security policy for table "service_times"'),
      ('treasurer', '42501 new row violates row-level security policy for table "service_times"'),
      ('usher', '42501 new row violates row-level security policy for table "service_times"')$$,
  'should refuse service_times inserts to every role except super_admin and secretary'
);
select is(
  pg_temp.as_actor('super_admin', $$insert into public.service_times (name, day_of_week, starts_at_time, type) values ('Denied AAL1', 7, '08:00', 'sunday')$$, 'aal1'),
  '42501 new row violates row-level security policy for table "service_times"',
  'should refuse service_times inserts to a super admin at aal1'
);
select is(
  pg_temp.as_actor('anon', $$insert into public.service_times (name, day_of_week, starts_at_time, type) values ('Anon Insert', 7, '08:00', 'sunday')$$),
  '42501 permission denied for table service_times',
  'should refuse service_times inserts to anon'
);

-- UPDATE matrix
select results_eq(
  $$select label, pg_temp.as_actor(label, 'update public.service_times set name = ''Hijacked'' where id = ''5d000000-0000-4000-8000-000000000201''')
    from actors where label in ('pastor', 'treasurer', 'usher', 'department_head', 'content_editor', 'area_leader', 'no_role', 'inactive_super_admin', 'outsider')
    order by label$$,
  $$values ('area_leader', 'ok 0'), ('content_editor', 'ok 0'), ('department_head', 'ok 0'),
      ('inactive_super_admin', 'ok 0'), ('no_role', 'ok 0'), ('outsider', 'ok 0'), ('pastor', 'ok 0'),
      ('treasurer', 'ok 0'), ('usher', 'ok 0')$$,
  'should refuse service_times updates to every role except super_admin and secretary'
);
select is(
  pg_temp.as_actor('super_admin', $$update public.service_times set name = 'AAL1 Update' where id = '5d000000-0000-4000-8000-000000000201'$$, 'aal1'),
  'ok 0', 'should refuse service_times updates to a super admin at aal1'
);
select is(
  pg_temp.as_actor('anon', $$update public.service_times set name = 'Anon Update' where id = '5d000000-0000-4000-8000-000000000201'$$),
  '42501 permission denied for table service_times',
  'should refuse service_times updates to anon'
);
select is(
  pg_temp.as_actor('secretary', $$update public.service_times set name = 'Secretary Updated' where id = '5d000000-0000-4000-8000-000000000202'$$, 'aal1'),
  'ok 1', 'should let a secretary at aal1 update a service time'
);
select is(
  pg_temp.as_actor('super_admin', $$update public.service_times set name = 'Admin Updated' where id = '5d000000-0000-4000-8000-000000000203'$$),
  'ok 1', 'should let a super admin at aal2 update a service time'
);

-- DELETE matrix
select results_eq(
  $$select label, pg_temp.as_actor(label, 'delete from public.service_times where id = ''5d000000-0000-4000-8000-000000000201''')
    from actors where label in ('pastor', 'treasurer', 'usher', 'department_head', 'content_editor', 'area_leader', 'no_role', 'inactive_super_admin', 'outsider')
    order by label$$,
  $$values ('area_leader', 'ok 0'), ('content_editor', 'ok 0'), ('department_head', 'ok 0'),
      ('inactive_super_admin', 'ok 0'), ('no_role', 'ok 0'), ('outsider', 'ok 0'), ('pastor', 'ok 0'),
      ('treasurer', 'ok 0'), ('usher', 'ok 0')$$,
  'should refuse service_times deletes to every role except super_admin and secretary'
);
select is(
  pg_temp.as_actor('super_admin', $$delete from public.service_times where id = '5d000000-0000-4000-8000-000000000201'$$, 'aal1'),
  'ok 0', 'should refuse service_times deletes to a super admin at aal1'
);
select is(
  pg_temp.as_actor('anon', $$delete from public.service_times where id = '5d000000-0000-4000-8000-000000000201'$$),
  '42501 permission denied for table service_times',
  'should refuse service_times deletes to anon'
);
select is(
  pg_temp.as_actor('secretary', $$delete from public.service_times where id = '5d000000-0000-4000-8000-000000000204'$$, 'aal1'),
  'ok 1', 'should let a secretary at aal1 delete a service time'
);
select is(
  pg_temp.as_actor('super_admin', $$delete from public.service_times where id = '5d000000-0000-4000-8000-000000000202'$$),
  'ok 1', 'should let a super admin at aal2 delete a service time'
);

-- 4. Audit trail

select ok(
  exists (
    select 1 from audit.log
    where table_name = 'service_times'
      and record_id = '5d000000-0000-4000-8000-000000000202'
      and action = 'INSERT'
      and actor_id = '5d000000-0000-4000-8000-000000000001'
  ),
  'should audit service_times INSERT with the super admin as actor'
);
select ok(
  exists (
    select 1 from audit.log
    where table_name = 'service_times'
      and record_id = '5d000000-0000-4000-8000-000000000202'
      and action = 'UPDATE'
      and actor_id = '5d000000-0000-4000-8000-000000000004'
      and 'name' = any (changed_fields)
  ),
  'should audit service_times UPDATE with the secretary as actor and changed_fields'
);
select ok(
  exists (
    select 1 from audit.log
    where table_name = 'service_times'
      and record_id = '5d000000-0000-4000-8000-000000000202'
      and action = 'DELETE'
      and actor_id = '5d000000-0000-4000-8000-000000000001'
  ),
  'should audit service_times DELETE with the super admin as actor'
);

-- 5. generate_recurring_services_from_settings(p_weeks)

delete from public.services;
delete from public.service_times;

select results_eq(
  $$select label, pg_temp.generate_as(label, '2')
    from actors where label in ('pastor', 'treasurer', 'usher', 'department_head', 'content_editor', 'area_leader', 'no_role', 'inactive_super_admin', 'outsider')
    order by label$$,
  $$values ('area_leader', 'P0001 AUTH_FORBIDDEN'), ('content_editor', 'P0001 AUTH_FORBIDDEN'),
      ('department_head', 'P0001 AUTH_FORBIDDEN'), ('inactive_super_admin', 'P0001 AUTH_FORBIDDEN'),
      ('no_role', 'P0001 AUTH_FORBIDDEN'), ('outsider', 'P0001 AUTH_FORBIDDEN'), ('pastor', 'P0001 AUTH_FORBIDDEN'),
      ('treasurer', 'P0001 AUTH_FORBIDDEN'), ('usher', 'P0001 AUTH_FORBIDDEN')$$,
  'should refuse generate_recurring_services_from_settings to every role except super_admin and secretary'
);
select is(pg_temp.generate_as('super_admin', '2', 'aal1'), 'P0001 AUTH_FORBIDDEN',
  'should refuse generate_recurring_services_from_settings to a super admin at aal1');
select is(pg_temp.generate_as('pastor', '2', 'aal1'), 'P0001 AUTH_FORBIDDEN',
  'should refuse generate_recurring_services_from_settings to a pastor at aal1');
select is(pg_temp.generate_as('anon', '2'),
  '42501 permission denied for function generate_recurring_services_from_settings',
  'should refuse generate_recurring_services_from_settings to anon');

-- Validation when no active rows exist
select is(pg_temp.generate_as('super_admin', '0'), 'P0001 VALIDATION_FAILED',
  'should reject p_weeks = 0 even when no service times are active');
select is(pg_temp.generate_as('super_admin', '-1'), 'P0001 VALIDATION_FAILED',
  'should reject p_weeks = -1 even when no service times are active');
select is(pg_temp.generate_as('super_admin', '27'), 'P0001 VALIDATION_FAILED',
  'should reject p_weeks = 27 even when no service times are active');

select is(pg_temp.generate_as('super_admin', 'null'), '0',
  'should return 0 when no service times exist');
select is((select count(*) from public.services), 0::bigint,
  'should create no services when no service times exist');

insert into public.service_times (name, day_of_week, starts_at_time, type, is_active)
values ('Inactive Friday', 5, '18:00', 'midweek', false);

select is(pg_temp.generate_as('super_admin', 'null'), '0',
  'should return 0 when only inactive service times exist');
select is((select count(*) from public.services), 0::bigint,
  'should create no services when only inactive service times exist');

insert into public.service_times (name, day_of_week, starts_at_time, type, is_active)
values
  ('  Sunday Morning  ', 7, '08:00', 'sunday', true),
  ('Wednesday Prayer', 3, '18:30', 'midweek', true);

-- Validation when active rows exist
select is(pg_temp.generate_as('super_admin', '0'), 'P0001 VALIDATION_FAILED',
  'should reject p_weeks = 0 when active service times exist');
select is(pg_temp.generate_as('super_admin', '-1'), 'P0001 VALIDATION_FAILED',
  'should reject p_weeks = -1 when active service times exist');
select is(pg_temp.generate_as('super_admin', '27'), 'P0001 VALIDATION_FAILED',
  'should reject p_weeks = 27 when active service times exist');

select is(pg_temp.generate_as('super_admin', '2'), '4',
  'should generate 2 weeks of services for each active row');
select is((select count(*) from public.services where name = 'Inactive Friday'), 0::bigint,
  'should ignore inactive service times when generating services');
select is(pg_temp.generate_as('super_admin', '2'), '0',
  'should be idempotent when called a second time for the same horizon');
select is(pg_temp.generate_as('secretary', 'null'), '12',
  'should generate the remaining weeks up to the default 8 when called by secretary with null');
select is((select count(*) from public.services), 16::bigint,
  'should hold 8 weeks times 2 active service times in total');

-- Church time zone conversion
delete from public.services;
delete from public.service_times;
update public.settings set time_zone = 'America/New_York';
set local timezone = 'Asia/Tokyo';

insert into public.service_times (name, day_of_week, starts_at_time, type, is_active)
values ('NY Sunday', 7, '09:00', 'sunday', true);

select is(pg_temp.generate_as('super_admin', '2'), '2',
  'should generate services using the church time zone');
select is(
  (select array_agg(distinct to_char(starts_at at time zone 'America/New_York', 'ID HH24:MI'))
   from public.services where name = 'NY Sunday'),
  array['7 09:00'],
  'should write generated service times in the configured church time zone, not the session time zone'
);

update public.settings set time_zone = 'Africa/Accra';

-- Maximum active templates limit (>20)
insert into public.service_times (name, day_of_week, starts_at_time, type, is_active)
select 'Extra Midweek ' || n, 3, ('08:00'::time + make_interval(mins => n * 15)), 'midweek', true
from generate_series(1, 20) as n;

select is(pg_temp.generate_as('super_admin', '1'), 'P0001 VALIDATION_FAILED',
  'should reject generation when more than 20 active service times exist');

-- 6. GraphQL access

delete from public.services;
delete from public.service_times;

select is(
  pg_temp.as_actor('super_admin', $$select graphql.resolve('mutation { insertIntoServiceTimesCollection(objects: [{ name: "GQL Sunday", dayOfWeek: 7, startsAtTime: "08:00:00", type: sunday, isActive: true }]) { affectedCount records { name type } } }') #>> '{data,insertIntoServiceTimesCollection,records,0,type}'$$),
  'sunday',
  'should let a super admin insert a service time through GraphQL'
);
select is(
  pg_temp.as_actor('super_admin', $$select graphql.resolve('{ serviceTimesCollection { edges { node { name dayOfWeek type isActive } } } }') #>> '{data,serviceTimesCollection,edges,0,node,name}'$$),
  'GQL Sunday',
  'should let a super admin query serviceTimesCollection through GraphQL'
);
select is(
  pg_temp.as_actor('secretary', $$select graphql.resolve('mutation { updateServiceTimesCollection(filter: { name: { eq: "GQL Sunday" } }, atMost: 1, set: { name: "GQL Sunday Updated" }) { affectedCount records { name } } }') #>> '{data,updateServiceTimesCollection,records,0,name}'$$),
  'GQL Sunday Updated',
  'should let a secretary update a service time through GraphQL'
);
select is(
  pg_temp.as_actor('secretary', $$select graphql.resolve('mutation { generateRecurringServicesFromSettings(pWeeks: 1) }') #>> '{data,generateRecurringServicesFromSettings}'$$),
  '1',
  'should let a secretary call generateRecurringServicesFromSettings through GraphQL'
);
select is(
  pg_temp.as_actor('pastor', $$select graphql.resolve('{ serviceTimesCollection { edges { node { name } } } }') #>> '{data,serviceTimesCollection,edges,0,node,name}'$$),
  'GQL Sunday Updated',
  'should let a pastor query serviceTimesCollection through GraphQL'
);
select ok(
  pg_temp.as_actor('pastor', $$select graphql.resolve('mutation { generateRecurringServicesFromSettings(pWeeks: 1) }')::text$$) like '%"errors"%',
  'should refuse generateRecurringServicesFromSettings to a pastor through GraphQL'
);
select is(
  pg_temp.as_actor('pastor', $$select graphql.resolve('mutation { updateServiceTimesCollection(filter: { name: { eq: "GQL Sunday Updated" } }, atMost: 1, set: { name: "Pastor Edit" }) { affectedCount } }') #>> '{data,updateServiceTimesCollection,affectedCount}'$$),
  '0',
  'should affect zero rows when a pastor attempts to update service_times through GraphQL'
);
select is(
  pg_temp.as_actor('secretary', $$select graphql.resolve('mutation { deleteFromServiceTimesCollection(filter: { name: { eq: "GQL Sunday Updated" } }, atMost: 1) { affectedCount } }') #>> '{data,deleteFromServiceTimesCollection,affectedCount}'$$),
  '1',
  'should let a secretary delete a service time through GraphQL'
);
insert into public.service_times (name, day_of_week, starts_at_time, type, is_active)
values
  ('Public Sunday', 7, '09:00', 'sunday', true),
  ('Inactive Hidden', 5, '19:00', 'midweek', false);

select is(
  pg_temp.as_actor('anon', $$select graphql.resolve('{ serviceTimesCollection { edges { node { id name dayOfWeek startsAtTime type } } } }') #>> '{data,serviceTimesCollection,edges,0,node,name}'$$),
  'Public Sunday',
  'should expose only active service times public columns to anon through GraphQL'
);
select ok(
  pg_temp.as_actor('anon', $$select graphql.resolve('{ serviceTimesCollection { edges { node { isActive } } } }')::text$$) like '%"errors"%',
  'should not expose isActive to anon through GraphQL'
);
select ok(
  pg_temp.as_actor('anon', $$select graphql.resolve('{ serviceTimesCollection { edges { node { createdAt } } } }')::text$$) like '%"errors"%',
  'should not expose createdAt to anon through GraphQL'
);
select ok(
  pg_temp.as_actor('anon', $$select graphql.resolve('mutation { generateRecurringServicesFromSettings(pWeeks: 1) }')::text$$) like '%"errors"%',
  'should not expose generateRecurringServicesFromSettings to anon through GraphQL'
);

select * from finish();

rollback;
