-- Church profile settings (LBC-23, PRD SET-01, system design "System tables").
--   * public.settings holds exactly one row: church name, currency, time zone, finance mode and logo path. The row is
--     created here, so it always exists; nobody inserts or deletes it. The id is a uuid (not the design's boolean)
--     because audit.record_change() needs a uuid id; a unique index on a constant enforces the single row.
--   * Staff with a dashboard session read every column. anon reads only church_name and logo_path (with id for
--     pg_graphql), because the public site shows them. Only update_church_settings writes, and only a super admin.
--   * The logo lives in the public storage bucket church-logo: 1 MiB, png, jpeg or webp. No svg, because an svg can
--     carry script. Anyone reads it, only a super admin uploads, replaces or removes it.
--   * private.church_time_zone() now reads settings.time_zone, falling back to Africa/Accra, so it is stable, not
--     immutable. Its callers (generate_recurring_services, church_month_start, get_new_visitors_this_month and the
--     usher edit window) are all security definer or called from one, and all convert with AT TIME ZONE, so the
--     session time zone of the caller still changes nothing.

create type public.finance_mode as enum ('summary', 'itemised');

comment on type public.finance_mode is 'How finance is recorded: summary (totals per service) or itemised (one entry per gift).';

create function private.default_time_zone()
returns text
language sql
immutable
set search_path = ''
as $$
  select 'Africa/Accra';
$$;

create function private.default_currency()
returns text
language sql
immutable
set search_path = ''
as $$
  select 'GHS';
$$;

create function private.supported_currencies()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array['GHS', 'USD', 'GBP', 'EUR', 'NGN'];
$$;

create function private.church_logo_bucket()
returns text
language sql
immutable
set search_path = ''
as $$
  select 'church-logo';
$$;

create function private.is_known_time_zone(p_time_zone text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from pg_catalog.pg_timezone_names where name = p_time_zone);
$$;

comment on function private.default_time_zone() is 'Time zone used when the settings row has none: Africa/Accra, which has no daylight saving.';
comment on function private.default_currency() is 'Currency of a new church profile: Ghana cedi.';
comment on function private.supported_currencies() is 'ISO 4217 codes the church profile may use.';
comment on function private.church_logo_bucket() is 'Id of the public storage bucket that holds the church logo.';
comment on function private.is_known_time_zone(text) is 'True when Postgres knows the time zone name (pg_timezone_names).';

create table public.settings (
  id uuid primary key default gen_random_uuid(),
  church_name text not null,
  currency char(3) not null default private.default_currency(),
  time_zone text not null default private.default_time_zone(),
  finance_mode public.finance_mode not null default 'summary',
  logo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint settings_church_name_check
    check (church_name = btrim(church_name) and char_length(church_name) between 1 and private.max_name_length()),
  constraint settings_currency_check check (currency = any (private.supported_currencies())),
  constraint settings_time_zone_check check (private.is_known_time_zone(time_zone)),
  constraint settings_logo_path_check check (private.is_safe_storage_path(logo_path))
);

create unique index settings_single_row_idx on public.settings ((true));

comment on table public.settings is 'The church profile (SET-01). Exactly one row, never inserted or deleted by the app. Staff read it all; the public site reads only the church name and logo. Changed only through update_church_settings (super admin).';
comment on column public.settings.id is 'Identifier of the single settings row.';
comment on column public.settings.church_name is 'Church name shown in the dashboard header and on the public site.';
comment on column public.settings.currency is 'ISO 4217 currency code of every amount, from a fixed list. Default GHS.';
comment on column public.settings.time_zone is 'Time zone in which dates and service times are shown and written. Default Africa/Accra.';
comment on column public.settings.finance_mode is 'How finance is recorded: summary or itemised.';
comment on column public.settings.logo_path is 'Path of the logo in the public church-logo storage bucket, or null for no logo.';
comment on column public.settings.created_at is 'When the row was created.';
comment on column public.settings.updated_at is 'When the profile was last changed. Maintained by a trigger.';

insert into public.settings (church_name) values ('Living Spring Baptist Church');

create trigger settings_updated_at
  before update on public.settings
  for each row execute function private.set_updated_at();

create trigger audit_settings
  after insert or update or delete on public.settings
  for each row execute function audit.record_change();

alter table public.settings enable always trigger audit_settings;

alter table public.settings enable row level security;

revoke all on table public.settings from public, anon, authenticated;
grant select on public.settings to authenticated;
grant select (id, church_name, logo_path) on public.settings to anon;

grant execute on function private.has_dashboard_session() to authenticated;

create policy settings_select_staff on public.settings for select to authenticated
  using ((select private.has_dashboard_session()));

create policy settings_select_public on public.settings for select to anon
  using (true);

-- The church time zone now comes from settings. SECURITY DEFINER so it reads the row whatever the caller's policies.
create or replace function private.church_time_zone()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select settings.time_zone from public.settings limit 1), private.default_time_zone());
$$;

comment on function private.church_time_zone() is 'Time zone of the church from settings.time_zone, or default_time_zone() when there is no row. Service times are written and church days counted in it.';

-- SECURITY DEFINER: the table has no update grant, so this is the only write path; the role check comes first.
create function public.update_church_settings(
  p_church_name text,
  p_currency text,
  p_time_zone text,
  p_finance_mode text,
  p_logo_path text default null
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

  update public.settings
  set church_name = v_church_name,
    currency = p_currency,
    time_zone = p_time_zone,
    finance_mode = p_finance_mode::public.finance_mode,
    logo_path = v_logo_path
  returning * into v_updated;

  if v_updated.id is null then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND', detail = 'The settings row is missing';
  end if;

  return v_updated;
end;
$$;

comment on function public.update_church_settings(text, text, text, text, text) is 'Changes the church profile and returns it. Pass every field: church name (trimmed, 1 to 200 characters), currency (GHS, USD, GBP, EUR or NGN), time zone (an IANA name such as Africa/Accra), finance mode (summary or itemised) and logo path in the church-logo bucket (null or empty removes the logo). Super admin only. Errors: AUTH_FORBIDDEN, VALIDATION_FAILED, NOT_FOUND.';

revoke execute on function
  private.default_time_zone(),
  private.default_currency(),
  private.supported_currencies(),
  private.church_logo_bucket(),
  private.is_known_time_zone(text)
from public, anon, authenticated;

-- Storage policies on the logo bucket run as anon or authenticated.
grant execute on function private.church_logo_bucket() to anon, authenticated;

revoke execute on function public.update_church_settings(text, text, text, text, text) from public, anon;
grant execute on function public.update_church_settings(text, text, text, text, text) to authenticated;

-- The logo bucket. 1 MiB; svg is left out because it can carry script.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (private.church_logo_bucket(), private.church_logo_bucket(), true, 1048576, array['image/png', 'image/jpeg', 'image/webp']);

create policy church_logo_select_everyone on storage.objects for select to anon, authenticated
  using (bucket_id = private.church_logo_bucket());

create policy church_logo_insert_super_admin on storage.objects for insert to authenticated
  with check (bucket_id = private.church_logo_bucket() and (select private.has_role('super_admin')));

create policy church_logo_update_super_admin on storage.objects for update to authenticated
  using (bucket_id = private.church_logo_bucket() and (select private.has_role('super_admin')))
  with check (bucket_id = private.church_logo_bucket() and (select private.has_role('super_admin')));

create policy church_logo_delete_super_admin on storage.objects for delete to authenticated
  using (bucket_id = private.church_logo_bucket() and (select private.has_role('super_admin')));
