-- LBC-29 (MEM-02): createVisitor, convertVisitorToMember, createVisitorFollowup, updateVisitorFollowup and
-- getOverdueVisitorFollowupCount. Every role is tried, allowed and denied, at aal2 and where it matters at aal1;
-- minors stay hidden from the secretary outside the children's ministry; conversion keeps the same record.
begin;

select * from no_plan();

set local session_replication_role = replica;
delete from public.visitor_followups;
delete from public.member_departments;
delete from public.members;
delete from public.households;
update public.areas set leader_staff_id = null;
delete from public.areas;
delete from public.staff_roles;
delete from public.staff;
delete from public.departments;
set local session_replication_role = origin;

create temp table actors (label text primary key, staff_id uuid);
create temp table actor_roles (label text not null, role public.app_role not null, department_id uuid);

-- Returns 'ok:<rows>', the catalogued code of a P0001 error, or the SQLSTATE.
create function pg_temp.try_as(p_label text, p_statement text, p_aal text default 'aal2')
returns text
language plpgsql
as $$
declare
  v_original name := current_user;
  v_db_role name := case p_label when 'anon' then 'anon' else 'authenticated' end;
  v_rows bigint;
  v_result text;
begin
  perform set_config('request.jwt.claims', json_build_object('aal', p_aal, 'role', v_db_role, 'sub', (select staff_id from actors where label = p_label))::text, true);
  perform set_config('role', v_db_role::text, true);
  begin
    execute p_statement;
    get diagnostics v_rows = row_count;
    v_result := 'ok:' || v_rows;
  exception when others then
    v_result := case when sqlstate = 'P0001' then sqlerrm else sqlstate end;
  end;
  perform set_config('role', v_original::text, true);
  perform set_config('request.jwt.claims', '', true);
  return v_result;
end;
$$;

-- Returns the single value a query yields as text, as the caller.
create function pg_temp.value_as(p_label text, p_query text, p_aal text default 'aal2')
returns text
language plpgsql
as $$
declare
  v_original name := current_user;
  v_db_role name := case p_label when 'anon' then 'anon' else 'authenticated' end;
  v_value text;
begin
  perform set_config('request.jwt.claims', json_build_object('aal', p_aal, 'role', v_db_role, 'sub', (select staff_id from actors where label = p_label))::text, true);
  perform set_config('role', v_db_role::text, true);
  begin
    execute p_query into v_value;
  exception when others then
    v_value := case when sqlstate = 'P0001' then sqlerrm else sqlstate end;
  end;
  perform set_config('role', v_original::text, true);
  perform set_config('request.jwt.claims', '', true);
  return v_value;
end;
$$;

insert into public.departments (id, name, is_childrens_ministry)
values
  ('f1000000-0000-4000-8000-000000000001', 'Choir', false),
  ('f1000000-0000-4000-8000-000000000003', 'Children''s Ministry', true);

insert into actors (label)
values
  ('super_admin'), ('pastor'), ('secretary'), ('head_choir'), ('head_children'), ('area_leader'), ('usher'),
  ('treasurer'), ('content_editor'), ('inactive_pastor'), ('anon');

insert into actor_roles (label, role, department_id)
values
  ('super_admin', 'super_admin', null),
  ('pastor', 'pastor', null),
  ('secretary', 'secretary', null),
  ('head_choir', 'department_head', 'f1000000-0000-4000-8000-000000000001'),
  ('head_children', 'department_head', 'f1000000-0000-4000-8000-000000000003'),
  ('area_leader', 'area_leader', null),
  ('usher', 'usher', null),
  ('treasurer', 'treasurer', null),
  ('content_editor', 'content_editor', null),
  ('inactive_pastor', 'pastor', null);

update actors
set staff_id = ('f2000000-0000-4000-8000-' || lpad(numbered.position::text, 12, '0'))::uuid
from (select label, row_number() over (order by label) as position from actors where label <> 'anon') as numbered
where actors.label = numbered.label;

