-- LBC-23 (SET-01): the single settings row, who reads and writes it, input validation, the audit trail, the church
-- time zone that now comes from settings, the anon read for the public site and the church-logo storage bucket.
-- Every actor runs through pg_temp.as_actor(), which returns the single value of a query, 'ok <rows>' for other
-- statements, or '<sqlstate> <message>' when the statement is refused.

begin;

select plan(65);

create temp table actors (label text primary key, staff_id uuid, is_active boolean not null default true);
create temp table actor_roles (label text not null, role public.app_role not null);

insert into actors (label, staff_id, is_active)
values
  ('super_admin', '5c000000-0000-4000-8000-000000000001', true),
  ('pastor', '5c000000-0000-4000-8000-000000000002', true),
  ('treasurer', '5c000000-0000-4000-8000-000000000003', true),
  ('secretary', '5c000000-0000-4000-8000-000000000004', true),
  ('usher', '5c000000-0000-4000-8000-000000000005', true),
  ('department_head', '5c000000-0000-4000-8000-000000000006', true),
  ('content_editor', '5c000000-0000-4000-8000-000000000007', true),
  ('area_leader', '5c000000-0000-4000-8000-000000000008', true),
  ('no_role', '5c000000-0000-4000-8000-000000000009', true),
  ('inactive_super_admin', '5c000000-0000-4000-8000-000000000010', false),
  ('outsider', '5c000000-0000-4000-8000-000000000011', true),
  ('anon', null, true);

insert into actor_roles (label, role)
values
  ('super_admin', 'super_admin'), ('pastor', 'pastor'), ('treasurer', 'treasurer'), ('secretary', 'secretary'),
  ('usher', 'usher'), ('department_head', 'department_head'), ('content_editor', 'content_editor'),
  ('area_leader', 'area_leader'), ('inactive_super_admin', 'super_admin');

insert into auth.users (id, aud, role, email)
select staff_id, 'authenticated', 'authenticated', 'lbc23-' || label || '@test.invalid'
from actors where staff_id is not null;

insert into public.staff (id, full_name, is_active)
select staff_id, label, is_active from actors where staff_id is not null and label <> 'outsider';

insert into public.departments (id, name) values ('5c000000-0000-4000-8000-0000000000d1', 'LBC-23 Test Department');

insert into public.staff_roles (staff_id, role, department_id)
select actors.staff_id, actor_roles.role,
  case when actor_roles.role = 'department_head' then '5c000000-0000-4000-8000-0000000000d1'::uuid end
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

create function pg_temp.update_as(p_label text, p_arguments text, p_aal text default 'aal2')
returns text
language sql
as $$
  select pg_temp.as_actor(p_label, format('select church_name from public.update_church_settings(%s)', p_arguments), p_aal);
$$;

create function pg_temp.valid_arguments(p_church_name text)
returns text
language sql
as $$
  select format('%L, %L, %L, %L, %L', p_church_name, 'GHS', 'Africa/Accra', 'summary', 'logos/church.png');
$$;

-- The single row

select is((select count(*) from public.settings), 1::bigint, 'should hold exactly one settings row');
select throws_ok(
  $$insert into public.settings (church_name) values ('Second Church')$$,
  '23505', null, 'should refuse a second settings row even for the database owner');
select is(
  (select format('%s %s %s', currency, time_zone, finance_mode) from public.settings),
  'GHS Africa/Accra summary', 'should default to GHS, Africa/Accra and summary finance');

-- Reading: every staff role at aal2 reads every column

select results_eq(
  $$select label, pg_temp.as_actor(label, 'select count(*) from public.settings where currency is not null')
    from actors where label in ('super_admin', 'pastor', 'treasurer', 'secretary', 'usher', 'department_head', 'content_editor', 'area_leader', 'no_role')
    order by label$$,
  $$values ('area_leader', '1'), ('content_editor', '1'), ('department_head', '1'), ('no_role', '0'), ('pastor', '1'),
      ('secretary', '1'), ('super_admin', '1'), ('treasurer', '1'), ('usher', '1')$$,
  'should let every staff role read the settings, and hide them from staff with no role');

select is(pg_temp.as_actor('super_admin', 'select count(*) from public.settings', 'aal1'), '0',
  'should hide the settings from a super admin at aal1');
