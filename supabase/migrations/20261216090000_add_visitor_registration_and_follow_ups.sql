-- MEM-02 (LBC-29): register a visitor quickly, follow them up, and convert them to a member without retyping.
-- Source: docs/prd.md MEM-02; docs/system-design.md "Congregation" and "Visitors and follow-ups"; backend.md 5 to 8.
--   * members.how_heard: how a visitor heard about the church. createVisitor saves name, phone, first visit day
--     and how_heard with consent, as an adult (children are registered with registerChild). Super admin or secretary,
--     as for createMember, through the same private.check_member_details.
--   * visitor_followups (created in LBC-26): super admin, pastor and secretary now read, create and update every
--     follow-up of a visitor they may see. A follow-up is assigned only to active staff holding one of those roles,
--     because nobody else may read the visitor's record. That rule lives in a trigger, so the table collection
--     mutations obey it too. createVisitorFollowup adds follow-ups for non-archived visitors only.
--   * convertVisitorToMember: super admin, pastor or secretary. Same row, so the visit history stays.
--   * getOverdueVisitorFollowupCount: open follow-ups due before today in the church time zone, as the caller sees them.
--   * Adding a column to members broke the LBC-28 functions that ended in `returning *` or `select *`: a begin atomic
--     body expands * when it is created, so the row no longer matched public.members (42P13). They are recreated
--     unchanged except that they return the whole row (`returning members`), which survives later columns too.

-- Rule values and helpers

create function private.member_how_heard_max_length()
returns integer
language sql
immutable
set search_path = ''
as $$
  select 200;
$$;

comment on function private.member_how_heard_max_length() is 'Longest "how did you hear about us" answer accepted, in characters.';

create function private.visitor_care_roles()
returns public.app_role[]
language sql
immutable
set search_path = ''
as $$
  select array['super_admin', 'pastor', 'secretary']::public.app_role[];
$$;

comment on function private.visitor_care_roles() is 'Roles that follow up visitors and convert them to members (MEM-02). Assignees of a follow-up must hold one of them.';

create function private.can_care_for_visitors()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_any_role(private.visitor_care_roles());
$$;

comment on function private.can_care_for_visitors() is 'True when the signed-in user may follow up and convert visitors: an active super admin, pastor or secretary (two-factor rules apply through has_any_role).';

create function private.visitor_followup_statuses()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array['pending', 'contacted', 'done'];
$$;

comment on function private.visitor_followup_statuses() is 'Allowed visitor_followups.status values, in workflow order. Matches visitor_followups_status_check.';

create function private.church_today()
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select (pg_catalog.now() at time zone private.church_time_zone())::date;
$$;

comment on function private.church_today() is 'Today in the church time zone, whatever the session time zone.';

-- members.how_heard

alter table public.members
  add column how_heard text,
  add constraint members_how_heard_length_check
    check (how_heard is null or pg_catalog.char_length(how_heard) <= private.member_how_heard_max_length());

comment on column public.members.how_heard is 'How a visitor heard about the church, for example "Invited by a friend" (MEM-02). Free text, at most 200 characters.';

grant insert (how_heard), update (how_heard) on public.members to authenticated;

-- visitor_followups: the assignee rule and who writes

create function private.guard_visitor_followup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.in_app_session() then
    return new;
  end if;
  if tg_op = 'INSERT' or new.assigned_to is distinct from old.assigned_to then
    perform private.raise_unless(
      new.assigned_to is null or exists (
        select 1 from public.staff
        join public.staff_roles on staff_roles.staff_id = staff.id
        where staff.id = new.assigned_to and staff.is_active and staff_roles.role = any (private.visitor_care_roles())
      ),
      'VALIDATION_FAILED', 'assigned_to must be active staff who is a super admin, pastor or secretary');
  end if;
  return new;
end;
$$;

