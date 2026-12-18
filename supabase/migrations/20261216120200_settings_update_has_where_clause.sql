-- LBC-23: the API loads pg_safeupdate, which refuses an UPDATE without a WHERE clause, so saving the
-- church profile failed through GraphQL. The single-row update now names its row (id is never null).

create or replace function public.update_church_settings(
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
  where id is not null
  returning * into v_updated;

  if v_updated.id is null then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND', detail = 'The settings row is missing';
  end if;

  return v_updated;
end;
$$;

