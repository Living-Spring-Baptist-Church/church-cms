-- OVR-01 (LBC-61 phase B, owner request 14 Dec 2026): the number cards and charts of the dashboard home, as two
-- GraphQL queries: getMemberStatistics (total, active, visitors, new members and new visitors this month) and
-- listMemberGroupCounts (people per area, per department, the auxiliary, and per gender).
-- Source: docs/prd.md OVR-01 ("key numbers for the signed-in role only"); docs/standards/backend.md sections 5, 6
-- and 8; docs/system-design.md "GraphQL API".
--
-- Visibility is not decided here. Both views are security_invoker and both functions SECURITY INVOKER, so the
-- members, member_departments, areas and departments policies run as the caller: every number equals what that
-- caller could count row by row. Super admin and pastor count every person, the secretary adults and the children
-- of a children's ministry, a department head the department they head, an area leader the adults of their own
-- areas. Ushers, the treasurer, the content editor and staff with no usable role read no members, so they get one
-- row of zeros and no groups. anon has no grant on anything here.
--
-- Rules (tech lead decision, LBC-61):
--   * Archived records never count, for any role, so a number never depends on who may read archived rows.
--   * total_count is every non-archived person the caller reads, members and visitors, so it equals the member
--     list total with its default filters.
--   * New this month: joined_on (new members) or first_visit_on (new visitors) in the current calendar month in the
--     church time zone, whatever the status now.
--   * A group appears only when the caller reads at least one person in it: no row with a zero count, so a leader
--     never sees other areas as empty. The unassigned bucket (no area, no readable department link, no gender)
--     follows the same rule. A person in two departments counts in both.
--   * Gender is free text, so it is grouped trimmed and in lower case; blank, null and the unassigned key itself
--     fall in the unassigned bucket.
--
-- Why views under the functions: pg_graphql 1.6.1 exposes a function only when it returns a scalar or the row type
-- of a table or view it may select (a composite type is dropped silently, and so is a view without SELECT). The
-- views therefore also appear as read-only collections; they return the same rows under the same policies.
-- max_rows lifts pg_graphql's 30 row default for the groups, which may outnumber 30 (areas plus departments).

create type public.member_breakdown as enum ('area', 'department', 'gender');

comment on type public.member_breakdown is 'Which chart a member group count belongs to: area, department (the auxiliary) or gender.';

-- Types are usable by every role by default, which would put the enum into anon's GraphQL schema.
revoke usage on type public.member_breakdown from public, anon;
grant usage on type public.member_breakdown to authenticated;

-- Rule values and helpers. The views run as the caller, so the caller needs EXECUTE on what they call; none of these
-- reads a table. church_month_start is SECURITY DEFINER only to reach church_time_zone, which stays closed.

create function private.unassigned_group_key()
returns text
language sql
immutable
set search_path = ''
as $$
  select 'unassigned';
$$;

comment on function private.unassigned_group_key() is 'group_key of the bucket for people with no area, no readable department link or no gender in member_group_counts.';

