# Church Management System: System Design

Sep 24, 2026 · @Kofi

## Purpose & conventions

This document turns the [PRD](https://claude.ai/code/artifact/222bd20d-dd30-4be4-a961-d4fe1278bcb8) and [System Architecture](https://claude.ai/code/artifact/870b2612-605e-4158-9368-61c6c1dcfe9d) into buildable detail: tables, permission rules, the audit trigger and the GraphQL API. It covers the demo build (ADR-016); the finance section is deliberately flexible until the treasurer interview confirms how money is handled today.

**Conventions (apply to every table)**

| Rule | Convention | Why |
| --- | --- | --- |
| Primary keys | `id uuid default gen_random_uuid()` | Safe to expose in URLs; no guessable sequence |
| Timestamps | `created_at`, `updated_at` as `timestamptz`, set by trigger | One time zone truth; church time zone applied only on display |
| Actor | `created_by uuid references staff(id)` | Who did it, without digging in the audit log |
| Deleting | `archived_at timestamptz` instead of DELETE (MEM-05) | History and links survive |
| Money | `amount_minor bigint` in pesewas/cents + `currency char(3)` | Never floating-point rounding errors |
| Status fields | Postgres `enum` types | Invalid states rejected by the database |
| Naming | `snake_case`, plural table names, singular enum names | Matches pg\_graphql's generated names cleanly |
| Schemas | `public` (app data), `audit` (log), `private` (helpers, never exposed) | Keeps internals out of the GraphQL schema |
| RLS | Enabled on every table at creation | No table is ever accidentally public |

## Data model overview

The model centres on two things: **people** (members and visitors, grouped into households and departments) and **events** (services and programs). Money, attendance and messages all attach to one or both. Staff are separate from members: a staff account can link to a member record, but logging in is never required to be a member.

```mermaid
erDiagram
  STAFF }o--o| MEMBERS : "is also"
  STAFF ||--o{ STAFF_ROLES : has
  HOUSEHOLDS ||--o{ MEMBERS : contains
  MEMBERS }o--o{ DEPARTMENTS : "belongs to"
  SERVICES ||--o{ ATTENDANCE : records
  MEMBERS ||--o{ ATTENDANCE : "checked in"
  PROGRAMS }o--|| DEPARTMENTS : "run by"
  SERVICES ||--o{ LEDGER_ENTRIES : "collected at"
  MEMBERS ||--o{ LEDGER_ENTRIES : gives
  LEDGER_ENTRIES }o--o| DEPOSITS : "banked in"
  PLEDGES ||--o{ LEDGER_ENTRIES : "paid by"
  CONTENT_ITEMS }o--|| STAFF : "written by"
  MESSAGE_OUTBOX }o--|| STAFF : "sent by"
```

| Area | Tables | PRD |
| --- | --- | --- |
| Identity & access | `staff`, `staff_roles`, `departments` | SET-02, roles matrix |
| Congregation | `households`, `areas`, `members`, `member_departments`, `visitor_followups`, `services`, `attendance_counts`, `attendance_checkins`, `programs`, `program_participants` | MEM, ATT, PRG |
| Finance | `accounts`, `ledger_entries`, `cash_counts`, `deposits`, `pledges`, `expenses`, `business_units`, `statement_lines`, `financial_periods` | FIN |
| Content | `content_items`, `sermons` | CNT |
| Messaging | `message_templates`, `message_outbox` | MSG |
| System | `settings`, `features`, `lookup_values`, `audit.log` | SET, AUD |

## Identity & access

Supabase Auth owns passwords and two-factor secrets in its own `auth.users` table. We never store credentials; our `staff` table only holds profile and status, keyed to the auth user.

```sql
create type app_role as enum (
  'super_admin', 'pastor', 'treasurer', 'secretary',
  'usher', 'department_head', 'content_editor',
  'area_leader'                       -- added in LBC-27 (MEM-06)
);

create table departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,          -- Choir, Youth, Children...
  is_childrens_ministry boolean not null default false,
  archived_at timestamptz
);

create table staff (
  id uuid primary key references auth.users(id),
  full_name text not null,
  phone text,
  member_id uuid references members(id),   -- optional link
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table staff_roles (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references staff(id),
  role app_role not null,
  department_id uuid references departments(id), -- only for department_head
  granted_by uuid references staff(id),
  granted_at timestamptz not null default now(),
  unique nulls not distinct (staff_id, role, department_id)
);
```

**Rules**

- A person can hold several roles (e.g. secretary and content editor).
- `department_head` rows must name a department; other roles must not (check constraint).
- Deactivating staff sets `is_active = false` and revokes sessions; the row stays for audit history.
- Only `super_admin` can write `staff_roles`, and cannot remove the last super admin (enforced in the `grant_role` / `revoke_role` functions).
- Inviting (LBC-19) runs through the `invite-staff` edge function, because creating an auth user needs the service role key. It calls `check_staff_invite` as the signed-in super admin (no email is sent for a refused invite), sends Supabase Auth's built-in invite email, then calls `add_invited_staff` as the same super admin, so the rules and the audit actor come from the database. If the profile cannot be created the new auth user is deleted again. The invite email (`supabase/templates/invite.html`) links to `/auth/accept-invite?token_hash=...&type=invite`; the dashboard server exchanges the hash for a session (`AuthPort.verifyInviteToken`), the invitee sets a password (`AuthPort.setPassword`, Supabase password policy) and then goes through the normal sign in and two-factor flow.
- Deactivation (`deactivate_staff`, or any update that sets `is_active = false`) deletes the account's `auth.sessions` and with them its refresh tokens in the same transaction (trigger `staff_end_sessions_on_deactivation`). The access token it still holds reads nothing, because inactive staff hold no roles. Reactivation is a super admin update of `is_active` back to true.
- `Staff.email` and `Staff.lastSignInAt` are computed fields read from `auth.users`, visible to a super admin only (null for everyone else). A null `lastSignInAt` means the invite has not been accepted yet.

## Congregation

Members and visitors share one `members` table with a status, so converting a visitor (MEM-02) is a status change, not a copy. Attendance supports both headcount and per-person check-in (ATT-02) until the church confirms which it uses.

```sql
create type member_status as enum
  ('visitor', 'active', 'inactive', 'transferred', 'deceased');

create table households (
  id uuid primary key default gen_random_uuid(),
  name text not null,               -- "The Mensah Family"
  address text,
  archived_at timestamptz
);

create table areas (               -- MEM-06 (LBC-27): the area membership registration sheet
  id uuid primary key default gen_random_uuid(),
  name text not null unique,        -- "North Area"
  location text not null,
  leader_staff_id uuid references staff(id),  -- Deacon or Deaconess in charge (an area leader)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create table members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid references households(id),
  area_id uuid references areas(id),           -- at most one area (MEM-06)
  membership_number text,           -- assigned by the church, typed by the secretary; unique ignoring case when present (MEM-06)
  first_name text not null,
  last_name text not null,
  phone text, email text,
  date_of_birth date,               -- drives is_minor
  adult_confirmed boolean not null default false,  -- an office user confirmed an adult with no date of birth (LBC-42)
  gender text, marital_status text,
  status member_status not null default 'visitor',
  first_visit_on date, joined_on date,
  how_heard text,                   -- how a visitor heard about the church, at most 200 characters (MEM-02, LBC-29)
  sms_opt_out boolean not null default false,   -- MSG-04
  consent_recorded_at timestamptz,              -- data protection
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  archive_reason text,                           -- required when archiving, cleared on restore (LBC-28)
  -- Extended profile (LBC-63), all optional, saved by updateMemberProfileDetails and setMemberPhoto:
  preferred_name text, photo_path text,          -- photo in the private member-photos bucket, under <member id>/
  second_phone text,                             -- +233 and 9 digits, like phone
  preferred_contact_method contact_method,       -- phone, sms, email, whatsapp
  occupation text, employer text, nationality text, primary_language text,
  emergency_contact_name text, emergency_contact_relationship text, emergency_contact_phone text,
  married_on date, saved_on date, baptised_on date, baptism_place text,
  how_joined member_how_joined,                  -- transfer, baptism, profession_of_faith, other
  leadership_titles text[]                       -- at most 10, each at most 200 characters
);

create table member_medical_notes (  -- LBC-63, one row per member; super admin and children's ministry heads only
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null unique references members(id),
  allergies text, medical_notes text            -- at most 4000 characters each
);

create table member_pastoral_notes ( -- LBC-63, append-only; pastor only
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references members(id),
  author_id uuid not null default auth.uid() references staff(id),
  body text not null,                           -- at most 4000 characters
  created_at timestamptz not null default now()
);
-- is_minor computed in a view/function from date_of_birth,
-- used by RLS to protect children's records

create table member_departments (
  member_id uuid references members(id),
  department_id uuid references departments(id),
  primary key (member_id, department_id)
);

create table visitor_followups (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references members(id),
  assigned_to uuid references staff(id),
  status text not null default 'pending',  -- pending, contacted, done
  notes text, due_on date
);  -- assigned_to: active super admin, pastor or secretary only (LBC-29)

create type service_type as enum ('sunday', 'midweek', 'special', 'program');

create table services (
  id uuid primary key default gen_random_uuid(),
  name text not null,               -- "Sunday First Service"
  type service_type not null,
  starts_at timestamptz not null,
  program_id uuid references programs(id)
);

create table attendance_counts (    -- headcount mode
  service_id uuid primary key references services(id),
  men int not null default 0, women int not null default 0,
  children int not null default 0, visitors int not null default 0,
  recorded_by uuid not null references staff(id)
);

create table attendance_checkins (  -- per-person mode
  service_id uuid references services(id),
  member_id uuid references members(id),
  checked_in_by uuid not null references staff(id),
  checked_in_at timestamptz not null default now(),
  primary key (service_id, member_id)
);

create table programs (
  id uuid primary key default gen_random_uuid(),
  name text not null, description text,
  department_id uuid references departments(id),
  lead_staff_id uuid references staff(id),
  starts_on date, ends_on date,
  archived_at timestamptz
);

create table program_participants (
  program_id uuid references programs(id),
  member_id uuid references members(id),
  primary key (program_id, member_id)
);
```

For the demo, `members` is filled with fake Ghanaian-style names and phone numbers from a seed script; see the last section.

## Finance

The system records and checks money; it never moves it. Every money event is one row in an append-only **ledger**, tagged with *where the money is* (cash box, MoMo wallet, bank account) and *what it is* (offering, tithe, expense...). This single design supports both ways the finance team might work, chosen by a setting after the treasurer interview:

| Mode | What staff enter | What the system does |
| --- | --- | --- |
| **Summary** (light) | Final totals per service and channel, as calculated today | Stores, totals by month, reports, reconciles |
| **Itemised** (full) | Each tithe, MoMo transfer or bank payment | Calculates totals itself, per-member statements (FIN-08) |

Both modes write to the same tables, so switching later needs no migration.

### How money flows through the records

```mermaid
flowchart LR
  Bowl[Offering bowl] --> Count[Cash count<br/>2 counters confirm]
  Count --> CashBox[Cash box account]
  CashBox -->|deposit| Bank[Bank account]
  MoMo[MoMo transfers] --> Wallet[MoMo wallet account]
  Transfer[Bank transfers] --> Bank
  Wallet --> Recon[Reconciliation<br/>vs statements]
  Bank --> Recon
```

### Tables

```sql
create type account_type as enum ('cash', 'momo', 'bank');
create table accounts (              -- where money sits
  id uuid primary key default gen_random_uuid(),
  name text not null,                -- "Cash box", "Church MoMo", "Main bank"
  type account_type not null,
  reference text,                    -- masked wallet/account number
  currency char(3) not null default 'GHS',
  archived_at timestamptz
);

create type entry_category as enum (
  'offering', 'tithe', 'pledge_payment', 'donation',
  'business_revenue', 'expense', 'transfer_in', 'transfer_out', 'reversal'
);

create table financial_periods (     -- FIN-07 monthly close
  id uuid primary key default gen_random_uuid(),
  month date not null unique,        -- first day of month
  status text not null default 'open',  -- open, closed, approved
  closed_by uuid references staff(id), approved_by uuid references staff(id)
);

create table ledger_entries (
  id uuid primary key default gen_random_uuid(),
  period_id uuid not null references financial_periods(id),
  account_id uuid not null references accounts(id),
  category entry_category not null,
  direction smallint not null check (direction in (1, -1)),  -- in / out
  amount_minor bigint not null check (amount_minor > 0),
  currency char(3) not null default 'GHS',
  occurred_on date not null,
  entry_mode text not null,          -- 'summary' | 'itemised'
  member_id uuid references members(id),       -- null = anonymous / summary
  service_id uuid references services(id),
  pledge_id uuid references pledges(id),
  business_unit_id uuid references business_units(id),
  expense_id uuid references expenses(id),
  cash_count_id uuid references cash_counts(id),
  external_ref text,                 -- MoMo transaction ID, bank reference
  reverses_entry_id uuid unique references ledger_entries(id),
  note text,
  created_by uuid not null references staff(id),
  created_at timestamptz not null default now()
  -- no updated_at: rows are never updated
);

create table cash_counts (           -- FIN-01, two counters
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references services(id),
  total_minor bigint not null,
  denominations jsonb,               -- optional {"200": 4, "50": 10, ...}
  counter_1 uuid not null references staff(id),
  counter_2 uuid references staff(id),
  confirmed_at timestamptz,          -- set when counter_2 confirms
  check (counter_2 is null or counter_2 <> counter_1)
);

create table pledges (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references members(id),
  purpose text not null, amount_minor bigint not null,
  due_on date, status text not null default 'active'
);

create table business_units (        -- bookshop, hall rental...
  id uuid primary key default gen_random_uuid(),
  name text not null unique, archived_at timestamptz
);

create type expense_status as enum
  ('draft', 'submitted', 'approved', 'rejected', 'paid');
create table expenses (
  id uuid primary key default gen_random_uuid(),
  category text not null, description text not null,
  amount_minor bigint not null check (amount_minor > 0),
  receipt_path text,                 -- private storage bucket
  status expense_status not null default 'draft',
  requested_by uuid not null references staff(id),
  approved_by uuid references staff(id),
  check (approved_by is null or approved_by <> requested_by)
);

create table statement_lines (       -- imported MoMo/bank statements
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts(id),
  occurred_on date not null,
  amount_minor bigint not null, direction smallint not null,
  external_ref text, description text,
  matched_entry_id uuid references ledger_entries(id),
  imported_by uuid not null references staff(id)
);
```

### Rules the database enforces

- **No edits, ever.** Ledger rows have no UPDATE or DELETE permission for anyone. A mistake is fixed with `reverse_ledger_entry(id, reason)`, which writes an equal and opposite `reversal` row.
- **Closed months are frozen.** Inserts into a `closed` or `approved` period are rejected; corrections go into the current month with a note.
- **Cash needs two people.** A cash count only becomes a ledger entry once `counter_2` confirms.
- **No self-approval.** An expense's approver can't be its requester; only `paid` expenses create an outgoing ledger entry.
- **Deposits are transfers, not income.** Moving cash to the bank writes a `transfer_out` from the cash box and a `transfer_in` to the bank, so income is never counted twice.

### Reconciliation

For each account and month, a view compares recorded ledger totals with imported statement lines (uploaded as a CSV from the MoMo or bank statement). Lines are matched on `external_ref`, then on amount + date; anything unmatched on either side is listed for the treasurer to explain. In the demo, statements are uploaded manually; an automatic MoMo or bank feed can later fill `statement_lines` through a provider adapter (ADR-016).

## Content, messaging & system tables

**Content.** One `content_items` table covers announcements, quote of the week, history pages and weekly activities, so the approval flow (CNT-07) is written once. Sermons get their own table for media and search fields.

```sql
create type content_kind as enum ('announcement', 'quote', 'page', 'activity');
create type content_status as enum ('draft', 'in_review', 'published', 'archived');

create table content_items (
  id uuid primary key default gen_random_uuid(),
  kind content_kind not null,
  slug text unique,                  -- for pages: /history, /about
  title text not null,
  body text,                         -- Markdown
  image_path text,                   -- public storage bucket
  status content_status not null default 'draft',
  publish_at timestamptz,            -- scheduled publishing
  expires_at timestamptz,            -- announcements auto-expire (CNT-06)
  author_id uuid not null references staff(id),
  approved_by uuid references staff(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table sermons (
  id uuid primary key default gen_random_uuid(),
  title text not null, preacher text not null,
  preached_on date not null, series text, scripture text,
  notes text,
  video_url text,                    -- YouTube link, embedded
  audio_path text,                   -- public storage bucket
  status content_status not null default 'draft',
  author_id uuid not null references staff(id),
  approved_by uuid references staff(id)
);
```

**Messaging.** Nothing is sent directly. Every message becomes rows in `message_outbox`; in the demo a job marks them `simulated`, later a provider adapter delivers them (ADR-016).

```sql
create table message_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,         -- "Visitor welcome"
  channel text not null,             -- 'sms' | 'email'
  body text not null                 -- "Hi {{first_name}}, ..."
);

create table message_outbox (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null,            -- one send to a department = one batch
  channel text not null,
  member_id uuid references members(id),
  to_address text not null,
  body text not null,
  status text not null default 'queued',  -- queued, simulated, sent, failed, skipped_opt_out
  provider text,                     -- 'outbox' in demo
  provider_message_id text,
  sent_by uuid not null references staff(id),
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
```

**System.**

```sql
create table settings (               -- single row: church profile (SET-01, LBC-23, LBC-34)
  id uuid primary key,               -- uuid because audit.record_change() needs one; unique index on (true) keeps one row
  church_name text not null,
  currency char(3) not null default 'GHS',       -- private.supported_currencies()
  time_zone text not null default 'Africa/Accra', -- read by private.church_time_zone()
  finance_mode finance_mode not null default 'summary',  -- enum: summary | itemised
  logo_path text,                    -- in the public church-logo bucket (1 MiB, png/jpeg/webp)
  location text                      -- optional public address or area snippet (at most 200 characters)
);

create table features (               -- paid modules switched on later
  key text primary key,              -- 'sms', 'email', 'online_giving'
  enabled boolean not null default false,
  note text                          -- "Awaiting church budget approval"
);

create table lookup_values (          -- SET-03 editable lists
  id uuid primary key default gen_random_uuid(),
  list text not null,                -- 'expense_category', 'payment_method'...
  value text not null,
  sort_order int not null default 0,
  unique (list, value)
);
```

The public website reads only `content_items` and `sermons` rows where `status = 'published'` and `publish_at <= now()`, active `service_times` rows (`id`, `name`, `day_of_week`, `starts_at_time`, `type`), and the public columns of `settings` (`id`, `church_name`, `logo_path`, `time_zone`, `location`), plus `services` for weekly activities.

## Permissions (row-level security)

Every GraphQL query runs as the signed-in Postgres user, so these policies are the real permission system. The PRD's permission matrix translates into policies through a few helper functions in the `private` schema (never exposed to GraphQL).

```sql
-- Does the current user hold this role?
create function private.has_role(r app_role) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.staff_roles sr
    join public.staff s on s.id = sr.staff_id
    where sr.staff_id = auth.uid() and sr.role = r and s.is_active
  );
$$;

-- Any of several roles
create function private.has_any_role(rs app_role[]) returns boolean ...;

-- Is the current user head of this department?
create function private.heads_department(dept uuid) returns boolean ...;
```

Policies call them wrapped in `(select ...)` so Postgres evaluates them once per query, not once per row.

**Two-factor in the database (LBC-41).** The helpers count super admin, pastor and treasurer (`private.mfa_required_roles()`) as held only when the JWT claim `aal` is exactly `aal2`; a missing, malformed or any other value fails closed. Other roles ignore `aal`, and a user holding both kinds keeps the second kind at aal1. `private.is_active_staff()` deliberately ignores `aal`: it gates only the `staff_select_self` and `staff_roles_select_self` policies, so a signed-in user can read their own profile and roles before the second factor is verified. `audit.log_event` (behind `log_audit_event`) uses `private.has_dashboard_session()`: active staff, and aal2 when they hold a two-factor role.

**Example policies**

```sql
alter table members enable row level security;

-- Illustrative only: the real policies are split per role (see Children's records below)
-- Office, pastor, admin see all adult members
create policy members_read_office on members for select to authenticated
using (
  (select private.has_any_role('{super_admin,pastor,secretary}'))
  and (not private.is_minor(date_of_birth, adult_confirmed)
       or (select private.has_any_role('{super_admin,pastor}')))
);

-- Department heads see their own department's members
create policy members_read_dept on members for select to authenticated
using (exists (
  select 1 from member_departments md
  where md.member_id = members.id
    and private.heads_department(md.department_id)
));

-- Only the office writes member records
create policy members_write on members for insert to authenticated
with check ((select private.has_any_role('{super_admin,secretary}')));

-- Ledger: treasurer inserts; nobody updates or deletes
alter table ledger_entries enable row level security;
create policy ledger_insert on ledger_entries for insert to authenticated
with check ((select private.has_role('treasurer')) and created_by = auth.uid());
create policy ledger_read on ledger_entries for select to authenticated
using ((select private.has_any_role('{super_admin,pastor,treasurer}')));
revoke update, delete on ledger_entries from authenticated, anon;

-- Public site: anonymous visitors read published content only
create policy content_public on content_items for select to anon
using (status = 'published' and publish_at <= now()
       and (expires_at is null or expires_at > now()));
```

**Names-only access.** Ushers and the treasurer need member names (for check-in and tithes) but not phone numbers or addresses. RLS works on rows, not columns, so they get no policy on `members` and instead read a narrow `member_names` view (id, first and last name, status) that checks their role itself.

**Children's records (LBC-42).** `private.is_minor(date_of_birth, adult_confirmed)` decides who is a minor: a known date of birth decides on its own (under `private.age_of_majority()`); with no date of birth the person is an adult only when an office user ticked `adult_confirmed` at registration, otherwise a minor. Only super admin and secretary can set `adult_confirmed` (a `before` trigger, because column grants cannot tell roles apart). Who sees and writes minors: Only a super admin can change an existing minor into an adult (`date_of_birth` or `adult_confirmed`, trigger `members_guard_minor_conversion`); everyone else gets AUTH_FORBIDDEN, and the secretary still registers new adults and corrects dates that keep the same state. `household_id` may be set only to null, unchanged or a household the caller can see (trigger `members_guard_household`; ministry heads cannot set one).

| Role | Reads | Writes |
| --- | --- | --- |
| Super admin | every minor, archived included | every minor |
| Pastor | every minor, archived included | nothing |
| Secretary | the minors who belong to a department flagged `is_childrens_ministry` (treated like a children's ministry head), archived included. Never youth or other minors. | those children, through `registerChild` (create) and `updateMember`, `archiveMember` or the table (edit, archive with a reason). Adults as before. Restoring is super admin only (LBC-28). |
| Head of a children's ministry department | the non-archived minors of the department they head | edit those children and register new ones in their department, through `registerChild`. Cannot archive. |
| Other department heads | adults of their own department only | nothing |
| Usher, treasurer | nobody under 18 (`member_names` never lists a minor): headcount only | nothing |

`registerChild` is the only way for the secretary and a ministry head to create a child: a plain insert cannot work because the child must be linked to a department before anyone but the super admin can read it. The function (`security definer`, role check first) inserts the member and the department link in one transaction, so there is never an unreadable orphan. Removing a minor's children's ministry link would orphan the child, so only the super admin may. Every write is audited with the real user as actor.

**Households (LBC-42, to be confirmed by the church).** Super admin and pastor see every household, archived included. The secretary sees a household when it has no members yet (so she can create one) or contains at least one person she may see; a household holding only youth or other minors she may not read stays hidden, so its address does not leak. Heads, ushers and the treasurer see no households.

**Areas and area leaders (MEM-06, LBC-27).** Every staff role reads `areas` (name and location, like departments); super admin and secretary create them and edit their name and location; nobody deletes them (area names are unique ignoring case). `areas.leader_staff_id` names the Deacon or Deaconess in charge and the `area_leader` role is unscoped in `staff_roles`. Choosing a leader decides who reads which members, so only a super admin may set or change it, and only to active staff holding `area_leader` (trigger `areas_guard_leader`, AUTH_FORBIDDEN or VALIDATION_FAILED). `private.led_area_ids()` returns the active areas the caller leads while holding a usable `area_leader` role. An area leader reads the non-archived adults of those areas (`members_select_area_leader`) and their department links, and nothing else: no minors, households, follow-ups, attendance, `member_names` or finance. Not a two-factor role. The membership number is trimmed, blank becomes null, and a trigger raises `VALIDATION_FAILED` (format) or `MEMBER_NUMBER_TAKEN` (in use, ignoring case) before the check constraint and partial unique index; an advisory lock per number turns a concurrent duplicate into `MEMBER_NUMBER_TAKEN` too. `area_id` and `membership_number` are set by super admin and secretary only (trigger `members_guard_office_fields`, AUTH_FORBIDDEN), so the head of a children's ministry cannot change them on their children.

**Adding, editing and archiving members (MEM-01, MEM-05, LBC-28).** The member form saves through `createMember`, `updateMember` and `setMemberDepartments`; archiving through `archiveMember` and `restoreMember`. All are `security invoker` with SQL-standard bodies, so the members and member_departments policies and the triggers above run as the caller and the minors rules are not repeated: the secretary edits adults and children of a children's ministry only, and only a super admin turns a minor into an adult. On top of that:

- Only super admin and secretary call them (AUTH_FORBIDDEN, checked first). A minor (by date of birth, or no date of birth without `adult_confirmed`) is created by `createMember` for a super admin only; everyone else registers children with `registerChild`.
- Consent: every create and update needs `pConsentGiven = true` (VALIDATION_FAILED otherwise). `consent_recorded_at` is set on the first save that gives it and then kept.
- Phone numbers have one stored form, `+233` and the 9 digit national number, made by `private.normalise_phone` (the only implementation; the frontend mirrors it for early feedback). It accepts `024 123 4567`, `+233 24 123 4567`, `00233...`, `233...` and `+233 (0)24...`; anything else, including other countries, is VALIDATION_FAILED. Direct table writes are not normalised.
- Archive needs a reason (at most `private.member_archive_reason_max_length()` characters), stored in `members.archive_reason`, so the audit row of the archive shows it. Only a super admin restores, which clears the reason (the audit row of the restore keeps it in `old_data`). These rules are the trigger `members_guard_archive`, so they also hold for a direct table or collection update; the reason never changes on its own, and an archived member cannot be archived again (VALIDATION_FAILED).
- `setMemberDepartments` makes the member belong to exactly the given active departments; only a super admin removes a child from a children's ministry (AUTH_FORBIDDEN).
- `listMemberDuplicates` warns before saving: same phone in any Ghana form, or same full name (case and spaces ignored) and date of birth. It runs as the caller, so it returns only records the caller may read and never reveals a hidden minor.
- The address lives on the household: the form picks or creates a household (`householdsCollection`, `insertIntoHouseholdsCollection`) and passes `pHouseholdId`.

**Visitors and follow-ups (MEM-02, LBC-29).** A visitor is a `members` row with status `visitor`, so converting keeps the same record and its history (first visit, follow-ups, attendance).

- `createVisitor` is the quick form: name, phone, first visit day (default today in the church time zone, never in the future) and `how_heard`, with consent. Super admin or secretary, through the same `private.check_member_details` as `createMember`. It registers an adult (`adult_confirmed` true); children are registered with `registerChild`.
- Follow-ups (owner rule, LBC-29): super admin, pastor and secretary (`private.visitor_care_roles()`, through `private.can_care_for_visitors()`) read, create and update every follow-up of a member they may see (policies `visitor_followups_*_leadership`), so the secretary never touches a minor's outside the children's ministry. A follow-up is assigned only to active staff holding one of those roles (trigger `visitor_followups_guard`, VALIDATION_FAILED), because nobody else may read the visitor's record; therefore there is no separate assignee policy. Every other role and `anon` get nothing; super admin and pastor need aal2. No deletes. `createVisitorFollowup` adds a follow-up for a non-archived visitor only; `updateVisitorFollowup` replaces every field.
- `convertVisitorToMember` sets status `active` and `joined_on` (default today in the church time zone; not in the future, not before the first visit). Super admin, pastor or secretary, on a non-archived visitor they may see (NOT_FOUND for a hidden or missing record, VALIDATION_FAILED otherwise). The members write policies stay super admin and secretary, so the pastor converts only through this function (`private.convert_visitor`, `security definer`, called after the visibility check as the caller).
- `getOverdueVisitorFollowupCount` counts follow-ups not done, due before today in the church time zone, for non-archived members, as the caller sees them (zero for other roles). New visitors this month are `newVisitorCount` in `getMemberStatistics`.
- SQL-standard functions that return a table row return the whole row (`returning members`), never `*`: a begin atomic body expands `*` when created, so adding a column would break it (42P13).

**Extended member profile (LBC-63, owner approved 16 Dec 2026).** The profile tabs are gated by the database, section by section:

- Profile details (the LBC-63 columns on `members`) follow member visibility: whoever may read the member reads them. `updateMemberProfileDetails` saves them (super admin or secretary, replace-all like `updateMember`, `security invoker` so the minors rules hold): phones normalised by `private.normalise_phone`, enum values passed as text, texts at most `private.member_profile_text_max_length()` (200), dates not in the future, at most `private.member_leadership_titles_max_count()` (10) titles. A separate function rather than more `updateMember` parameters keeps the core form and the profile tab independent and each function short.
- Photo: `setMemberPhoto(pMemberId, pPhotoPath)` (super admin or secretary) stores a safe path under `<member id>/` (also a check constraint). The `member-photos` bucket is private (png, jpeg, webp, 2 MiB). Its storage policies check `exists (select 1 from members ...)` as the caller, so a photo is readable exactly by those who may read the member, and uploaded, replaced or deleted by super admin or secretary for members they may read.
- Medical notes live in `member_medical_notes`, not on `members`, so no members query can leak them. Read and written (`saveMemberMedicalNotes`, upsert, replace-all) only by a super admin (aal2) and by the head of a children's ministry department for the non-archived children of the department they head (`private.can_access_member_medical_notes`). The secretary, pastor and everyone else are denied. No deletes.
- Pastoral notes live in `member_pastoral_notes`: append-only (no update or delete grant), pastor (aal2) only, author always the caller. The PRD is silent; the super admin is excluded pending the owner's confirmation.
- Activity: `listMemberActivity(pMemberId)` reads the `security_invoker` view `member_activity` (also a read-only collection): the `members` audit rows of members the caller may read, with action, actor name, time and changed field names, never old or new values. `private.member_audit_entries` (`security definer`, because app roles cannot read `audit.log`) returns rows only for super admin (aal2) and secretary; everyone else gets nothing.
- Giving and account: nothing new; giving comes with the finance tickets and the account tab reuses the staff data.

**Dashboard statistics (OVR-01, LBC-61).** The number cards and charts never decide visibility themselves: `member_statistics` and `member_group_counts` are `security_invoker` views and `getMemberStatistics` and `listMemberGroupCounts` are `security invoker` functions, so the members, member departments, areas and departments policies run as the caller and every number equals what that caller could count row by row (a pgTAP oracle proves it per role). Which people count is the owner's decision of 15 Dec 2026: members are active or inactive (`private.counted_member_statuses()`), visitors are counted on their own, and deceased, transferred and archived people are never counted. Super admin and pastor count everyone, the secretary adults and the children of a children's ministry, a department head their own department (and only that department in the department chart), an area leader the adults of their own areas; ushers, the treasurer, the content editor and two-factor roles at aal1 get zeros. pg_graphql exposes a function only when it returns the row type of a table or view it may select, so the views are granted to `authenticated` and also appear as read-only collections; `anon` has no grant on either view, either function or the `member_breakdown` type.

Every policy gets a pgTAP test per role: "an usher cannot read `ledger_entries`", "a department head sees only their department".

## Audit trail

One generic trigger records every insert, update and archive on business tables into `audit.log` (AUD-01). Because it runs inside the database, it catches changes from the app, background jobs and anyone with direct database access alike.

```sql
create schema audit;

create table audit.log (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor_id uuid,                     -- auth.uid(); null for system jobs
  table_name text not null,
  record_id uuid not null,
  action text not null,              -- INSERT, UPDATE, DELETE, LOGIN, EXPORT
  old_data jsonb,
  new_data jsonb,
  changed_fields text[]              -- for UPDATE: which columns changed
);
create index on audit.log (table_name, record_id);
create index on audit.log (actor_id, occurred_at desc);

create function audit.record_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into audit.log (actor_id, table_name, record_id, action, old_data, new_data, changed_fields)
  values (
    auth.uid(), tg_table_name,
    coalesce(new.id, old.id), tg_op,
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end,
    case when tg_op = 'UPDATE' then
      array(select key from jsonb_each(to_jsonb(new))
            where to_jsonb(new) -> key is distinct from to_jsonb(old) -> key)
    end
  );
  return coalesce(new, old);
end $$;

-- attached to every business table, e.g.
create trigger audit_members after insert or update or delete on members
for each row execute function audit.record_change();
```

**Protections**

- App roles (`authenticated`, `anon`) have no INSERT, UPDATE or DELETE on `audit.log`; only the security-definer trigger writes to it.
- Nobody can edit or delete rows, including super admin. Only the database owner could, and that key is held outside the app.
- Reads go through a `list_audit_log(filters)` function limited to super admin and pastor (AUD-02).
- Logins and exports are logged by calling `audit.log_event('LOGIN' | 'EXPORT', ...)` from the dashboard server.
- Sensitive values in `old_data`/`new_data` (e.g. phone numbers of archived minors) can be redacted on anonymisation requests by a documented, audited admin procedure, not by editing rows ad hoc.
- Retention: financial audit rows kept at least 7 years (PRD non-functional requirements).

## GraphQL API

pg\_graphql generates the schema from the `public` schema (ADR-015). Tables become collections with filtering, ordering and cursor pagination; relationships become nested fields; Postgres functions become queries (if `stable`) or mutations (if `volatile`). Name inflection is turned on so the API uses camelCase:

```sql
comment on schema public is e'@graphql({"inflect_names": true})';
```

**Rule of thumb.** Simple reads and simple writes (e.g. updating a member's phone) use generated collections. Anything with a business rule is a function, and the generated insert/update/delete for that table is disabled by RLS so the function is the only way in.

| Operation | Kind | Backed by | PRD |
| --- | --- | --- | --- |
| `membersCollection` | Query | `members` + RLS | MEM-01 |
| `listMembers(pSearch, pStatus, pDepartmentId, pAreaId, pIncludeArchived)` | Query | stable `security invoker` function over `members` + RLS: name, membership number or phone search (local `024...` matches stored `+23324...`), status, department (auxiliary), area and archived filters; ordered by last name, first name, id. Numbered pages (owner, 14 Dec 2026): `first` is the page size, `offset` is (page - 1) times the page size, and `totalCount` counts only the rows the caller may read for the same search and filters. pg_graphql refuses a negative `first` or `offset`, caps `first` at 30 and answers an offset past the end with no rows and the total. The API does not restrict the page size to 10, 20 or 30: the frontend offers only those and clamps any other value from the URL to the nearest allowed one (LBC-27) | MEM-04, MEM-06 |
| `createMember(pFirstName, pLastName, pStatus, pConsentGiven, ...)` / `updateMember(pMemberId, ...)` | Mutation | `security invoker` functions: consent required, phone normalised to `+233` and 9 digits, minors rules through RLS and triggers; `updateMember` replaces every field (LBC-28) | MEM-01 |
| `setMemberDepartments(pMemberId, pDepartmentIds)` | Mutation | function: exactly these active departments; refetch afterwards, as nested fields in a mutation response show the state before the call (LBC-28) | MEM-01, MEM-03 |
| `archiveMember(pMemberId, pReason)` / `restoreMember(pMemberId)` | Mutation | functions; reason required and audited; restore super admin only (trigger `members_guard_archive`) (LBC-28) | MEM-05 |
| `listMemberDuplicates(pFirstName, pLastName, pDateOfBirth, pPhone, pExcludeMemberId)` | Query | stable `security invoker` function: likely duplicates the caller may read (LBC-28) | MEM-01 |
| `getMemberStatistics` | Query | stable `security invoker` function over the `security_invoker` view `member_statistics`: one row, counting only non-archived people the caller reads. Members are the people with a status in `private.counted_member_statuses()` (active or inactive; owner, 15 Dec 2026). `totalCount` counts members only, never visitors, deceased or transferred people; `activeCount` the members with status active; `visitorCount` the visitors; `newMemberCount` the members whose `joined_on` is this month; `newVisitorCount` the visitors whose `first_visit_on` is this month; `monthStartsOn` the first day of that month in the church time zone. Zeros for a role that reads no members (LBC-61) | OVR-01 |
| `listMemberGroupCounts` | Query | stable `security invoker` function over the `security_invoker` view `member_group_counts`: one row per `breakdown` (`area`, `department`, `gender`) and group with `groupKey`, `groupName`, `isUnassigned` and `memberCount`, over the same population as `totalCount` (non-archived active or inactive members), so the area and gender charts add up to it. Filter on `breakdown` for one chart; up to 100 rows per page. A group appears only when it holds at least one readable member; members with no area, no readable department link or no gender form the unassigned group (`groupKey` `unassigned`, `groupName` null). A member in two departments counts in both. Gender is free text, grouped trimmed and in lower case (LBC-61) | OVR-01 |
| `createVisitor(pFirstName, pLastName, pConsentGiven, pPhone, pFirstVisitOn, pHowHeard)` | Mutation | `security invoker` function: adult visitor from the quick form, consent required; super admin or secretary (LBC-29) | MEM-02 |
| `convertVisitorToMember(pMemberId, pJoinedOn)` | Mutation | function: visitor to active with a join date, same record; super admin, pastor or secretary (LBC-29) | MEM-02 |
| `visitorFollowupsCollection`, `createVisitorFollowup(pMemberId, pAssignedTo, pDueOn, pNotes)`, `updateVisitorFollowup(pFollowupId, pStatus, pAssignedTo, pDueOn, pNotes)` | Query, Mutation | `visitor_followups` + RLS and functions; super admin, pastor and secretary only (LBC-29) | MEM-02 |
| `updateMemberProfileDetails(pMemberId, pPreferredName, pSecondPhone, pPreferredContactMethod, pOccupation, pEmployer, pNationality, pPrimaryLanguage, pEmergencyContactName, pEmergencyContactRelationship, pEmergencyContactPhone, pMarriedOn, pSavedOn, pBaptisedOn, pBaptismPlace, pHowJoined, pLeadershipTitles)` | Mutation | `security invoker` function, replace-all; super admin or secretary (LBC-63) | MEM-01 |
| `setMemberPhoto(pMemberId, pPhotoPath)` | Mutation | function; path under the member id in the private `member-photos` bucket; super admin or secretary (LBC-63) | MEM-01 |
| `memberMedicalNotesCollection`, `saveMemberMedicalNotes(pMemberId, pAllergies, pMedicalNotes)` | Query, Mutation | `member_medical_notes` + RLS and function; super admin and children's ministry heads for their children (LBC-63) | MEM-01 |
| `memberPastoralNotesCollection`, `addMemberPastoralNote(pMemberId, pBody)` | Query, Mutation | `member_pastoral_notes` + RLS and function; append-only, pastor only (LBC-63) | MEM-01 |
| `listMemberActivity(pMemberId)` | Query | stable `security invoker` function over the view `member_activity`: field names only; super admin and secretary (LBC-63) | MEM-01 |
| `getOverdueVisitorFollowupCount` | Query | stable `security invoker` function: open follow-ups due before today that the caller sees (LBC-29) | MEM-02, OVR-01 |
| `registerChild(firstName, lastName, departmentId, ...)` | Mutation | function: creates a child and links the children's ministry department in one step (LBC-42) | MEM-01 |
| `convertVisitorToMember(memberId)` | Mutation | function | MEM-02 |
| `recordAttendanceCounts(serviceId, ...)` | Mutation | function (upsert, one per service). An usher may record or change a count only until the end of the seventh day after the service day in the church time zone, first counts included; after that only the secretary or super admin (AUTH_FORBIDDEN, LBC-43) | ATT-02 |
| `startCashCount` / `confirmCashCount(id)` | Mutation | functions; confirm creates ledger entry | FIN-01 |
| `recordLedgerEntry(input)` | Mutation | function: checks period open, role, mode | FIN-01–05 |
| `reverseLedgerEntry(id, reason)` | Mutation | function | FIN-06 |
| `recordDeposit(fromAccount, toAccount, amount, ref)` | Mutation | function: writes the transfer pair | FIN-01 |
| `submitExpense` / `approveExpense` / `markExpensePaid` | Mutation | functions with status checks | FIN-04 |
| `closePeriod(month)` / `approvePeriod(month)` | Mutation | functions | FIN-07 |
| `reconciliation(accountId, month)` | Query | stable function returning totals + unmatched lines | FIN |
| `queueMessages(templateId, audience)` | Mutation | function: expands audience, skips opt-outs, fills outbox | MSG-01, MSG-04 |
| `publishContent(id)` / `approveContent(id)` | Mutation | functions | CNT-07 |
| `listAuditLog(filters)` | Query | stable function, admin/pastor only | AUD-02 |
| `staffCollection { email lastSignInAt staffRolesCollection { role department } }` | Query | `staff` + RLS, computed fields (super admin only) (LBC-19) | SET-02 |
| `grantRole(staffId, role, departmentId)` / `revokeRole(staffId, role, departmentId)` | Mutation | functions, super admin only; never removes the last super admin (LBC-17) | SET-02 |
| `deactivateStaff(staffId)` | Mutation | function: sets `is_active = false` and ends all sessions (LBC-19) | SET-02 |
| `checkStaffInvite(email, fullName, roles, departmentId)` / `addInvitedStaff(staffId, fullName, roles, departmentId)` | Query / Mutation | functions the `invite-staff` edge function calls as the super admin (LBC-19) | SET-02 |
| `POST /functions/v1/invite-staff` | Edge function | invites by email and creates the staff profile and roles (LBC-19) | SET-02 |

**Example: dashboard member profile**

```graphql
query MemberProfile($id: UUID!) {
  membersCollection(filter: { id: { eq: $id } }) {
    edges { node {
      id firstName lastName phone status
      household { name }
      memberDepartmentsCollection { edges { node { department { name } } } }
      attendanceCheckinsCollection(first: 10, orderBy: [{ checkedInAt: DescNullsLast }]) {
        edges { node { service { name startsAt } } }
      }
    } }
  }
}
```

If the signed-in user can't see this member, RLS returns an empty result; there's no separate permission check to forget.

**Example: record a MoMo tithe**

```graphql
mutation RecordTithe {
  recordLedgerEntry(input: {
    accountId: "..."            # Church MoMo
    category: TITHE
    direction: 1
    amountMinor: 50000         # GH₵ 500.00
    occurredOn: "2026-09-20"
    memberId: "..."
    externalRef: "MOMO-TXN-123456"
  }) { id amountMinor }
}
```

**Guardrails** (from the architecture doc)

- Introspection disabled in production; the schema is exported at build time for GraphQL Code Generator.
- Query depth and page size capped (collections default to 30 rows, max 100).
- The public site calls only persisted queries: `publishedAnnouncements`, `publishedSermons`, `page(slug)`, `quoteOfTheWeek`, `weeklyActivities`.
- Money is always `amountMinor` (integer) over the wire; the client formats it for display.

## Migrations, seed data & testing

**Migrations.** Each change is a timestamped SQL file created with the Supabase CLI (`supabase migration new <name>`) and committed to `supabase/migrations`. Files run in order, so tables are created before anything that references them (e.g. `members` before `staff.member_id`, or the foreign key is added in a later migration). A migration is never edited after it has run on staging; fix forward with a new one.

Suggested order for Phase 1 and the demo:

1. Extensions, schemas (`private`, `audit`), enums, `updated_at` trigger
2. `audit.log` + `audit.record_change()`
3. `departments`, `households`, `members`, `staff`, `staff_roles` + RLS helpers and policies
4. `settings`, `features`, `lookup_values`
5. `services`, attendance tables, `programs`
6. `content_items`, `sermons` (public site slice)
7. Finance tables + functions (after the treasurer interview)
8. Messaging tables + outbox

**Seed data (demo only).** A `seed.sql` script creates one staff account per role (e.g. `usher@demo.church`), around 300 fake members in 80 households, a year of Sundays with attendance, sample offerings across cash, MoMo and bank, a few pledges and expenses, and published sermons and announcements. It is generated with a fixed random seed so every reset gives the same data, and it never contains real people.

**Testing hooks**

| Layer | Tool | Examples |
| --- | --- | --- |
| RLS policies | pgTAP | Each role can/can't read and write each table; minors hidden |
| Finance functions | pgTAP | Reversal nets to zero; closed period rejects inserts; self-approval blocked; deposit doesn't double income |
| Audit | pgTAP | Every table has the audit trigger; `audit.log` rejects UPDATE/DELETE |
| App logic | Vitest | Money formatting, Zod schemas, provider adapters |
| Key journeys | Playwright | Usher records attendance on a phone viewport; treasurer records and reverses an offering |

A CI check lists all `public` tables and fails if any lacks RLS policies or the audit trigger.

## Open questions

- [ ] Finance mode: summary or itemised, and how cash moves to the bank today (treasurer interview).
- [ ] Attendance: headcount, per-person, or both?
- [ ] Which MoMo networks and banks the church uses, and whether statements can be downloaded as CSV.
- [ ] Does anyone besides the treasurer record money (e.g. department treasurers)?
- [x] Which departments count as children's ministry for access to minors' records? Answered in LBC-42: those flagged `is_childrens_ministry`. The secretary and the head of such a department read and edit the children of those departments only.
- [ ] Is a single currency (GHS) enough, or are foreign-currency gifts received?
