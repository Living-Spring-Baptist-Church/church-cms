-- MEM-04 and MEM-06 (LBC-27): the member list with search and filters, as one GraphQL query, listMembers.
-- Search covers name, phone and membership number; filters are status, department (auxiliary), area and archived.
-- Source: docs/prd.md MEM-04 and MEM-06; docs/standards/backend.md sections 5, 6 and 8; docs/system-design.md "GraphQL API".
--
-- Why a function and not membersCollection filters: the collection cannot filter on a related table (department),
-- and matching a local "024..." against a stored "+23324..." needs one normalising rule in SQL, not in each client.
--
-- Visibility is not decided here. list_members is SECURITY INVOKER, so the members and member_departments policies
-- run as the caller: department heads see their own department, area leaders the adults of their own area, the
-- secretary never sees minors outside the children's ministry, ushers, the treasurer and the content editor get an
-- empty list, and archived rows appear only to the roles allowed to read them, and only when p_include_archived is true.
--
-- The body is a SQL-standard body (begin atomic): names are bound when the function is created, so the invoker
-- needs EXECUTE on the private helpers it calls but no USAGE on schema private. It returns the whole row
-- (select members), so a column added to members later does not break it.
--
-- Pagination, ordering and the page size come from pg_graphql: the client passes first, after and
-- orderBy [lastName, firstName]; pg_graphql adds the primary key to the cursor, so the order is total and stable.
-- The page size is pg_graphql's default maximum of 30 rows (a per-function max_rows is not honoured by
-- pg_graphql 1.6.1); the pgTAP suite pins it.
--
-- No trigram index: ILIKE and LIKE are not leakproof, so under RLS Postgres never uses them as index conditions
-- (checked with EXPLAIN as the secretary: a sequential scan even with enable_seqscan off). A pg_trgm index would
-- never be used by an app role. The congregation is about 1,000 people, so the scan is cheap; the department
-- filter uses member_departments_member_department_key.

-- Rule values

create function private.member_search_max_length()
returns integer
language sql
immutable
set search_path = ''
as $$
  select 100;
$$;

comment on function private.member_search_max_length() is 'Longest search text, in characters, that listMembers accepts. Longer input is refused with VALIDATION_FAILED.';

create function private.phone_country_code()
returns text
language sql
immutable
set search_path = ''
as $$
  select '233';
$$;

comment on function private.phone_country_code() is 'Calling code of Ghana, the country of the church. Phone numbers are stored in international form (+233...) and people search in the local form (0...).';

-- Search helpers. SECURITY DEFINER only because they call other private helpers and app roles have no USAGE on
-- schema private; none of them reads a table.

create function private.normalise_member_search(p_search text)
returns text
language sql
immutable
security definer
set search_path = ''
as $$
  select nullif(pg_catalog.regexp_replace(pg_catalog.btrim(p_search), '\s+', ' ', 'g'), '');
$$;

comment on function private.normalise_member_search(text) is 'The search text trimmed, with runs of white space collapsed to one space. Null when nothing is left.';

create function private.phone_search_digits(p_phone text)
returns text
language sql
immutable
security definer
set search_path = ''
as $$
  -- The country code (optionally after the 00 international prefix, optionally followed by the trunk 0) becomes the
  -- local trunk 0, so +233 24..., 00233 24..., +233 024... and 024... all give 024... Only when a local digit
  -- other than 0 follows: a bare 233 or +233 stays 233, so searching for it does not match every number.
  select pg_catalog.regexp_replace(
    pg_catalog.regexp_replace(p_phone, '\D', '', 'g'),
    '^(00)?' || private.phone_country_code() || '0?(?=[1-9])',
    '0'
  );
$$;

comment on function private.phone_search_digits(text) is 'A phone number reduced to its digits in local form, so a stored +23324... and a typed 024... compare equal. Null for a null number.';

create function private.member_name_search_pattern(p_search text)
returns text
language sql
immutable
security definer
set search_path = ''
as $$
  select '%' || pg_catalog.regexp_replace(private.normalise_member_search(p_search), '([\\%_])', '\\\1', 'g') || '%';
$$;

comment on function private.member_name_search_pattern(text) is 'An ILIKE pattern that finds the search text anywhere in a name, with the wildcards % and _ in the text matched literally. Null when there is no search text.';

