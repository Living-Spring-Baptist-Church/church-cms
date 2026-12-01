-- Staff management (LBC-19, PRD SET-02): invite, deactivate and list staff.
-- Builds on LBC-17 (staff, staff_roles, grant_role, revoke_role, last super admin triggers), LBC-21 (audit
-- triggers already on staff and staff_roles) and LBC-41 (has_role counts super_admin only at aal2).
--
-- Inviting needs the Supabase Auth admin API, so the invite-staff edge function creates the auth user. It then
-- calls add_invited_staff as the signed-in super admin, so every rule here holds whoever calls, and the audit
-- rows carry the real actor. check_staff_invite lets the function refuse a bad invite before any email is sent.

-- Gate shared by every staff management function. The callers are SECURITY DEFINER, so this runs as the owner.
create function private.assert_can_manage_staff()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not private.has_role('super_admin') then
    raise exception using errcode = 'P0001', message = 'AUTH_FORBIDDEN',
      detail = 'Only a super admin can manage staff';
  end if;
end;
$$;

comment on function private.assert_can_manage_staff() is 'Raises AUTH_FORBIDDEN unless the signed-in user is an active super admin at aal2.';

-- The department rule for a set of roles: department_head needs an active department, other roles none.
create function private.assert_roles_department(p_roles public.app_role[], p_department_id uuid)
returns void
language plpgsql
stable
set search_path = ''
as $$
declare
  v_archived_at timestamptz;
begin
  if coalesce('department_head' = any (p_roles), false) is distinct from (p_department_id is not null) then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED',
      detail = 'department_id is required for department_head and must be empty for every other role';
  end if;

  if p_department_id is null then
    return;
  end if;

  select archived_at into v_archived_at from public.departments where id = p_department_id;
  if not found then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND', detail = 'No department with that id';
  end if;
  if v_archived_at is not null then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED',
      detail = 'department_id names an archived department';
  end if;
end;
$$;

comment on function private.assert_roles_department(public.app_role[], uuid) is 'Raises VALIDATION_FAILED or NOT_FOUND unless a department is given exactly when department_head is among the roles, and that department exists and is not archived.';

-- Validates an invite and returns its roles as app_role values. One definition for the check and the write.
create function private.parse_staff_invite(p_full_name text, p_roles text[], p_department_id uuid)
returns public.app_role[]
language plpgsql
stable
set search_path = ''
as $$
declare
  v_roles public.app_role[];
begin
  if p_full_name is null or btrim(p_full_name) = ''
     or char_length(btrim(p_full_name)) > private.max_name_length()
  then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED',
      detail = format('full_name must be 1 to %s characters', private.max_name_length());
  end if;

  if p_roles is null or cardinality(p_roles) = 0 then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED',
      detail = 'roles must name at least one role';
  end if;

  select array_agg(distinct private.parse_app_role(role_name)) into v_roles from unnest(p_roles) as role_name;

  if cardinality(v_roles) <> cardinality(p_roles) then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED',
      detail = 'roles must not repeat a role';
  end if;

  perform private.assert_roles_department(v_roles, p_department_id);
  return v_roles;
end;
$$;

comment on function private.parse_staff_invite(text, text[], uuid) is 'Validates the name, roles and department of a staff invite and returns the roles as app_role values. Raises VALIDATION_FAILED or NOT_FOUND.';

-- Deactivation ends every session of the account on every path (deactivate_staff, a direct update, the service
-- role). Deleting the auth sessions also removes their refresh tokens (on delete cascade), so the account can
-- never refresh, and the access token it still holds reads nothing because inactive staff hold no roles.
-- SECURITY DEFINER because only the owner may write auth.sessions.
create function private.end_sessions_of_deactivated_staff()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  delete from auth.sessions where user_id = new.id;
  return null;
end;
$$;

comment on function private.end_sessions_of_deactivated_staff() is 'Trigger on staff: deletes every Supabase Auth session (and with it every refresh token) of a staff member who was just deactivated.';

create trigger staff_end_sessions_on_deactivation
  after update of is_active on public.staff
  for each row
  when (old.is_active and not new.is_active)
  execute function private.end_sessions_of_deactivated_staff();

revoke execute on function
  private.assert_can_manage_staff(),
  private.assert_roles_department(public.app_role[], uuid),
  private.parse_staff_invite(text, text[], uuid),
  private.end_sessions_of_deactivated_staff()
from public, anon, authenticated;

-- grant_role keeps its behaviour; its department rule now comes from the shared helper.
create or replace function public.grant_role(p_staff_id uuid, p_role text, p_department_id uuid default null)
returns public.staff_roles
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_role public.app_role;
  v_staff public.staff;
  v_granted public.staff_roles;
begin
  perform private.assert_can_manage_staff();

  v_role := private.parse_app_role(p_role);
  perform private.assert_roles_department(array[v_role], p_department_id);

  select * into v_staff from public.staff where id = p_staff_id;
  if not found then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND', detail = 'No staff member with that id';
  end if;
  if not v_staff.is_active then
    raise exception using errcode = 'P0001', message = 'STAFF_INACTIVE',
      detail = 'Roles cannot be granted to a deactivated staff member';
  end if;

  insert into public.staff_roles (staff_id, role, department_id, granted_by)
  values (p_staff_id, v_role, p_department_id, (select auth.uid()))
  on conflict on constraint staff_roles_staff_role_department_key do nothing
  returning * into v_granted;

  if not found then
    raise exception using errcode = 'P0001', message = 'STAFF_ROLE_ALREADY_GRANTED',
      detail = 'The staff member already holds this role';
  end if;

  return v_granted;
