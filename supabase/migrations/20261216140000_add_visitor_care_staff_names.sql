-- LBC-29 (MEM-02): staff RLS lets a pastor or secretary read only their own staff row, so they could not choose
-- another assignee or read who a follow-up is assigned to. These two reads expose a staff id and name only, to the
-- visitor care roles only, without widening staff RLS.

-- Functions a view calls run with the caller's rights; this one is a fixed role list.
grant execute on function private.visitor_care_roles() to authenticated;

-- Runs with its owner's rights (as member_names) and checks the caller's role itself. security_barrier makes the
-- view filter run before any condition the caller adds.
create view public.visitor_care_staff
with (security_invoker = false, security_barrier = true)
as
select staff.id, staff.full_name
from public.staff
where (select private.can_care_for_visitors())
  and staff.is_active
  and exists (
    select 1
    from public.staff_roles
    where staff_roles.staff_id = staff.id
      and staff_roles.role = any (private.visitor_care_roles())
  );

comment on view public.visitor_care_staff is
  e'@graphql({"primary_key_columns": ["id"], "description": "Active staff who may be assigned a visitor follow-up (super admin, pastor or secretary), id and name only (MEM-02). Returns nothing to any other role."})';
comment on column public.visitor_care_staff.id is 'The staff id, as visitor_followups.assigned_to.';
comment on column public.visitor_care_staff.full_name is 'Display name of the staff member.';

revoke all on table public.visitor_care_staff from public, anon, authenticated;
grant select on public.visitor_care_staff to authenticated;

-- Computed field on VisitorFollowups: the assignee's name even when the caller may not read that staff row.
-- SECURITY DEFINER to read staff past RLS; null for any role that is not a visitor care role.
create function public.assignee_name(p_followup public.visitor_followups)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select staff.full_name
  from public.staff
  where staff.id = p_followup.assigned_to
    and private.can_care_for_visitors();
$$;

comment on function public.assignee_name(public.visitor_followups) is 'Name of the staff member the follow-up is assigned to. Visible to a super admin, pastor or secretary; null for everyone else and when unassigned.';

revoke execute on function public.assignee_name(public.visitor_followups) from public, anon;
grant execute on function public.assignee_name(public.visitor_followups) to authenticated;
