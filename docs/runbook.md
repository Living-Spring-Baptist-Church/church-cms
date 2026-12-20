# Demo Deployment and Operations Runbook

This runbook covers the **free-tier demo environment** (LBC-38, ADR-004, ADR-008, ADR-016). It uses **fake seed data only**. Never enter real member, child or financial data into the free-tier demo project; work through the [go-live checklist](go-live-checklist.md) first.

## 1. Free-tier stack and $0 spend verification

Every service in the demo runs on a free plan with no paid add-ons:

| Service | Plan | Purpose | Where to confirm $0 spend |
| --- | --- | --- | --- |
| Supabase | Free | Postgres 17, Auth (TOTP), Storage, Edge Functions, pg_cron | Supabase Dashboard -> Organization -> Billing (Free plan, $0/month, Spend Cap on) |
| Vercel | Hobby | `lbc-dashboard` and `lbc-web` at `*.vercel.app` URLs | Vercel Dashboard -> Account / Team Settings -> Billing (Hobby, $0/month) |
| GitHub | Free | Public repository, Actions CI, branch protection | GitHub -> Organization Settings -> Billing & plans ($0/month) |
| YouTube | Free | Embedded sermon videos (when LBC-35 ships) | Standard YouTube links only; no paid hosting |
| SMS / Email / Payments / Monitoring | Outbox / stub | Demo adapters only (ADR-016) | No vendor accounts or API keys configured |

Confirm on the Supabase and Vercel billing pages that no credit card charges or usage overages are active before presenting the demo.

## 2. Hosted Supabase demo project (one-time setup and updates)

A church account owner runs these steps once to stand up the hosted demo database.

1. **Create the project** in the Supabase Dashboard on the **Free** plan:
   - Choose the region closest to the church.
   - Ensure Postgres major version matches `supabase/config.toml` (`major_version = 17`).
   - Store the database password in a church-owned password manager, never in Git.
2. **Link the repository** from the repo root using the pinned CLI in `packages/db`:

   ```sh
   pnpm --filter @lbc/db supabase login
   pnpm --filter @lbc/db supabase link --project-ref <project-ref>
   ```

3. **Apply migrations and deterministic demo seed data** (`supabase/seed.sql`):

   ```sh
   pnpm --filter @lbc/db supabase db push --include-seed
   ```

   **Safety rule:** never run `supabase/seed.local-auth.sql` or `pnpm db:seed-local-auth` against a hosted project. Its password is public in Git.

4. **Deploy the `invite-staff` edge function** (used by super admins on `/settings/staff`):

   ```sh
   pnpm --filter @lbc/db supabase functions deploy invite-staff
   ```

   Supabase automatically injects `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` into deployed edge functions. Do not copy the service role key into Vercel or either Next.js app.

5. **Apply hosted Auth settings** in the Supabase Dashboard (Authentication). Hosted projects do not read `supabase/config.toml`:
   - **Sign-ups:** off ("Allow new users to sign up" disabled). Keep the **Email provider enabled**.
   - **Two-factor (TOTP):** on (enrol and verify).
   - **Email confirmations:** on.
   - **Password policy:** minimum length 12, requiring upper case, lower case and digits.
   - **Refresh token rotation:** on (default 10-second reuse interval).
   - **JWT expiry:** 3600 seconds (1 hour).
   - **Rate limits:** keep Supabase defaults.
   - **Site URL:** set to the `lbc-dashboard` `https://<project>.vercel.app` origin.
   - **Invite email template:** copy the subject and body from `supabase/templates/invite.html` into Authentication -> Email Templates -> Invite user, keeping `{{ .SiteURL }}/auth/accept-invite?token_hash={{ .TokenHash }}&type=invite`.
   - **Email OTP Expiration:** 86400 seconds (24 hours) under Authentication -> Providers -> Email.

6. **Provision hosted demo logins safely:**
   - `supabase/seed.sql` inserts the 8 `@demo.church` rows into `auth.users` with **no passwords**, so nobody can sign in by default.
   - For the roles you need to demonstrate, set unique private passwords in Supabase Dashboard -> Authentication -> Users (or via a one-off local Admin API call run outside Git and never committed). Keep those passwords in a password manager.
   - Confirm email addresses are marked verified for the seeded accounts you activate.
   - Enrol TOTP authenticators for privileged accounts (`super-admin@demo.church`, `pastor@demo.church`, `treasurer@demo.church`) before presenting. The database enforces `aal2` for those roles (LBC-41).

For later schema changes after merging to `main`, run `pnpm --filter @lbc/db supabase db push` (without `--include-seed`).

## 3. Vercel Hobby deployment and environment variables

Create two Vercel projects on the free Hobby plan connected to this repository (ADR-008):

| Vercel project | Root directory | Framework preset | Node version |
| --- | --- | --- | --- |
| `lbc-dashboard` | `apps/dashboard` | Next.js | 24.x |
| `lbc-web` | `apps/web` | Next.js | 24.x |

On both projects, enable **"Include source files outside of the Root Directory"** so imports from `packages/ui` and `packages/config` resolve during builds. No `vercel.json` is needed.

### Environment variables in Vercel

Set these in each project's **Settings -> Environment Variables** page. Redeploy after changing any value (`NEXT_PUBLIC_*` variables are inlined at build time).