create function private.normalise_gender(p_gender text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(pg_catalog.lower(pg_catalog.btrim(p_gender)), '');
$$;

comment on function private.normalise_gender(text) is 'A free text gender trimmed and in lower case, so Female and " female" group together. Null when blank.';

create function private.church_month_start()
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.date_trunc('month', pg_catalog.now() at time zone private.church_time_zone())::date;
$$;

comment on function private.church_month_start() is 'First day of the current calendar month in the church time zone, whatever the session time zone.';

revoke execute on function
  private.unassigned_group_key(),
  private.normalise_gender(text),
  private.church_month_start()
from public, anon, authenticated;

grant execute on function
  private.unassigned_group_key(),
  private.normalise_gender(text),
  private.church_month_start()
to authenticated;

-- The number cards: always exactly one row, zeros when the caller reads nobody.

create view public.member_statistics
with (security_invoker = true)
as
select
  church_month.month_starts_on,
  count(members.id)::integer as total_count,
  (count(members.id) filter (where members.status = 'active'))::integer as active_count,
  (count(members.id) filter (where members.status = 'visitor'))::integer as visitor_count,
  (count(members.id) filter (
    where members.joined_on >= church_month.month_starts_on and members.joined_on < church_month.next_month_starts_on
  ))::integer as new_member_count,
  (count(members.id) filter (
    where members.first_visit_on >= church_month.month_starts_on
      and members.first_visit_on < church_month.next_month_starts_on
  ))::integer as new_visitor_count
from (
  select
    month_start.starts_on as month_starts_on,
    (month_start.starts_on + interval '1 month')::date as next_month_starts_on
  from (select private.church_month_start() as starts_on) as month_start
) as church_month
left join public.members on members.archived_at is null
group by church_month.month_starts_on, church_month.next_month_starts_on;

comment on view public.member_statistics is e'@graphql({"primary_key_columns": ["month_starts_on"], "description": "Dashboard number cards (OVR-01): counts of the non-archived people the signed-in user may read. One row; zeros when the user reads nobody. Read it through getMemberStatistics."})';
comment on column public.member_statistics.month_starts_on is 'First day of the current month in the church time zone, the month the new member and new visitor counts cover.';
comment on column public.member_statistics.total_count is 'Every non-archived person the user may read, members and visitors, the same total as the member list with its default filters.';
comment on column public.member_statistics.active_count is 'People with status active.';
comment on column public.member_statistics.visitor_count is 'People with status visitor.';
comment on column public.member_statistics.new_member_count is 'People whose joined date is in the current month, whatever their status now.';
comment on column public.member_statistics.new_visitor_count is 'People whose first visit is in the current month, whatever their status now.';

-- The charts: one row per area, department and gender with at least one readable person, plus the unassigned buckets.

create view public.member_group_counts
with (security_invoker = true)
as
select
  'area'::public.member_breakdown as breakdown,
  coalesce(members.area_id::text, private.unassigned_group_key()) as group_key,
  areas.name as group_name,
  members.area_id is null as is_unassigned,
  count(*)::integer as member_count
from public.members
left join public.areas on areas.id = members.area_id
where members.archived_at is null
group by members.area_id, areas.name
union all
select
  'department'::public.member_breakdown,
  coalesce(member_departments.department_id::text, private.unassigned_group_key()),
  departments.name,
  member_departments.department_id is null,
  count(*)::integer
from public.members
left join public.member_departments on member_departments.member_id = members.id
left join public.departments on departments.id = member_departments.department_id
where members.archived_at is null
group by member_departments.department_id, departments.name
union all
select
  'gender'::public.member_breakdown,
  gender_group.group_key,
  nullif(gender_group.group_key, private.unassigned_group_key()),
  gender_group.group_key = private.unassigned_group_key(),
  count(*)::integer
from public.members
cross join lateral (
  select coalesce(private.normalise_gender(members.gender), private.unassigned_group_key()) as group_key
) as gender_group
where members.archived_at is null
group by gender_group.group_key;

comment on view public.member_group_counts is e'@graphql({"primary_key_columns": ["breakdown", "group_key"], "max_rows": 100, "description": "Dashboard charts (OVR-01): how many non-archived people the signed-in user may read per area, per department (auxiliary) and per gender. A group appears only when it holds at least one readable person; people with no area, no readable department or no gender form the unassigned group of each breakdown. A person in two departments counts in both. Read it through listMemberGroupCounts."})';
comment on column public.member_group_counts.breakdown is 'The chart: area, department or gender.';
comment on column public.member_group_counts.group_key is 'The area or department id, or the gender in lower case; unassigned for the unassigned group.';
comment on column public.member_group_counts.group_name is 'The area or department name, or the gender in lower case. Null for the unassigned group.';
comment on column public.member_group_counts.is_unassigned is 'True for the group of people with no area, no readable department link or no gender.';
comment on column public.member_group_counts.member_count is 'How many readable, non-archived people are in the group. Always at least 1.';

revoke all on table public.member_statistics, public.member_group_counts from public, anon, authenticated;
grant select on table public.member_statistics, public.member_group_counts to authenticated;

-- The operations the dashboard calls. SQL-standard bodies, as list_members.

create function public.get_member_statistics()
returns public.member_statistics
language sql
stable
security invoker
begin atomic
  select member_statistics from public.member_statistics;
end;

comment on function public.get_member_statistics() is 'Dashboard number cards (OVR-01) for the signed-in user: total, active, visitors, new members and new visitors this month, counting only the non-archived people the user may read, so the numbers differ by role. Zeros for a role that reads no members.';

create function public.list_member_group_counts()
returns setof public.member_group_counts
language sql
stable
security invoker
begin atomic
  select member_group_counts from public.member_group_counts;
end;

comment on function public.list_member_group_counts() is 'Dashboard charts (OVR-01) for the signed-in user: people per area, per department (auxiliary) and per gender, counting only the non-archived people the user may read. Filter on breakdown for one chart. Groups with no readable person are left out; unassigned groups have isUnassigned true. Up to 100 rows per page.';

revoke execute on function public.get_member_statistics(), public.list_member_group_counts() from public, anon;
grant execute on function public.get_member_statistics(), public.list_member_group_counts() to authenticated;
