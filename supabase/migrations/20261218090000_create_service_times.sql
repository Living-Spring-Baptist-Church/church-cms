-- Service times (LBC-45, PRD SET-01 and ATT-02): the weekly pattern the dashboard keeps under Settings, and
-- generate_recurring_services_from_settings, the mutation that feeds it to generate_recurring_services (LBC-31).
--   * public.service_times holds one row per weekly service: name, ISO day of week (1 Monday to 7 Sunday), start
--     time in the church time zone, type (sunday or midweek, the recurring types) and is_active. The CHECK
--     constraints mirror private.is_valid_service_template: a sunday row must fall on Sunday (7).
--   * Super admin and secretary read, insert, update and delete; the pastor reads every row; every other role and
--     anon see nothing. There is no grant to anon, so service_times never appears in the public GraphQL schema.
--   * generate_recurring_services_from_settings builds the template list from the active rows and calls
--     generate_recurring_services, so weeks validation, church time zone conversion and idempotency keep one
--     definition. It supersedes the LBC-31 placeholder where callers passed the templates as a parameter; that
--     function is left unchanged.
--   * The schedule CHECK constraint calls private.is_valid_service_time_schedule (security definer with empty
--     search_path), so days_per_week, sunday_iso_weekday and recurring_service_types stay closed to app roles.

-- Called by the service_times CHECK constraint. SECURITY DEFINER with empty search_path so the rule value helpers
-- it reads (days_per_week, sunday_iso_weekday, recurring_service_types) stay closed to app roles.
create function private.is_valid_service_time_schedule(p_day_of_week integer, p_type public.service_type)
returns boolean
language sql
immutable
security definer
set search_path = ''
as $$
  select p_day_of_week between 1 and private.days_per_week()
    and p_type::text = any (private.recurring_service_types())
    and (p_type <> 'sunday' or p_day_of_week = private.sunday_iso_weekday());
$$;

comment on function private.is_valid_service_time_schedule(integer, public.service_type) is 'True when a service_times row has a valid ISO day_of_week (1 to 7) and recurring type (sunday on 7, or midweek on any day).';

revoke execute on function private.is_valid_service_time_schedule(integer, public.service_type) from public, anon;
grant execute on function private.is_valid_service_time_schedule(integer, public.service_type) to authenticated, service_role;

create table public.service_times (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  day_of_week integer not null,
  starts_at_time time not null,
  type public.service_type not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint service_times_name_check check (btrim(name) <> ''),
  constraint service_times_name_length_check check (char_length(name) <= private.max_name_length()),
  constraint service_times_schedule_check check (private.is_valid_service_time_schedule(day_of_week, type))
);

comment on table public.service_times is 'The weekly service pattern under Settings (LBC-45): one row per recurring service. generateRecurringServicesFromSettings turns the active rows into upcoming services. Super admin and secretary write; the pastor reads.';
comment on column public.service_times.id is 'Unique id of the service time.';
comment on column public.service_times.name is 'Display name of the generated service, for example Sunday First Service.';
comment on column public.service_times.day_of_week is 'ISO day of the week: 1 Monday to 7 Sunday. A sunday service must use 7.';
comment on column public.service_times.starts_at_time is 'Start time of the service in the church time zone (settings.time_zone).';
comment on column public.service_times.type is 'sunday or midweek, the service types that repeat weekly. A special service is created by hand.';
comment on column public.service_times.is_active is 'True while the row is used for generation. Set it to false to stop a weekly service without deleting its history.';
comment on column public.service_times.created_at is 'When the row was created.';
comment on column public.service_times.updated_at is 'When the row was last changed. Maintained by a trigger.';

create index service_times_is_active_idx on public.service_times (is_active, day_of_week, starts_at_time);

create trigger service_times_updated_at
  before update on public.service_times
  for each row execute function private.set_updated_at();

create trigger audit_service_times
  after insert or update or delete on public.service_times
  for each row execute function audit.record_change();

alter table public.service_times enable always trigger audit_service_times;

alter table public.service_times enable row level security;

revoke all on table public.service_times from public, anon, authenticated;
grant select, insert, update, delete on table public.service_times to authenticated;

create policy service_times_select_office on public.service_times for select to authenticated
  using ((select private.is_office_staff()));

create policy service_times_select_pastor on public.service_times for select to authenticated
  using ((select private.has_role('pastor')));

create policy service_times_insert_office on public.service_times for insert to authenticated
  with check ((select private.is_office_staff()));

create policy service_times_update_office on public.service_times for update to authenticated
  using ((select private.is_office_staff()))
  with check ((select private.is_office_staff()));

create policy service_times_delete_office on public.service_times for delete to authenticated
  using ((select private.is_office_staff()));

-- generate_recurring_services_from_settings (LBC-45): SECURITY DEFINER because the private helpers are closed to
-- app roles and service_times is read for the template list, so the explicit role check below is the gate. Volatile,
-- so pg_graphql exposes it as a mutation. Only the shape of the template list lives here; validation of weeks and
-- templates, time zone conversion and idempotency stay in generate_recurring_services.
create function public.generate_recurring_services_from_settings(p_weeks integer default null)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_weeks integer := coalesce(p_weeks, private.default_generation_weeks());
  v_templates jsonb;
begin
  if not private.is_office_staff() then
    raise exception using errcode = 'P0001', message = 'AUTH_FORBIDDEN',
      detail = 'Only a super admin or secretary can generate services';
  end if;

  if v_weeks < 1 or v_weeks > private.max_generation_weeks() then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED',
      detail = format('weeks must be between 1 and %s', private.max_generation_weeks());
  end if;

  select jsonb_agg(
    jsonb_build_object(
      'name', btrim(service_times.name),
      'type', service_times.type::text,
      'weekday', service_times.day_of_week,
      'time', to_char(service_times.starts_at_time, 'HH24:MI')
    )
    order by service_times.day_of_week, service_times.starts_at_time, service_times.name
  )
  into v_templates
  from public.service_times
  where service_times.is_active = true;

  -- parse_service_templates rejects an empty list, so no active row means there is nothing to generate.
  if v_templates is null then
    return 0;
  end if;

  return public.generate_recurring_services(v_templates, v_weeks);
end;
$$;

comment on function public.generate_recurring_services_from_settings(integer) is 'GraphQL mutation generateRecurringServicesFromSettings(pWeeks: Int): Int. Creates the next pWeeks (default 8, at most 26) weekly services for the active rows of service_times and returns how many it created (0 when they all exist already or no row is active), so it can be run again without duplicates. The active rows become the template list passed to generate_recurring_services, which validates weeks and templates, converts each start time in the church time zone and skips services that exist. Super admin and secretary only. Errors: AUTH_FORBIDDEN, VALIDATION_FAILED.';

revoke execute on function public.generate_recurring_services_from_settings(integer) from public, anon;
grant execute on function public.generate_recurring_services_from_settings(integer) to authenticated;