select is(pg_temp.as_actor('pastor', 'select count(*) from public.settings', 'aal1'), '0',
  'should hide the settings from a pastor at aal1');
select is(pg_temp.as_actor('secretary', 'select count(*) from public.settings', 'aal1'), '1',
  'should let a secretary read the settings at aal1, as she has no two-factor role');
select is(pg_temp.as_actor('inactive_super_admin', 'select count(*) from public.settings'), '0',
  'should hide the settings from deactivated staff');
select is(pg_temp.as_actor('outsider', 'select count(*) from public.settings'), '0',
  'should hide the settings from a signed-in user with no staff profile');

-- Reading as anon: only the public columns

select is(pg_temp.as_actor('anon', 'select church_name from public.settings'), 'Living Spring Baptist Church (Demo)',
  'should let anon read the church name');
select is(pg_temp.as_actor('anon', 'select coalesce(logo_path, ''none'') from public.settings'), 'none',
  'should let anon read the logo path');
select is(pg_temp.as_actor('anon', 'select time_zone from public.settings'), 'Africa/Accra',
  'should let anon read the time zone');
select is(pg_temp.as_actor('anon', 'select location from public.settings'), 'Main Sanctuary, Independence Avenue, Accra (Demo)',
  'should let anon read the location');
select is(pg_temp.as_actor('anon', 'select count(id) from public.settings'), '1', 'should let anon read the row id');
select is(pg_temp.as_actor('anon', 'select currency from public.settings'), '42501 permission denied for table settings',
  'should refuse anon the currency');
select is(pg_temp.as_actor('anon', 'select finance_mode::text from public.settings'), '42501 permission denied for table settings',
  'should refuse anon the finance mode');
select is(pg_temp.as_actor('anon', 'select created_at::text from public.settings'), '42501 permission denied for table settings',
  'should refuse anon created_at');
select is(pg_temp.as_actor('anon', 'select updated_at::text from public.settings'), '42501 permission denied for table settings',
  'should refuse anon updated_at');

-- No direct writes for anybody

select is(pg_temp.as_actor('super_admin', 'update public.settings set church_name = ''Direct'''),
  '42501 permission denied for table settings', 'should refuse a direct update even to the super admin');
select ok(pg_temp.as_actor('super_admin', 'insert into public.settings (church_name) values (''Direct'')') like '42501 permission denied%',
  'should refuse a direct insert');
select is(pg_temp.as_actor('super_admin', 'delete from public.settings'),
  '42501 permission denied for table settings', 'should refuse a direct delete');
select is(pg_temp.as_actor('anon', 'update public.settings set church_name = ''Direct'''),
  '42501 permission denied for table settings', 'should refuse a direct update by anon');

-- update_church_settings: who may call it

select results_eq(
  $$select label, pg_temp.update_as(label, pg_temp.valid_arguments('Refused'))
    from actors where label in ('pastor', 'treasurer', 'secretary', 'usher', 'department_head', 'content_editor', 'area_leader', 'no_role', 'inactive_super_admin', 'outsider')
    order by label$$,
  $$values ('area_leader', 'P0001 AUTH_FORBIDDEN'), ('content_editor', 'P0001 AUTH_FORBIDDEN'),
      ('department_head', 'P0001 AUTH_FORBIDDEN'), ('inactive_super_admin', 'P0001 AUTH_FORBIDDEN'),
      ('no_role', 'P0001 AUTH_FORBIDDEN'), ('outsider', 'P0001 AUTH_FORBIDDEN'), ('pastor', 'P0001 AUTH_FORBIDDEN'),
      ('secretary', 'P0001 AUTH_FORBIDDEN'), ('treasurer', 'P0001 AUTH_FORBIDDEN'), ('usher', 'P0001 AUTH_FORBIDDEN')$$,
  'should refuse the profile change to every role but the super admin');
select is(pg_temp.update_as('super_admin', pg_temp.valid_arguments('Refused'), 'aal1'), 'P0001 AUTH_FORBIDDEN',
  'should refuse the profile change to a super admin at aal1');
select is(pg_temp.update_as('anon', pg_temp.valid_arguments('Refused')),
  '42501 permission denied for function update_church_settings', 'should refuse the profile change to anon at the grant');
select is((select church_name from public.settings), 'Living Spring Baptist Church (Demo)',
  'should leave the profile unchanged after every refusal');