end;
$$;

-- SECURITY DEFINER for the same reason as grant_role (private is closed to app roles) and to read auth.users.
-- Stable, so pg_graphql exposes it as a query the edge function runs before it sends the invite email.
create function public.check_staff_invite(
  p_email text,
  p_full_name text,
  p_roles text[],
  p_department_id uuid default null
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.assert_can_manage_staff();
  perform private.parse_staff_invite(p_full_name, p_roles, p_department_id);

  if p_email is null or btrim(p_email) = '' then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED', detail = 'email is required';
  end if;

  if exists (select 1 from auth.users where lower(users.email) = lower(btrim(p_email))) then
    raise exception using errcode = 'P0001', message = 'STAFF_ALREADY_EXISTS',
      detail = 'An account with that email already exists';
  end if;

  return true;
end;
$$;

comment on function public.check_staff_invite(text, text, text[], uuid) is 'Checks a staff invite without changing anything and returns true. Super admin only. Roles are app_role values as text; department_head needs an active department and other roles none; the email must not belong to an existing account. Errors: AUTH_FORBIDDEN, VALIDATION_FAILED, NOT_FOUND, STAFF_ALREADY_EXISTS.';

-- SECURITY DEFINER: private is closed to app roles and auth.users is not readable by them. The gate runs first.
create function public.add_invited_staff(
  p_staff_id uuid,
  p_full_name text,
  p_roles text[],
  p_department_id uuid default null
)
returns public.staff
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_roles public.app_role[];
  v_staff public.staff;
begin
  perform private.assert_can_manage_staff();
  v_roles := private.parse_staff_invite(p_full_name, p_roles, p_department_id);

  if p_staff_id is null or not exists (select 1 from auth.users where users.id = p_staff_id) then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND', detail = 'No auth user with that id';
  end if;

  insert into public.staff (id, full_name)
  values (p_staff_id, btrim(p_full_name))
  on conflict (id) do nothing
  returning * into v_staff;

  if not found then
    raise exception using errcode = 'P0001', message = 'STAFF_ALREADY_EXISTS',
      detail = 'That auth user already has a staff profile';
  end if;

  insert into public.staff_roles (staff_id, role, department_id, granted_by)
  select p_staff_id, invited_role, case when invited_role = 'department_head' then p_department_id end, (select auth.uid())
  from unnest(v_roles) as invited_role;

  return v_staff;
end;
$$;

comment on function public.add_invited_staff(uuid, text, text[], uuid) is 'Creates the active staff profile and roles of a user the invite-staff edge function has just invited, and returns the staff row. Super admin only. Roles are app_role values as text; department_head gets the department, other roles none. Errors: AUTH_FORBIDDEN, VALIDATION_FAILED, NOT_FOUND, STAFF_ALREADY_EXISTS.';

-- SECURITY DEFINER for the gate (private is closed to app roles). The row lock stops two deactivations racing.
create function public.deactivate_staff(p_staff_id uuid)
returns public.staff
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_staff public.staff;
begin
  perform private.assert_can_manage_staff();

  select * into v_staff from public.staff where id = p_staff_id for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND', detail = 'No staff member with that id';
  end if;
  if not v_staff.is_active then
    raise exception using errcode = 'P0001', message = 'STAFF_INACTIVE',
      detail = 'The staff member is already deactivated';
  end if;

  -- staff_protect_last_super_admin raises STAFF_LAST_SUPER_ADMIN; staff_end_sessions_on_deactivation signs them out.
  update public.staff set is_active = false where id = p_staff_id returning * into v_staff;

  return v_staff;
end;
$$;

comment on function public.deactivate_staff(uuid) is 'Deactivates a staff member, ends all their sessions at once and returns the row. Roles and history stay. Super admin only. Errors: AUTH_FORBIDDEN, NOT_FOUND, STAFF_INACTIVE, STAFF_LAST_SUPER_ADMIN.';

-- Computed fields on Staff (pg_graphql exposes a function taking a staff row as a field of that type).
-- SECURITY DEFINER because auth.users is not readable by app roles; anyone but a super admin gets null.
create function public.email(p_staff public.staff)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select users.email::text
  from auth.users
  where users.id = p_staff.id
    and private.has_role('super_admin');
$$;

create function public.last_sign_in_at(p_staff public.staff)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select users.last_sign_in_at
  from auth.users
  where users.id = p_staff.id
    and private.has_role('super_admin');
$$;

comment on function public.email(public.staff) is 'Sign in email of the staff member. Visible to a super admin only, null for everyone else.';
comment on function public.last_sign_in_at(public.staff) is 'When the staff member last signed in. Null while an invite has not been accepted. Visible to a super admin only, null for everyone else.';

revoke execute on function
  public.check_staff_invite(text, text, text[], uuid),
  public.add_invited_staff(uuid, text, text[], uuid),
  public.deactivate_staff(uuid),
  public.email(public.staff),
  public.last_sign_in_at(public.staff)
from public, anon;

grant execute on function
  public.check_staff_invite(text, text, text[], uuid),
  public.add_invited_staff(uuid, text, text[], uuid),
  public.deactivate_staff(uuid),
  public.email(public.staff),
  public.last_sign_in_at(public.staff)
to authenticated;
