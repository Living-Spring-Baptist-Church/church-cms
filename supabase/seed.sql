-- Demo seed data: fake and deterministic, never real people (CLAUDE.md rule 7, LBC-37).
-- Fixed random seed so every `supabase db reset` produces the same demo data.
select setseed(0.2026);

-- Identity: one staff account per role (system design, "Migrations, seed data & testing").
-- The auth users have no password, so nobody can sign in with them yet; run `pnpm db:seed-local-auth` locally.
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

-- Eight departments; Children's Ministry stays the only department flagged as a children's ministry.
insert into public.departments (id, name, is_childrens_ministry)
values
  ('20000000-0000-4000-8000-000000000001', 'Choir', false),
  ('20000000-0000-4000-8000-000000000002', 'Youth', false),
  ('20000000-0000-4000-8000-000000000003', 'Children''s Ministry', true),
  ('20000000-0000-4000-8000-000000000004', 'MENS', false),
  ('20000000-0000-4000-8000-000000000005', 'WMU', false),
  ('20000000-0000-4000-8000-000000000006', 'Ushering', false),
  ('20000000-0000-4000-8000-000000000007', 'Media & Tech', false),
  ('20000000-0000-4000-8000-000000000008', 'Evangelism & Welfare', false);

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

-- Congregation fixture (LBC-26): anchor families and people kept verbatim so test IDs remain stable.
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

-- Member list fixture (LBC-27): 36 more fake adults, kept verbatim so anchor phone and membership searches hold.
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

-- Areas and auxiliaries (MEM-06, LBC-27, LBC-37): five invented areas in invented places. The demo area leader
-- leads the North Demo Area only.
insert into public.areas (id, name, location, leader_staff_id)
values
  ('70000000-0000-4000-8000-000000000001', 'North Demo Area', 'Sample Junction, Demo Town', '10000000-0000-4000-8000-000000000020'),
  ('70000000-0000-4000-8000-000000000002', 'East Demo Area', 'Example Market, Demo Town', null),
  ('70000000-0000-4000-8000-000000000003', 'West Demo Area', 'Placeholder Estate, Demo Town', null),
  ('70000000-0000-4000-8000-000000000004', 'South Demo Area', 'Harbour Road, Demo Town', null),
  ('70000000-0000-4000-8000-000000000005', 'Central Demo Area', 'Chapel Lane, Demo Town', null);

-- North holds Kwame and Ama (adults), the child Kofi and the archived Akosua.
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

-- LBC-37: 77 additional fake households (total 80). Surnames intentionally exclude Mensah, Owusu, Boateng,
-- Darko, Ofori and Asante so anchor E2E searches stay exact.
insert into public.households (id, name, address)
select
  ('30000000-0000-4000-8000-' || lpad((generated.household_num)::text, 12, '0'))::uuid,
  'The ' || surnames.name || ' Family',
  'Plot ' || (generated.household_num * 3)::text || ', '
    || (array['Sample Close', 'Demo Lane', 'Example Terrace', 'Placeholder Court', 'Garden Way'])[(generated.household_num - 4) % 5 + 1]
    || ', Demo Town'
from generate_series(4, 80) as generated (household_num)
cross join lateral (
  select (array[
    'Antwi', 'Adjei', 'Asamoah', 'Baffour', 'Baah', 'Boakye', 'Bonsu', 'Danquah',
    'Frimpong', 'Gyamfi', 'Kumi', 'Kwarteng', 'Nkrumah', 'Osei', 'Otoo', 'Sarpong',
    'Twum', 'Yeboah', 'Akpabio', 'Torgbor', 'Laryea', 'Nartey', 'Doku', 'Gyan',
    'Abban', 'Acquah', 'Aidoo', 'Blankson', 'Cudjoe', 'Hammond', 'Mensa', 'Sackey'
  ])[(generated.household_num - 4) % 32 + 1] as name
) as surnames;

