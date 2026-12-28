-- Public website reads for LBC-34 (PRD CNT-05, CNT-06, CNT-10, SET-01).
--   * public.settings gains an optional location column so the public home page can show where the church meets.
--   * anon gets column-level SELECT on time_zone and location alongside id, church_name and logo_path. currency,
--     finance_mode and timestamps remain closed to anon.
--   * update_church_settings drops the old 5-argument signature (pg_graphql rejects overloaded functions) and adds
--     p_location (default null) with trimming and length validation. The UPDATE keeps where id is not null for
--     pg_safeupdate.
--   * public.service_times grants anon column-level SELECT on the public schedule columns (id, name, day_of_week,
--     starts_at_time, type) and adds a policy returning active rows only. is_active, timestamps, writes and
--     generate_recurring_services_from_settings remain closed to anon.

alter table public.settings
  add column location text;

alter table public.settings
  add constraint settings_location_check
    check (
      location is null
      or (location = btrim(location) and char_length(location) between 1 and private.max_name_length())
    );

comment on column public.settings.location is 'Church address or location snippet shown on the public site, or null when not set.';

grant select (id, church_name, logo_path, time_zone, location) on public.settings to anon;

-- pg_graphql cannot expose overloaded functions, so replace the 5-argument version with the 6-argument version.
drop function public.update_church_settings(text, text, text, text, text);

-- SECURITY DEFINER: the table has no update grant, so this is the only write path; the role check comes first.
create function public.update_church_settings(
  p_church_name text,
  p_currency text,
  p_time_zone text,
  p_finance_mode text,
  p_logo_path text default null,
  p_location text default null
)
returns public.settings
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_church_name text := btrim(p_church_name);
  v_logo_path text := nullif(btrim(p_logo_path), '');
  v_location text := nullif(btrim(p_location), '');
  v_updated public.settings;
begin
  if not private.has_role('super_admin') then
    raise exception using errcode = 'P0001', message = 'AUTH_FORBIDDEN',
      detail = 'Only a super admin can change the church profile';
  end if;

  if v_church_name is null or char_length(v_church_name) not between 1 and private.max_name_length() then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED',
      detail = format('church_name must be 1 to %s characters', private.max_name_length());
  end if;

  if p_currency is null or p_currency <> all (private.supported_currencies()) then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED',
      detail = format('currency must be one of %s', array_to_string(private.supported_currencies(), ', '));
  end if;

  if p_time_zone is null or not private.is_known_time_zone(p_time_zone) then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED',
      detail = 'time_zone must be a time zone name such as Africa/Accra';
  end if;

  if p_finance_mode is null or p_finance_mode <> all (enum_range(null::public.finance_mode)::text[]) then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED',
      detail = 'finance_mode must be summary or itemised';
  end if;

  if not coalesce(private.is_safe_storage_path(v_logo_path), true) then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED',
      detail = 'logo_path must be a relative path in the church-logo bucket';
  end if;

  if v_location is not null and char_length(v_location) > private.max_name_length() then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED',
      detail = format('location must be %s characters or fewer', private.max_name_length());
  end if;

  update public.settings
  set church_name = v_church_name,
    currency = p_currency,
    time_zone = p_time_zone,
    finance_mode = p_finance_mode::public.finance_mode,
    logo_path = v_logo_path,
    location = v_location
  where id is not null
  returning * into v_updated;

  if v_updated.id is null then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND', detail = 'The settings row is missing';
  end if;

  return v_updated;
end;
$$;

comment on function public.update_church_settings(text, text, text, text, text, text) is 'Changes the church profile and returns it. Pass every field: church name (trimmed, 1 to 200 characters), currency (GHS, USD, GBP, EUR or NGN), time zone (an IANA name such as Africa/Accra), finance mode (summary or itemised), logo path in the church-logo bucket (null or empty removes the logo) and optional location (trimmed, at most 200 characters, null or empty clears it). Super admin only. Errors: AUTH_FORBIDDEN, VALIDATION_FAILED, NOT_FOUND.';

revoke execute on function public.update_church_settings(text, text, text, text, text, text) from public, anon;
grant execute on function public.update_church_settings(text, text, text, text, text, text) to authenticated;

comment on table public.settings is 'The church profile (SET-01). Exactly one row, never inserted or deleted by the app. Staff read it all; the public site reads only church name, logo path, time zone and location. Changed only through update_church_settings (super admin).';

-- Public site reads active weekly service times (public schedule columns only).
grant select (id, name, day_of_week, starts_at_time, type) on public.service_times to anon;

create policy service_times_select_public on public.service_times for select to anon
  using (is_active = true);

comment on table public.service_times is 'The weekly service pattern under Settings (LBC-45): one row per recurring service. generateRecurringServicesFromSettings turns the active rows into upcoming services. Super admin and secretary write; the pastor reads; anon reads active rows'' public columns (id, name, day_of_week, starts_at_time, type).';