comment on function private.guard_visitor_followup() is 'Trigger function: in an API session the assignee of a follow-up must be active staff holding a visitor care role (VALIDATION_FAILED).';

create trigger visitor_followups_guard
  before insert or update of assigned_to on public.visitor_followups
  for each row execute function private.guard_visitor_followup();

drop policy visitor_followups_insert_office on public.visitor_followups;
drop policy visitor_followups_update_office on public.visitor_followups;

create policy visitor_followups_insert_leadership on public.visitor_followups for insert to authenticated
  with check (
    (select private.can_care_for_visitors())
    and exists (select 1 from public.members where members.id = visitor_followups.member_id)
  );

create policy visitor_followups_update_leadership on public.visitor_followups for update to authenticated
  using (
    (select private.can_care_for_visitors())
    and exists (select 1 from public.members where members.id = visitor_followups.member_id)
  )
  with check (
    (select private.can_care_for_visitors())
    and exists (select 1 from public.members where members.id = visitor_followups.member_id)
  );

-- Conversion. The member write policies are super admin and secretary only, so the pastor converts through this
-- definer helper; the public function checks the role and that the caller can see the record first.
create function private.convert_visitor(p_member_id uuid, p_joined_on date)
returns public.members
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_member public.members;
begin
  perform private.raise_unless(private.can_care_for_visitors(), 'AUTH_FORBIDDEN',
    'Only a super admin, pastor or secretary can convert a visitor');
  select * into v_member from public.members where members.id = p_member_id for update;
  perform private.raise_unless(v_member.status = 'visitor' and v_member.archived_at is null, 'VALIDATION_FAILED',
    'Only a visitor who is not archived can be converted');
  perform private.raise_unless(p_joined_on <= private.church_today(), 'VALIDATION_FAILED',
    'joined_on cannot be in the future');
  perform private.raise_unless(v_member.first_visit_on is null or p_joined_on >= v_member.first_visit_on,
    'VALIDATION_FAILED', 'joined_on cannot be before first_visit_on');
  update public.members
  set status = 'active', joined_on = p_joined_on
  where members.id = p_member_id
  returning * into v_member;
  return v_member;
end;
$$;

comment on function private.convert_visitor(uuid, date) is 'Sets a non-archived visitor to active with the join date. Called only by convert_visitor_to_member after it checked the caller may see the record.';

revoke execute on function
  private.member_how_heard_max_length(),
  private.visitor_care_roles(),
  private.can_care_for_visitors(),
  private.visitor_followup_statuses(),
  private.church_today(),
  private.guard_visitor_followup(),
  private.convert_visitor(uuid, date)
from public, anon, authenticated;

-- Policies, the how_heard constraint and the SQL-standard bodies below run as the caller.
grant execute on function
  private.member_how_heard_max_length(),
  private.can_care_for_visitors(),
  private.visitor_followup_statuses(),
  private.church_today(),
  private.convert_visitor(uuid, date)
to authenticated;

-- LBC-28 functions, recreated to return the whole row (see the header).

create or replace function public.create_member(
  p_first_name text,
  p_last_name text,
  p_status text,
  p_consent_given boolean,
  p_phone text default null,
  p_email text default null,
  p_date_of_birth date default null,
  p_adult_confirmed boolean default false,
  p_gender text default null,
  p_marital_status text default null,
  p_first_visit_on date default null,
  p_joined_on date default null,
  p_sms_opt_out boolean default false,
  p_household_id uuid default null,
  p_area_id uuid default null,
  p_membership_number text default null
)
returns public.members
language sql
volatile
security invoker
begin atomic
  select private.check_member_details(p_first_name, p_last_name, p_status, p_consent_given, p_phone, p_email, p_date_of_birth);
  select private.check_new_member_age(p_date_of_birth, p_adult_confirmed);
  insert into public.members (
    first_name, last_name, status, consent_recorded_at, phone, email, date_of_birth, adult_confirmed, "gender",
    marital_status, first_visit_on, joined_on, sms_opt_out, household_id, area_id, membership_number
  )
  values (
    btrim(p_first_name), btrim(p_last_name), p_status::public.member_status, now(), private.normalise_phone(p_phone),
    nullif(btrim(p_email), ''), p_date_of_birth, coalesce(p_adult_confirmed, false), nullif(btrim("p_gender"), ''),
    nullif(btrim(p_marital_status), ''), p_first_visit_on, p_joined_on, coalesce(p_sms_opt_out, false),
    p_household_id, p_area_id, p_membership_number
  )
  returning members;