-- LBC-37: 256 more fake members (total 300), deterministically generated across households 4..80 plus 22 solo
-- adults and visitors. All phone numbers are invented +233 numbers, all emails use example.org, no photo paths
-- are set, and all dates stay far from the current month so stats stay deterministic over time.
--   * pos 1..77: household heads (households 4..80)
--   * pos 78..154: spouses (households 4..80)
--   * pos 155..186: 32 minors in Children's Ministry (born 2012..2023)
--   * pos 187..194: 8 older teen minors in Youth only (born 2011)
--   * pos 195..231: 3rd adult member in households 44..80
--   * pos 232..234: 4th adult member in households 4..6
--   * pos 235..254: 20 solo visitors (household_id = null, first_visit_on in 2026-06..2026-10)
--   * pos 255..256: 2 solo inactive adults (household_id = null)
insert into public.members (
  id, household_id, area_id, membership_number, first_name, last_name, phone, email, date_of_birth,
  gender, marital_status, status, first_visit_on, joined_on, how_heard, sms_opt_out,
  preferred_contact_method, occupation, employer, nationality, primary_language,
  emergency_contact_name, emergency_contact_relationship, emergency_contact_phone,
  married_on, saved_on, baptised_on, baptism_place, how_joined, leadership_titles,
  archived_at, archive_reason
)
select
  ('40000000-0000-4000-8000-' || lpad((200 + generated.pos)::text, 12, '0'))::uuid,
  meta.household_id,
  case
    when not meta.is_minor and generated.pos % 17 = 0 then null
    else ('70000000-0000-4000-8000-' || lpad(((generated.pos % 5) + 1)::text, 12, '0'))::uuid
  end,
  case
    when not meta.is_minor and not meta.is_visitor and generated.pos % 5 <> 0
      then lpad((36 + generated.pos)::text, 4, '0')
  end,
  meta.first_name,
  meta.last_name,
  case
    when not meta.is_minor
      then '+233' || (array['24', '20', '55', '54', '27', '50'])[(generated.pos - 1) % 6 + 1]
        || lpad((2000000 + generated.pos)::text, 7, '0')
  end,
  case
    when not meta.is_minor
      then lower(regexp_replace(meta.first_name, '[^A-Za-z]', '', 'g') || '.'
        || regexp_replace(meta.last_name, '[^A-Za-z]', '', 'g') || (200 + generated.pos)::text)
        || '@example.org'
  end,
  meta.date_of_birth,
  meta.gender,
  meta.marital_status,
  meta.status,
  case
    when meta.is_visitor
      then date '2026-06-07' + ((generated.pos - 235) * 7)
  end,
  case
    when not meta.is_visitor
      then greatest(meta.date_of_birth + interval '1 year', date '2010-01-10' + ((generated.pos * 19) % 5800) * interval '1 day')::date
  end,
  case
    when meta.is_visitor
      then (array['Invited by a friend', 'Passed by the church', 'Online sermon video', 'Family member recommendation', 'Community outreach event'])[(generated.pos - 235) % 5 + 1]
  end,
  (not meta.is_minor and generated.pos % 23 = 0),
  case
    when not meta.is_minor
      then (array['phone', 'whatsapp', 'sms', 'email'])[(generated.pos - 1) % 4 + 1]::public.contact_method
  end,
  case
    when not meta.is_minor
      then (array['Teacher', 'Nurse', 'Accountant', 'Trader', 'Engineer', 'Civil Servant', 'Seamstress', 'Pharmacist', 'Driver', 'Student', 'Shopkeeper', 'Retired'])[(generated.pos - 1) % 12 + 1]
  end,
  case
    when not meta.is_minor and generated.pos % 3 <> 0
      then (array['Demo Public Schools', 'Sample Clinic', 'Example Trading Co.', 'Harbour Logistics Ltd.', 'Chapel Road Pharmacy', 'Town Municipal Office'])[(generated.pos - 1) % 6 + 1]
  end,
  case when not meta.is_minor then 'Ghanaian' end,
  case
    when not meta.is_minor
      then (array['English', 'Twi', 'Ga', 'Ewe', 'Fante'])[(generated.pos - 1) % 5 + 1]
  end,
  case
    when not meta.is_minor and generated.pos % 2 = 0
      then (array['Kofi Antwi', 'Ama Osei', 'Yaw Boakye', 'Esi Nartey', 'Kwame Doku', 'Abena Yeboah'])[(generated.pos - 1) % 6 + 1]
  end,
  case
    when not meta.is_minor and generated.pos % 2 = 0
      then (array['Spouse', 'Sibling', 'Parent', 'Cousin', 'Friend'])[(generated.pos - 1) % 5 + 1]
  end,
  case
    when not meta.is_minor and generated.pos % 2 = 0
      then '+233' || (array['24', '20', '55'])[(generated.pos - 1) % 3 + 1]
        || lpad((3000000 + generated.pos)::text, 7, '0')
  end,
  case
    when meta.marital_status = 'married'
      then date '1992-04-12' + ((generated.pos * 137) % 10950)
  end,
  case
    when not meta.is_minor and not meta.is_visitor and generated.pos % 2 = 1
      then date '2004-02-01' + ((generated.pos * 43) % 7600)
  end,
  case
    when not meta.is_minor and not meta.is_visitor and generated.pos % 3 = 1
      then date '2008-03-16' + ((generated.pos * 31) % 6200)
  end,
  case
    when not meta.is_minor and not meta.is_visitor and generated.pos % 3 = 1
      then (array['Living Spring Baptist Church (Demo)', 'Sample Town Baptist Church', 'Harbour Chapel'])[(generated.pos - 1) % 3 + 1]
  end,
  case
    when not meta.is_minor and not meta.is_visitor
      then (array['baptism', 'transfer', 'profession_of_faith', 'other'])[(generated.pos - 1) % 4 + 1]::public.member_how_joined
  end,
  case
    when generated.pos = 1 then array['Deacon']
    when generated.pos = 78 then array['Deaconess']
    when generated.pos = 5 then array['Usher Lead']
    when generated.pos = 12 then array['Youth Coordinator']
    when generated.pos = 82 then array['Women''s Fellowship Secretary']
    when generated.pos = 21 then array['Media Coordinator']
    when generated.pos = 88 then array['Choir Leader']
    when generated.pos = 34 then array['Welfare Lead']
  end,
  case
    when generated.pos in (13, 29, 43, 59, 73, 89, 103, 119)
      then timestamptz '2025-03-10 09:00:00+00' + ((generated.pos % 8) * interval '28 days')
  end,
  case
    when generated.pos in (13, 29, 43, 59, 73, 89, 103, 119)
      then 'Relocated to another city (demo)'
  end