insert into auth.users (id, aud, role, email)
select staff_id, 'authenticated', 'authenticated', label || '@test.invalid' from actors where label <> 'anon';
insert into public.staff (id, full_name, is_active)
select staff_id, label, label <> 'inactive_pastor' from actors where label <> 'anon';
insert into public.staff_roles (staff_id, role, department_id)
select actors.staff_id, actor_roles.role, actor_roles.department_id from actor_roles join actors using (label);

-- VisitA, VisitB, VisitC: adult visitors. KidVisit: a minor visitor in no children's ministry (hidden from the
-- secretary). ActiveM: already a member. GoneV: an archived visitor.
insert into public.members (id, first_name, last_name, date_of_birth, status, first_visit_on, archived_at, archive_reason)
values
  ('f3000000-0000-4000-8000-00000000000a', 'VisitA', 'Mensah', '1990-01-01', 'visitor', '2025-03-01', null, null),
  ('f3000000-0000-4000-8000-00000000000b', 'VisitB', 'Owusu', '1991-01-01', 'visitor', '2025-03-02', null, null),
  ('f3000000-0000-4000-8000-00000000000c', 'VisitC', 'Asante', '1992-01-01', 'visitor', '2025-03-03', null, null),
  ('f3000000-0000-4000-8000-00000000000d', 'KidVisit', 'Boateng', current_date - interval '9 years', 'visitor', '2025-03-04', null, null),
  ('f3000000-0000-4000-8000-00000000000e', 'ActiveM', 'Darko', '1980-01-01', 'active', null, null, null),
  ('f3000000-0000-4000-8000-00000000000f', 'GoneV', 'Appiah', '1970-01-01', 'visitor', '2025-03-05', '2025-06-01', 'Moved');

-- createVisitor

select is(pg_temp.try_as('super_admin', $$select public.create_visitor('NewSa', 'Visitor', true)$$), 'ok:1', 'should let the super admin register a visitor');
select is(pg_temp.try_as('secretary', $$select public.create_visitor(' NewSec ', 'Visitor', true, p_phone => '024 555 0101', p_first_visit_on => '2025-04-06', p_how_heard => '  Invited by a friend ')$$), 'ok:1', 'should let the secretary register a visitor');
select is(pg_temp.try_as('secretary', $$select public.create_visitor('NewSecAal1', 'Visitor', true)$$, 'aal1'), 'ok:1', 'should let the secretary register a visitor at aal1');
select is(pg_temp.try_as('super_admin', $$select public.create_visitor('NewSaAal1', 'Visitor', true)$$, 'aal1'), 'AUTH_FORBIDDEN', 'should refuse the super admin before the second factor');
select is(pg_temp.try_as(label, $$select public.create_visitor('Denied', 'Visitor', true)$$), 'AUTH_FORBIDDEN', format('should refuse %s registering a visitor', label))
from (values ('pastor'), ('head_choir'), ('head_children'), ('area_leader'), ('usher'), ('treasurer'), ('content_editor')) as denied (label);
select is(pg_temp.try_as('anon', $$select public.create_visitor('Anon', 'Visitor', true)$$), '42501', 'should refuse an anonymous visitor registration');

select is(
  (select row(status::text, phone, how_heard, adult_confirmed, first_visit_on, consent_recorded_at is not null)::text from public.members where first_name = 'NewSec'),
  row('visitor', '+233245550101', 'Invited by a friend', true, '2025-04-06'::date, true)::text,
  'should store a visitor with the trimmed name, normalised phone, how heard, consent and as an adult');
select is((select first_visit_on from public.members where first_name = 'NewSa'), private.church_today(), 'should default the first visit to today in the church time zone');

select is(pg_temp.try_as('secretary', $$select public.create_visitor('NoConsent', 'Visitor', false)$$), 'VALIDATION_FAILED', 'should refuse a visitor without consent');
select is(pg_temp.try_as('secretary', $$select public.create_visitor('Future', 'Visitor', true, p_first_visit_on => '2099-01-01')$$), 'VALIDATION_FAILED', 'should refuse a first visit in the future');
select is(pg_temp.try_as('secretary', format($$select public.create_visitor('Long', 'Visitor', true, p_how_heard => %L)$$, repeat('x', private.member_how_heard_max_length() + 1))), 'VALIDATION_FAILED', 'should refuse a how heard answer that is too long');
select is(pg_temp.try_as('secretary', $$select public.create_visitor('BadPhone', 'Visitor', true, p_phone => '12345')$$), 'VALIDATION_FAILED', 'should refuse a phone that is not a Ghana number');
select is(pg_temp.try_as('secretary', $$select public.create_visitor(' ', 'Visitor', true)$$), 'VALIDATION_FAILED', 'should refuse a blank first name');

