-- LBC-23: staff read the church settings through the same role check as departments and areas,
-- so the private dashboard session helper stays closed to app roles (mfa-role-helpers test).

revoke execute on function private.has_dashboard_session() from authenticated;

drop policy settings_select_staff on public.settings;

create policy settings_select_staff on public.settings for select to authenticated
  using ((select private.has_any_role(enum_range(null::public.app_role))));

comment on policy settings_select_staff on public.settings is
  'Every staff member holding a usable role reads the church settings; two-factor roles need aal2.';
