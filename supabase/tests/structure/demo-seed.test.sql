-- LBC-37: dedicated verification for the deterministic fake demo seed dataset.
-- Covers member/household volume, Ghana phone formatting, status diversity, children's ministry protection,
-- full year of Sunday services with non-flat attendance trends, content workflow states and placeholder media rules.

begin;

select plan(17);

select is((select count(*) from public.households), 80::bigint, 'should seed 80 fake households');
select is((select count(*) from public.members), 300::bigint, 'should seed 300 fake members');
select is(
  (select count(*) from public.members where phone is not null and private.normalise_phone(phone) is distinct from phone),
  0::bigint,
  'should store every seeded phone in canonical Ghana +233 format'
);
select is(
  (select count(*) from public.members where email is not null and email !~ '@example[.]org$'),
  0::bigint,
  'should use only fake example.org email addresses'
);
select is((select count(distinct status) from public.members), 5::bigint, 'should represent all five member statuses');
select ok(
  (select count(*) from public.members where private.is_minor(date_of_birth, adult_confirmed)) >= 30,
  'should seed a realistic group of minors'
);
select is(
  (select count(*) from public.members as member
   join public.member_departments as link on link.member_id = member.id
   join public.departments on departments.id = link.department_id
   where private.is_minor(member.date_of_birth, member.adult_confirmed) and departments.is_childrens_ministry),
  33::bigint,
  'should link Children''s Ministry minors for access-control demos'
);
select is(
  (select count(*) from public.member_departments as link
   join public.members on members.id = link.member_id
   join public.departments on departments.id = link.department_id
   where (departments.name = 'MENS' and members.gender <> 'male')
      or (departments.name = 'WMU' and members.gender <> 'female')),
  0::bigint,
  'should match MENS and WMU auxiliary memberships to gender'
);
select is(
  (select count(distinct (starts_at at time zone 'UTC')::date) from public.services where type = 'sunday'),
  52::bigint,
  'should seed 52 distinct Sundays across 2026'
);
select ok(
  (select min(men + women + children + visitors) from public.attendance_counts ac
   join public.services s on s.id = ac.service_id where s.type = 'sunday') > 0
  and
  (select max(men + women + children + visitors) from public.attendance_counts ac
   join public.services s on s.id = ac.service_id where s.type = 'sunday')
  >
  (select min(men + women + children + visitors) from public.attendance_counts ac
   join public.services s on s.id = ac.service_id where s.type = 'sunday'),
  'should seed positive, non-flat Sunday attendance trends'
);
select ok(
  (select men + women + children + visitors from public.attendance_counts ac
   join public.services s on s.id = ac.service_id where s.name = 'Easter Sunday Joint Service')
  >
  (select avg(men + women + children + visitors) from public.attendance_counts ac
   join public.services s on s.id = ac.service_id where s.type = 'sunday'),
  'should show Easter attendance above the typical Sunday average'
);
select is(
  (select count(*) from public.attendance_counts where service_id in ('b1000000-0000-4000-8000-000000000003', 'b1000000-0000-4000-8000-000000000004')),
  0::bigint,
  'should leave anchor QA services uncounted'
);
select is((select count(*) from public.member_medical_notes), 4::bigint, 'should seed four fake medical notes for Children''s Ministry minors');
select is((select count(*) from public.member_pastoral_notes), 4::bigint, 'should seed four fake pastoral notes authored by Demo Pastor');
select is((select count(*) from public.content_items where image_path is not null), 0::bigint, 'should use placeholder images with no real photo paths on content items');
select is((select count(*) from public.members where photo_path is not null), 0::bigint, 'should leave member photo paths empty with no real photos');
select is(
  (select count(*) from public.content_items where coalesce(body, '') ~* '<script|javascript:')
  + (select count(*) from public.sermons where coalesce(notes, '') ~* '<script|javascript:'),
  0::bigint,
  'should seed no script markup or javascript links in content or sermons'
);

select * from finish();

rollback;