-- Follow-ups: create

select is(pg_temp.try_as('super_admin', format($$select public.create_visitor_followup('f3000000-0000-4000-8000-00000000000a', %L, '2025-04-01', ' Call after service ')$$, (select staff_id from actors where label = 'pastor'))), 'ok:1', 'should let the super admin add a follow-up assigned to the pastor');
select is(pg_temp.try_as('pastor', format($$select public.create_visitor_followup('f3000000-0000-4000-8000-00000000000d', %L, '2025-04-01')$$, (select staff_id from actors where label = 'pastor'))), 'ok:1', 'should let the pastor add a follow-up for a minor visitor he may see');
select is(pg_temp.try_as('secretary', format($$select public.create_visitor_followup('f3000000-0000-4000-8000-00000000000b', %L, '2099-01-01')$$, (select staff_id from actors where label = 'secretary'))), 'ok:1', 'should let the secretary add a follow-up assigned to herself');
select is(pg_temp.try_as('secretary', $$select public.create_visitor_followup('f3000000-0000-4000-8000-00000000000c')$$, 'aal1'), 'ok:1', 'should let the secretary add an unassigned follow-up at aal1');
select is(pg_temp.try_as('pastor', $$select public.create_visitor_followup('f3000000-0000-4000-8000-00000000000a')$$, 'aal1'), 'AUTH_FORBIDDEN', 'should refuse the pastor before the second factor');
select is(pg_temp.try_as(label, $$select public.create_visitor_followup('f3000000-0000-4000-8000-00000000000a')$$), 'AUTH_FORBIDDEN', format('should refuse %s adding a follow-up', label))
from (values ('head_choir'), ('head_children'), ('area_leader'), ('usher'), ('treasurer'), ('content_editor'), ('inactive_pastor')) as denied (label);
select is(pg_temp.try_as('anon', $$select public.create_visitor_followup('f3000000-0000-4000-8000-00000000000a')$$), '42501', 'should refuse an anonymous follow-up');

select is(pg_temp.try_as('secretary', $$select public.create_visitor_followup('f3000000-0000-4000-8000-00000000000d')$$), 'NOT_FOUND', 'should hide a minor visitor outside the children''s ministry from the secretary');
select is(pg_temp.try_as('secretary', $$select public.create_visitor_followup('f3000000-0000-4000-8000-00000000000e')$$), 'VALIDATION_FAILED', 'should refuse a follow-up for someone who is not a visitor');
select is(pg_temp.try_as('super_admin', $$select public.create_visitor_followup('f3000000-0000-4000-8000-00000000000f')$$), 'VALIDATION_FAILED', 'should refuse a follow-up for an archived visitor');
select is(pg_temp.try_as('secretary', format($$select public.create_visitor_followup('f3000000-0000-4000-8000-00000000000a', %L)$$, (select staff_id from actors where label = 'usher'))), 'VALIDATION_FAILED', 'should refuse an assignee who is not a super admin, pastor or secretary');
select is(pg_temp.try_as('secretary', format($$select public.create_visitor_followup('f3000000-0000-4000-8000-00000000000a', %L)$$, (select staff_id from actors where label = 'inactive_pastor'))), 'VALIDATION_FAILED', 'should refuse an inactive assignee');
select is(pg_temp.try_as('secretary', format($$insert into public.visitor_followups (member_id, assigned_to) values ('f3000000-0000-4000-8000-00000000000a', %L)$$, (select staff_id from actors where label = 'usher'))), 'VALIDATION_FAILED', 'should apply the assignee rule to a direct table insert too');
select is(pg_temp.try_as('usher', $$insert into public.visitor_followups (member_id) values ('f3000000-0000-4000-8000-00000000000a')$$), '42501', 'should refuse a direct table insert by an usher');

