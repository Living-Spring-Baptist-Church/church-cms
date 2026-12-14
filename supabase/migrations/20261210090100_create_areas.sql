-- MEM-06 (LBC-27, owner decision 10 Dec 2026): areas, the membership number and what an area leader may read.
-- Source: docs/prd.md "Users & roles", the permission matrix (Area Leader: own area, adults only) and MEM-06;
-- docs/standards/backend.md sections 4, 6 and 8. The church keeps an area membership registration sheet:
-- area, its location and the Deacon or Deaconess in charge, then per member the membership number and auxiliary.
--
-- Areas follow the departments pattern: every staff role may read them (names and locations, nothing personal),
-- super admin and secretary create and edit their name and location, nobody deletes them (archived instead).
-- The leader is a column on areas, not a scope on staff_roles: the area_leader role stays unscoped, so grant_role,
-- the invite flow and the department check on staff_roles are unchanged. Choosing a leader decides who reads which
-- members, like a role grant, so only a super admin may set or change it (tech lead decision, review round 1), and
-- only to active staff holding the area_leader role.
-- private.led_area_ids() returns the active areas the caller leads while holding a usable area_leader role, so
-- revoking the role or deactivating the account ends access at once even while the area still names them.
--
-- An area leader reads the members of the areas they lead: adults only, never archived, never anyone else, and
-- for those members their department links (the auxiliary on the sheet). No households, follow-ups, attendance,
-- names view or finance.
--
-- The membership number is text so leading zeros survive ("0014"). Only super admin and secretary may set it or
-- the area of a member (column grants cannot tell roles apart, so a trigger does). A trigger trims the number and
-- turns blank into null, then refuses a malformed number with VALIDATION_FAILED and a number already in use
-- (ignoring case) with MEMBER_NUMBER_TAKEN. An advisory lock per number makes a second concurrent save wait and
-- then see the first, so it also gets MEMBER_NUMBER_TAKEN instead of a raw unique violation. The check constraint
-- and the partial unique index stay as the last line on every path.

-- Rule values and helpers

create function private.membership_number_max_length()
returns integer
language sql
immutable
set search_path = ''
as $$
  select 20;
$$;

comment on function private.membership_number_max_length() is 'Longest membership number accepted, in characters.';

-- SECURITY DEFINER because the members CHECK constraint calls it and it calls another private helper, and the
-- writing role has no USAGE on schema private.
create function private.is_valid_membership_number(p_membership_number text)
returns boolean
language sql
immutable
security definer
set search_path = ''
as $$
  select pg_catalog.char_length(p_membership_number) <= private.membership_number_max_length()
    and p_membership_number ~ '^[A-Za-z0-9/-]+$';
$$;

comment on function private.is_valid_membership_number(text) is 'True when a membership number is 1 to membership_number_max_length characters of letters, digits, slash or hyphen (so no spaces at either end).';

create function private.membership_number_lock_key(p_membership_number text)
returns bigint
language sql
immutable
set search_path = ''
as $$
  select pg_catalog.hashtextextended('lbc.membership_number:' || pg_catalog.upper(p_membership_number), 0);
$$;

comment on function private.membership_number_lock_key(text) is 'Advisory lock key that serialises concurrent saves of the same membership number (ignoring case).';

revoke execute on function
  private.membership_number_max_length(),
  private.is_valid_membership_number(text),
  private.membership_number_lock_key(text)
from public, anon, authenticated;

-- The CHECK constraint on members runs as the writing role.
grant execute on function private.is_valid_membership_number(text) to authenticated, service_role;

-- areas

