-- MEM-01 and MEM-05 (LBC-28): add, edit, archive and restore a member, set their departments, and warn about a
-- likely duplicate before saving. Source: docs/prd.md MEM-01, MEM-05; docs/system-design.md "Congregation" and
-- "GraphQL API"; docs/standards/backend.md sections 5 to 8.
--
-- Visibility and the minors rules are not repeated here. Every function is SECURITY INVOKER with a SQL-standard
-- body (begin atomic, as list_members), so the members and member_departments policies and the existing triggers
-- (adult_confirmed, minor conversion, household, office fields, membership number) run as the caller. The secretary
-- therefore still cannot see, edit or archive a minor outside the children's ministry, and only a super admin can
-- edit any child or turn a minor into an adult. The functions add the rules the table cannot express:
--   * consent: create and update require pConsentGiven; consent_recorded_at keeps the first time it was given.
--   * phone: one canonical form, +233 followed by the 9 digit national number, made by private.normalise_phone
--     (the single place for the rule; the frontend mirrors it for early feedback only). Ghana numbers only.
--   * archive: a reason is required and stored in members.archive_reason, so the audit row of the archive shows it.
--   * restore: super admin only. The archive rules live in a trigger (members_guard_archive), so they also hold
--     for a direct table or collection update, not just for the functions.
--   * a new minor is created by create_member for a super admin only; everyone else uses registerChild.

-- Rule values

create function private.member_archive_reason_max_length()
returns integer
language sql
immutable
set search_path = ''
as $$
  select 500;
$$;

comment on function private.member_archive_reason_max_length() is 'Longest archive reason accepted, in characters.';

-- Helpers. SECURITY DEFINER only where they call other private helpers (app roles have no USAGE on schema private);
-- none of them reads a table.