select is(pg_temp.update_as('super_admin', pg_temp.valid_arguments('  Living Spring Test  ')), 'Living Spring Test',
  'should let a super admin at aal2 change the profile and return the trimmed name');
select is(
  (select format('%s|%s|%s|%s|%s', church_name, currency, time_zone, finance_mode, logo_path) from public.settings),
  'Living Spring Test|GHS|Africa/Accra|summary|logos/church.png', 'should store every field');
select is(
  pg_temp.as_actor('super_admin', $$select finance_mode::text || ' ' || currency || ' ' || coalesce(logo_path, 'none')
    from public.update_church_settings('Living Spring Test', 'USD', 'Europe/London', 'itemised', '  ')$$),
  'itemised USD none', 'should change currency, time zone and finance mode, and clear the logo for an empty path');
select is(
  pg_temp.as_actor('super_admin', $$select coalesce(location, 'none')
    from public.update_church_settings('Living Spring Test', 'USD', 'Europe/London', 'itemised', '  ', '  Independence Avenue, Accra  ')$$),
  'Independence Avenue, Accra', 'should store the trimmed location');
select is(
  pg_temp.as_actor('super_admin', $$select coalesce(location, 'none')
    from public.update_church_settings('Living Spring Test', 'USD', 'Europe/London', 'itemised', null, '   ')$$),
  'none', 'should clear the location when blank');
select is(
  pg_temp.as_actor('super_admin', format($$select coalesce(location, 'none')
    from public.update_church_settings('Living Spring Test', 'USD', 'Europe/London', 'itemised', null, %L)$$, repeat('l', 201))),
  'P0001 VALIDATION_FAILED', 'should reject a location longer than the maximum length');
select is(
  (select count(*) from audit.log
   where table_name = 'settings' and action = 'UPDATE' and actor_id = '5c000000-0000-4000-8000-000000000001'),
  4::bigint, 'should audit each profile change with the super admin as actor');
select ok(
  exists (select 1 from audit.log
    where table_name = 'settings' and action = 'UPDATE'
      and old_data ->> 'time_zone' = 'Africa/Accra' and new_data ->> 'time_zone' = 'Europe/London'),
  'should record the old and new values in the audit log');

-- update_church_settings: validation

select results_eq(
  $$select case_name, pg_temp.update_as('super_admin', arguments) from (values
      ('blank name', format('%L, %L, %L, %L, %L', '   ', 'GHS', 'Africa/Accra', 'summary', null)),
      ('null name', format('%L, %L, %L, %L, %L', null, 'GHS', 'Africa/Accra', 'summary', null)),
      ('long name', format('%L, %L, %L, %L, %L', repeat('n', 201), 'GHS', 'Africa/Accra', 'summary', null)),
      ('lowercase currency', format('%L, %L, %L, %L, %L', 'Church', 'ghs', 'Africa/Accra', 'summary', null)),
      ('unknown currency', format('%L, %L, %L, %L, %L', 'Church', 'XYZ', 'Africa/Accra', 'summary', null)),
      ('null currency', format('%L, %L, %L, %L, %L', 'Church', null, 'Africa/Accra', 'summary', null)),
      ('unknown time zone', format('%L, %L, %L, %L, %L', 'Church', 'GHS', 'Mars/Olympus', 'summary', null)),
      ('null time zone', format('%L, %L, %L, %L, %L', 'Church', 'GHS', null, 'summary', null)),
      ('unknown finance mode', format('%L, %L, %L, %L, %L', 'Church', 'GHS', 'Africa/Accra', 'weekly', null)),
      ('null finance mode', format('%L, %L, %L, %L, %L', 'Church', 'GHS', 'Africa/Accra', null, null)),
      ('logo link', format('%L, %L, %L, %L, %L', 'Church', 'GHS', 'Africa/Accra', 'summary', 'https://evil.example/logo.png')),
      ('logo traversal', format('%L, %L, %L, %L, %L', 'Church', 'GHS', 'Africa/Accra', 'summary', 'logos/../secret.png')),
      ('logo absolute', format('%L, %L, %L, %L, %L', 'Church', 'GHS', 'Africa/Accra', 'summary', '/logo.png'))
    ) as cases (case_name, arguments) order by case_name$$,
  $$values ('blank name', 'P0001 VALIDATION_FAILED'), ('logo absolute', 'P0001 VALIDATION_FAILED'),
      ('logo link', 'P0001 VALIDATION_FAILED'), ('logo traversal', 'P0001 VALIDATION_FAILED'),
      ('long name', 'P0001 VALIDATION_FAILED'), ('lowercase currency', 'P0001 VALIDATION_FAILED'),
      ('null currency', 'P0001 VALIDATION_FAILED'), ('null finance mode', 'P0001 VALIDATION_FAILED'),
      ('null name', 'P0001 VALIDATION_FAILED'), ('null time zone', 'P0001 VALIDATION_FAILED'),
      ('unknown currency', 'P0001 VALIDATION_FAILED'), ('unknown finance mode', 'P0001 VALIDATION_FAILED'),
      ('unknown time zone', 'P0001 VALIDATION_FAILED')$$,
  'should reject every invalid field with VALIDATION_FAILED');
