# Living Spring Baptist Church: Church Management System

A pnpm + Turborepo monorepo with two Next.js App Router apps (the staff dashboard and the public website) and the shared packages they use. Read [`CLAUDE.md`](CLAUDE.md) before contributing, then [`docs/standards/frontend.md`](docs/standards/frontend.md) or [`docs/standards/backend.md`](docs/standards/backend.md). Before any real data goes in, work through the [go-live checklist](docs/go-live-checklist.md). Product decisions are in [`docs/decisions.md`](docs/decisions.md).

## Workspaces

| Path                 | Package          | What it is                                                             |
| -------------------- | ---------------- | ---------------------------------------------------------------------- |
| `apps/dashboard`     | `@lbc/dashboard` | Staff app. Dev server on port 3000                                     |
| `apps/web`           | `@lbc/web`       | Public website. Dev server on port 3001                                |
| `packages/ui`        | `@lbc/ui`        | Shared UI kit (shadcn/ui primitives, brand assets)                     |
| `packages/config`    | `@lbc/config`    | Tailwind v4 theme (`theme.css`), ESLint, Prettier and tsconfig presets |
| `packages/db`        | `@lbc/db`        | Pinned Supabase CLI and generated database types                       |
| `packages/providers` | `@lbc/providers` | SMS, email, payment and monitoring adapters (stub, ADR-016)            |

The database lives in `supabase/` at the root, where the Supabase CLI requires it: `config.toml`, `migrations/`, pgTAP `tests/`, `seed.sql`, `seed.local-auth.sql` (local sign in only, run by `pnpm db:seed-local-auth`) and edge `functions/`.

## Prerequisites

