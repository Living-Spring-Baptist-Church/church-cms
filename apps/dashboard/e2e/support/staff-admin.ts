import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { expect, type Page } from "@playwright/test";

import { OVERVIEW_HEADING } from "./overview-page";
import { LOCAL_DEV_PASSWORD } from "./seed-staff";
import { generateTotpCode } from "./totp";

// LOCAL ONLY (LBC-19). Super admin journeys, Mailpit and SQL checks against the local stack.
const REPOSITORY_ROOT = fileURLToPath(new URL("../../../../", import.meta.url));
const SAFE_PROJECT_ID_PATTERN = /^[A-Za-z0-9_-]+$/;
const MAILPIT_URL = "http://127.0.0.1:54324";
const MAIL_POLL_ATTEMPTS = 30;
const MAIL_POLL_INTERVAL_MILLISECONDS = 1000;
const SIGN_IN_TIMEOUT_MILLISECONDS = 30_000;

export const SUPER_ADMIN = {
  id: "10000000-0000-4000-8000-000000000001",
  email: "super-admin@demo.church",
  fullName: "Demo Super Admin",
} as const;

function firstNameOf(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? "";
}

export const INVITE_EMAIL_SUBJECT = "You have been invited to the church dashboard";

function readDatabaseContainer(): string {
  const config = readFileSync(`${REPOSITORY_ROOT}supabase/config.toml`, "utf8");
  const projectId = /^project_id\s*=\s*"([^"]+)"/m.exec(config)?.[1];
  if (!projectId || !SAFE_PROJECT_ID_PATTERN.test(projectId)) {
    throw new Error("No usable project_id in supabase/config.toml");
  }
  return `supabase_db_${projectId}`;
}

/** Runs SQL as postgres in the local container and returns the unaligned, tuples-only output. */
export function querySql(sql: string): string {
  return execFileSync(
    "docker",
    ["exec", "-i", readDatabaseContainer(), "psql", "-U", "postgres", "-d", "postgres", "-At"],
    { input: sql, encoding: "utf8" },
  ).trim();
}

/** Removes the super admin's authenticator so the next sign in enrols afresh with a known key. */
export function resetSuperAdminTwoFactor(): void {
  querySql(`delete from auth.mfa_factors where user_id = '${SUPER_ADMIN.id}';`);
}

/** Signs in through the real login page; enrols a fresh authenticator when `needsTwoFactor`. */
export async function signInWithPassword(
  page: Page,
  account: { readonly email: string; readonly password: string; readonly fullName: string },
  needsTwoFactor = false,
): Promise<void> {
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  await expect(page.getByLabel("Email")).toHaveValue(account.email);
  await page.getByRole("button", { name: "Sign in" }).click();
  if (needsTwoFactor) {
    await page
      .getByRole("button", { name: "Start setup" })
      .click({ timeout: SIGN_IN_TIMEOUT_MILLISECONDS });
    const setupKey = await page.getByLabel("Setup key").inputValue();
    await page.getByLabel("Code from your app").fill(generateTotpCode(setupKey));
    await page.getByRole("button", { name: "Finish setup" }).click();
  }
  // LBC-52: the signed-in landing page is the overview inside the shell, greeting by first name.
  await expect(page.getByRole("heading", { level: 1, name: OVERVIEW_HEADING })).toBeVisible({
    timeout: SIGN_IN_TIMEOUT_MILLISECONDS,
  });
  await expect(page.getByRole("banner")).toContainText(firstNameOf(account.fullName));
}

export async function signInAsSuperAdmin(page: Page): Promise<void> {
  resetSuperAdminTwoFactor();
  await page.goto("/login");
  await signInWithPassword(page, { ...SUPER_ADMIN, password: LOCAL_DEV_PASSWORD }, true);
}

type MailpitSearch = {
  readonly messages: readonly { readonly ID: string; readonly Subject: string }[];
};
type MailpitMessage = { readonly HTML: string; readonly Subject: string };

export type InviteEmail = {
  readonly subject: string;
  readonly link: string;
  readonly count: number;
};

/** Waits for the invite email to `email` in Mailpit and returns its accept link. */
export async function fetchInviteEmail(email: string): Promise<InviteEmail> {
  for (let attempt = 0; attempt < MAIL_POLL_ATTEMPTS; attempt += 1) {
    const search = (await (
      await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)
    ).json()) as MailpitSearch;
    const first = search.messages[0];
    if (first) {
      const message = (await (
        await fetch(`${MAILPIT_URL}/api/v1/message/${first.ID}`)
      ).json()) as MailpitMessage;
      const href = /href="([^"]*accept-invite[^"]*)"/.exec(message.HTML)?.[1];
      if (!href) {
        throw new Error("The invite email has no accept-invite link");
      }
      return {
        subject: message.Subject,
        link: href.replaceAll("&amp;", "&"),
        count: search.messages.length,
      };
    }
    await new Promise((resolve) => setTimeout(resolve, MAIL_POLL_INTERVAL_MILLISECONDS));
  }
  throw new Error(`No invite email reached ${email}`);
}

/** Number of audit rows for a record, written by `actorId`, with the given table and action. */
export function countAuditRows(options: {
  readonly tableName: string;
  readonly action: string;
  readonly actorId: string;
  readonly where: string;
}): number {
  return Number(
    querySql(
      `select count(*) from audit.log where table_name = '${options.tableName}' and action = '${options.action}' and actor_id = '${options.actorId}' and ${options.where};`,
    ),
  );
}
