-- Demo seed data: fake and deterministic, never real people (CLAUDE.md §2 rule 7).
-- Fixed random seed so every `supabase db reset` produces the same demo data.
select setseed(0.2026);

-- Identity: one staff account per role (system design, "Migrations, seed data & testing").
-- The auth users have no password, so nobody can sign in with them yet; sign-in arrives with the auth work.
insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, created_at, updated_at)
values
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'super-admin@demo.church', now(), now(), now()),
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'pastor@demo.church', now(), now(), now()),
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'treasurer@demo.church', now(), now(), now()),
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'secretary@demo.church', now(), now(), now()),
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'usher@demo.church', now(), now(), now()),
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 'department-head@demo.church', now(), now(), now()),
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-8000-000000000007', 'authenticated', 'authenticated', 'content-editor@demo.church', now(), now(), now()),
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-8000-000000000020', 'authenticated', 'authenticated', 'area-leader@demo.church', now(), now(), now());

insert into public.departments (id, name, is_childrens_ministry)
values
  ('20000000-0000-4000-8000-000000000001', 'Choir', false),
  ('20000000-0000-4000-8000-000000000002', 'Youth', false),
  ('20000000-0000-4000-8000-000000000003', 'Children''s Ministry', true),
  ('20000000-0000-4000-8000-000000000004', 'MENS', false),
  ('20000000-0000-4000-8000-000000000005', 'WMU', false);

insert into public.staff (id, full_name)
values
  ('10000000-0000-4000-8000-000000000001', 'Demo Super Admin'),
  ('10000000-0000-4000-8000-000000000002', 'Demo Pastor'),
  ('10000000-0000-4000-8000-000000000003', 'Demo Treasurer'),
  ('10000000-0000-4000-8000-000000000004', 'Demo Secretary'),
  ('10000000-0000-4000-8000-000000000005', 'Demo Usher'),
  ('10000000-0000-4000-8000-000000000006', 'Demo Department Head'),
  ('10000000-0000-4000-8000-000000000007', 'Demo Content Editor'),
  ('10000000-0000-4000-8000-000000000020', 'Demo Area Leader');

-- The first super admin has no granter; every other role is granted by that super admin.
insert into public.staff_roles (staff_id, role, department_id, granted_by)
values
  ('10000000-0000-4000-8000-000000000001', 'super_admin', null, null),
  ('10000000-0000-4000-8000-000000000002', 'pastor', null, '10000000-0000-4000-8000-000000000001'),
  ('10000000-0000-4000-8000-000000000003', 'treasurer', null, '10000000-0000-4000-8000-000000000001'),
  ('10000000-0000-4000-8000-000000000004', 'secretary', null, '10000000-0000-4000-8000-000000000001'),
  ('10000000-0000-4000-8000-000000000005', 'usher', null, '10000000-0000-4000-8000-000000000001'),
  ('10000000-0000-4000-8000-000000000006', 'department_head', '20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001'),
  ('10000000-0000-4000-8000-000000000007', 'content_editor', null, '10000000-0000-4000-8000-000000000001'),
  ('10000000-0000-4000-8000-000000000020', 'area_leader', null, '10000000-0000-4000-8000-000000000001');

-- Congregation fixture (LBC-26): a handful of fake people for manual testing and the seed sanity test.
-- LBC-27 adds 36 generated adults below; the full demo congregation of about 300 members arrives with LBC-37.
-- All names, numbers and addresses are invented.
insert into public.households (id, name, address)
values
  ('30000000-0000-4000-8000-000000000001', 'The Mensah Family', '12 Demo Street, Accra'),
  ('30000000-0000-4000-8000-000000000002', 'The Owusu Family', '7 Sample Road, Kumasi'),
  ('30000000-0000-4000-8000-000000000003', 'The Boateng Family', '3 Example Avenue, Takoradi');

