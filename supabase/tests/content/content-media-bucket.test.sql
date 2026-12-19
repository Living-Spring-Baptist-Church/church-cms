-- LBC-33 (AC5): the public content-media storage bucket and its row level security policies.
-- Everyone reads uploaded images; only active content roles (super_admin, pastor, secretary, content_editor)
-- at the required aal level may insert, replace or remove objects in this bucket.

begin;

select plan(17);

create temp table actors (label text primary key, staff_id uuid, is_active boolean not null default true);
create temp table actor_roles (label text not null, role public.app_role not null);

insert into actors (label, staff_id, is_active)
values
  ('super_admin', '5d000000-0000-4000-8000-000000000001', true),
  ('pastor', '5d000000-0000-4000-8000-000000000002', true),
  ('treasurer', '5d000000-0000-4000-8000-000000000003', true),
  ('secretary', '5d000000-0000-4000-8000-000000000004', true),
  ('usher', '5d000000-0000-4000-8000-000000000005', true),
  ('department_head', '5d000000-0000-4000-8000-000000000006', true),
  ('content_editor', '5d000000-0000-4000-8000-000000000007', true),
  ('area_leader', '5d000000-0000-4000-8000-000000000008', true),
  ('no_role', '5d000000-0000-4000-8000-000000000009', true),
  ('inactive_content_editor', '5d000000-0000-4000-8000-000000000010', false),
  ('outsider', '5d000000-0000-4000-8000-000000000011', true),
  ('anon', null, true);

insert into actor_roles (label, role)
values
  ('super_admin', 'super_admin'), ('pastor', 'pastor'), ('treasurer', 'treasurer'), ('secretary', 'secretary'),
  ('usher', 'usher'), ('department_head', 'department_head'), ('content_editor', 'content_editor'),
  ('area_leader', 'area_leader'), ('inactive_content_editor', 'content_editor');

insert into auth.users (id, aud, role, email)
select staff_id, 'authenticated', 'authenticated', 'lbc33-media-' || label || '@test.invalid'
from actors where staff_id is not null;

insert into public.staff (id, full_name, is_active)
select staff_id, label, is_active from actors where staff_id is not null and label <> 'outsider';

insert into public.departments (id, name) values ('5d000000-0000-4000-8000-0000000000d1', 'LBC-33 Media Test Department');

insert into public.staff_roles (staff_id, role, department_id)
select actors.staff_id, actor_roles.role,
  case when actor_roles.role = 'department_head' then '5d000000-0000-4000-8000-0000000000d1'::uuid end
from actor_roles
join actors using (label);

create function pg_temp.as_actor(p_label text, p_statement text, p_aal text default 'aal2')
returns text
language plpgsql
as $$
declare
  v_original name := current_user;
  v_db_role text := case p_label when 'anon' then 'anon' else 'authenticated' end;
  v_result text;
  v_rows bigint;
begin
  perform set_config('request.jwt.claims', json_build_object('aal', p_aal, 'role', v_db_role, 'sub', (select staff_id from actors where label = p_label))::text, true);
  perform set_config('role', v_db_role, true);
  begin
    if p_statement ~* '^\s*(select|with)' then
      execute p_statement into v_result;
    else
      execute p_statement;
      get diagnostics v_rows = row_count;
      v_result := 'ok ' || v_rows;
    end if;
  exception when others then
    v_result := sqlstate || ' ' || sqlerrm;
  end;
  perform set_config('role', v_original::text, true);
  perform set_config('request.jwt.claims', '', true);
  return v_result;
end;
$$;

select is(
  (select format('%s %s %s', public, file_size_limit, allowed_mime_types::text) from storage.buckets where id = 'content-media'),
  't 2097152 {image/png,image/jpeg,image/webp}',
  'should make a public 2 MiB bucket for png, jpeg and webp only'
);