end;

create or replace function public.update_member(
  p_member_id uuid,
  p_first_name text,
  p_last_name text,
  p_status text,
  p_consent_given boolean,
  p_phone text default null,
  p_email text default null,
  p_date_of_birth date default null,
  p_adult_confirmed boolean default false,
  p_gender text default null,
  p_marital_status text default null,
  p_first_visit_on date default null,
  p_joined_on date default null,
  p_sms_opt_out boolean default false,
  p_household_id uuid default null,
  p_area_id uuid default null,
  p_membership_number text default null
)
returns public.members
language sql
volatile
security invoker
begin atomic
  select private.check_member_details(p_first_name, p_last_name, p_status, p_consent_given, p_phone, p_email, p_date_of_birth);
  select private.raise_unless(
    exists (select 1 from public.members where members.id = p_member_id and members.archived_at is null),
    'NOT_FOUND', 'No active member with that id');
  update public.members
  set first_name = btrim(p_first_name),
    last_name = btrim(p_last_name),
    status = p_status::public.member_status,
    consent_recorded_at = coalesce(members.consent_recorded_at, now()),
    phone = private.normalise_phone(p_phone),
    email = nullif(btrim(p_email), ''),
    date_of_birth = p_date_of_birth,
    adult_confirmed = coalesce(p_adult_confirmed, false),
    "gender" = nullif(btrim("p_gender"), ''),
    marital_status = nullif(btrim(p_marital_status), ''),
    first_visit_on = p_first_visit_on,
    joined_on = p_joined_on,
    sms_opt_out = coalesce(p_sms_opt_out, false),
    household_id = p_household_id,
    area_id = p_area_id,
    membership_number = p_membership_number
  where members.id = p_member_id
  returning members;
end;

create or replace function public.set_member_departments(p_member_id uuid, p_department_ids uuid[])
returns public.members
language sql
volatile
security invoker
begin atomic
  select private.raise_unless(private.can_manage_members(), 'AUTH_FORBIDDEN',
    'Only a super admin or secretary can set member departments');
  select private.raise_unless(p_department_ids is not null, 'VALIDATION_FAILED', 'department_ids is required');
  select private.raise_unless(
    exists (select 1 from public.members where members.id = p_member_id and members.archived_at is null),
    'NOT_FOUND', 'No active member with that id');
  select private.raise_unless(
    (select count(*) from public.departments where departments.id = any (p_department_ids) and departments.archived_at is null)
      = (select count(distinct department_id) from unnest(p_department_ids) as wanted (department_id)),
    'VALIDATION_FAILED', 'department_ids must name active departments');
  select private.raise_unless(
    private.has_role('super_admin') or not exists (
      select 1 from public.member_departments
      where member_departments.member_id = p_member_id
        and member_departments.department_id <> all (p_department_ids)
        and private.is_childrens_ministry_link(member_departments.member_id, member_departments.department_id)
    ),
    'AUTH_FORBIDDEN', 'Only a super admin can remove a child from a children''s ministry');
  delete from public.member_departments
  where member_departments.member_id = p_member_id and member_departments.department_id <> all (p_department_ids);
  insert into public.member_departments (member_id, department_id)
  select distinct p_member_id, wanted.department_id from unnest(p_department_ids) as wanted (department_id)
  on conflict (member_id, department_id) do nothing;
  select members from public.members where members.id = p_member_id;