select is(pg_temp.update_as('super_admin', format('%L, %L, %L, %L, %L', repeat('n', 200), 'GHS', 'Africa/Accra', 'summary', null)),
  repeat('n', 200), 'should accept a name of exactly the maximum length');
select throws_ok($$update public.settings set time_zone = 'Mars/Olympus'$$, '23514', null,
  'should refuse an unknown time zone at the table even for the owner');
select throws_ok($$update public.settings set currency = 'XYZ'$$, '23514', null,
  'should refuse an unsupported currency at the table even for the owner');

-- The church time zone follows settings, whatever the session time zone

update public.settings set time_zone = 'America/New_York';
set local timezone = 'Asia/Tokyo';

select is(private.church_time_zone(), 'America/New_York', 'should read the church time zone from settings');
select is(private.church_month_start(), (date_trunc('month', now() at time zone 'America/New_York'))::date,
  'should start the church month in the configured time zone');
select is(
  pg_temp.as_actor('super_admin', $$select public.generate_recurring_services('[{"name": "LBC-23 Sunday", "type": "sunday", "weekday": 7, "time": "09:00"}]'::jsonb, 2)::text$$),
  '2', 'should generate the services');
select is(
  (select array_agg(distinct to_char(starts_at at time zone 'America/New_York', 'ID HH24:MI')) from public.services where name = 'LBC-23 Sunday'),
  array['7 09:00'], 'should write generated service times in the configured time zone, not the session one');
select is(
  pg_temp.as_actor('super_admin', $$select private.church_time_zone()$$),
  '42501 permission denied for schema private', 'should keep church_time_zone closed to app roles');
select volatility_is('private', 'church_time_zone', array[]::text[], 'stable', 'should mark church_time_zone stable now that it reads a table');

-- GraphQL: the public site reads the name and logo, the dashboard changes the profile

