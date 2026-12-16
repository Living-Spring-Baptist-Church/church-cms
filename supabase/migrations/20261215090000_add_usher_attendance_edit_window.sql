-- Usher edit window for attendance counts (LBC-43, owner decision 2026-10-07).
-- An usher may record or change a service's headcount until the end of the seventh church calendar day after the
-- service day (Africa/Accra, private.church_time_zone()). After that only the super admin or secretary may, and that
-- includes the first count of a service that never had one. Future services are always open. Every write stays in
-- the audit log through the attendance_counts audit trigger. A late usher write raises AUTH_FORBIDDEN: the action is
-- allowed to another role, so it is a permission refusal, not bad input.

create function private.usher_edit_window_days()
returns integer
language sql
immutable
set search_path = ''
as $$
  select 7;
$$;

comment on function private.usher_edit_window_days() is 'Number of church calendar days after a service day during which an usher may still record or change its headcount.';

create function private.is_within_usher_edit_window(p_starts_at timestamptz)
returns boolean
language sql
stable
set search_path = ''
as $$
  select (now() at time zone private.church_time_zone())::date
    - (p_starts_at at time zone private.church_time_zone())::date
    <= private.usher_edit_window_days();
$$;

comment on function private.is_within_usher_edit_window(timestamptz) is 'True when a service starting at p_starts_at is in the future or its day in the church time zone was at most usher_edit_window_days() days before today.';

revoke execute on function
  private.usher_edit_window_days(),
  private.is_within_usher_edit_window(timestamptz)
from public, anon, authenticated;

create or replace function public.record_attendance_counts(
  p_service_id uuid,
  p_men integer,
  p_women integer,
  p_children integer,
  p_visitors integer
)
returns public.attendance_counts
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_service public.services;
  v_recorded public.attendance_counts;
begin
  if not private.can_record_attendance() then
    raise exception using errcode = 'P0001', message = 'AUTH_FORBIDDEN',
      detail = 'Only a super admin, secretary or usher can record attendance';
  end if;

  if p_service_id is null or p_men is null or p_women is null or p_children is null or p_visitors is null
     or least(p_men, p_women, p_children, p_visitors) < 0
     or greatest(p_men, p_women, p_children, p_visitors) > private.max_headcount()
  then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED',
      detail = format('A service and four counts between 0 and %s are required', private.max_headcount());
  end if;

  select * into v_service from public.services where id = p_service_id;
  if not found then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND', detail = 'No service with that id';
  end if;
  if v_service.archived_at is not null then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED',
      detail = 'Attendance cannot be recorded for an archived service';
  end if;
  if not private.is_office_staff() and not private.is_within_usher_edit_window(v_service.starts_at) then
    raise exception using errcode = 'P0001', message = 'AUTH_FORBIDDEN',
      detail = format('Ushers can record attendance only up to %s days after the service', private.usher_edit_window_days()),
      hint = 'Ask the secretary or a super admin to change this count';
  end if;

  insert into public.attendance_counts (service_id, men, women, children, visitors, recorded_by)
  values (p_service_id, p_men, p_women, p_children, p_visitors, (select auth.uid()))
  on conflict on constraint attendance_counts_service_id_key do update
    set men = excluded.men,
        women = excluded.women,
        children = excluded.children,
        visitors = excluded.visitors,
        recorded_by = excluded.recorded_by
  returning * into v_recorded;

  return v_recorded;
end;
$$;

comment on function public.record_attendance_counts(uuid, integer, integer, integer, integer) is 'Records the headcount of a service and returns the row. One row per service: a second call for the same service overwrites the counts and sets recorded_by to the caller; the audit log keeps the earlier values. Super admin, secretary and usher only. An usher may record or change a count only until the end of the seventh day after the service day in the church time zone (first counts included); after that only the super admin or secretary may. Counts are whole numbers from 0 to 100000. Errors: AUTH_FORBIDDEN, VALIDATION_FAILED, NOT_FOUND.';