end;

create or replace function public.archive_member(p_member_id uuid, p_reason text)
returns public.members
language sql
volatile
security invoker
begin atomic
  select private.raise_unless(private.can_manage_members(), 'AUTH_FORBIDDEN',
    'Only a super admin or secretary can archive a member');
  select private.raise_unless(exists (select 1 from public.members where members.id = p_member_id),
    'NOT_FOUND', 'No member with that id');
  update public.members
  set archived_at = now(), archive_reason = p_reason
  where members.id = p_member_id
  returning members;
end;

create or replace function public.restore_member(p_member_id uuid)
returns public.members
language sql
volatile
security invoker
begin atomic
  select private.raise_unless(private.has_role('super_admin'), 'AUTH_FORBIDDEN',
    'Only a super admin can restore an archived member');
  select private.raise_unless(
    exists (select 1 from public.members where members.id = p_member_id and members.archived_at is not null),
    'NOT_FOUND', 'No archived member with that id');
  update public.members
  set archived_at = null, archive_reason = null
  where members.id = p_member_id
  returning members;
end;

-- API

create function public.create_visitor(
  p_first_name text,
  p_last_name text,
  p_consent_given boolean,
  p_phone text default null,
  p_first_visit_on date default null,
  p_how_heard text default null
)
returns public.members
language sql
volatile
security invoker
begin atomic
  select private.check_member_details(p_first_name, p_last_name, 'visitor', p_consent_given, p_phone, null, null);
  select private.raise_unless(p_first_visit_on is null or p_first_visit_on <= private.church_today(),
    'VALIDATION_FAILED', 'first_visit_on cannot be in the future');
  select private.raise_unless(
    coalesce(char_length(btrim(p_how_heard)), 0) <= private.member_how_heard_max_length(), 'VALIDATION_FAILED',
    format('how_heard must be at most %s characters', private.member_how_heard_max_length()));
  insert into public.members (
    first_name, last_name, status, consent_recorded_at, phone, adult_confirmed, first_visit_on, how_heard
  )
  values (
    btrim(p_first_name), btrim(p_last_name), 'visitor', now(), private.normalise_phone(p_phone), true,
    coalesce(p_first_visit_on, private.church_today()), nullif(btrim(p_how_heard), '')
  )
  returning members;
end;

comment on function public.create_visitor(text, text, boolean, text, date, text) is 'Registers an adult visitor from the quick form and returns the row (MEM-02). Super admin or secretary. pConsentGiven must be true. pFirstVisitOn defaults to today in the church time zone and cannot be in the future. pHowHeard is at most 200 characters. Children are registered with registerChild. Errors: AUTH_FORBIDDEN, VALIDATION_FAILED.';

create function public.convert_visitor_to_member(p_member_id uuid, p_joined_on date default null)
returns public.members
language sql
volatile
security invoker
begin atomic
  select private.raise_unless(private.can_care_for_visitors(), 'AUTH_FORBIDDEN',
    'Only a super admin, pastor or secretary can convert a visitor');
  select private.raise_unless(exists (select 1 from public.members where members.id = p_member_id),
    'NOT_FOUND', 'No member with that id');
  select private.convert_visitor(p_member_id, coalesce(p_joined_on, private.church_today()));
end;

comment on function public.convert_visitor_to_member(uuid, date) is 'Turns a visitor into an active member and returns the row (MEM-02). The same record is kept, so the first visit, follow-ups and attendance stay. pJoinedOn defaults to today in the church time zone; it cannot be in the future or before the first visit. Super admin, pastor or secretary, on records they may see. Errors: AUTH_FORBIDDEN, NOT_FOUND, VALIDATION_FAILED (not a visitor, archived, or a bad date).';