from generate_series(1, 256) as generated (pos)
cross join lateral (
  select
    (generated.pos between 155 and 194) as is_minor,
    (generated.pos between 235 and 254) as is_visitor,
    case
      when generated.pos between 1 and 77 then generated.pos + 3
      when generated.pos between 78 and 154 then (generated.pos - 77) + 3
      when generated.pos between 155 and 231 then (generated.pos - 154) + 3
      when generated.pos between 232 and 234 then (generated.pos - 231) + 3
    end as hh_num
) as slot
cross join lateral (
  select
    slot.is_minor,
    slot.is_visitor,
    case
      when slot.hh_num is not null
        then ('30000000-0000-4000-8000-' || lpad(slot.hh_num::text, 12, '0'))::uuid
    end as household_id,
    case
      when generated.pos between 1 and 77 then case when generated.pos % 2 = 1 then 'male' else 'female' end
      when generated.pos between 78 and 154 then case when generated.pos % 2 = 1 then 'female' else 'male' end
      else case when generated.pos % 2 = 1 then 'female' else 'male' end
    end as gender,
    (array[
      'Antwi', 'Adjei', 'Asamoah', 'Baffour', 'Baah', 'Boakye', 'Bonsu', 'Danquah',
      'Frimpong', 'Gyamfi', 'Kumi', 'Kwarteng', 'Nkrumah', 'Osei', 'Otoo', 'Sarpong',
      'Twum', 'Yeboah', 'Akpabio', 'Torgbor', 'Laryea', 'Nartey', 'Doku', 'Gyan',
      'Abban', 'Acquah', 'Aidoo', 'Blankson', 'Cudjoe', 'Hammond', 'Mensa', 'Sackey'
    ])[(coalesce(slot.hh_num, generated.pos) - 4 + 32) % 32 + 1] as last_name,
    case
      when (
        (generated.pos between 1 and 77 and generated.pos % 2 = 1)
        or (generated.pos between 78 and 154 and generated.pos % 2 = 0)
        or (generated.pos > 154 and generated.pos % 2 = 0)
      ) then (array['Kwame', 'Kofi', 'Yaw', 'Kojo', 'Kwabena', 'Kwaku', 'Kwasi', 'Kobina', 'Ekow', 'Fiifi', 'Kwadwo', 'Nii', 'Tetteh', 'Edem', 'Selorm', 'Samuel'])[((generated.pos * 3) % 16) + 1]
      else (array['Ama', 'Abena', 'Akua', 'Adwoa', 'Afua', 'Efua', 'Aba', 'Araba', 'Akosua', 'Yaa', 'Esi', 'Maame', 'Naa', 'Mawusi', 'Dzifa', 'Grace'])[((generated.pos * 3) % 16) + 1]
    end as first_name,
    case
      when generated.pos between 1 and 77 then date '1962-01-15' + ((generated.pos * 137) % 11000)
      when generated.pos between 78 and 154 then date '1965-02-20' + ((generated.pos * 149) % 11200)
      when generated.pos between 155 and 186 then date '2012-01-10' + (((generated.pos - 155) * 131) % 4200)
      when generated.pos between 187 and 194 then date '2011-01-15' + ((generated.pos - 187) * 35)
      when generated.pos between 195 and 234 then date '1955-03-01' + (((generated.pos - 195) * 437) % 17800)
      else date '1978-05-05' + (((generated.pos - 235) * 401) % 9100)
    end as date_of_birth,
    case
      when slot.is_minor then null
      when generated.pos between 1 and 154 then 'married'
      else (array['single', 'widowed', 'married'])[generated.pos % 3 + 1]
    end as marital_status,
    case
      when slot.is_minor then 'active'
      when slot.is_visitor then 'visitor'
      when generated.pos in (255, 256) then 'inactive'
      when generated.pos in (13, 29, 43, 59, 73, 89, 103, 119, 133, 149, 203, 219) then 'transferred'
      when generated.pos in (17, 37, 57, 77, 97, 117, 137, 197, 217) then 'deceased'
      when generated.pos % 10 = 0 then 'inactive'
      else 'active'
    end::public.member_status as status
) as meta;

-- LBC-37 department links: 32 minors in Children's Ministry, 8 older teens in Youth only, and adults spread
-- across Choir, Youth, MENS (male adults only), WMU (female adults only), Ushering, Media & Tech, and Evangelism.
insert into public.member_departments (member_id, department_id)
select
  ('40000000-0000-4000-8000-' || lpad((200 + generated.pos)::text, 12, '0'))::uuid,
  '20000000-0000-4000-8000-000000000003'::uuid
