-- LBC-19: check_staff_invite, add_invited_staff, deactivate_staff, the email and last_sign_in_at fields on Staff,
-- session revocation on deactivation, the last super admin guard and the audit rows of every change.
-- Fixture ids: 60...<n> active staff holding the nth app_role (01 super_admin, 02 pastor, 03 treasurer,
-- 04 secretary, 05 usher, 06 department_head, 07 content_editor), 61...<n> the same roles but inactive,
-- 62...01 active staff with no role, 63...0n auth users invited but without a staff profile yet.

begin;

select plan(130);

set local session_replication_role = replica;
delete from public.staff_roles;
delete from public.staff;
delete from public.departments;
set local session_replication_role = origin;

-- Runs a statement as the authenticated database role with the given user and aal. Returns 'ok' or
-- '<sqlstate> <message>' so the exact refusal is asserted.
create function pg_temp.attempt(p_staff_id uuid, p_aal text, p_statement text)
returns text
language plpgsql
as $$
declare
  v_original name := current_user;
begin
  perform set_config('request.jwt.claims', json_build_object('aal', p_aal, 'role', 'authenticated', 'sub', p_staff_id)::text, true);
  perform set_config('role', 'authenticated', true);
  begin
    execute p_statement;
  exception when others then
    perform set_config('role', v_original::text, true);
    return sqlstate || ' ' || sqlerrm;
  end;
  perform set_config('role', v_original::text, true);
  return 'ok';
end;
$$;

-- Evaluates a scalar query as the authenticated database role and returns it as text.
create function pg_temp.value_as(p_staff_id uuid, p_aal text, p_query text)
returns text
language plpgsql
as $$
declare
  v_original name := current_user;
  v_result text;
begin
  perform set_config('request.jwt.claims', json_build_object('aal', p_aal, 'role', 'authenticated', 'sub', p_staff_id)::text, true);
  perform set_config('role', 'authenticated', true);
  execute p_query into v_result;
  perform set_config('role', v_original::text, true);
  return v_result;
end;
$$;

create function pg_temp.graphql_as(p_db_role name, p_staff_id uuid, p_query text)
returns jsonb
language plpgsql
as $$
declare
  v_original name := current_user;
  v_result jsonb;
begin
  perform set_config('request.jwt.claims', json_build_object('aal', 'aal2', 'role', p_db_role, 'sub', p_staff_id)::text, true);
  perform set_config('role', p_db_role::text, true);
  v_result := graphql.resolve(p_query);
  perform set_config('role', v_original::text, true);
  return v_result;
end;
$$;

-- Runs a setup step without printing a TAP-like line, and stops the file if the step was refused.
create function pg_temp.void(p_result text)
returns void
language plpgsql
as $$
begin
  if p_result is distinct from 'ok' then
    raise exception 'setup step failed: %', p_result;
  end if;
end;
$$;

create temp table actors as
  select role::text as label, role, true as is_active,
         ('60000000-0000-4000-8000-0000000000' || lpad(position::text, 2, '0'))::uuid as staff_id
  from unnest(enum_range(null::public.app_role)) with ordinality as roles (role, position)
  union all
  select 'inactive_' || role::text, role, false,
         ('61000000-0000-4000-8000-0000000000' || lpad(position::text, 2, '0'))::uuid
  from unnest(enum_range(null::public.app_role)) with ordinality as roles (role, position)
  union all
  select 'no_role', null, true, '62000000-0000-4000-8000-000000000001'::uuid;

insert into auth.users (id, aud, role, email, last_sign_in_at)
select staff_id, 'authenticated', 'authenticated', label || '@test.invalid', '2025-03-01 10:00:00+00' from actors;