select is((select notes from public.visitor_followups where member_id = 'f3000000-0000-4000-8000-00000000000a'), 'Call after service', 'should store the trimmed notes');
select is((select status from public.visitor_followups where member_id = 'f3000000-0000-4000-8000-00000000000a'), 'pending', 'should start a follow-up as pending');

-- Follow-ups: read

select is(pg_temp.value_as('super_admin', 'select count(*) from public.visitor_followups'), '4', 'should show the super admin every follow-up');
select is(pg_temp.value_as('pastor', 'select count(*) from public.visitor_followups'), '4', 'should show the pastor every follow-up');
select is(pg_temp.value_as('secretary', 'select count(*) from public.visitor_followups'), '3', 'should hide from the secretary the follow-up of a minor she may not see');
select is(pg_temp.value_as(label, 'select count(*) from public.visitor_followups'), '0', format('should show %s no follow-ups', label))
from (values ('head_choir'), ('head_children'), ('area_leader'), ('usher'), ('treasurer'), ('content_editor'), ('inactive_pastor')) as denied (label);
select is(pg_temp.value_as('pastor', 'select count(*) from public.visitor_followups', 'aal1'), '0', 'should show the pastor no follow-ups before the second factor');
select is(pg_temp.value_as('anon', 'select count(*) from public.visitor_followups'), '42501', 'should refuse anonymous reads of follow-ups');

-- Follow-ups: update

select is(pg_temp.try_as('pastor', $$select public.update_visitor_followup((select id from public.visitor_followups where member_id = 'f3000000-0000-4000-8000-00000000000a'), 'contacted', p_notes => 'Spoke on Monday')$$), 'ok:1', 'should let the pastor update a follow-up');
select is((select row(status, assigned_to, due_on, notes)::text from public.visitor_followups where member_id = 'f3000000-0000-4000-8000-00000000000a'), row('contacted', null::uuid, null::date, 'Spoke on Monday')::text, 'should save every field sent and clear the omitted ones');
select is(pg_temp.try_as('secretary', format($$select public.update_visitor_followup((select id from public.visitor_followups where member_id = 'f3000000-0000-4000-8000-00000000000b'), 'done', %L, '2099-01-01')$$, (select staff_id from actors where label = 'secretary'))), 'ok:1', 'should let the secretary mark a follow-up done');
select is(pg_temp.try_as('secretary', $$select public.update_visitor_followup((select id from public.visitor_followups where member_id = 'f3000000-0000-4000-8000-00000000000b'), 'lost')$$), 'VALIDATION_FAILED', 'should refuse an unknown status');
select is(pg_temp.try_as('secretary', $$select public.update_visitor_followup('f9000000-0000-4000-8000-000000000001', 'done')$$), 'NOT_FOUND', 'should report a missing follow-up');
select is(pg_temp.try_as('secretary', $$select public.update_visitor_followup((select id from public.visitor_followups where member_id = 'f3000000-0000-4000-8000-00000000000d'), 'done')$$), 'NOT_FOUND', 'should hide a minor''s follow-up from the secretary when updating');
select is(pg_temp.try_as('secretary', format($$select public.update_visitor_followup((select id from public.visitor_followups where member_id = 'f3000000-0000-4000-8000-00000000000b'), 'done', %L)$$, (select staff_id from actors where label = 'treasurer'))), 'VALIDATION_FAILED', 'should refuse reassigning to a role that cannot see visitors');
select is(pg_temp.try_as(label, $$select public.update_visitor_followup((select id from public.visitor_followups limit 1), 'done')$$), 'AUTH_FORBIDDEN', format('should refuse %s updating a follow-up', label))
from (values ('head_choir'), ('head_children'), ('area_leader'), ('usher'), ('treasurer'), ('content_editor'), ('inactive_pastor')) as denied (label);
select is(pg_temp.try_as('secretary', $$update public.visitor_followups set status = 'nope'$$), '23514', 'should refuse an unknown status on a direct table update');
select is(pg_temp.try_as('anon', $$select public.update_visitor_followup('f9000000-0000-4000-8000-000000000001', 'done')$$), '42501', 'should refuse an anonymous follow-up update');