from generate_series(155, 186) as generated (pos);

insert into public.member_departments (member_id, department_id)
select
  ('40000000-0000-4000-8000-' || lpad((200 + generated.pos)::text, 12, '0'))::uuid,
  '20000000-0000-4000-8000-000000000002'::uuid
from generate_series(187, 194) as generated (pos);

insert into public.member_departments (member_id, department_id)
select members.id, departments.id
from public.members
join public.departments
  on (
    (departments.name = 'Choir' and ((right(members.id::text, 4)::integer - 200) % 7 = 0))
    or (departments.name = 'Youth' and members.date_of_birth >= date '1985-01-01' and ((right(members.id::text, 4)::integer - 200) % 6 = 1))
    or (departments.name = 'MENS' and members.gender = 'male' and ((right(members.id::text, 4)::integer - 200) % 3 = 0))
    or (departments.name = 'WMU' and members.gender = 'female' and ((right(members.id::text, 4)::integer - 200) % 3 = 1))
    or (departments.name = 'Ushering' and ((right(members.id::text, 4)::integer - 200) % 11 = 2))
    or (departments.name = 'Media & Tech' and ((right(members.id::text, 4)::integer - 200) % 13 = 4))
    or (departments.name = 'Evangelism & Welfare' and ((right(members.id::text, 4)::integer - 200) % 9 = 5))
  )
where members.id::text like '40000000-0000-4000-8000-000000000%'
  and right(members.id::text, 4)::integer between 201 and 456
  and (right(members.id::text, 4)::integer - 200) not between 155 and 194
  and (right(members.id::text, 4)::integer - 200) not between 235 and 254;

-- Visitor follow-ups: keep anchor row and add 14 more across pending/overdue, upcoming contacted, and done.
insert into public.visitor_followups (id, member_id, assigned_to, status, notes, due_on)
values
  ('50000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000004', 'pending', 'Demo follow-up: call after the first visit.', '2026-10-11');

insert into public.visitor_followups (id, member_id, assigned_to, status, notes, due_on)
select
  ('50000000-0000-4000-8000-' || lpad((1 + generated.n)::text, 12, '0'))::uuid,
  ('40000000-0000-4000-8000-' || lpad((434 + generated.n)::text, 12, '0'))::uuid,
  (array['10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000004'])[(generated.n - 1) % 3 + 1]::uuid,
  case
    when generated.n <= 3 then 'pending'
    when generated.n <= 9 then 'contacted'
    else 'done'
  end,
  case
    when generated.n <= 5 then 'Demo follow-up: overdue call to welcome visitor.'
    when generated.n <= 9 then 'Demo follow-up: spoke briefly, invite to next Bible study.'
    else 'Demo follow-up: welcomed and connected to an area leader.'
  end,
  case
    when generated.n <= 5 then date '2026-09-20' + (generated.n * 5)
    when generated.n <= 9 then date '2099-01-15'
    else date '2026-08-01' + ((generated.n - 10) * 8)
  end
from generate_series(1, 14) as generated (n);

-- Fake medical notes for four Children's Ministry minors (LBC-63, placeholder values only).
insert into public.member_medical_notes (id, member_id, allergies, medical_notes)
values
  ('62000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000355', 'Peanuts (demo)', 'Carries spacer inhaler (demo).'),
  ('62000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000356', 'None known (demo)', 'Sensitive to loud music during worship (demo).'),
  ('62000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000357', 'Lactose (demo)', 'Offer water instead of milk snacks (demo).'),
  ('62000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000358', 'Dust (demo)', 'Keep seated near window ventilation (demo).');

-- Fake pastoral notes authored by Demo Pastor for four adults (LBC-63, placeholder values only).
insert into public.member_pastoral_notes (id, member_id, author_id, body)
values
  ('63000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000201', '10000000-0000-4000-8000-000000000002', 'Demo note: home visit completed, family is doing well.'),
  ('63000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000202', '10000000-0000-4000-8000-000000000002', 'Demo note: requested prayer before upcoming job interview.'),
  ('63000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000203', '10000000-0000-4000-8000-000000000002', 'Demo note: thanked church for hospital visit support.'),
  ('63000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000204', '10000000-0000-4000-8000-000000000002', 'Demo note: interested in joining the mentorship group.');

-- Programs (LBC-31, LBC-37): two anchor programs plus two more.
insert into public.programs (id, name, description, department_id, lead_staff_id, starts_on, ends_on)
values
  ('b2000000-0000-4000-8000-000000000001', 'Children''s Holiday Programme', 'A demo week of games and Bible stories for children.', '20000000-0000-4000-8000-000000000003', null, '2026-12-19', '2026-12-23'),
  ('b2000000-0000-4000-8000-000000000002', 'Choir Anniversary Concert', 'A demo evening of songs by the choir.', '20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006', '2026-11-14', '2026-11-14'),
  ('b2000000-0000-4000-8000-000000000003', 'Youth Leadership Retreat', 'A demo weekend focused on discipleship and service for young adults.', '20000000-0000-4000-8000-000000000002', null, '2026-08-14', '2026-08-16'),
  ('b2000000-0000-4000-8000-000000000004', 'Annual Revival Week', 'A demo week of evening teaching, prayer and community outreach.', '20000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000002', '2026-05-18', '2026-05-22');