insert into public.members (
  id, household_id, first_name, last_name, phone, email, date_of_birth, gender, marital_status, status,
  first_visit_on, joined_on, archived_at
)
values
  ('40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'Kwame', 'Mensah', '+233200000101', 'kwame.mensah@example.org', '1980-04-12', 'male', 'married', 'active', null, '2012-03-04', null),
  ('40000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 'Ama', 'Mensah', '+233200000102', 'ama.mensah@example.org', '1983-09-03', 'female', 'married', 'active', null, '2012-03-04', null),
  ('40000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', 'Kofi', 'Mensah', null, null, '2014-06-20', 'male', null, 'active', null, '2014-07-06', null),
  ('40000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000002', 'Esi', 'Owusu', '+233200000104', 'esi.owusu@example.org', '1990-01-25', 'female', 'single', 'active', null, '2018-05-13', null),
  ('40000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000002', 'Yaw', 'Owusu', null, null, '2010-11-02', 'male', null, 'active', null, '2016-02-07', null),
  ('40000000-0000-4000-8000-000000000006', null, 'Abena', 'Asante', '+233200000106', 'abena.asante@example.org', '1995-02-14', 'female', 'single', 'visitor', '2026-09-27', null, null),
  ('40000000-0000-4000-8000-000000000007', '30000000-0000-4000-8000-000000000003', 'Kojo', 'Boateng', '+233200000107', 'kojo.boateng@example.org', '1975-08-30', 'male', 'married', 'inactive', null, '2005-01-09', null),
  ('40000000-0000-4000-8000-000000000008', null, 'Akosua', 'Darko', '+233200000108', 'akosua.darko@example.org', '1968-12-05', 'female', 'widowed', 'transferred', null, '2001-06-10', '2026-01-15 09:00:00+00');

-- Kojo Boateng belongs to two departments; Kofi Mensah is in the children's ministry, Yaw Owusu in Youth.
insert into public.member_departments (member_id, department_id)
values
  ('40000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000003'),
  ('40000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000001'),
  ('40000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000002'),
  ('40000000-0000-4000-8000-000000000007', '20000000-0000-4000-8000-000000000001'),
  ('40000000-0000-4000-8000-000000000007', '20000000-0000-4000-8000-000000000002');

-- Member list fixture (LBC-27): 36 more fake adults, so the 30 row pages of the member list have a second page for
-- the secretary, the Choir head sees a dozen people, and every status appears. Generated from fixed lists, so every
-- reset gives the same rows. Numbers 9, 18, 27 and 36 are visitors, 7, 14, 21 and 28 inactive, 17 transferred and
-- archived, 35 deceased; multiples of 3 sing in the Choir and multiples of 4 serve in Youth (12, 24 and 36 in both).
insert into public.members (
  id, first_name, last_name, phone, email, date_of_birth, gender, marital_status, status, first_visit_on, joined_on,
  archived_at
)
select
  ('40000000-0000-4000-8000-' || lpad((100 + generated.position)::text, 12, '0'))::uuid,
  names.first_name,
  names.last_name,
  '+233' || (array['24', '20', '55'])[generated.position % 3 + 1] || lpad((1000000 + generated.position)::text, 7, '0'),
  lower(names.first_name || '.' || names.last_name || generated.position) || '@example.org',
  date '1960-01-01' + generated.position * 200,
  case when generated.position % 2 = 1 then 'female' else 'male' end,
  (array['single', 'married', 'widowed'])[generated.position % 3 + 1],
  case
    when generated.position = 35 then 'deceased'
    when generated.position = 17 then 'transferred'
    when generated.position % 9 = 0 then 'visitor'
    when generated.position % 7 = 0 then 'inactive'
    else 'active'
  end::public.member_status,
  case when generated.position % 9 = 0 then date '2025-01-05' + generated.position end,
  case when generated.position % 9 <> 0 then date '2015-01-04' + generated.position * 30 end,
  case when generated.position = 17 then timestamptz '2025-06-01 09:00:00+00' end
from generate_series(1, 36) as generated (position)
cross join lateral (
  select
    (array['Akua', 'Kwabena', 'Adwoa', 'Kwaku', 'Afua', 'Kwasi', 'Efua', 'Kobina', 'Aba', 'Ekow', 'Araba', 'Fiifi'])[(generated.position - 1) % 12 + 1] as first_name,
    (array['Appiah', 'Ansah', 'Ofori', 'Addo', 'Agyeman', 'Amoah', 'Quaye', 'Tetteh', 'Badu'])[(generated.position - 1) % 9 + 1] as last_name
) as names;

insert into public.member_departments (member_id, department_id)
select ('40000000-0000-4000-8000-' || lpad((100 + generated.position)::text, 12, '0'))::uuid, departments.id
from generate_series(1, 36) as generated (position)
join public.departments
  on (departments.name = 'Choir' and generated.position % 3 = 0)
  or (departments.name = 'Youth' and generated.position % 4 = 0);

-- Areas and auxiliaries (MEM-06, LBC-27): three invented areas in invented places. The demo area leader leads the
-- North Demo Area only. The existing Youth department doubles as the YOUTH auxiliary; MENS and WMU are added above.
insert into public.areas (id, name, location, leader_staff_id)
values
  ('70000000-0000-4000-8000-000000000001', 'North Demo Area', 'Sample Junction, Demo Town', '10000000-0000-4000-8000-000000000020'),
  ('70000000-0000-4000-8000-000000000002', 'East Demo Area', 'Example Market, Demo Town', null),
  ('70000000-0000-4000-8000-000000000003', 'West Demo Area', 'Placeholder Estate, Demo Town', null);

-- North holds Kwame and Ama (adults), the child Kofi and the archived Akosua, so the area leader's list shows the
-- rule: adults only, never archived. The generated people go round the three areas; every fifth has no
-- membership number, the others a four digit number with leading zeros.
update public.members
set area_id = '70000000-0000-4000-8000-000000000001'
where id in (
  '40000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002',
  '40000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000008'
);

update public.members
set
  area_id = ('70000000-0000-4000-8000-' || lpad((generated.position % 3 + 1)::text, 12, '0'))::uuid,
  membership_number = case when generated.position % 5 <> 0 then lpad(generated.position::text, 4, '0') end
from generate_series(1, 36) as generated (position)
where members.id = ('40000000-0000-4000-8000-' || lpad((100 + generated.position)::text, 12, '0'))::uuid;

-- Men (even numbers) one in three in MENS, women (odd numbers) one in three in WMU.
insert into public.member_departments (member_id, department_id)
select ('40000000-0000-4000-8000-' || lpad((100 + generated.position)::text, 12, '0'))::uuid, departments.id
from generate_series(1, 36) as generated (position)
join public.departments
  on (departments.name = 'MENS' and generated.position % 2 = 0 and generated.position % 3 = 1)
  or (departments.name = 'WMU' and generated.position % 2 = 1 and generated.position % 3 = 2);

insert into public.visitor_followups (id, member_id, assigned_to, status, notes, due_on)
values
  ('50000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000004', 'pending', 'Demo follow-up: call after the first visit.', '2026-10-11');

-- Services and attendance fixture (LBC-31): fake and small. The recurring Sunday services are generated by
-- generate_recurring_services, so only a past Sunday, an upcoming one, a special service and a program event are
-- seeded here. The year of Sundays arrives with LBC-37.
insert into public.programs (id, name, description, department_id, lead_staff_id, starts_on, ends_on)
values
  ('b2000000-0000-4000-8000-000000000001', 'Children''s Holiday Programme', 'A demo week of games and Bible stories for children.', '20000000-0000-4000-8000-000000000003', null, '2026-12-19', '2026-12-23'),
  ('b2000000-0000-4000-8000-000000000002', 'Choir Anniversary Concert', 'A demo evening of songs by the choir.', '20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006', '2026-11-14', '2026-11-14');

insert into public.services (id, name, type, starts_at, program_id)
values
  ('b1000000-0000-4000-8000-000000000001', 'Sunday First Service', 'sunday', '2026-10-04 08:00:00+00', null),
  ('b1000000-0000-4000-8000-000000000002', 'Sunday Second Service', 'sunday', '2026-10-04 10:30:00+00', null),
  ('b1000000-0000-4000-8000-000000000003', 'Sunday First Service', 'sunday', '2026-10-11 08:00:00+00', null),
  ('b1000000-0000-4000-8000-000000000004', 'Harvest Thanksgiving Service', 'special', '2026-10-25 09:00:00+00', null),
  ('b1000000-0000-4000-8000-000000000005', 'Children''s Holiday Programme Opening', 'program', '2026-12-19 09:00:00+00', 'b2000000-0000-4000-8000-000000000001');

insert into public.attendance_counts (id, service_id, men, women, children, visitors, recorded_by)
values
  ('b3000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', 42, 58, 31, 4, '10000000-0000-4000-8000-000000000005');

insert into public.attendance_checkins (id, service_id, member_id, checked_in_by)
values
  ('b4000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000005');

-- Kofi Mensah is a minor in the children's ministry, so the children's programme shows how minors are protected.
insert into public.program_participants (id, program_id, member_id)
values
  ('b5000000-0000-4000-8000-000000000001', 'b2000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000003'),
  ('b5000000-0000-4000-8000-000000000002', 'b2000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002');

-- Content fixture (LBC-33): fake and small. Dates are fixed far from now so the fixture behaves the same on every reset:
-- 2099 is "in the future" and 2025 is "already expired". The large demo content arrives with LBC-37.
-- Authored by the demo content editor, approved by the demo pastor.
insert into public.content_items (id, kind, slug, title, body, image_path, status, publish_at, expires_at, author_id, approved_by)
values
  ('c1000000-0000-4000-8000-000000000001', 'announcement', null, 'Harvest Thanksgiving Service', 'Join us for a demo service of thanksgiving. All are welcome.', null, 'published', '2026-09-01 00:00:00+00', '2099-01-01 00:00:00+00', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c1000000-0000-4000-8000-000000000002', 'announcement', null, 'Draft: Youth Camp Registration', 'This demo draft is not ready yet.', null, 'draft', null, null, '10000000-0000-4000-8000-000000000007', null),
  ('c1000000-0000-4000-8000-000000000003', 'announcement', null, 'Waiting for review: Choir Rehearsal Change', 'This demo item is waiting for the pastor.', null, 'in_review', null, null, '10000000-0000-4000-8000-000000000007', null),
  ('c1000000-0000-4000-8000-000000000004', 'announcement', null, 'Scheduled: New Year Service', 'This demo announcement goes live in the future.', null, 'published', '2099-01-01 00:00:00+00', null, '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c1000000-0000-4000-8000-000000000005', 'announcement', null, 'Expired: Easter Rehearsal', 'This demo announcement ended long ago.', null, 'published', '2025-01-01 00:00:00+00', '2025-02-01 00:00:00+00', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c1000000-0000-4000-8000-000000000006', 'quote', null, 'Psalm 23:1', 'The Lord is my shepherd; I shall not want.', null, 'published', '2026-09-28 00:00:00+00', null, '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c1000000-0000-4000-8000-000000000007', 'page', 'history', 'Our History', 'This demo page tells the story of the church.', null, 'published', '2026-01-01 00:00:00+00', null, '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002');

insert into public.sermons (id, title, preacher, preached_on, series, scripture, notes, video_url, audio_path, status, publish_at, author_id, approved_by)
values
  ('c2000000-0000-4000-8000-000000000001', 'Walking in Faith', 'Demo Pastor', '2026-09-27', 'Faith Series', 'Hebrews 11:1', 'Demo notes: faith is confidence in what we hope for.', 'https://www.youtube.com/watch?v=demo0000000', 'sermons/walking-in-faith.mp3', 'published', '2026-09-28 00:00:00+00', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c2000000-0000-4000-8000-000000000002', 'Draft: Grace Upon Grace', 'Demo Pastor', '2026-10-04', 'Grace Series', 'John 1:16', null, null, null, 'draft', null, '10000000-0000-4000-8000-000000000007', null);

-- Church profile (LBC-23): the migration creates the single row; the demo sets fixed values. No logo is uploaded.
update public.settings
set church_name = 'Living Spring Baptist Church (Demo)',
  currency = 'GHS',
  time_zone = 'Africa/Accra',
  finance_mode = 'summary',
  logo_path = null;

-- Service times fixture (LBC-45): fake weekly pattern for recurring service generation.
insert into public.service_times (id, name, day_of_week, starts_at_time, type, is_active)
values
  ('b6000000-0000-4000-8000-000000000001', 'Sunday First Service', 7, '08:00', 'sunday', true),
  ('b6000000-0000-4000-8000-000000000002', 'Sunday Second Service', 7, '10:30', 'sunday', true),
  ('b6000000-0000-4000-8000-000000000003', 'Wednesday Bible Study', 3, '18:00', 'midweek', true);