-- Overdue follow-ups (Dashboard). Open and due before today: VisitC (unassigned, made overdue below) and KidVisit.
-- Not counted: VisitA (contacted, no due day), VisitB (done), GoneV (archived member).

update public.visitor_followups set due_on = '2025-01-01' where member_id = 'f3000000-0000-4000-8000-00000000000c';
set local session_replication_role = replica;
insert into public.visitor_followups (member_id, due_on) values ('f3000000-0000-4000-8000-00000000000f', '2025-01-01');
set local session_replication_role = origin;

select is(pg_temp.value_as('pastor', 'select public.get_overdue_visitor_followup_count()'), '2', 'should count the pastor''s overdue follow-ups, minors included, without archived members');
select is(pg_temp.value_as('super_admin', 'select public.get_overdue_visitor_followup_count()'), '2', 'should count the super admin''s overdue follow-ups');
select is(pg_temp.value_as('secretary', 'select public.get_overdue_visitor_followup_count()'), '1', 'should count only the overdue follow-ups the secretary may see');
select is(pg_temp.value_as(label, 'select public.get_overdue_visitor_followup_count()'), '0', format('should count no overdue follow-ups for %s', label))
from (values ('head_choir'), ('head_children'), ('area_leader'), ('usher'), ('treasurer'), ('content_editor')) as denied (label);
select is(pg_temp.value_as('anon', 'select public.get_overdue_visitor_followup_count()'), '42501', 'should refuse the overdue count to anonymous users');

-- convertVisitorToMember

select is(pg_temp.try_as('pastor', $$select public.convert_visitor_to_member('f3000000-0000-4000-8000-00000000000a')$$), 'ok:1', 'should let the pastor convert a visitor');
select is(
  (select row(status::text, joined_on, first_visit_on, last_name)::text from public.members where id = 'f3000000-0000-4000-8000-00000000000a'),
  row('active', private.church_today(), '2025-03-01'::date, 'Mensah')::text,
  'should make the visitor active, joined today in the church time zone, keeping the first visit and details');
select is((select count(*)::integer from public.visitor_followups where member_id = 'f3000000-0000-4000-8000-00000000000a'), 1, 'should keep the follow-up history on the same record');
select is(
  (select actor_id from audit.log where table_name = 'members' and record_id = 'f3000000-0000-4000-8000-00000000000a' and action = 'UPDATE' order by occurred_at desc limit 1),
  (select staff_id from actors where label = 'pastor'),
  'should audit the conversion with the pastor as the actor');

select is(pg_temp.try_as('secretary', $$select public.convert_visitor_to_member('f3000000-0000-4000-8000-00000000000b', '2025-05-04')$$), 'ok:1', 'should let the secretary convert a visitor with a join date');
select is((select joined_on from public.members where id = 'f3000000-0000-4000-8000-00000000000b'), '2025-05-04'::date, 'should store the join date given');
select is(pg_temp.try_as('super_admin', $$select public.convert_visitor_to_member('f3000000-0000-4000-8000-00000000000c')$$, 'aal1'), 'AUTH_FORBIDDEN', 'should refuse the super admin before the second factor');
select is(pg_temp.try_as('pastor', $$select public.convert_visitor_to_member('f3000000-0000-4000-8000-00000000000c')$$, 'aal1'), 'AUTH_FORBIDDEN', 'should refuse the pastor before the second factor');
select is(pg_temp.try_as(label, $$select public.convert_visitor_to_member('f3000000-0000-4000-8000-00000000000c')$$), 'AUTH_FORBIDDEN', format('should refuse %s converting a visitor', label))
from (values ('head_choir'), ('head_children'), ('area_leader'), ('usher'), ('treasurer'), ('content_editor'), ('inactive_pastor')) as denied (label);
select is(pg_temp.try_as('anon', $$select public.convert_visitor_to_member('f3000000-0000-4000-8000-00000000000c')$$), '42501', 'should refuse an anonymous conversion');