select results_eq(
  $$select label, pg_temp.as_actor(label, format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'content-media', label || '.png'))
    from actors
    where label in ('anon', 'area_leader', 'department_head', 'inactive_content_editor', 'no_role', 'outsider', 'treasurer', 'usher')
    order by label$$,
  $$values
      ('anon', '42501 new row violates row-level security policy for table "objects"'),
      ('area_leader', '42501 new row violates row-level security policy for table "objects"'),
      ('department_head', '42501 new row violates row-level security policy for table "objects"'),
      ('inactive_content_editor', '42501 new row violates row-level security policy for table "objects"'),
      ('no_role', '42501 new row violates row-level security policy for table "objects"'),
      ('outsider', '42501 new row violates row-level security policy for table "objects"'),
      ('treasurer', '42501 new row violates row-level security policy for table "objects"'),
      ('usher', '42501 new row violates row-level security policy for table "objects"')$$,
  'should refuse uploads to everyone outside active content roles'
);

select is(
  pg_temp.as_actor('super_admin', $$insert into storage.objects (bucket_id, name) values ('content-media', 'sa-aal1.png')$$, 'aal1'),
  '42501 new row violates row-level security policy for table "objects"',
  'should refuse uploads to a super admin at aal1'
);
select is(
  pg_temp.as_actor('pastor', $$insert into storage.objects (bucket_id, name) values ('content-media', 'pastor-aal1.png')$$, 'aal1'),
  '42501 new row violates row-level security policy for table "objects"',
  'should refuse uploads to a pastor at aal1'
);

select is(
  pg_temp.as_actor('super_admin', $$insert into storage.objects (bucket_id, name) values ('content-media', 'content/sa.png')$$),
  'ok 1', 'should let a super admin at aal2 upload'
);
select is(
  pg_temp.as_actor('pastor', $$insert into storage.objects (bucket_id, name) values ('content-media', 'content/pastor.png')$$),
  'ok 1', 'should let a pastor at aal2 upload'
);
select is(
  pg_temp.as_actor('secretary', $$insert into storage.objects (bucket_id, name) values ('content-media', 'content/sec.png')$$, 'aal1'),
  'ok 1', 'should let a secretary at aal1 upload'
);
select is(
  pg_temp.as_actor('content_editor', $$insert into storage.objects (bucket_id, name) values ('content-media', 'content/editor.png')$$, 'aal1'),
  'ok 1', 'should let a content editor at aal1 upload'
);

select is(pg_temp.as_actor('anon', $$select count(*) from storage.objects where bucket_id = 'content-media'$$), '4',
  'should let anon read uploaded content images');
select is(pg_temp.as_actor('usher', $$select count(*) from storage.objects where bucket_id = 'content-media'$$), '4',
  'should let any staff role read uploaded content images');

select is(pg_temp.as_actor('treasurer', $$update storage.objects set name = 'moved.png' where bucket_id = 'content-media' and name = 'content/editor.png'$$),
  'ok 0', 'should refuse object updates by a treasurer');
select is(pg_temp.as_actor('super_admin', $$update storage.objects set name = 'moved.png' where bucket_id = 'content-media' and name = 'content/editor.png'$$, 'aal1'),
  'ok 0', 'should refuse object updates by a super admin at aal1');
select is(pg_temp.as_actor('content_editor', $$update storage.objects set name = 'content/editor-v2.png' where bucket_id = 'content-media' and name = 'content/editor.png'$$, 'aal1'),
  'ok 1', 'should let a content editor replace an object');
select is(
  pg_temp.as_actor('content_editor', $$update storage.objects set bucket_id = 'other' where bucket_id = 'content-media' and name = 'content/editor-v2.png'$$, 'aal1'),
  '42501 new row violates row-level security policy for table "objects"',
  'should refuse moving an object out of content-media'
);

set local storage.allow_delete_query = 'true';
select is(pg_temp.as_actor('anon', $$delete from storage.objects where bucket_id = 'content-media' and name = 'content/editor-v2.png'$$),
  'ok 0', 'should refuse object deletion by anon');
select is(pg_temp.as_actor('pastor', $$delete from storage.objects where bucket_id = 'content-media' and name = 'content/editor-v2.png'$$, 'aal1'),
  'ok 0', 'should refuse object deletion by a pastor at aal1');
select is(pg_temp.as_actor('content_editor', $$delete from storage.objects where bucket_id = 'content-media' and name = 'content/editor-v2.png'$$, 'aal1'),
  'ok 1', 'should let a content editor delete an object');

select * from finish();

rollback;