create function public.create_visitor_followup(
  p_member_id uuid,
  p_assigned_to uuid default null,
  p_due_on date default null,
  p_notes text default null
)
returns public.visitor_followups
language sql
volatile
security invoker
begin atomic
  select private.raise_unless(private.can_care_for_visitors(), 'AUTH_FORBIDDEN',
    'Only a super admin, pastor or secretary can follow up visitors');
  select private.raise_unless(exists (select 1 from public.members where members.id = p_member_id),
    'NOT_FOUND', 'No member with that id');
  select private.raise_unless(
    exists (
      select 1 from public.members
      where members.id = p_member_id and members.status = 'visitor' and members.archived_at is null
    ),
    'VALIDATION_FAILED', 'A follow-up can be added only for a visitor who is not archived');
  insert into public.visitor_followups (member_id, assigned_to, due_on, notes)
  values (p_member_id, p_assigned_to, p_due_on, nullif(btrim(p_notes), ''))
  returning visitor_followups;
end;

comment on function public.create_visitor_followup(uuid, uuid, date, text) is 'Adds a pending follow-up for a non-archived visitor and returns it (MEM-02). pAssignedTo must be active staff who is a super admin, pastor or secretary. Super admin, pastor or secretary, on visitors they may see. Errors: AUTH_FORBIDDEN, NOT_FOUND, VALIDATION_FAILED.';

create function public.update_visitor_followup(
  p_followup_id uuid,
  p_status text,
  p_assigned_to uuid default null,
  p_due_on date default null,
  p_notes text default null
)
returns public.visitor_followups
language sql
volatile
security invoker
begin atomic
  select private.raise_unless(private.can_care_for_visitors(), 'AUTH_FORBIDDEN',
    'Only a super admin, pastor or secretary can follow up visitors');
  select private.raise_unless(p_status = any (private.visitor_followup_statuses()), 'VALIDATION_FAILED',
    'status must be one of pending, contacted, done');
  select private.raise_unless(exists (select 1 from public.visitor_followups where visitor_followups.id = p_followup_id),
    'NOT_FOUND', 'No follow-up with that id');
  update public.visitor_followups
  set status = p_status, assigned_to = p_assigned_to, due_on = p_due_on, notes = nullif(btrim(p_notes), '')
  where visitor_followups.id = p_followup_id
  returning visitor_followups;
end;

comment on function public.update_visitor_followup(uuid, text, uuid, date, text) is 'Saves a follow-up and returns it (MEM-02). Send every field: an omitted one is cleared. pStatus is pending, contacted or done. pAssignedTo must be active staff who is a super admin, pastor or secretary. Errors: AUTH_FORBIDDEN, VALIDATION_FAILED, NOT_FOUND.';

create function public.get_overdue_visitor_followup_count()
returns integer
language sql
stable
security invoker
begin atomic
  select count(*)::integer
  from public.visitor_followups
  join public.members on members.id = visitor_followups.member_id
  where visitor_followups.status <> 'done'
    and visitor_followups.due_on < private.church_today()
    and members.archived_at is null;
end;

comment on function public.get_overdue_visitor_followup_count() is 'Number of follow-ups not done whose due day is before today in the church time zone, for members who are not archived, counting only those the caller may see (MEM-02, Dashboard). Zero for roles that do not see follow-ups.';

revoke execute on function
  public.create_visitor(text, text, boolean, text, date, text),
  public.convert_visitor_to_member(uuid, date),
  public.create_visitor_followup(uuid, uuid, date, text),
  public.update_visitor_followup(uuid, text, uuid, date, text),
  public.get_overdue_visitor_followup_count()
from public, anon;

grant execute on function
  public.create_visitor(text, text, boolean, text, date, text),
  public.convert_visitor_to_member(uuid, date),
  public.create_visitor_followup(uuid, uuid, date, text),
  public.update_visitor_followup(uuid, text, uuid, date, text),
  public.get_overdue_visitor_followup_count()
to authenticated;