-- Services: keep the five anchor services verbatim so existing test IDs stay intact.
insert into public.services (id, name, type, starts_at, program_id)
values
  ('b1000000-0000-4000-8000-000000000001', 'Sunday First Service', 'sunday', '2026-10-04 08:00:00+00', null),
  ('b1000000-0000-4000-8000-000000000002', 'Sunday Second Service', 'sunday', '2026-10-04 10:30:00+00', null),
  ('b1000000-0000-4000-8000-000000000003', 'Sunday First Service', 'sunday', '2026-10-11 08:00:00+00', null),
  ('b1000000-0000-4000-8000-000000000004', 'Harvest Thanksgiving Service', 'special', '2026-10-25 09:00:00+00', null),
  ('b1000000-0000-4000-8000-000000000005', 'Children''s Holiday Programme Opening', 'program', '2026-12-19 09:00:00+00', 'b2000000-0000-4000-8000-000000000001');

-- LBC-37: full year of 52 Sundays in 2026 (First Service 08:00, Second Service 10:30).
-- Anchor Sundays on 2026-10-04 and 2026-10-11 keep their original UUIDs via on conflict do nothing.
insert into public.services (id, name, type, starts_at, program_id)
select
  ('b1010000-0000-4000-8000-' || lpad((week.idx + 1)::text, 12, '0'))::uuid,
  'Sunday First Service',
  'sunday',
  ((date '2026-01-04' + week.idx * 7) + time '08:00') at time zone 'UTC',
  null
from generate_series(0, 51) as week (idx)
on conflict on constraint services_name_starts_at_key do nothing;

insert into public.services (id, name, type, starts_at, program_id)
select
  ('b1020000-0000-4000-8000-' || lpad((week.idx + 1)::text, 12, '0'))::uuid,
  'Sunday Second Service',
  'sunday',
  ((date '2026-01-04' + week.idx * 7) + time '10:30') at time zone 'UTC',
  null
from generate_series(0, 51) as week (idx)
on conflict on constraint services_name_starts_at_key do nothing;

-- Monthly midweek Bible study (first Wednesday of each month in 2026) and three seasonal special services.
insert into public.services (id, name, type, starts_at, program_id)
select
  ('b1030000-0000-4000-8000-' || lpad(month_num.idx::text, 12, '0'))::uuid,
  'Wednesday Bible Study',
  'midweek',
  ((make_date(2026, month_num.idx, 1) + ((3 - extract(isodow from make_date(2026, month_num.idx, 1))::integer + 7) % 7)) + time '18:00') at time zone 'UTC',
  null
from generate_series(1, 12) as month_num (idx)
on conflict on constraint services_name_starts_at_key do nothing;

insert into public.services (id, name, type, starts_at, program_id)
values
  ('b1040000-0000-4000-8000-000000000001', 'Good Friday Service', 'special', '2026-04-03 18:00:00+00', null),
  ('b1040000-0000-4000-8000-000000000002', 'Easter Sunday Joint Service', 'special', '2026-04-05 09:00:00+00', null),
  ('b1040000-0000-4000-8000-000000000003', 'Watchnight Service', 'special', '2026-12-31 22:00:00+00', null);

-- Anchor headcount for 2026-10-04 Sunday First Service kept verbatim.
insert into public.attendance_counts (id, service_id, men, women, children, visitors, recorded_by)
values
  ('b3000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', 42, 58, 31, 4, '10000000-0000-4000-8000-000000000005');

-- LBC-37 attendance counts across 2026 with gradual growth, rainy-season dip (June/July) and peaks at Easter,
-- Mother's Day, Father's Day, Harvest and Christmas. Leave b1000000-...-0003 and b1000000-...-0004 uncounted for
-- QA tests, and leave late-December future services uncounted.
insert into public.attendance_counts (id, service_id, men, women, children, visitors, recorded_by)
select
  ('b3010000-0000-4000-8000-' || lpad(row_number() over (order by services.starts_at, services.name)::text, 12, '0'))::uuid,
  services.id,
  greatest(12, round(trend.base_men * trend.multiplier)::integer + ((trend.week_num * 3) % 5)),
  greatest(18, round(trend.base_women * trend.multiplier)::integer + ((trend.week_num * 5) % 7)),
  greatest(8, round(trend.base_children * trend.multiplier)::integer + ((trend.week_num * 2) % 4)),
  greatest(1, round(trend.base_visitors * trend.multiplier)::integer + (trend.week_num % 3)),
  case when trend.week_num % 6 = 0 then '10000000-0000-4000-8000-000000000004'::uuid else '10000000-0000-4000-8000-000000000005'::uuid end