create function private.member_phone_search_pattern(p_search text)
returns text
language sql
immutable
security definer
set search_path = ''
as $$
  select case
    when private.normalise_member_search(p_search) ~ '^[0-9+() -]+$' and private.phone_search_digits(p_search) ~ '[1-9]'
      then '%' || private.phone_search_digits(p_search) || '%'
  end;
$$;

comment on function private.member_phone_search_pattern(text) is 'A LIKE pattern over phone_search_digits when the search text looks like a phone number (digits, spaces, +, -, brackets) with at least one digit other than 0. Null for any other text, so a name search never matches phone digits and a lone 0 does not match every number.';

create function private.check_member_list_filters(p_search text, p_status text)
returns boolean
language plpgsql
immutable
security definer
set search_path = ''
as $$
begin
  if pg_catalog.char_length(p_search) > private.member_search_max_length() then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED',
      detail = format('search must be at most %s characters', private.member_search_max_length());
  end if;
  if p_status is not null and not (p_status = any (pg_catalog.enum_range(null::public.member_status)::text[])) then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED',
      detail = 'status must be one of visitor, active, inactive, transferred, deceased';
  end if;
  return true;
end;
$$;

comment on function private.check_member_list_filters(text, text) is 'Refuses listMembers input with VALIDATION_FAILED: a search longer than member_search_max_length, or a status that is not a member_status. Returns true otherwise.';

revoke execute on function
  private.member_search_max_length(),
  private.phone_country_code(),
  private.normalise_member_search(text),
  private.phone_search_digits(text),
  private.member_name_search_pattern(text),
  private.member_phone_search_pattern(text),
  private.check_member_list_filters(text, text)
from public, anon, authenticated;

-- list_members runs as the caller, so the caller needs EXECUTE on the helpers its body calls. The rule values and
-- the normaliser are only reached through these security definer helpers and stay closed.
grant execute on function
  private.phone_search_digits(text),
  private.member_name_search_pattern(text),
  private.member_phone_search_pattern(text),
  private.check_member_list_filters(text, text)
to authenticated;

-- No enum parameter for the status: pg_graphql silently drops a function that has one.
create function public.list_members(
  p_search text default null,
  p_status text default null,
  p_department_id uuid default null,
  p_area_id uuid default null,
  p_include_archived boolean default false
)
returns setof public.members
language sql
stable
security invoker
begin atomic
  select private.check_member_list_filters(p_search, p_status);
  with search as (
    select
      private.member_name_search_pattern(p_search) as name_pattern,
      private.member_phone_search_pattern(p_search) as phone_pattern
  )
  select members
  from public.members
  cross join search
  where (p_include_archived is true or members.archived_at is null)
    and (p_status is null or members.status = p_status::public.member_status)
    and (
      p_department_id is null
      or exists (
        select 1
        from public.member_departments
        where member_departments.member_id = members.id
          and member_departments.department_id = p_department_id
      )
    )
    and (p_area_id is null or members.area_id = p_area_id)
    and (
      search.name_pattern is null
      or (members.first_name || ' ' || members.last_name) ilike search.name_pattern
      or (members.last_name || ' ' || members.first_name) ilike search.name_pattern
      or members.membership_number ilike search.name_pattern
      or private.phone_search_digits(members.phone) like search.phone_pattern
    );
end;

comment on function public.list_members(text, text, uuid, uuid, boolean) is 'Members and visitors the signed-in user may read (MEM-04), filtered. pSearch matches part of the name, as "first last" or "last first", or of the membership number, case-insensitive, or, when it looks like a phone number, part of the phone in either local (024...) or international (+23324...) form. pStatus is a member status (visitor, active, inactive, transferred, deceased). pDepartmentId keeps members of that department (auxiliary), pAreaId members of that area. Archived records are left out unless pIncludeArchived is true, and then appear only to roles allowed to read them. Page with first and after; order with orderBy lastName then firstName. Errors: VALIDATION_FAILED.';

revoke execute on function public.list_members(text, text, uuid, uuid, boolean) from public, anon;
grant execute on function public.list_members(text, text, uuid, uuid, boolean) to authenticated;
