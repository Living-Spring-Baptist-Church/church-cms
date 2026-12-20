-- LBC-33 & LBC-37: the demo seed fixture for content. It must load, stay deterministic and show anon exactly what
-- the public site would show: live announcements, quotes, weekly activities, the history page and published sermons,
-- and none of the draft, in-review, scheduled, expired or archived items.

begin;

select plan(10);

-- The expiry job may or may not have run since the last reset, so run it now: the expired seed item is archived either way.
select set_config('request.jwt.claims', '', true);
select private.archive_expired_content();

select is((select count(*) from public.content_items), 21::bigint, 'should seed 21 content items');
select is((select count(*) from public.sermons), 12::bigint, 'should seed 12 sermons');
select is(
  (select string_agg(status::text, ',' order by status) from public.content_items where kind = 'announcement'),
  'draft,draft,in_review,in_review,published,published,published,published,published,published,archived,archived',
  'should seed announcements in every state of the flow including scheduled, expired (archived by job) and archived rows'
);
select is((select slug from public.content_items where kind = 'page'), 'history', 'should seed a history page with its slug');

create function pg_temp.anon_count(p_relation text)
returns bigint
language plpgsql
as $$
declare
  v_original name := current_user;
  v_count bigint;
begin
  perform set_config('role', 'anon', true);
  execute format('select count(*) from public.%I', p_relation) into v_count;
  perform set_config('role', v_original::text, true);
  return v_count;
end;
$$;

create function pg_temp.anon_hidden_count(p_relation text)
returns bigint
language plpgsql
as $$
declare
  v_original name := current_user;
  v_count bigint;
begin
  perform set_config('role', 'anon', true);
  execute format('select count(*) from public.%I where title like any (array[%L, %L, %L, %L, %L, %L])',
    p_relation, 'Draft:%', 'Waiting for review:%', 'Approved:%', 'Scheduled:%', 'Expired:%', 'Archived:%')
    into v_count;
  perform set_config('role', v_original::text, true);
  return v_count;
end;
$$;

select is(pg_temp.anon_count('content_items'), 13::bigint, 'should show anon only the 13 live published content items');
select is(pg_temp.anon_count('sermons'), 9::bigint, 'should show anon only the 9 live published sermons');
select is(pg_temp.anon_hidden_count('content_items') + pg_temp.anon_hidden_count('sermons'), 0::bigint, 'should hide every draft, in-review, scheduled, expired and archived item from anon');
select is((select count(*) from public.content_items where author_id = '10000000-0000-4000-8000-000000000007'), 21::bigint, 'should have the demo content editor as author of every seeded item');
select is((select count(*) from public.content_items where status = 'published' and approved_by <> '10000000-0000-4000-8000-000000000002'), 0::bigint, 'should have the demo pastor as approver of every published item');
select is((select count(*) from public.content_items where body ~* '<script|javascript:'), 0::bigint, 'should seed no markup in a body');

select * from finish();

rollback;