create function private.raise_unless(p_condition boolean, p_error_code text, p_detail text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_condition is not true then
    raise exception using errcode = 'P0001', message = p_error_code, detail = p_detail;
  end if;
  return true;
end;
$$;

comment on function private.raise_unless(boolean, text, text) is 'Raises the catalogued error code with the detail unless the condition is true (null counts as false). Lets a SQL-standard function body refuse a request between statements.';

create function private.normalise_phone(p_phone text)
returns text
language sql
immutable
security definer
set search_path = ''
as $$
  -- Spaces, brackets, dots and hyphens are dropped; then 0XXXXXXXXX, 233XXXXXXXXX, +233XXXXXXXXX, 00233XXXXXXXXX
  -- and +2330XXXXXXXXX all give +233XXXXXXXXX. The national number is 9 digits and does not start with 0.
  select case
    when typed.digits ~ ('^((\+|00)?' || private.phone_country_code() || '0?|0)[1-9][0-9]{8}$')
      then '+' || private.phone_country_code() || pg_catalog.right(typed.digits, 9)
  end
  from (select pg_catalog.regexp_replace(p_phone, '[[:space:]().-]', '', 'g') as digits) as typed;
$$;

comment on function private.normalise_phone(text) is 'A Ghana phone number in its one stored form, +233 followed by the 9 digit national number, from local (024 123 4567) or international (+233 24 123 4567, 00233...) input. Null when the input is null, blank or not a Ghana number.';

create function private.member_name_key(p_first_name text, p_last_name text)
returns text
language sql
immutable
security definer
set search_path = ''
as $$
  select pg_catalog.lower(private.normalise_member_search(p_first_name || ' ' || p_last_name));
$$;

comment on function private.member_name_key(text, text) is 'Full name in lower case with spaces trimmed and collapsed, so the duplicate check matches "Ama  Mensah" and "ama mensah".';

create function private.check_member_details(
  p_first_name text,
  p_last_name text,
  p_status text,
  p_consent_given boolean,
  p_phone text,
  p_email text,
  p_date_of_birth date
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.raise_unless(private.can_manage_members(), 'AUTH_FORBIDDEN',
    'Only a super admin or secretary can save member details');
  perform private.raise_unless(pg_catalog.btrim(p_first_name) <> '' and pg_catalog.btrim(p_last_name) <> '',
    'VALIDATION_FAILED', 'first_name and last_name are required');
  perform private.raise_unless(p_status = any (pg_catalog.enum_range(null::public.member_status)::text[]),
    'VALIDATION_FAILED', 'status must be one of visitor, active, inactive, transferred, deceased');
  perform private.raise_unless(p_consent_given, 'VALIDATION_FAILED',
    'consent must be recorded before saving personal details');
  perform private.raise_unless(
    coalesce(pg_catalog.btrim(p_phone), '') = '' or private.normalise_phone(p_phone) is not null,
    'VALIDATION_FAILED', 'phone must be a Ghana number such as 024 123 4567 or +233 24 123 4567');
  perform private.raise_unless(
    coalesce(pg_catalog.btrim(p_email), '') = '' or pg_catalog.btrim(p_email) ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$',
    'VALIDATION_FAILED', 'email must be a valid email address');
  perform private.raise_unless(p_date_of_birth is null or p_date_of_birth <= current_date,
    'VALIDATION_FAILED', 'date_of_birth cannot be in the future');
  return true;
end;
$$;

comment on function private.check_member_details(text, text, text, boolean, text, text, date) is 'Refuses createMember and updateMember input: AUTH_FORBIDDEN unless super admin or secretary, then VALIDATION_FAILED for a blank name, an unknown status, missing consent, a phone that is not a Ghana number, a malformed email or a future date of birth.';

create function private.check_new_member_age(p_date_of_birth date, p_adult_confirmed boolean)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.raise_unless(
    not private.is_minor(p_date_of_birth, p_adult_confirmed) or private.has_role('super_admin'),
    'AUTH_FORBIDDEN',
    'Only a super admin can create a minor here; register a child with registerChild');
$$;

comment on function private.check_new_member_age(date, boolean) is 'Refuses createMember for a minor (by date of birth, or no date of birth without adult_confirmed) unless the caller is a super admin. Children are registered with registerChild.';

-- members.archive_reason and the archive rules

alter table public.members
  add column archive_reason text,
  add constraint members_archive_reason_check check (archive_reason is null or archived_at is not null);

comment on column public.members.archive_reason is 'Why the record was archived (MEM-05), required when archiving and kept in the audit log. Cleared on restore. Null while active.';

create function private.guard_member_archive()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.in_app_session() then
    return new;
  end if;
  if new.archived_at is not distinct from old.archived_at then
    perform private.raise_unless(new.archive_reason is not distinct from old.archive_reason, 'VALIDATION_FAILED',
      'archive_reason changes only when the record is archived or restored');
  elsif old.archived_at is null then
    new.archive_reason := nullif(pg_catalog.btrim(new.archive_reason), '');
    perform private.raise_unless(new.archive_reason is not null, 'VALIDATION_FAILED', 'archive_reason is required');
    perform private.raise_unless(
      pg_catalog.char_length(new.archive_reason) <= private.member_archive_reason_max_length(), 'VALIDATION_FAILED',
      format('archive_reason must be at most %s characters', private.member_archive_reason_max_length()));
  elsif new.archived_at is null then
    perform private.raise_unless(private.has_role('super_admin'), 'AUTH_FORBIDDEN',
      'Only a super admin can restore an archived member');
    new.archive_reason := null;
  else
    perform private.raise_unless(false, 'VALIDATION_FAILED', 'The member is already archived');
  end if;
  return new;
end;
$$;

comment on function private.guard_member_archive() is 'Trigger function: in an API session archiving a member needs a reason of at most member_archive_reason_max_length characters, only a super admin may restore (AUTH_FORBIDDEN) and the reason is then cleared, an archived member cannot be archived again, and archive_reason never changes on its own (VALIDATION_FAILED).';

create trigger members_guard_archive
  before update of archived_at, archive_reason on public.members
  for each row execute function private.guard_member_archive();

grant update (archive_reason) on public.members to authenticated;

revoke execute on function
  private.member_archive_reason_max_length(),
  private.raise_unless(boolean, text, text),
  private.normalise_phone(text),
  private.member_name_key(text, text),
  private.check_member_details(text, text, text, boolean, text, text, date),
  private.check_new_member_age(date, boolean),
  private.guard_member_archive()
from public, anon, authenticated;

-- The functions below run as the caller, so the caller needs EXECUTE on the helpers their bodies call.
grant execute on function
  private.raise_unless(boolean, text, text),
  private.normalise_phone(text),
  private.member_name_key(text, text),
  private.check_member_details(text, text, text, boolean, text, text, date),
  private.check_new_member_age(date, boolean)
to authenticated;

-- No enum parameter for the status: pg_graphql silently drops a function that has one.

create function public.create_member(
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
  returning *;
end;

comment on function public.create_member(text, text, text, boolean, text, text, date, boolean, text, text, date, date, boolean, uuid, uuid, text) is 'Creates a member or visitor and returns the row (MEM-01). Super admin or secretary. pConsentGiven must be true and sets consentRecordedAt. pStatus is visitor, active, inactive, transferred or deceased. pPhone is stored as +233 and 9 digits. A minor (by date of birth, or no date of birth without pAdultConfirmed) is created by a super admin only; others use registerChild. Set departments with setMemberDepartments. Errors: AUTH_FORBIDDEN, VALIDATION_FAILED, MEMBER_NUMBER_TAKEN.';

create function public.update_member(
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
  returning *;
end;

comment on function public.update_member(uuid, text, text, text, boolean, text, text, date, boolean, text, text, date, date, boolean, uuid, uuid, text) is 'Saves every detail of an active member and returns the row (MEM-01). Send every field: an omitted one is cleared. Super admin or secretary, on records they may edit (the secretary edits adults and children of a children''s ministry; only a super admin turns a minor into an adult). pConsentGiven must be true; consentRecordedAt keeps the first consent. Errors: AUTH_FORBIDDEN, VALIDATION_FAILED, NOT_FOUND, MEMBER_NUMBER_TAKEN.';

create function public.set_member_departments(p_member_id uuid, p_department_ids uuid[])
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
  select * from public.members where members.id = p_member_id;
end;

comment on function public.set_member_departments(uuid, uuid[]) is 'Makes the active member belong to exactly the given departments (MEM-03) and returns the member. An empty list removes every link. Super admin or secretary. Only a super admin removes a child from a children''s ministry. Errors: AUTH_FORBIDDEN, VALIDATION_FAILED, NOT_FOUND.';

create function public.archive_member(p_member_id uuid, p_reason text)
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
  returning *;
end;

comment on function public.archive_member(uuid, text) is 'Archives a member with a reason and returns the row (MEM-05). The reason is required, at most 500 characters, and shows in the audit log. Super admin or secretary, on records they may edit. Errors: AUTH_FORBIDDEN, VALIDATION_FAILED (no reason, or already archived), NOT_FOUND.';

create function public.restore_member(p_member_id uuid)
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
  returning *;
end;

comment on function public.restore_member(uuid) is 'Restores an archived member, clears the archive reason and returns the row (MEM-05). Super admin only. Errors: AUTH_FORBIDDEN, NOT_FOUND.';

create function public.list_member_duplicates(
  p_first_name text default null,
  p_last_name text default null,
  p_date_of_birth date default null,
  p_phone text default null,
  p_exclude_member_id uuid default null
)
returns setof public.members
language sql
stable
security invoker
begin atomic
  select members
  from public.members
  where (p_exclude_member_id is null or members.id <> p_exclude_member_id)
    and (
      private.phone_search_digits(members.phone) = private.phone_search_digits(private.normalise_phone(p_phone))
      or (
        members.date_of_birth = p_date_of_birth
        and private.member_name_key(members.first_name, members.last_name) = private.member_name_key(p_first_name, p_last_name)
      )
    );
end;

comment on function public.list_member_duplicates(text, text, date, text, uuid) is 'Records that are likely the same person as the one being saved (MEM-01): the same phone number in any Ghana form, or the same full name (ignoring case and extra spaces) and date of birth. Only records the caller may read are returned, archived ones included when the caller may read them; pExcludeMemberId leaves out the record being edited. A warning only: saving is not blocked.';

revoke execute on function
  public.create_member(text, text, text, boolean, text, text, date, boolean, text, text, date, date, boolean, uuid, uuid, text),
  public.update_member(uuid, text, text, text, boolean, text, text, date, boolean, text, text, date, date, boolean, uuid, uuid, text),
  public.set_member_departments(uuid, uuid[]),
  public.archive_member(uuid, text),
  public.restore_member(uuid),
  public.list_member_duplicates(text, text, date, text, uuid)
from public, anon;

grant execute on function
  public.create_member(text, text, text, boolean, text, text, date, boolean, text, text, date, date, boolean, uuid, uuid, text),
  public.update_member(uuid, text, text, text, boolean, text, text, date, boolean, text, text, date, date, boolean, uuid, uuid, text),
  public.set_member_departments(uuid, uuid[]),
  public.archive_member(uuid, text),
  public.restore_member(uuid),
  public.list_member_duplicates(text, text, date, text, uuid)
to authenticated;