insert into auth.users (id, aud, role, email, invited_at)
values
  ('63000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'invitee.one@test.invalid', '2025-03-02 10:00:00+00'),
  ('63000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'invitee.two@test.invalid', '2025-03-02 10:00:00+00'),
  ('63000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'invitee.three@test.invalid', '2025-03-02 10:00:00+00');

insert into public.departments (id, name, archived_at)
values
  ('64000000-0000-4000-8000-000000000001', 'Choir', null),
  ('64000000-0000-4000-8000-000000000002', 'Retired', '2025-01-01 00:00:00+00');

insert into public.staff (id, full_name, is_active)
select staff_id, label, is_active from actors;

insert into public.staff_roles (staff_id, role, department_id)
select staff_id, role, case role when 'department_head' then '64000000-0000-4000-8000-000000000001'::uuid end
from actors
where role is not null;

-- Two sessions (each with a refresh token) for the pastor, one for the usher.
insert into auth.sessions (id, user_id)
values
  ('65000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000002'),
  ('65000000-0000-4000-8000-000000000002', '60000000-0000-4000-8000-000000000002'),
  ('65000000-0000-4000-8000-000000000003', '60000000-0000-4000-8000-000000000005');

insert into auth.refresh_tokens (token, user_id, session_id, revoked)
values
  ('pastor-token-one', '60000000-0000-4000-8000-000000000002', '65000000-0000-4000-8000-000000000001', false),
  ('pastor-token-two', '60000000-0000-4000-8000-000000000002', '65000000-0000-4000-8000-000000000002', false),
  ('usher-token', '60000000-0000-4000-8000-000000000005', '65000000-0000-4000-8000-000000000003', false);

create temp table refused_callers as
  select label, staff_id, 'aal2' as aal from actors where not coalesce(is_active and role = 'super_admin', false)
  union all
  select 'super_admin at aal1', '60000000-0000-4000-8000-000000000001'::uuid, 'aal1';

-- AC 7: only an active super admin at aal2 may call any staff management function.

select is(
  pg_temp.attempt(staff_id, aal, $$select public.check_staff_invite('a@test.invalid', 'A Person', array['usher'])$$),
  'P0001 AUTH_FORBIDDEN',
  format('should refuse check_staff_invite for %s', label)
) from refused_callers order by label;

select is(
  pg_temp.attempt(staff_id, aal, $$select public.add_invited_staff('63000000-0000-4000-8000-000000000003', 'A Person', array['usher'])$$),
  'P0001 AUTH_FORBIDDEN',
  format('should refuse add_invited_staff for %s', label)
) from refused_callers order by label;

select is(
  pg_temp.attempt(staff_id, aal, $$select public.deactivate_staff('60000000-0000-4000-8000-000000000005')$$),
  'P0001 AUTH_FORBIDDEN',
  format('should refuse deactivate_staff for %s', label)
) from refused_callers order by label;

select is(
  (select count(*) from public.staff where id = '63000000-0000-4000-8000-000000000003'),
  0::bigint,
  'should create no staff profile after every refused add_invited_staff'
);
select is(
  (select is_active from public.staff where id = '60000000-0000-4000-8000-000000000005'),
  true,
  'should leave the usher active after every refused deactivate_staff'
);

-- check_staff_invite: the allowed case and every validation failure.

create function pg_temp.check_sql(p_email text, p_full_name text, p_roles text[], p_department_id uuid default null)
returns text
language sql
as $$
  select format('select public.check_staff_invite(%L, %L, %L, %L)', p_email, p_full_name, p_roles, p_department_id);
$$;

select is(
  pg_temp.value_as('60000000-0000-4000-8000-000000000001', 'aal2', pg_temp.check_sql('new.person@test.invalid', 'New Person', array['secretary', 'content_editor'])),
  'true',
  'should accept a valid invite for a super admin'
);
select is(
  pg_temp.value_as('60000000-0000-4000-8000-000000000001', 'aal2', pg_temp.check_sql('new.head@test.invalid', 'New Head', array['department_head', 'usher'], '64000000-0000-4000-8000-000000000001')),
  'true',
  'should accept a department head invite that names an active department'
);

create temp table invalid_invites (description text, email text, full_name text, roles text[], department_id uuid, expected text);
insert into invalid_invites values
  ('a missing name', 'x@test.invalid', null, array['usher'], null, 'P0001 VALIDATION_FAILED'),
  ('a blank name', 'x@test.invalid', '   ', array['usher'], null, 'P0001 VALIDATION_FAILED'),
  ('a name over the length limit', 'x@test.invalid', repeat('n', 201), array['usher'], null, 'P0001 VALIDATION_FAILED'),
  ('no roles', 'x@test.invalid', 'X', array[]::text[], null, 'P0001 VALIDATION_FAILED'),
  ('null roles', 'x@test.invalid', 'X', null, null, 'P0001 VALIDATION_FAILED'),
  ('an unknown role', 'x@test.invalid', 'X', array['wizard'], null, 'P0001 VALIDATION_FAILED'),
  ('a null role', 'x@test.invalid', 'X', array[null]::text[], null, 'P0001 VALIDATION_FAILED'),
  ('a repeated role', 'x@test.invalid', 'X', array['usher', 'usher'], null, 'P0001 VALIDATION_FAILED'),
  ('department head without a department', 'x@test.invalid', 'X', array['department_head'], null, 'P0001 VALIDATION_FAILED'),
  ('a department without department head', 'x@test.invalid', 'X', array['usher'], '64000000-0000-4000-8000-000000000001', 'P0001 VALIDATION_FAILED'),
  ('an unknown department', 'x@test.invalid', 'X', array['department_head'], '64000000-0000-4000-8000-0000000000ff', 'P0001 NOT_FOUND'),
  ('an archived department', 'x@test.invalid', 'X', array['department_head'], '64000000-0000-4000-8000-000000000002', 'P0001 VALIDATION_FAILED'),
  ('a missing email', null, 'X', array['usher'], null, 'P0001 VALIDATION_FAILED'),
  ('a blank email', '  ', 'X', array['usher'], null, 'P0001 VALIDATION_FAILED'),
  ('an email that already has an account', 'pastor@test.invalid', 'X', array['usher'], null, 'P0001 STAFF_ALREADY_EXISTS'),
  ('an existing email in other letter case', '  PASTOR@Test.Invalid ', 'X', array['usher'], null, 'P0001 STAFF_ALREADY_EXISTS'),
  ('the email of an invite not yet accepted', 'invitee.one@test.invalid', 'X', array['usher'], null, 'P0001 STAFF_ALREADY_EXISTS');

select is(
  pg_temp.attempt('60000000-0000-4000-8000-000000000001', 'aal2', pg_temp.check_sql(email, full_name, roles, department_id)),
  expected,
  format('should refuse an invite with %s', description)
) from invalid_invites order by description;

-- add_invited_staff: refusals first, then the success cases.

create function pg_temp.add_sql(p_staff_id uuid, p_full_name text, p_roles text[], p_department_id uuid default null)
returns text
language sql
as $$
  select format('select public.add_invited_staff(%L, %L, %L, %L)', p_staff_id, p_full_name, p_roles, p_department_id);
$$;

select is(
  pg_temp.attempt('60000000-0000-4000-8000-000000000001', 'aal2', pg_temp.add_sql('63000000-0000-4000-8000-0000000000ff', 'Ghost', array['usher'])),
  'P0001 NOT_FOUND',
  'should refuse add_invited_staff for a user id with no auth account'
);
select is(
  pg_temp.attempt('60000000-0000-4000-8000-000000000001', 'aal2', pg_temp.add_sql(null, 'Ghost', array['usher'])),
  'P0001 NOT_FOUND',
  'should refuse add_invited_staff without a user id'
);
select is(
  pg_temp.attempt('60000000-0000-4000-8000-000000000001', 'aal2', pg_temp.add_sql('60000000-0000-4000-8000-000000000005', 'Usher Again', array['usher'])),
  'P0001 STAFF_ALREADY_EXISTS',
  'should refuse add_invited_staff for a user who already has a staff profile'
);
select is(
  pg_temp.attempt('60000000-0000-4000-8000-000000000001', 'aal2', pg_temp.add_sql('63000000-0000-4000-8000-000000000003', 'X', array['department_head'])),
  'P0001 VALIDATION_FAILED',
  'should refuse add_invited_staff for department head without a department'
);
select is(
  pg_temp.attempt('60000000-0000-4000-8000-000000000001', 'aal2', pg_temp.add_sql('63000000-0000-4000-8000-000000000003', '', array['usher'])),
  'P0001 VALIDATION_FAILED',
  'should refuse add_invited_staff with a blank name'
);
select is(
  (select count(*) from public.staff where id = '63000000-0000-4000-8000-000000000003'),
  0::bigint,
  'should leave no staff profile behind after a refused add_invited_staff'
);
select is(
  (select count(*) from public.staff_roles where staff_id = '63000000-0000-4000-8000-000000000003'),
  0::bigint,
  'should leave no roles behind after a refused add_invited_staff'
);

select is(
  pg_temp.value_as('60000000-0000-4000-8000-000000000001', 'aal2',
    format('select (public.add_invited_staff(%L, %L, %L)).id', '63000000-0000-4000-8000-000000000001', '  Invitee One  ', array['secretary', 'content_editor'])),
  '63000000-0000-4000-8000-000000000001',
  'should return the new staff row from add_invited_staff'
);
select is(
  (select row(full_name, is_active)::text from public.staff where id = '63000000-0000-4000-8000-000000000001'),
  '("Invitee One",t)',
  'should store the trimmed name and an active status'
);
select is(
  (select string_agg(role::text, ',' order by role) from public.staff_roles where staff_id = '63000000-0000-4000-8000-000000000001'),
  'secretary,content_editor',
  'should grant every chosen role'
);
select is(
  (select count(*) from public.staff_roles
   where staff_id = '63000000-0000-4000-8000-000000000001'
     and granted_by = '60000000-0000-4000-8000-000000000001' and department_id is null),
  2::bigint,
  'should record the calling super admin as granted_by and no department'
);

select is(
  pg_temp.attempt('60000000-0000-4000-8000-000000000001', 'aal2',
    pg_temp.add_sql('63000000-0000-4000-8000-000000000002', 'Invitee Two', array['department_head', 'usher'], '64000000-0000-4000-8000-000000000001')),
  'ok',
  'should add an invited department head with a department'
);
select is(
  (select string_agg(role::text || ':' || coalesce(department_id::text, '-'), ',' order by role) from public.staff_roles where staff_id = '63000000-0000-4000-8000-000000000002'),
  'usher:-,department_head:64000000-0000-4000-8000-000000000001',
  'should give the department to the department head role only'
);

-- AC 6: the invite is audited with the super admin as actor.

select is(
  (select count(*) from audit.log
   where table_name = 'staff' and action = 'INSERT' and record_id = '63000000-0000-4000-8000-000000000001'
     and actor_id = '60000000-0000-4000-8000-000000000001'),
  1::bigint,
  'should audit the new staff profile with the super admin as actor'
);
select is(
  (select count(*) from audit.log
   where table_name = 'staff_roles' and action = 'INSERT' and new_data ->> 'staff_id' = '63000000-0000-4000-8000-000000000001'
     and actor_id = '60000000-0000-4000-8000-000000000001'),
  2::bigint,
  'should audit each granted role with the super admin as actor'
);

-- deactivate_staff (AC 4).

select is(
  pg_temp.attempt('60000000-0000-4000-8000-000000000001', 'aal2', $$select public.deactivate_staff('60000000-0000-4000-8000-0000000000ff')$$),
  'P0001 NOT_FOUND',
  'should refuse to deactivate an unknown staff member'
);
select is(
  pg_temp.attempt('60000000-0000-4000-8000-000000000001', 'aal2', $$select public.deactivate_staff(null)$$),
  'P0001 NOT_FOUND',
  'should refuse to deactivate without an id'
);
select is(
  pg_temp.attempt('60000000-0000-4000-8000-000000000001', 'aal2', $$select public.deactivate_staff('61000000-0000-4000-8000-000000000002')$$),
  'P0001 STAFF_INACTIVE',
  'should refuse to deactivate someone already deactivated'
);

select is(
  pg_temp.value_as('60000000-0000-4000-8000-000000000001', 'aal2', $$select (public.deactivate_staff('60000000-0000-4000-8000-000000000002')).is_active$$),
  'false',
  'should return the deactivated row with is_active false'
);
select is(
  (select is_active from public.staff where id = '60000000-0000-4000-8000-000000000002'),
  false,
  'should store the pastor as inactive'
);
select is(
  (select count(*) from public.staff where id = '60000000-0000-4000-8000-000000000002'),
  1::bigint,
  'should keep the deactivated staff row for history'
);
select is(
  (select count(*) from public.staff_roles where staff_id = '60000000-0000-4000-8000-000000000002'),
  1::bigint,
  'should keep the roles of the deactivated staff member for history'
);
select is(
  (select count(*) from auth.sessions where user_id = '60000000-0000-4000-8000-000000000002'),
  0::bigint,
  'should end every session of the deactivated staff member at once'
);
select is(
  (select count(*) from auth.refresh_tokens where user_id = '60000000-0000-4000-8000-000000000002'),
  0::bigint,
  'should remove every refresh token of the deactivated staff member'
);
select is(
  (select count(*) from auth.sessions where user_id = '60000000-0000-4000-8000-000000000005'),
  1::bigint,
  'should leave the sessions of other staff alone'
);
select is(
  pg_temp.value_as('60000000-0000-4000-8000-000000000002', 'aal2', $$select count(*) from public.staff_roles$$),
  '0',
  'should show the deactivated pastor none of their roles even with a still valid access token'
);
select is(
  pg_temp.value_as('60000000-0000-4000-8000-000000000002', 'aal2', $$select count(*) from public.staff$$),
  '0',
  'should show the deactivated pastor no staff rows, not even their own'
);
select is(
  (select count(*) from audit.log
   where table_name = 'staff' and action = 'UPDATE' and record_id = '60000000-0000-4000-8000-000000000002'
     and actor_id = '60000000-0000-4000-8000-000000000001' and changed_fields @> array['is_active']),
  1::bigint,
  'should audit the deactivation with the super admin as actor'
);
select is(
  pg_temp.attempt('60000000-0000-4000-8000-000000000001', 'aal2', $$select public.grant_role('60000000-0000-4000-8000-000000000002', 'usher')$$),
  'P0001 STAFF_INACTIVE',
  'should refuse to grant a role to the deactivated staff member'
);

-- Any path that deactivates ends the sessions, here a direct update by a super admin.

select pg_temp.void(pg_temp.attempt('60000000-0000-4000-8000-000000000001', 'aal2',
  $$update public.staff set is_active = false where id = '60000000-0000-4000-8000-000000000005'$$));
select is(
  (select count(*) from auth.sessions where user_id = '60000000-0000-4000-8000-000000000005'),
  0::bigint,
  'should end the sessions when a super admin deactivates through a direct update'
);

-- AC 5: the last super admin can be neither deactivated nor stripped of the role.

select is(
  pg_temp.attempt('60000000-0000-4000-8000-000000000001', 'aal2', $$select public.deactivate_staff('60000000-0000-4000-8000-000000000001')$$),
  'P0001 STAFF_LAST_SUPER_ADMIN',
  'should refuse to deactivate the last active super admin'
);
select is(
  pg_temp.attempt('60000000-0000-4000-8000-000000000001', 'aal2', $$select public.revoke_role('60000000-0000-4000-8000-000000000001', 'super_admin')$$),
  'P0001 STAFF_LAST_SUPER_ADMIN',
  'should refuse to revoke the super admin role of the last active super admin'
);
select is(
  (select is_active from public.staff where id = '60000000-0000-4000-8000-000000000001'),
  true,
  'should keep the last super admin active'
);

select pg_temp.void(pg_temp.attempt('60000000-0000-4000-8000-000000000001', 'aal2',
  $$select public.grant_role('63000000-0000-4000-8000-000000000001', 'super_admin')$$));
select is(
  pg_temp.attempt('60000000-0000-4000-8000-000000000001', 'aal2', $$select public.deactivate_staff('60000000-0000-4000-8000-000000000001')$$),
  'ok',
  'should let a super admin deactivate themselves once another active super admin exists'
);
select is(
  pg_temp.attempt('63000000-0000-4000-8000-000000000001', 'aal2', $$select public.deactivate_staff('63000000-0000-4000-8000-000000000001')$$),
  'P0001 STAFF_LAST_SUPER_ADMIN',
  'should refuse to deactivate the new super admin now that they are the last one'
);

-- AC 1: the email and last sign in fields are for the super admin only.

select is(
  pg_temp.value_as('63000000-0000-4000-8000-000000000001', 'aal2', $$select public.email(staff) from public.staff where id = '60000000-0000-4000-8000-000000000004'$$),
  'secretary@test.invalid',
  'should show the email of a staff member to a super admin'
);
select is(
  pg_temp.value_as('63000000-0000-4000-8000-000000000001', 'aal2', $$select public.last_sign_in_at(staff)::date::text from public.staff where id = '60000000-0000-4000-8000-000000000004'$$),
  '2025-03-01',
  'should show when a staff member last signed in to a super admin'
);
select is(
  pg_temp.value_as('63000000-0000-4000-8000-000000000001', 'aal2', $$select (public.last_sign_in_at(staff) is null)::text from public.staff where id = '63000000-0000-4000-8000-000000000002'$$),
  'true',
  'should show no last sign in for an invite that was never accepted'
);
select is(
  pg_temp.value_as('63000000-0000-4000-8000-000000000001', 'aal1', $$select public.email(row('60000000-0000-4000-8000-000000000004', 'x', null, null, true, now(), now())::public.staff)$$),
  null,
  'should hide the email from a super admin at aal1'
);
select is(
  pg_temp.value_as(staff_id, 'aal2', format($$select coalesce(public.email(row(%L, 'x', null, null, true, now(), now())::public.staff), 'hidden')$$, staff_id)),
  'hidden',
  format('should hide even their own email from %s', label)
) from actors where is_active and role is distinct from 'super_admin' and staff_id <> '60000000-0000-4000-8000-000000000005' order by label;
select is(
  pg_temp.value_as('63000000-0000-4000-8000-000000000001', 'aal1', $$select public.last_sign_in_at(row('60000000-0000-4000-8000-000000000004', 'x', null, null, true, now(), now())::public.staff)$$),
  null,
  'should hide the last sign in from a super admin at aal1'
);
select is(
  pg_temp.value_as(staff_id, 'aal2', format($$select coalesce(public.last_sign_in_at(row(%L, 'x', null, null, true, now(), now())::public.staff)::text, 'hidden')$$, staff_id)),
  'hidden',
  format('should hide even their own last sign in from %s', label)
) from actors where is_active and role is distinct from 'super_admin' and staff_id <> '60000000-0000-4000-8000-000000000005' order by label;

-- AC 7 through the API: the operations exist for authenticated, and give others nothing.

select is(
  pg_temp.graphql_as('authenticated', '63000000-0000-4000-8000-000000000001',
    $${ staffCollection(filter: { id: { eq: "60000000-0000-4000-8000-000000000004" } }) { edges { node { fullName isActive email staffRolesCollection { edges { node { role department { name } } } } } } } }$$)
    #> '{data,staffCollection,edges,0,node}',
  '{"email": "secretary@test.invalid", "isActive": true, "fullName": "secretary", "staffRolesCollection": {"edges": [{"node": {"role": "secretary", "department": null}}]}}'::jsonb,
  'should list a staff member with email, status and roles for a super admin through GraphQL'
);
select is(
  pg_temp.graphql_as('authenticated', '60000000-0000-4000-8000-000000000004',
    $${ staffCollection { edges { node { id email lastSignInAt } } } }$$) #> '{data,staffCollection,edges}',
  '[{"node": {"id": "60000000-0000-4000-8000-000000000004", "email": null, "lastSignInAt": null}}]'::jsonb,
  'should show the secretary only her own row, with no email and no last sign in, through GraphQL'
);
select is(
  pg_temp.graphql_as('authenticated', '60000000-0000-4000-8000-000000000004',
    $$mutation { deactivateStaff(pStaffId: "60000000-0000-4000-8000-000000000007") { id } }$$) #>> '{errors,0,message}',
  'AUTH_FORBIDDEN',
  'should refuse deactivateStaff for the secretary through GraphQL'
);
select is(
  pg_temp.graphql_as('authenticated', '60000000-0000-4000-8000-000000000004',
    $${ checkStaffInvite(pEmail: "a@test.invalid", pFullName: "A", pRoles: ["usher"]) }$$) #>> '{errors,0,message}',
  'AUTH_FORBIDDEN',
  'should refuse checkStaffInvite for the secretary through GraphQL'
);
select is(
  pg_temp.graphql_as('authenticated', '63000000-0000-4000-8000-000000000001',
    $${ checkStaffInvite(pEmail: "fresh@test.invalid", pFullName: "Fresh", pRoles: ["department_head"], pDepartmentId: "64000000-0000-4000-8000-000000000001") }$$),
  '{"data": {"checkStaffInvite": true}}'::jsonb,
  'should answer checkStaffInvite as a query for a super admin'
);
select is(
  pg_temp.graphql_as('authenticated', '63000000-0000-4000-8000-000000000001',
    $$mutation { addInvitedStaff(pStaffId: "63000000-0000-4000-8000-000000000003", pFullName: "Invitee Three", pRoles: ["usher"]) { id fullName isActive } }$$),
  '{"data": {"addInvitedStaff": {"id": "63000000-0000-4000-8000-000000000003", "fullName": "Invitee Three", "isActive": true}}}'::jsonb,
  'should run addInvitedStaff as a mutation for a super admin'
);
select is(
  pg_temp.graphql_as('authenticated', '63000000-0000-4000-8000-000000000001',
    $$mutation { deactivateStaff(pStaffId: "63000000-0000-4000-8000-000000000003") { id isActive } }$$),
  '{"data": {"deactivateStaff": {"id": "63000000-0000-4000-8000-000000000003", "isActive": false}}}'::jsonb,
  'should run deactivateStaff as a mutation for a super admin'
);
select is(
  pg_temp.graphql_as('authenticated', '63000000-0000-4000-8000-000000000001',
    $$mutation { deactivateStaff(pStaffId: "63000000-0000-4000-8000-000000000001") { id } }$$) #>> '{errors,0,message}',
  'STAFF_LAST_SUPER_ADMIN',
  'should return STAFF_LAST_SUPER_ADMIN through GraphQL'
);
select is(
  pg_temp.graphql_as('authenticated', '63000000-0000-4000-8000-000000000001',
    $$mutation { grantRole(pStaffId: "60000000-0000-4000-8000-000000000007", pRole: "department_head") { id } }$$) #>> '{errors,0,message}',
  'VALIDATION_FAILED',
  'should require a department when granting department head through GraphQL'
);
select ok(
  pg_temp.graphql_as('anon', null, $$mutation { deactivateStaff(pStaffId: "60000000-0000-4000-8000-000000000007") { id } }$$) -> 'errors' is not null,
  'should reject deactivateStaff as anon'
);
select ok(
  pg_temp.graphql_as('anon', null, $${ checkStaffInvite(pEmail: "a@test.invalid", pFullName: "A", pRoles: ["usher"]) }$$) -> 'errors' is not null,
  'should reject checkStaffInvite as anon'
);
select ok(
  pg_temp.graphql_as('anon', null, $$mutation { addInvitedStaff(pStaffId: "63000000-0000-4000-8000-000000000003", pFullName: "A", pRoles: ["usher"]) { id } }$$) -> 'errors' is not null,
  'should reject addInvitedStaff as anon'
);

select * from finish();

rollback;
