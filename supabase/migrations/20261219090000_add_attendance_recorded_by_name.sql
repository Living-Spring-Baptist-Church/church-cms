-- LBC-32 (ATT-02): staff RLS lets a pastor, secretary, usher or department head read only their own staff row, so
-- AttendanceCounts.recordedByStaff is null when someone else recorded the count. This computed field exposes only
-- the recorder's display name to the roles that may read that count, without widening staff RLS.

-- SECURITY DEFINER to read staff past RLS; null for any role that may not read the service's headcount.
create function public.recorded_by_name(p_count public.attendance_counts)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select staff.full_name
  from public.staff
  where staff.id = p_count.recorded_by
    and (
      private.has_any_role(array['super_admin', 'pastor', 'secretary', 'usher']::public.app_role[])
      or private.heads_service_program(p_count.service_id)
    );
$$;

comment on function public.recorded_by_name(public.attendance_counts) is 'Display name of the staff member who last recorded this headcount. Visible to super admin, pastor, secretary, usher, and department heads for services of their own programs; null for everyone else.';

revoke execute on function public.recorded_by_name(public.attendance_counts) from public, anon;
grant execute on function public.recorded_by_name(public.attendance_counts) to authenticated;