| Variable | `lbc-dashboard` | `lbc-web` | Production (demo) | Preview |
| --- | --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Yes | Hosted demo project URL | Same as Production |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Yes | Hosted demo anon key | Same as Production |
| `APP_ENV` | Yes | No | `demo` | `demo` |
| `PUBLIC_SITE_URL` | Optional | No | `https://<lbc-web>.vercel.app` | Optional preview origin |
| `REVALIDATION_SECRET` | Optional | Optional | Shared random secret (same on both apps) | Omit or separate preview secret |
| `SUPABASE_SERVICE_ROLE_KEY` | **Never** | **Never** | **Never** | **Never** |

Setting `APP_ENV=demo` displays the `"Demo – fake data only"` banner on every signed-in dashboard page and on `/login` and `/auth/accept-invite`. Leave `APP_ENV` unset or set to `local`, `staging` or `production` to hide the banner.

Verify by hand on both Vercel Environment Variables pages that `SUPABASE_SERVICE_ROLE_KEY` is absent from every environment. `pnpm check:service-role-key` checks the repository, not the Vercel dashboard.

## 4. Supabase free-tier idle pauses and day-before checklist

Free-tier Supabase projects **pause automatically after 7 days of inactivity**. While paused, sign-ins fail and API requests return connection or 5xx errors.

### How to resume a paused project

1. Open the [Supabase Dashboard](https://supabase.com/dashboard) and select the demo project.
2. Click **Restore project** on the paused-project banner.
3. Wait 2 to 5 minutes until the project status returns to **Active / Healthy**.
4. Confirm Auth and GraphQL respond by visiting the `lbc-dashboard` `/login` page and signing in with a demo account.

### Day-before-presentation checklist

Run this check the day before any leadership presentation:

- [ ] Supabase demo project is **Active** (not paused). If it was paused, restore it and wait until healthy.
- [ ] Both `https://<lbc-dashboard>.vercel.app` and `https://<lbc-web>.vercel.app` load over HTTPS with no errors.
- [ ] The `"Demo – fake data only"` banner appears on `/login` and after signing in to the dashboard.
- [ ] Sign in succeeds with the demo presenter account(s), including TOTP verification for privileged roles.
- [ ] At least one upcoming Sunday service exists in `/attendance` within the 7-day usher edit window (LBC-43) if an usher account will record attendance during the demo.
- [ ] Supabase and Vercel billing pages still confirm $0 spend.

## 5. Weekly manual `pg_dump` export (free-tier backup stand-in)

The free Supabase plan does not include full production daily backups. Until the church moves to a paid plan, run a manual weekly export and store it **outside Git** (for example in a church-owned encrypted drive folder).

### Option A: pinned Supabase CLI (no local Postgres client needed)

Use the date format `YYYY-MM-DD`:

```sh
pnpm --filter @lbc/db supabase db dump --linked --schema public,audit -f "<outside-repo-path>/lbc-demo-YYYY-MM-DD-schema.sql"
pnpm --filter @lbc/db supabase db dump --linked --data-only --schema public,audit -f "<outside-repo-path>/lbc-demo-YYYY-MM-DD-data.sql"
```

### Option B: standard `pg_dump` (single custom-format archive)

Copy the **Session pooler** or **Direct connection** URI from Supabase Dashboard -> **Connect** (do not store the URI or password in Git or `.env.example`):

```sh
pg_dump --format=custom --no-owner --no-privileges --dbname "<SUPABASE_DB_URI>" --file "<outside-repo-path>/lbc-demo-YYYY-MM-DD.dump"
```

### Storage, retention and restore checks

- Keep dump files outside the repository directory. Never commit `.sql` or `.dump` backups to Git.
- Rotate weekly exports in a church-owned drive (for example keep the last 4 weekly dumps for the demo).
- Periodically verify a backup can be restored into a scratch local Postgres database:
  - Option A: `psql "<SCRATCH_DB_URI>" -f lbc-demo-YYYY-MM-DD-schema.sql` then `-f lbc-demo-YYYY-MM-DD-data.sql`.
  - Option B: `pg_restore --no-owner --no-privileges --clean --if-exists --dbname "<SCRATCH_DB_URI>" lbc-demo-YYYY-MM-DD.dump`.
- Remember: database dumps cover Postgres schemas (`public`, `audit`). Auth users in the demo are recreated from `supabase/seed.sql` (and private demo passwords reset manually).

## 6. Real Android phone smoke test (mobile data)

Run this smoke test on a physical Android phone with **Wi-Fi turned off** (mobile data only):

- [ ] **Dashboard loads:** open `https://<lbc-dashboard>.vercel.app`. Confirm HTTPS padlock, fast load on mobile data, `"Demo – fake data only"` banner visible, and no horizontal scrolling.
- [ ] **Sign in:** sign in as `usher@demo.church` (or `secretary@demo.church` for services outside the 7-day edit window). Confirm the redirect to the dashboard succeeds and the banner remains visible.
- [ ] **Record attendance:** open `/attendance`, select an upcoming service, enter/update a headcount, save, reload the page and confirm the saved count persists.
- [ ] **Open public site:** open `https://<lbc-web>.vercel.app` over mobile data and confirm the home page renders cleanly with no errors or horizontal overflow.
- [ ] **Content check (interim before LBC-35):** open `/content` in the dashboard as `content-editor@demo.church` (or `pastor@demo.church` / `super-admin@demo.church`) and open an existing seeded content item on mobile.
- [ ] **Sermons check (pending LBC-35):** the public sermons library and dashboard sermon form are tracked in **LBC-35** (currently To Do). Once LBC-35 is merged and deployed to the demo, re-run this step to open a sermon on `lbc-web` and verify YouTube playback over mobile data.

Record the test date, Android model/browser, tested URLs, and pass/fail results on Jira ticket `LBC-38` before moving it to Done.