select is(
  pg_temp.as_actor('anon', $$select graphql.resolve('{ settingsCollection { edges { node { churchName logoPath timeZone location } } } }') #>> '{data,settingsCollection,edges,0,node,churchName}'$$),
  repeat('n', 200), 'should give anon the church name through GraphQL');
select is(
  pg_temp.as_actor('anon', $$select graphql.resolve('{ settingsCollection { edges { node { timeZone location } } } }') #>> '{data,settingsCollection,edges,0,node,timeZone}'$$),
  'America/New_York', 'should give anon the time zone and location through GraphQL');
select ok(
  pg_temp.as_actor('anon', $$select graphql.resolve('{ settingsCollection { edges { node { currency } } } }')::text$$) like '%"errors"%',
  'should not expose the currency to anon through GraphQL');
select ok(
  pg_temp.as_actor('anon', $$select graphql.resolve('mutation { updateChurchSettings(pChurchName: "X", pCurrency: "GHS", pTimeZone: "Africa/Accra", pFinanceMode: "summary", pLogoPath: null, pLocation: null) { churchName } }')::text$$) like '%"errors"%',
  'should not expose the update mutation to anon through GraphQL');
select is(
  pg_temp.as_actor('super_admin', $$select graphql.resolve('mutation { updateChurchSettings(pChurchName: "GraphQL Church", pCurrency: "GHS", pTimeZone: "Africa/Accra", pFinanceMode: "summary", pLogoPath: "logo.webp", pLocation: "Accra Central") { churchName timeZone logoPath location } }') #>> '{data,updateChurchSettings,logoPath}'$$),
  'logo.webp', 'should let a super admin change the profile through GraphQL');
select is(
  pg_temp.as_actor('treasurer', $$select graphql.resolve('{ settingsCollection { edges { node { churchName currency timeZone financeMode logoPath } } } }') #>> '{data,settingsCollection,edges,0,node,currency}'$$),
  'GHS', 'should give staff every field through GraphQL');

-- The church-logo storage bucket

select is(
  (select format('%s %s %s', public, file_size_limit, allowed_mime_types::text) from storage.buckets where id = 'church-logo'),
  't 1048576 {image/png,image/jpeg,image/webp}', 'should make a public 1 MiB bucket for png, jpeg and webp only');

select results_eq(
  $$select label, pg_temp.as_actor(label, format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'church-logo', label || '.png'))
    from actors where label in ('anon', 'pastor', 'secretary', 'content_editor', 'no_role', 'inactive_super_admin', 'outsider')
    order by label$$,
  $$values
      ('anon', '42501 new row violates row-level security policy for table "objects"'),
      ('content_editor', '42501 new row violates row-level security policy for table "objects"'),
      ('inactive_super_admin', '42501 new row violates row-level security policy for table "objects"'),
      ('no_role', '42501 new row violates row-level security policy for table "objects"'),
      ('outsider', '42501 new row violates row-level security policy for table "objects"'),
      ('pastor', '42501 new row violates row-level security policy for table "objects"'),
      ('secretary', '42501 new row violates row-level security policy for table "objects"')$$,
  'should refuse a logo upload to everyone but the super admin');
select is(
  pg_temp.as_actor('super_admin', $$insert into storage.objects (bucket_id, name) values ('church-logo', 'aal1.png')$$, 'aal1'),
  '42501 new row violates row-level security policy for table "objects"', 'should refuse a logo upload to a super admin at aal1');
select is(
  pg_temp.as_actor('super_admin', $$insert into storage.objects (bucket_id, name) values ('church-logo', 'logo.png')$$),
  'ok 1', 'should let a super admin at aal2 upload a logo');

select is(pg_temp.as_actor('anon', $$select count(*) from storage.objects where bucket_id = 'church-logo'$$), '1',
  'should let anon read the logo');
select is(pg_temp.as_actor('usher', $$select count(*) from storage.objects where bucket_id = 'church-logo'$$), '1',
  'should let staff read the logo');

select is(pg_temp.as_actor('secretary', $$update storage.objects set name = 'moved.png' where bucket_id = 'church-logo'$$),
  'ok 0', 'should refuse a logo replacement by a secretary');
select is(pg_temp.as_actor('anon', $$update storage.objects set name = 'moved.png' where bucket_id = 'church-logo'$$),
  'ok 0', 'should refuse a logo replacement by anon');
select is(pg_temp.as_actor('super_admin', $$update storage.objects set name = 'moved.png' where bucket_id = 'church-logo'$$, 'aal1'),
  'ok 0', 'should refuse a logo replacement by a super admin at aal1');
select is(pg_temp.as_actor('super_admin', $$update storage.objects set name = 'logo-v2.png' where bucket_id = 'church-logo'$$),
  'ok 1', 'should let a super admin replace the logo');
select is(
  pg_temp.as_actor('super_admin', $$update storage.objects set bucket_id = 'other' where bucket_id = 'church-logo'$$),
  '42501 new row violates row-level security policy for table "objects"', 'should refuse moving the logo out of its bucket');

set local storage.allow_delete_query = 'true';
select is(pg_temp.as_actor('secretary', $$delete from storage.objects where bucket_id = 'church-logo'$$),
  'ok 0', 'should refuse a logo removal by a secretary');
select is(pg_temp.as_actor('anon', $$delete from storage.objects where bucket_id = 'church-logo'$$),
  'ok 0', 'should refuse a logo removal by anon');
select is(pg_temp.as_actor('super_admin', $$delete from storage.objects where bucket_id = 'church-logo'$$),
  'ok 1', 'should let a super admin remove the logo');

-- Without a settings row the church time zone falls back to Africa/Accra

delete from public.settings;
select is(private.church_time_zone(), 'Africa/Accra', 'should fall back to Africa/Accra when there is no settings row');

select * from finish();

rollback;