from public.services
cross join lateral (
  select
    (services.starts_at at time zone 'UTC')::date as service_date,
    extract(week from services.starts_at at time zone 'UTC')::integer as week_num
) as cal
cross join lateral (
  select
    cal.week_num,
    case
      when services.type = 'midweek' then 18
      when services.name = 'Easter Sunday Joint Service' then 72
      when services.name = 'Good Friday Service' then 44
      when services.name = 'Sunday Second Service' then 46 + (cal.week_num / 4)
      else 36 + (cal.week_num / 5)
    end as base_men,
    case
      when services.type = 'midweek' then 26
      when services.name = 'Easter Sunday Joint Service' then 98
      when services.name = 'Good Friday Service' then 58
      when services.name = 'Sunday Second Service' then 64 + (cal.week_num / 3)
      else 52 + (cal.week_num / 4)
    end as base_women,
    case
      when services.type = 'midweek' then 6
      when services.name = 'Easter Sunday Joint Service' then 48
      when services.name = 'Good Friday Service' then 18
      when services.name = 'Sunday Second Service' then 34 + (cal.week_num / 6)
      else 26 + (cal.week_num / 7)
    end as base_children,
    case
      when services.type = 'midweek' then 2
      when services.name = 'Easter Sunday Joint Service' then 18
      when services.name = 'Good Friday Service' then 6
      when services.name = 'Sunday Second Service' then 6
      else 4
    end as base_visitors,
    case
      when cal.service_date in (date '2026-04-05', date '2026-10-25', date '2026-12-20') then 1.28
      when cal.service_date in (date '2026-05-10', date '2026-06-21') then 1.15
      when cal.week_num between 22 and 29 then 0.88
      when cal.week_num <= 4 then 0.92
      else 1.00
    end as multiplier
) as trend
where services.type in ('sunday', 'midweek', 'special')
  and services.starts_at < timestamptz '2026-12-21 00:00:00+00'
  and services.id not in (
    'b1000000-0000-4000-8000-000000000001',
    'b1000000-0000-4000-8000-000000000003',
    'b1000000-0000-4000-8000-000000000004'
  );

-- Anchor check-in kept verbatim, plus 15 check-ins on the 2026-09-27 Sunday First Service.
insert into public.attendance_checkins (id, service_id, member_id, checked_in_by)
values
  ('b4000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000005');

insert into public.attendance_checkins (id, service_id, member_id, checked_in_by)
select
  ('b4010000-0000-4000-8000-' || lpad(generated.n::text, 12, '0'))::uuid,
  'b1010000-0000-4000-8000-000000000039'::uuid,
  ('40000000-0000-4000-8000-' || lpad((200 + generated.n)::text, 12, '0'))::uuid,
  '10000000-0000-4000-8000-000000000005'::uuid
from generate_series(1, 15) as generated (n);

-- Anchor participants in the children's program kept verbatim, plus 12 participants across the other programs.
insert into public.program_participants (id, program_id, member_id)
values
  ('b5000000-0000-4000-8000-000000000001', 'b2000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000003'),
  ('b5000000-0000-4000-8000-000000000002', 'b2000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002');

insert into public.program_participants (id, program_id, member_id)
select
  ('b5010000-0000-4000-8000-' || lpad(generated.n::text, 12, '0'))::uuid,
  (array[
    'b2000000-0000-4000-8000-000000000002',
    'b2000000-0000-4000-8000-000000000003',
    'b2000000-0000-4000-8000-000000000004'
  ])[(generated.n - 1) % 3 + 1]::uuid,
  ('40000000-0000-4000-8000-' || lpad((200 + generated.n * 2)::text, 12, '0'))::uuid
from generate_series(1, 12) as generated (n);