select is(pg_temp.try_as('secretary', $$select public.convert_visitor_to_member('f3000000-0000-4000-8000-00000000000d')$$), 'NOT_FOUND', 'should hide a minor visitor outside the children''s ministry from the secretary');
select is(pg_temp.try_as('secretary', $$select public.convert_visitor_to_member('f9000000-0000-4000-8000-000000000001')$$), 'NOT_FOUND', 'should report a missing member');
select is(pg_temp.try_as('super_admin', $$select public.convert_visitor_to_member('f3000000-0000-4000-8000-00000000000e')$$), 'VALIDATION_FAILED', 'should refuse converting someone who is already a member');
select is(pg_temp.try_as('super_admin', $$select public.convert_visitor_to_member('f3000000-0000-4000-8000-00000000000f')$$), 'VALIDATION_FAILED', 'should refuse converting an archived visitor');
select is(pg_temp.try_as('super_admin', $$select public.convert_visitor_to_member('f3000000-0000-4000-8000-00000000000c', '2099-01-01')$$), 'VALIDATION_FAILED', 'should refuse a join date in the future');
select is(pg_temp.try_as('super_admin', $$select public.convert_visitor_to_member('f3000000-0000-4000-8000-00000000000c', '2025-01-01')$$), 'VALIDATION_FAILED', 'should refuse a join date before the first visit');
select is(pg_temp.try_as('super_admin', $$select public.convert_visitor_to_member('f3000000-0000-4000-8000-00000000000d')$$), 'ok:1', 'should let the super admin convert a minor visitor');
select is(pg_temp.try_as('pastor', $$update public.members set status = 'active' where id = 'f3000000-0000-4000-8000-00000000000c'$$), 'ok:0', 'should give the pastor no direct table path to change a status');

-- GraphQL contract, as the secretary sees it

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

select is(
  pg_temp.graphql_as('secretary', $$mutation { createVisitor(pFirstName: "GqlVisit", pLastName: "Test", pConsentGiven: true, pPhone: "024 555 0199", pFirstVisitOn: "2025-04-06", pHowHeard: "Radio") { status howHeard phone } }$$) #> '{data,createVisitor}',
  '{"status": "visitor", "howHeard": "Radio", "phone": "+233245550199"}'::jsonb,
  'should expose createVisitor with howHeard through GraphQL');
select is(
  pg_temp.graphql_as('secretary', format($$mutation { createVisitorFollowup(pMemberId: "%s", pDueOn: "2025-04-10") { status dueOn } }$$, (select id from public.members where first_name = 'GqlVisit'))) #> '{data,createVisitorFollowup}',
  '{"status": "pending", "dueOn": "2025-04-10"}'::jsonb,
  'should expose createVisitorFollowup through GraphQL');
select is(
  pg_temp.graphql_as('secretary', format($$mutation { updateVisitorFollowup(pFollowupId: "%s", pStatus: "contacted") { status } }$$, (select visitor_followups.id from public.visitor_followups join public.members on members.id = visitor_followups.member_id where members.first_name = 'GqlVisit'))) #>> '{data,updateVisitorFollowup,status}',
  'contacted',
  'should expose updateVisitorFollowup through GraphQL');
select is(
  pg_temp.graphql_as('secretary', $$query { getOverdueVisitorFollowupCount }$$) #>> '{data,getOverdueVisitorFollowupCount}',
  '1',
  'should expose getOverdueVisitorFollowupCount as a query');
select is(
  pg_temp.graphql_as('secretary', format($$mutation { convertVisitorToMember(pMemberId: "%s", pJoinedOn: "2025-05-01") { status joinedOn firstVisitOn } }$$, (select id from public.members where first_name = 'GqlVisit'))) #> '{data,convertVisitorToMember}',
  '{"status": "active", "joinedOn": "2025-05-01", "firstVisitOn": "2025-04-06"}'::jsonb,
  'should expose convertVisitorToMember through GraphQL');

-- Visitor care staff names: id and name only, to the visitor care roles only, without widening staff RLS.

