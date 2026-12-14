-- MEM-06 (LBC-27, owner decision 10 Dec 2026): the Area Leader role, a Deacon or Deaconess in charge of an area.
-- Source: docs/prd.md "Users & roles" and MEM-06. The areas they lead and what they may read follow in
-- 20261210090100_create_areas.sql.
-- Alone in its own file: Postgres refuses to use an enum value in the transaction that added it.
-- Not a two-factor role (PRD NFR Authentication lists super admin, pastor and treasurer only), so
-- private.mfa_required_roles() and MFA_REQUIRED_ROLES in the dashboard stay as they are.

alter type public.app_role add value 'area_leader';

comment on type public.app_role is 'Role a staff member can hold. A staff member can hold several. department_head is scoped to one department. area_leader reads the adult members of the areas that name the staff member as leader.';