create table public.areas (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  location text not null,
  leader_staff_id uuid references public.staff (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint areas_name_check check (btrim(name) <> ''),
  constraint areas_location_check check (btrim(location) <> '')
);

comment on table public.areas is 'A part of the church''s neighbourhood that groups members for care and follow-up (MEM-06), led by a Deacon or Deaconess (the area leader). Every staff role may read areas; super admin and secretary edit the name and location; only a super admin sets the leader. Archived instead of deleted.';
comment on column public.areas.id is 'Unique id of the area.';
comment on column public.areas.name is 'Display name of the area, unique ignoring case.';
comment on column public.areas.location is 'Where the area is, as the church describes it.';
comment on column public.areas.leader_staff_id is 'The staff member in charge of the area (Deacon or Deaconess). Set by a super admin only, to active staff holding the area_leader role. They read its adult members only while they still hold that role and the area is active.';
comment on column public.areas.created_at is 'When the area was created.';
comment on column public.areas.updated_at is 'When the area was last changed. Maintained by a trigger.';
comment on column public.areas.archived_at is 'Set when the area is retired. Null while active. The leader of an archived area reads nothing through it.';

-- Partial on purpose: pg_graphql 1.6.1 reads a whole-table expression unique index as making every foreign key of
-- the table unique, which turned Staff.ledAreasCollection into a single object. name is not null, so the predicate
-- is always true and names stay unique across all areas, archived ones included (no reuse of a retired name).
create unique index areas_name_key on public.areas (lower(name)) where name is not null;
create index areas_leader_staff_id_idx on public.areas (leader_staff_id);

comment on constraint areas_leader_staff_id_fkey on public.areas is
  e'@graphql({"foreign_name": "leader", "local_name": "ledAreasCollection"})';

create trigger areas_updated_at
  before update on public.areas
  for each row execute function private.set_updated_at();

create trigger audit_areas
  after insert or update or delete on public.areas
  for each row execute function audit.record_change();

alter table public.areas enable always trigger audit_areas;

-- Who may set the leader, and to whom. Migrations, seed data and the service role skip the role check, never the
-- check that the leader holds the role.
create function private.guard_area_leader()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (tg_op = 'INSERT' and new.leader_staff_id is null)
     or (tg_op = 'UPDATE' and new.leader_staff_id is not distinct from old.leader_staff_id)
  then
    return new;
  end if;

  if private.in_app_session() and not private.has_role('super_admin') then
    raise exception using errcode = 'P0001', message = 'AUTH_FORBIDDEN',
      detail = 'Only a super admin can change the leader of an area';
  end if;

  if new.leader_staff_id is not null and not exists (
    select 1
    from public.staff_roles
    join public.staff on staff.id = staff_roles.staff_id
    where staff_roles.staff_id = new.leader_staff_id
      and staff_roles.role = 'area_leader'
      and staff.is_active
  ) then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED',
      detail = 'leader_staff_id must be active staff holding the area_leader role';
  end if;
  return new;
end;
$$;

comment on function private.guard_area_leader() is 'Trigger function: only a super admin may set, change or clear areas.leader_staff_id in an API session (AUTH_FORBIDDEN), and a leader must be active staff holding the area_leader role (VALIDATION_FAILED).';

revoke execute on function private.guard_area_leader() from public, anon, authenticated;

create trigger areas_guard_leader
  before insert or update of leader_staff_id on public.areas
  for each row execute function private.guard_area_leader();

alter table public.areas enable row level security;

revoke all on table public.areas from public, anon, authenticated;
grant select on public.areas to authenticated;
grant insert (name, location, leader_staff_id), update (name, location, leader_staff_id, archived_at)
  on public.areas to authenticated;

create policy areas_select_staff on public.areas for select to authenticated
  using ((select private.has_any_role(enum_range(null::public.app_role))));

create policy areas_insert_office on public.areas for insert to authenticated
  with check ((select private.can_manage_members()));

create policy areas_update_office on public.areas for update to authenticated
  using ((select private.can_manage_members()))
  with check ((select private.can_manage_members()));

-- members: the area and the membership number

alter table public.members
  add column area_id uuid references public.areas (id),
  add column membership_number text,
  add constraint members_membership_number_check
    check (membership_number is null or private.is_valid_membership_number(membership_number));

comment on column public.members.area_id is 'The one area the person belongs to, if any (MEM-06). Set by super admin and secretary only.';
comment on column public.members.membership_number is 'Number the church assigned to the member, typed by the secretary (MEM-06). Text so leading zeros survive. Unique when present, ignoring case; blank is stored as null. Set by super admin and secretary only.';

create index members_area_id_idx on public.members (area_id);
create unique index members_membership_number_key on public.members (upper(membership_number))
  where membership_number is not null;

comment on constraint members_area_id_fkey on public.members is
  e'@graphql({"foreign_name": "area", "local_name": "membersCollection"})';

grant insert (area_id, membership_number), update (area_id, membership_number) on public.members to authenticated;

-- The column grants reach every role with a members write policy (the head of a children's ministry edits their
-- children), so the office-only columns are checked here.
create function private.guard_member_office_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.in_app_session() or private.can_manage_members() then
    return new;
  end if;
  if (tg_op = 'INSERT' and (new.area_id is not null or new.membership_number is not null))
     or (tg_op = 'UPDATE' and (
       new.area_id is distinct from old.area_id or new.membership_number is distinct from old.membership_number
     ))
  then
    raise exception using errcode = 'P0001', message = 'AUTH_FORBIDDEN',
      detail = 'Only a super admin or secretary can set the area or membership number';
  end if;
  return new;
end;
$$;

comment on function private.guard_member_office_fields() is 'Trigger function: in an API session only super admin and secretary may set or change members.area_id and members.membership_number (AUTH_FORBIDDEN for anyone else, such as the head of a children''s ministry).';

create function private.normalise_membership_number()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.membership_number := nullif(pg_catalog.btrim(new.membership_number), '');
  if new.membership_number is null then
    return new;
  end if;
  if not private.is_valid_membership_number(new.membership_number) then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED',
      detail = format('membership_number must be at most %s letters, digits, / or -', private.membership_number_max_length());
  end if;
  -- A concurrent save of the same number waits here, then the check below sees it once it has committed.
  perform pg_catalog.pg_advisory_xact_lock(private.membership_number_lock_key(new.membership_number));
  -- Reads past RLS so a number held by a record the caller cannot see is still refused; only the fact is told.
  if exists (
    select 1 from public.members
    where upper(members.membership_number) = upper(new.membership_number) and members.id <> new.id
  ) then
    raise exception using errcode = 'P0001', message = 'MEMBER_NUMBER_TAKEN',
      detail = 'Another member already has this membership number';
  end if;
  return new;
end;
$$;

comment on function private.normalise_membership_number() is 'Trigger function: trims members.membership_number and stores blank as null, then raises VALIDATION_FAILED for a malformed number and MEMBER_NUMBER_TAKEN for one another member already has (ignoring case). Takes an advisory lock per number so concurrent saves queue.';

revoke execute on function private.guard_member_office_fields(), private.normalise_membership_number()
from public, anon, authenticated;

-- Before triggers run in name order: the role check comes before the normalising.
create trigger members_guard_office_fields
  before insert or update of area_id, membership_number on public.members
  for each row execute function private.guard_member_office_fields();

create trigger members_normalise_membership_number
  before insert or update of membership_number on public.members
  for each row execute function private.normalise_membership_number();

-- Area leader access. A set, so a policy runs it once per query instead of once per row.

create function private.led_area_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select areas.id
  from public.areas
  where areas.leader_staff_id = (select auth.uid())
    and areas.archived_at is null
    and private.has_role('area_leader');
$$;

comment on function private.led_area_ids() is 'Ids of the active areas the signed-in user leads, while they hold a usable area_leader role. Empty for everyone else.';

revoke execute on function private.led_area_ids() from public, anon, authenticated;
grant execute on function private.led_area_ids() to authenticated;

create policy members_select_area_leader on public.members for select to authenticated
  using (
    archived_at is null
    and not private.is_minor(date_of_birth, adult_confirmed)
    and area_id in (select private.led_area_ids())
  );

-- Only the links of the adult, non-archived members of the leader's own areas, even when the leader also heads a
-- department (the exists runs the members policies as the caller, so the adult check must be repeated here).
create policy member_departments_select_area_leader on public.member_departments for select to authenticated
  using (
    exists (
      select 1 from public.members
      where members.id = member_departments.member_id
        and members.archived_at is null
        and not private.is_minor(members.date_of_birth, members.adult_confirmed)
        and members.area_id in (select private.led_area_ids())
    )
  );