select is(pg_temp.value_as(label, $$select string_agg(full_name, ',' order by full_name) from public.visitor_care_staff$$, aal), 'pastor,secretary,super_admin', format('should list active visitor care staff to %s at %s', label, aal))
from (values ('super_admin', 'aal2'), ('pastor', 'aal2'), ('secretary', 'aal2'), ('secretary', 'aal1')) as allowed (label, aal);
select is(pg_temp.value_as(label, $$select count(*)::text from public.visitor_care_staff$$, aal), '0', format('should list no care staff to %s at %s', label, aal))
from (values ('super_admin', 'aal1'), ('pastor', 'aal1'), ('head_choir', 'aal2'), ('head_children', 'aal2'), ('area_leader', 'aal2'), ('usher', 'aal2'), ('treasurer', 'aal2'), ('content_editor', 'aal2'), ('inactive_pastor', 'aal2')) as denied (label, aal);
select is(pg_temp.try_as('anon', $$select 1 from public.visitor_care_staff$$), '42501', 'should refuse anonymous reads of care staff');
select is(
  (select array_agg(column_name::text order by ordinal_position) from information_schema.columns where table_schema = 'public' and table_name = 'visitor_care_staff'),
  array['id', 'full_name'],
  'should expose only the staff id and name');
select is(pg_temp.value_as('secretary', $$select count(*)::text from public.staff$$), '1', 'should keep staff RLS: the secretary still reads only their own staff row');

update public.visitor_followups set assigned_to = (select staff_id from actors where label = 'pastor')
where id = (select visitor_followups.id from public.visitor_followups join public.members on members.id = visitor_followups.member_id where members.first_name = 'GqlVisit');

select is(pg_temp.value_as(label, $$select public.assignee_name(visitor_followups) from public.visitor_followups join public.members on members.id = visitor_followups.member_id where members.first_name = 'GqlVisit'$$, aal), 'pastor', format('should show %s at %s the assignee name', label, aal))
from (values ('super_admin', 'aal2'), ('pastor', 'aal2'), ('secretary', 'aal2'), ('secretary', 'aal1')) as allowed (label, aal);
select is(
  (select public.assignee_name(visitor_followups) from public.visitor_followups join public.members on members.id = visitor_followups.member_id where members.first_name = 'GqlVisit'),
  null,
  'should give no assignee name outside a visitor care session');
create temp table followup_copy as
select visitor_followups.* from public.visitor_followups join public.members on members.id = visitor_followups.member_id where members.first_name = 'GqlVisit';
grant select on followup_copy to authenticated;
select is(pg_temp.value_as(label, $$select coalesce(public.assignee_name(row(followup_copy.*)::public.visitor_followups), 'none') from followup_copy$$, aal), 'none', format('should give %s at %s no assignee name', label, aal))
from (values ('super_admin', 'aal1'), ('pastor', 'aal1'), ('head_choir', 'aal2'), ('usher', 'aal2'), ('treasurer', 'aal2'), ('content_editor', 'aal2'), ('inactive_pastor', 'aal2')) as denied (label, aal);
select is(pg_temp.try_as('anon', $$select public.assignee_name(visitor_followups) from public.visitor_followups$$), '42501', 'should refuse anonymous calls of assignee_name');
select is(
  pg_temp.graphql_as('secretary', format($$query { visitorFollowupsCollection(filter: { id: { eq: "%s" } }) { edges { node { assigneeName assignedStaff { id } } } } }$$, (select id from followup_copy))) #> '{data,visitorFollowupsCollection,edges,0,node}',
  '{"assigneeName": "pastor", "assignedStaff": null}'::jsonb,
  'should expose assigneeName through GraphQL where the staff relation is hidden by RLS');
select is(
  pg_temp.graphql_as('pastor', $$query { visitorCareStaffCollection(orderBy: [{ fullName: AscNullsLast }]) { edges { node { id fullName } } } }$$) #>> '{data,visitorCareStaffCollection,edges,0,node,fullName}',
  'pastor',
  'should expose visitorCareStaffCollection through GraphQL');

select * from finish();
rollback;