-- Content fixture (LBC-33, LBC-37): dates stay far from now (2025 expired, 2099 scheduled).
-- Only c1000000-...-0005 is status = 'published' with a past expires_at so the expiry job test stays isolated.
-- image_path is null everywhere so no external photos or broken storage paths are seeded.
insert into public.content_items (id, kind, slug, title, body, image_path, status, publish_at, expires_at, author_id, approved_by)
values
  ('c1000000-0000-4000-8000-000000000001', 'announcement', null, 'Harvest Thanksgiving Service', 'Join us for a demo service of thanksgiving. All are welcome.', null, 'published', '2026-09-01 00:00:00+00', '2099-01-01 00:00:00+00', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c1000000-0000-4000-8000-000000000002', 'announcement', null, 'Draft: Youth Camp Registration', 'This demo draft is not ready yet.', null, 'draft', null, null, '10000000-0000-4000-8000-000000000007', null),
  ('c1000000-0000-4000-8000-000000000003', 'announcement', null, 'Waiting for review: Choir Rehearsal Change', 'This demo item is waiting for the pastor.', null, 'in_review', null, null, '10000000-0000-4000-8000-000000000007', null),
  ('c1000000-0000-4000-8000-000000000004', 'announcement', null, 'Scheduled: New Year Service', 'This demo announcement goes live in the future.', null, 'published', '2099-01-01 00:00:00+00', null, '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c1000000-0000-4000-8000-000000000005', 'announcement', null, 'Expired: Easter Rehearsal', 'This demo announcement ended long ago.', null, 'published', '2025-01-01 00:00:00+00', '2025-02-01 00:00:00+00', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c1000000-0000-4000-8000-000000000006', 'quote', null, 'Psalm 23:1', 'The Lord is my shepherd; I shall not want.', null, 'published', '2026-09-28 00:00:00+00', null, '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c1000000-0000-4000-8000-000000000007', 'page', 'history', 'Our History', E'## Founded in Fellowship\n\nLiving Spring Baptist Church (Demo) began as a small neighbourhood Bible study group committed to prayer, scripture and caring for families.\n\n## Growing Together\n\nOver the years the congregation grew into five fellowship areas and active ministries including the Choir, Youth, Children''s Ministry, MENS, WMU, Ushering, Media & Tech, and Evangelism & Welfare.\n\n## Looking Ahead\n\nThis demo history page uses placeholder text to show how church stories appear on the public website once approved and published.', null, 'published', '2026-01-01 00:00:00+00', null, '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c1000000-0000-4000-8000-000000000011', 'announcement', null, 'Midweek Bible Study Resumes', 'Our Wednesday evening study continues in the Book of Romans. Bring a friend and your Bible.', null, 'published', '2026-09-07 00:00:00+00', '2099-01-01 00:00:00+00', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c1000000-0000-4000-8000-000000000012', 'announcement', null, 'Community Blood Donation Drive', 'The Evangelism & Welfare team is hosting a demo health outreach day in the church hall next month.', null, 'published', '2026-09-14 00:00:00+00', '2099-01-01 00:00:00+00', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c1000000-0000-4000-8000-000000000013', 'announcement', null, 'Choir Anniversary Concert', 'Join the Choir for an evening of praise and thanksgiving songs. Entry is free for all visitors.', null, 'published', '2026-10-01 00:00:00+00', null, '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c1000000-0000-4000-8000-000000000014', 'announcement', null, 'Children''s Holiday Programme', 'Registration is open at the church desk for five mornings of stories, crafts and songs for children.', null, 'published', '2026-10-12 00:00:00+00', '2099-01-01 00:00:00+00', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c1000000-0000-4000-8000-000000000015', 'announcement', null, 'Draft: Annual General Meeting', 'Placeholder draft notice awaiting agenda confirmation.', null, 'draft', null, null, '10000000-0000-4000-8000-000000000007', null),
  ('c1000000-0000-4000-8000-000000000016', 'announcement', null, 'Approved: Media Volunteers Training', 'Approved by the pastor and ready for the content editor to publish.', null, 'in_review', null, null, '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c1000000-0000-4000-8000-000000000017', 'announcement', null, 'Archived: 2025 Christmas Carol Night', 'Past seasonal event kept in the archive for reference.', null, 'archived', '2025-11-15 00:00:00+00', '2025-12-26 00:00:00+00', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c1000000-0000-4000-8000-000000000018', 'quote', null, 'Proverbs 3:5', 'Trust in the Lord with all your heart and lean not on your own understanding.', null, 'published', '2026-09-14 00:00:00+00', null, '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c1000000-0000-4000-8000-000000000019', 'quote', null, 'Isaiah 40:31', 'Those who hope in the Lord will renew their strength.', null, 'published', '2026-09-21 00:00:00+00', null, '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c1000000-0000-4000-8000-000000000020', 'quote', null, 'Micah 6:8', 'Act justly, love mercy and walk humbly with your God.', null, 'draft', null, null, '10000000-0000-4000-8000-000000000007', null),
  ('c1000000-0000-4000-8000-000000000021', 'activity', null, 'Sunday Worship Services', 'Sundays at 08:00 (First Service) and 10:30 (Second Service) in the main sanctuary.', null, 'published', '2026-01-05 00:00:00+00', null, '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c1000000-0000-4000-8000-000000000022', 'activity', null, 'Wednesday Bible Study', 'Wednesdays at 18:00 for teaching and small-group discussion.', null, 'published', '2026-01-05 00:00:00+00', null, '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c1000000-0000-4000-8000-000000000023', 'activity', null, 'Friday Prayer Meeting', 'Fridays at 19:00 for corporate prayer and intercession.', null, 'published', '2026-01-05 00:00:00+00', null, '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c1000000-0000-4000-8000-000000000024', 'activity', null, 'Saturday Choir Rehearsal', 'Saturdays at 15:00 in the choir room. New voices welcome.', null, 'published', '2026-01-05 00:00:00+00', null, '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002');

-- Sermons: two anchor rows plus ten more across three series, using placeholder YouTube links and safe paths.
insert into public.sermons (id, title, preacher, preached_on, series, scripture, notes, video_url, audio_path, status, publish_at, author_id, approved_by)
values
  ('c2000000-0000-4000-8000-000000000001', 'Walking in Faith', 'Demo Pastor', '2026-09-27', 'Faith Series', 'Hebrews 11:1', 'Demo notes: faith is confidence in what we hope for.', 'https://www.youtube.com/watch?v=demo0000000', 'sermons/walking-in-faith.mp3', 'published', '2026-09-28 00:00:00+00', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c2000000-0000-4000-8000-000000000002', 'Draft: Grace Upon Grace', 'Demo Pastor', '2026-10-04', 'Grace Series', 'John 1:16', null, null, null, 'draft', null, '10000000-0000-4000-8000-000000000007', null),
  ('c2000000-0000-4000-8000-000000000011', 'Standing Firm in Trials', 'Demo Pastor', '2026-09-20', 'Faith Series', 'James 1:2-4', 'Demo notes: perseverance builds mature faith during difficult seasons.', 'https://www.youtube.com/watch?v=demo0000001', 'sermons/standing-firm.mp3', 'published', '2026-09-21 00:00:00+00', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c2000000-0000-4000-8000-000000000012', 'Prayer That Moves Mountains', 'Demo Pastor', '2026-09-13', 'Faith Series', 'Mark 11:22-24', 'Demo notes: praying with honesty, forgiveness and trust.', 'https://www.youtube.com/watch?v=demo0000002', 'sermons/prayer-faith.mp3', 'published', '2026-09-14 00:00:00+00', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c2000000-0000-4000-8000-000000000013', 'No Condemnation', 'Demo Pastor', '2026-09-06', 'Book of Romans', 'Romans 8:1-4', 'Demo notes: freedom and assurance found in Christ.', 'https://www.youtube.com/watch?v=demo0000003', 'sermons/romans-8-1.mp3', 'published', '2026-09-07 00:00:00+00', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c2000000-0000-4000-8000-000000000014', 'More Than Conquerors', 'Guest Speaker (Demo)', '2026-08-30', 'Book of Romans', 'Romans 8:31-39', 'Demo notes: nothing can separate believers from the love of God.', 'https://www.youtube.com/watch?v=demo0000004', null, 'published', '2026-08-31 00:00:00+00', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c2000000-0000-4000-8000-000000000015', 'Living Sacrifices', 'Demo Pastor', '2026-08-23', 'Book of Romans', 'Romans 12:1-2', 'Demo notes: renewed minds lead to joyful everyday worship.', 'https://www.youtube.com/watch?v=demo0000005', 'sermons/living-sacrifices.mp3', 'published', '2026-08-24 00:00:00+00', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c2000000-0000-4000-8000-000000000016', 'Welcoming the Stranger', 'Demo Pastor', '2026-08-16', 'Living as a Family', 'Hebrews 13:1-3', 'Demo notes: hospitality is how a church reflects the heart of God.', 'https://www.youtube.com/watch?v=demo0000006', null, 'published', '2026-08-17 00:00:00+00', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c2000000-0000-4000-8000-000000000017', 'Carrying One Another''s Burdens', 'Guest Speaker (Demo)', '2026-08-09', 'Living as a Family', 'Galatians 6:1-5', 'Demo notes: gentle restoration and shared care inside the congregation.', 'https://www.youtube.com/watch?v=demo0000007', 'sermons/carrying-burdens.mp3', 'published', '2026-08-10 00:00:00+00', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c2000000-0000-4000-8000-000000000018', 'Speaking the Truth in Love', 'Demo Pastor', '2026-08-02', 'Living as a Family', 'Ephesians 4:15-16', 'Demo notes: unity and maturity grow together through honest kindness.', 'https://www.youtube.com/watch?v=demo0000008', 'sermons/truth-in-love.mp3', 'published', '2026-08-03 00:00:00+00', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002'),
  ('c2000000-0000-4000-8000-000000000019', 'In Review: A Generous Heart', 'Demo Pastor', '2026-10-11', 'Living as a Family', '2 Corinthians 9:6-8', 'Demo notes waiting for pastor review before publishing.', null, null, 'in_review', null, '10000000-0000-4000-8000-000000000007', null),
  ('c2000000-0000-4000-8000-000000000020', 'Scheduled: Hope for the New Year', 'Demo Pastor', '2026-12-27', 'Faith Series', 'Lamentations 3:22-24', 'Demo notes scheduled for future release.', 'https://www.youtube.com/watch?v=demo0000009', null, 'published', '2099-01-01 00:00:00+00', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002');

-- Church profile (LBC-23, LBC-34): the migration creates the single row; the demo sets fixed values. No logo is uploaded.
update public.settings
set church_name = 'Living Spring Baptist Church (Demo)',
  currency = 'GHS',
  time_zone = 'Africa/Accra',
  finance_mode = 'summary',
  logo_path = null,
  location = 'Main Sanctuary, Independence Avenue, Accra (Demo)';

-- Service times fixture (LBC-45): fake weekly pattern for recurring service generation.
insert into public.service_times (id, name, day_of_week, starts_at_time, type, is_active)
values
  ('b6000000-0000-4000-8000-000000000001', 'Sunday First Service', 7, '08:00', 'sunday', true),
  ('b6000000-0000-4000-8000-000000000002', 'Sunday Second Service', 7, '10:30', 'sunday', true),
  ('b6000000-0000-4000-8000-000000000003', 'Wednesday Bible Study', 3, '18:00', 'midweek', true);