- Node.js 24.19.0 or later
- pnpm 12.6.0 (`corepack enable` picks up the version pinned in `package.json`). Never use npm or yarn.
- Git
- Docker (Docker Desktop on Windows and macOS), running, for the local database
- Optional: [gitleaks](https://github.com/gitleaks/gitleaks) for the local secret scan. The pre-commit hook warns and skips the scan when it is not installed.

## Pinned versions

Every dependency is pinned to an exact version. ESLint is held at 9.x and TypeScript at 6.0.x because typescript-eslint supports TypeScript below 6.1 only and eslint-plugin-jsx-a11y does not support ESLint 10 yet. Check those peer ranges (`pnpm view <package> peerDependencies`) before bumping either.

The shadcn CLI is not a dependency; it runs through `pnpm dlx` at the version verified against this setup, **shadcn 4.21.0**. See `docs/standards/frontend.md` section 3 for the steps after `shadcn add`.

## Install

```sh
pnpm install
```

This also installs the Git hooks (Husky runs through the `prepare` script).

## Run

```sh
pnpm dev
```

Starts both apps: the dashboard at http://localhost:3000 and the public site at http://localhost:3001. To run one app only, use `pnpm --filter @lbc/dashboard dev` or `pnpm --filter @lbc/web dev`.

## Quality commands

| Command                       | What it does                                                                             |
| ----------------------------- | ---------------------------------------------------------------------------------------- |
| `pnpm lint`                   | ESLint in every workspace plus the root scripts. Zero errors and zero warnings allowed   |
| `pnpm typecheck`              | `tsc --noEmit` in every workspace (the apps generate Next.js route types first)          |
| `pnpm test`                   | Vitest with v8 coverage (80% lines and branches in `packages/ui` and `packages/config`)  |
| `pnpm format`                 | Prettier, writes changes                                                                 |
| `pnpm format:check`           | Prettier, fails on any difference                                                        |
| `pnpm check:em-dash`          | Fails if any tracked or new text file contains an em dash                                |
| `pnpm check:service-role-key` | Fails if the Supabase service role key is referenced under `apps/` or in a `vercel.json` |
| `pnpm duplicates`             | jscpd: fails on any duplicated block of 100 or more tokens (`.jscpd.json`)               |
| `pnpm verify`                 | Every gate above in order, plus the database and generated files checks (see below)      |
| `pnpm build`                  | Production build of both apps                                                            |

### `pnpm verify`

One command, same locally and in CI. It stops at the first failure and runs, in order:

1. Static checks: `format:check`, `lint`, `check:em-dash`, `check:service-role-key`, `typecheck`, `test` (coverage), `duplicates`.
2. Database checks: `db:reset`, `db:test` (pgTAP, including the RLS and audit structure test), then `schema:export --require-database`.
3. `codegen:check`: the committed GraphQL schema and generated types must match what the migrations and `.graphql` files produce.

Local and CI differ only in when step 2 runs. In CI it always runs. Locally it runs when `supabase/` changed against `main` (or `origin/main`), or when you pass `pnpm verify --database`. It needs the local stack: run `pnpm db:start` first. `codegen:check` compares with Git, so after changing a migration, commit the regenerated `graphql/schema.graphql` and `packages/db/src/generated/` before expecting `verify` to pass.

## Database

The Supabase CLI is pinned in `packages/db` (**supabase 2.117.0**) and runs through these root scripts. Never install it globally or through npm.

| Command                       | What it does                                                       |
| ----------------------------- | ------------------------------------------------------------------ |
| `pnpm db:start`               | Starts local Postgres, Auth, Storage and the GraphQL API in Docker |
| `pnpm db:status`              | Prints the local URLs and keys                                     |
| `pnpm db:reset`               | Rebuilds the database from zero: every migration, then `seed.sql`  |
| `pnpm db:test`                | Runs the pgTAP tests in `supabase/tests`                           |
| `pnpm db:new <verb>_<object>` | Creates a timestamped migration, e.g. `pnpm db:new create_members` |
| `pnpm db:stop`                | Stops the local stack                                              |

First run: `pnpm db:start` (the first start downloads the Docker images and takes a few minutes), then copy `.env.example` to `.env.local` and fill it in from `pnpm db:status`. `.env.local` is gitignored; never commit keys.

Attendance edit window (LBC-43): an usher can record or change a service's headcount until the end of the seventh day after the service day (church time zone). After that only the secretary or super admin can, and the usher gets `AUTH_FORBIDDEN`. The seeded October 2026 services are past that window, so sign in as `secretary@demo.church` to change their counts, or use an upcoming generated Sunday as the usher.

### Hosted demo project (manual, one time)

The demo runs on the Supabase **free** plan with seed data only (ADR-004, ADR-016). A church account owner does this once:

1. Create a project at https://supabase.com/dashboard on the free plan, in the region closest to the church.
2. `pnpm --filter @lbc/db supabase login`, then `pnpm --filter @lbc/db supabase link --project-ref <project-ref>`.
3. `pnpm --filter @lbc/db supabase db push --include-seed` to apply the migrations and fake demo seed data. Never load `supabase/seed.local-auth.sql` or enter real member data.
4. Put the project URL and anon key in the Vercel environment settings (see "Deployment on Vercel"), never in Git.

For hosted demo credentials, idle pause/resume steps, the day-before-presentation checklist, weekly manual `pg_dump` backups and the Android mobile-data smoke test, see [`docs/runbook.md`](docs/runbook.md).

To preview a production build locally, build first, then run `pnpm --filter @lbc/web exec next start --port 3001` (or the dashboard on 3000).

## GraphQL

Operations live in `graphql/` as `.graphql` files. What the API exposes depends on the database role, so there are two schemas, each with its own operations and generated file. All of them are committed and marked generated: never edit them by hand.

| Audience        | Schema (exported as)                                 | Operations                                                   | Generated types (import from)                                  |
| --------------- | ---------------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------- |
| Public site     | `graphql/schema.graphql` (`anon`)                    | `graphql/queries/`, `graphql/mutations/`                     | `packages/db/src/generated/graphql.ts` (`@lbc/db`)             |
| Staff dashboard | `graphql/dashboard.schema.graphql` (`authenticated`) | `graphql/dashboard/queries/`, `graphql/dashboard/mutations/` | `packages/db/src/generated/dashboard.ts` (`@lbc/db/dashboard`) |

Dashboard operations need their own schema because functions such as `logAuditEvent` are granted to `authenticated` only, so they are absent from the `anon` schema.

| Command              | What it does                                                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------- |
| `pnpm schema:export` | Refreshes both schema files from the running local database (`pnpm db:start` first)                     |
| `pnpm codegen`       | Runs `schema:export`, then generates the types. Without Docker it keeps the committed schema            |
| `pnpm codegen:check` | Regenerates and fails if the generated files differ from Git. CI only: it fails on any uncommitted tree |

`pnpm verify` runs `pnpm codegen:check` (see Quality commands). For full coverage of "CI fails if generated types are out of date", CI runs, in order: `supabase db reset`, `pnpm schema:export --require-database` (fails instead of skipping when the database is down), then `pnpm codegen:check`. That catches both a schema that drifted from the migrations and types that drifted from the schema.

The export runs the introspection query inside Postgres, once as the `anon` role and once as `authenticated` (`docker exec psql` and `graphql.resolve()`). It needs no API key, and the service role key is never used. It turns pg_graphql introspection on inside a transaction that is rolled back, because introspection is off by default.

The client is urql (ADR-015). `apps/dashboard/src/config/graphql-client.ts` sends the signed-in user's access token as the bearer and the anon key as `apikey`, and turns every failure into a typed `AppError` through `runQuery` and `runMutation`.

pg_graphql carries the `JSON` scalar as a serialized string: pass `JSON.stringify(value)` for a `JSON` variable, not an object.

## Staff sign in (LBC-18)

The dashboard signs staff in with email and password, then a six digit code from an authenticator app (Supabase Auth TOTP). Super admin, pastor and treasurer must have two-factor and are walked through setting it up at their first sign in (QR code and a manual key). Other roles can add it from `/account/security`. A session ends after 30 minutes without a request (`IDLE_TIMEOUT_MINUTES`, SET-04), and the sign out button is in the header of every dashboard page.

- The auth provider is only imported in `packages/providers/src/auth/` (rule 6). The dashboard uses the `AuthPort` interface from `@lbc/providers`.
- `apps/dashboard/src/proxy.ts` (Next.js 16's name for middleware) validates the session on every request, enforces the idle limit with an httpOnly `lbc_last_activity` cookie, and redirects visitors who have not finished signing in. `requireStaff()` then checks, through GraphQL as the user, that the account is active and that roles needing two-factor are at aal2.
- The database enforces two-factor too (LBC-41). The role helpers in `private` treat super admin, pastor and treasurer as not held unless the access token's `aal` claim is exactly `aal2`, so a password-only token cannot read or change data through GraphQL even if it bypasses the dashboard. A user who also holds another role (for example pastor and usher) keeps only that role until the code is verified. The one thing an aal1 user can still read is their own `staff` row and their own `staff_roles` rows, which is what the login flow needs to decide between enrolment and the code step. The list of roles that need two-factor is `private.mfa_required_roles()` and must match `MFA_REQUIRED_ROLES` in `apps/dashboard/src/core/auth/roles.ts`: change both together.
- Every login is written to the audit log with `logAuditEvent` after the session is complete (aal2 where required). Failed logins cannot be logged: `anon` may not call it.
- Rate limiting of passwords and codes is Supabase Auth's (`[auth.rate_limit]` in `supabase/config.toml`).

### Signing in locally (development only)

`pnpm db:seed-local-auth` loads `supabase/seed.local-auth.sql` into the **local** database container and gives every `@demo.church` staff member the password **`Dev-Only-Passw0rd`** (it meets the local password policy). This repository is public, so that password is not a secret and protects nothing. The file is deliberately **not** in `[db.seed] sql_paths`, so a reset, a push with seed data and CI never load it. The script only talks to the Docker container named after `project_id` and refuses to run when that container is not running. Order: `pnpm db:start`, `pnpm db:reset`, `pnpm db:seed-local-auth` (repeat the last two after every reset).

| Email                         | Role            | Scope           | Two-factor required |
| ----------------------------- | --------------- | --------------- | ------------------- |
| `super-admin@demo.church`     | Super admin     | Full access     | Yes                 |
| `pastor@demo.church`          | Pastor          | Full pastoral   | Yes                 |
| `treasurer@demo.church`       | Treasurer       | Finance         | Yes                 |
| `secretary@demo.church`       | Secretary       | Church office   | No                  |
| `usher@demo.church`           | Usher           | Attendance      | No                  |
| `department-head@demo.church` | Department head | Choir           | No                  |
| `content-editor@demo.church`  | Content editor  | Public content  | No                  |
| `area-leader@demo.church`     | Area leader     | North Demo Area | No                  |

`supabase/seed.sql` creates a deterministic fake dataset (fixed random seed `0.2026`, rebuilt from zero by `pnpm db:reset`): 80 households, 300 members across 5 areas and 8 departments (including minors in Children's Ministry and Youth, fake `+233` phone numbers, `@example.org` emails and no real photos), 15 visitor follow-ups, 4 medical notes, 4 pastoral notes, 52 Sundays of 2026 services (two services per Sunday plus monthly midweek and special services) with plausible attendance trends, 4 programs, 21 content items across every workflow state, and 12 sermons with placeholder YouTube links. Local sign in needs the Auth, API gateway and REST containers, so start the stack with:

```
pnpm db:start -x realtime,storage-api,imgproxy,mailpit,postgres-meta,studio,edge-runtime,logflare,vector,supavisor
```

Put the local URL and anon key from `pnpm db:status` in `apps/dashboard/.env.local`, then `pnpm --filter @lbc/dashboard dev`. The dashboard needs `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` at runtime: a request without them fails loudly. `next build` does not need them, because every page that reads them is rendered per request and never prerendered. Authenticator codes need a real authenticator app (or any RFC 6238 SHA-1, 6 digit, 30 second generator) fed with the setup key.

### Staff invites (LBC-19)

A super admin invites staff from `/settings/staff`. The dashboard server calls the `invite-staff` edge function with the super admin's session. The function checks the invite in the database, sends Supabase Auth's built-in invite email, then creates the staff profile and roles. The email links to `/auth/accept-invite?token_hash=...&type=invite` (template `supabase/templates/invite.html`). That page exchanges the token hash for a session on the server (`AuthPort.verifyInviteToken`), lets the invitee choose a password under the same policy as sign in (`AuthPort.setPassword`), then sends them through the normal sign in, where super admin, pastor and treasurer enrol two-factor. Locally the email lands in Mailpit (http://127.0.0.1:54324), so start the stack without excluding `mailpit` and `edge-runtime`, and run `supabase functions serve` from `packages/db` (`pnpm --filter @lbc/db supabase functions serve`). The invite template and its 24 hour link lifetime (`otp_expiry`) are read when the stack starts, so restart it after changing them.

### Hosted Auth settings (set in the Supabase dashboard)

`supabase/config.toml` only configures the **local** stack. A hosted project does not read it, so these settings must be applied by hand in the dashboard (Authentication) for the demo and, later, production:

- **Sign-ups: off** ("Allow new users to sign up" in Authentication, Sign In / Providers). Staff are provisioned by a super admin (LBC-19), never by self sign-up. Keep the **Email provider enabled**: in `config.toml` its `[auth.email] enable_signup` switch is the provider switch, and setting it to false makes every sign in fail with "Email logins are disabled". Locally, `[auth] enable_signup = false` is what blocks sign-up.
- **TOTP two-factor: on** (Authentication, Multi-Factor, enrol and verify).
- **Email**: confirmations on for invited staff, with real email delivery configured before invites are sent. Local uses no confirmations.
- **Password policy** (PRD NFR "strong password rules"): minimum length 12, letters and digits with upper and lower case (`lower_upper_letters_digits`). The local config uses the same. Leaked password protection is a Pro plan feature: enable it when the plan allows.
- **Refresh token rotation: on**, with the reuse interval at the default 10 seconds. **JWT expiry**: 3600 seconds (one hour). The 30 minute idle limit is enforced by the dashboard itself.
- **Rate limits**: keep Supabase's defaults for sign in and token verification. They are the brake on password and code guessing.
- Never load `supabase/seed.local-auth.sql` into a hosted project.
- **Staff invites (LBC-19)**: set **Site URL** (Authentication, URL Configuration) to the dashboard origin, because the invite link is built from it. In Authentication, Email Templates, **Invite user**, use the subject and body of `supabase/templates/invite.html` (the link must stay `{{ .SiteURL }}/auth/accept-invite?token_hash={{ .TokenHash }}&type=invite`). Set **Email OTP Expiration** (Authentication, Providers, Email) to 86400 seconds so an invite link lasts 24 hours, as locally. The built-in email service is free but sends only a few emails per hour; the invite function then answers `STAFF_INVITE_RATE_LIMITED`.

## Continuous integration

`.github/workflows/ci.yml` runs on every pull request and on every push to `main`. It uses free GitHub-hosted `ubuntu-latest` runners only, needs no secrets, and cancels a superseded run when a pull request gets a new push. Actions are pinned by commit SHA (the release tag is in the comment); bump them by hand. Node is pinned to major 24 in the workflow, because `engines` (`>=24.19.0`) would otherwise float to Node 26. pnpm comes from the `packageManager` field through Corepack, and the Supabase CLI is the one pinned in `packages/db`. CI starts only the database container (`supabase start -x ...`) because pgTAP and the schema export need nothing else.

| Job (status check name) | What it runs                                                                                                                     | Required |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------- | -------- |
| `Verify`                | Install, then `pnpm verify`: format, lint, em dashes, types, tests, duplicates, pgTAP, schema export, codegen                    | Yes      |
| `Secret scan`           | gitleaks 8.30.1 (binary, checksum verified) over the full Git history, zero findings allowed                                     | Yes      |
| `Dependency audit`      | `pnpm audit --prod --audit-level high`. Fails on any high or critical production advisory. Not yet in the branch-protection list | No       |

The `gitleaks-action` is not used: it needs a paid license key for organisation repositories.

`pnpm-workspace.yaml` carries one `override`: `source-map-js` 1.2.2. The pinned Next.js (16.4.x) pins `postcss` 8.5.23, which declares `source-map-js` `^1.2.1`, and 1.2.1 carries a high advisory (GHSA-68fv-2mgg-jv7q) that would fail the `Dependency audit` job. The override is a patch bump inside that range. Remove it once Next ships a `postcss` that requires a patched `source-map-js`, and re-check it on every Next upgrade.

### RLS and audit structure check

`supabase/tests/structure/public-tables-security.test.sql` runs inside `pnpm db:test`, locally and in CI. It fails if any table in `public` has row level security disabled (`RLS_DISABLED`), has no policy (`NO_POLICIES`) or has no enabled audit trigger (`NO_AUDIT_TRIGGER`). A table counts as audited only when it has a complete audit trigger: a row-level AFTER trigger that runs `audit.record_change()`, covers INSERT, UPDATE and DELETE, has no `UPDATE OF` column list or `WHEN` condition, and is enabled for normal sessions (`ENABLE` or `ENABLE ALWAYS`; replica-only and disabled triggers do not count). The audit part is always on: the test also fails if `audit.record_change()` itself is missing. The same file proves each failure with probe tables that are rolled back. The `audit.log` tests (grants, immutability for every role, the LOGIN and EXPORT entry point) are in `supabase/tests/audit/`.

### Branch protection on `main` (a repository setting, applied once by the tech lead)

Branch protection is not part of the workflow file. Apply it with an admin token, once the `CI` workflow has run at least once so the check names exist:

```sh
gh api --method PUT repos/Living-Spring-Baptist-Church/church-cms/branches/main/protection --input - <<'JSON'
{
  "required_status_checks": { "strict": true, "checks": [{ "context": "Verify" }, { "context": "Secret scan" }] },
  "enforce_admins": true,
  "required_pull_request_reviews": { "required_approving_review_count": 0, "dismiss_stale_reviews": true },
  "restrictions": null,
  "allow_force_pushes": false,
  "allow_deletions": false
}
JSON
```

This requires a pull request (with 0 required approvals, so the sole author can merge their own pull request after the agent review and QA steps of CLAUDE.md section 3), requires `Verify` and `Secret scan` to pass on an up-to-date branch (`strict`), applies to admins too (`enforce_admins`), and blocks direct pushes, force pushes and deletion. Raise the approval count when a second maintainer joins. Renaming a job in `ci.yml` changes its check name and must be matched here.

The repository is **public** on purpose: GitHub free cannot protect the branches of a private repository, and the Vercel Hobby plan cannot connect a private repository owned by an organisation (ADR-008). Public means no secret and no real data may ever be committed, now or in history (CLAUDE.md rules 7 and 8). The secret scan and the service role key check exist for that reason.

## Deployment on Vercel

Two Vercel projects on the free Hobby plan, both connected to this GitHub repository (ADR-008, ADR-016). The tech lead creates them once; day to day work never needs the Vercel CLI.

| Vercel project  | Root directory   |
| --------------- | ---------------- |
| `lbc-dashboard` | `apps/dashboard` |
| `lbc-web`       | `apps/web`       |

- Both projects use the Next.js preset, Node 24.x and "Include source files outside of the Root Directory" (the apps import `packages/ui` and `packages/config`). Vercel installs from the repository root with the pnpm version pinned in `package.json` and builds each app with `next build`. No `vercel.json` is needed, and none may ever contain secrets.
- Every pull request gets a preview deployment of each app. A push to `main` deploys the Production environment of each project, which is the **demo** (fake seed data only).
- Build either app locally with `pnpm --filter @lbc/dashboard build` or `pnpm --filter @lbc/web build`.

### Environment variables

Set in the Vercel project settings, per environment, never in Git. `NEXT_PUBLIC_*` values are inlined at build time, so changing one needs a redeploy.

| Variable                        | `lbc-dashboard` | `lbc-web` | Production (the demo)   | Preview            | Development (local)                  |
| ------------------------------- | --------------- | --------- | ----------------------- | ------------------ | ------------------------------------ |
| `NEXT_PUBLIC_SUPABASE_URL`      | Yes             | Yes       | Hosted demo project URL | Same as Production | `http://127.0.0.1:54321`             |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes             | Yes       | Demo project anon key   | Same as Production | Local anon key from `pnpm db:status` |
| `APP_ENV`                       | Yes             | No        | `demo`                  | `demo`             | `local`                              |
| `PUBLIC_SITE_URL`               | Optional        | No        | `lbc-web` origin        | Optional preview   | `http://localhost:3001`              |
| `REVALIDATION_SECRET`           | Optional        | Optional  | Shared random secret    | Optional           | Local shared secret                  |
| `SUPABASE_SERVICE_ROLE_KEY`     | **Never**       | **Never** | **Never**               | **Never**          | **Never**                            |

`APP_ENV=demo` displays the "Demo – fake data only" banner on every dashboard page, including `/login` and `/auth/accept-invite`. `SENTRY_DSN` appears in `.env.example`, but no app reads it yet. Add it to this table and to Vercel in the ticket that first reads it.

**The Supabase service role key must never be added to either Vercel project, in any environment.** It bypasses RLS and lives only in Supabase edge function secrets (ADR-004, CLAUDE.md rule 8). `pnpm check:service-role-key`, part of `pnpm verify` and CI, fails when `service_role` is referenced under `apps/` or in any `vercel.json`. It cannot see the Vercel dashboard, so whoever edits the project's environment variables page checks this by hand. Preview deployments use the demo database because there is no separate staging project yet, so they hold fake data only.

### Security headers

Both apps send the same headers on every response. They are defined once in `packages/config/src/security-headers.ts` (unit tested there) and applied through `headers()` in each `next.config.ts`.

| Header                      | Value                                                                            |
| --------------------------- | -------------------------------------------------------------------------------- |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains` (HTTPS only for two years)                 |
| `Content-Security-Policy`   | `frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'` |
| `X-Frame-Options`           | `DENY`                                                                           |
| `X-Content-Type-Options`    | `nosniff`                                                                        |
| `Referrer-Policy`           | `strict-origin-when-cross-origin`                                                |
| `Permissions-Policy`        | `camera=(), microphone=(), geolocation=()`                                       |

- **Nobody may frame either app.** The PRD only embeds third party video into the public site (CNT-04, an outbound frame) and nothing needs another site to embed ours, so `frame-ancestors 'none'` applies to the public site too.
- **No HSTS `preload`.** Preload is slow to undo and covers every subdomain of the domain. The demo lives on `*.vercel.app`, which Vercel already covers, and the church's own domain is not chosen yet. Revisit when that domain exists and every subdomain serves HTTPS.
- **The CSP is conservative on purpose.** It has no `script-src`, `style-src` or `connect-src`, because Next.js needs inline scripts for hydration and a strict script policy needs a per request nonce from middleware, which does not exist yet (and would make the static public site dynamic). Follow-up when the dashboard middleware lands: a nonce based `script-src`, plus `connect-src` limited to `'self'` and the `NEXT_PUBLIC_SUPABASE_URL` origin, then the same for the public site with YouTube in `frame-src`. Test it in a browser first, including the Vercel preview toolbar.
- `upgrade-insecure-requests` is left out: it breaks plain `http://localhost` in some browsers, and HSTS already covers real traffic.
- `poweredByHeader` is off in both apps.

## Git hooks

Installed by Husky on `pnpm install`.

| Hook         | Checks                                                                                                                                                                                                                                                                    |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pre-commit` | lint-staged (ESLint and Prettier on staged files), the em dash check on staged files, gitleaks on staged changes when installed                                                                                                                                           |
| `commit-msg` | commitlint: Conventional Commits, header at most 72 characters                                                                                                                                                                                                            |
| `pre-push`   | Each pushed branch matches `<type>/LBC-<n>-<short-description>` (types: feat, fix, chore, docs, refactor, test, perf, hotfix, release) or is `dev`, `staging` or `production`. Pushes to `main` are rejected; it changes only through pull requests. Tags are not checked |

To check the current branch name by hand, run `node scripts/check-branch-name.mjs < /dev/null`. In Git Bash the redirect is needed, otherwise the script waits for the ref list git would normally pipe in.

## Styling

Both apps import `@lbc/config/theme.css` from their `src/app/globals.css`. It holds the church palette, the semantic light and dark tokens and the base layer. There is no `tailwind.config.js`. `theme.css` has the `@source` line for `packages/ui/src`, so the UI kit classes are generated in both apps.
