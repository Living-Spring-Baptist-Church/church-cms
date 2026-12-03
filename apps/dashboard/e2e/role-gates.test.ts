import { expect, test, type APIRequestContext } from "@playwright/test";

import { readLocalSupabaseEnv } from "./support/local-supabase";
import {
  authStatePath,
  LOCAL_DEV_PASSWORD,
  SEED_STAFF,
  type SeedStaffKey,
} from "./support/seed-staff";

type GraphqlResponse = {
  readonly data?: { readonly getNewVisitorsThisMonth?: number | null } | null;
  readonly errors?: readonly { readonly message: string }[];
};

const NEW_VISITORS_QUERY = "query { getNewVisitorsThisMonth }";

async function signInWithPassword(
  request: APIRequestContext,
  staffKey: SeedStaffKey,
): Promise<string> {
  const { supabaseUrl, supabaseAnonKey } = readLocalSupabaseEnv();
  const response = await request.post(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
    headers: { apikey: supabaseAnonKey },
    data: { email: SEED_STAFF[staffKey].email, password: LOCAL_DEV_PASSWORD },
  });
  expect(response.ok()).toBe(true);
  const body = (await response.json()) as { access_token: string };
  return body.access_token;
}

async function askForNewVisitors(
  request: APIRequestContext,
  accessToken: string,
): Promise<GraphqlResponse> {
  const { supabaseUrl, supabaseAnonKey } = readLocalSupabaseEnv();
  const response = await request.post(`${supabaseUrl}/graphql/v1`, {
    headers: { apikey: supabaseAnonKey, Authorization: `Bearer ${accessToken}` },
    data: { query: NEW_VISITORS_QUERY },
  });
  return (await response.json()) as GraphqlResponse;
}

test.describe("new visitor count through the API", () => {
  test("should return the count when the secretary asks", async ({ request }) => {
    const accessToken = await signInWithPassword(request, "secretary");
    const body = await askForNewVisitors(request, accessToken);
    expect(body.errors).toBeUndefined();
    expect(typeof body.data?.getNewVisitorsThisMonth).toBe("number");
  });

  for (const staffKey of [
    "usher",
    "departmentHead",
    "contentEditor",
    "treasurer",
    "pastor",
  ] as const) {
    test(`should return no count when the ${staffKey} asks with a password-only token`, async ({
      request,
    }) => {
      const accessToken = await signInWithPassword(request, staffKey);
      const body = await askForNewVisitors(request, accessToken);
      expect(body.data?.getNewVisitorsThisMonth ?? null).toBeNull();
      expect(body.errors?.length ?? 0).toBeGreaterThan(0);
    });
  }
});

test.describe("signed out visitor", () => {
  test("should be sent to the login page when opening the overview", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
  });
});

test.describe("usher opening modules directly", () => {
  test.use({ storageState: authStatePath("usher") });

  for (const forbiddenPath of [
    "/finance",
    "/audit",
    "/settings",
    "/reports",
    "/members/new",
    "/settings/staff",
  ]) {
    test(`should see the not found page when the usher opens ${forbiddenPath}`, async ({
      page,
    }) => {
      await page.goto(forbiddenPath);
      await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
      await expect(page.getByText(/finance|offering|audit/i)).toHaveCount(0);
    });
  }
});

// LBC-19: only a super admin manages staff. Other roles reach neither the page nor the data.
for (const staffKey of ["pastor", "secretary"] as const) {
  test.describe(`${staffKey} opening staff settings directly`, () => {
    test.use({ storageState: authStatePath(staffKey) });

    test(`should see the not found page when the ${staffKey} opens /settings/staff`, async ({
      page,
    }) => {
      await page.goto("/settings/staff");
      await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Send invite" })).toHaveCount(0);
      await expect(page.getByText("super-admin@demo.church")).toHaveCount(0);
    });
  });
}

type StaffApiResponse = {
  readonly data?: Record<string, unknown> | null;
  readonly errors?: readonly { readonly message: string }[];
};

const SUPER_ADMIN_STAFF_ID = "10000000-0000-4000-8000-000000000001";
const STAFF_EMAILS_QUERY =
  "query { staffCollection(first: 50) { edges { node { id email lastSignInAt } } } }";
const DEACTIVATE_SUPER_ADMIN = `mutation { deactivateStaff(pStaffId: "${SUPER_ADMIN_STAFF_ID}") { id isActive } }`;
const GRANT_SUPER_ADMIN_TO_SELF = (staffId: string) =>
  `mutation { grantRole(pStaffId: "${staffId}", pRole: "super_admin") { id } }`;
const CHECK_INVITE =
  'query { checkStaffInvite(pEmail: "qa-role-gate@demo.church", pFullName: "QA Gate", pRoles: ["usher"]) }';

async function postGraphql(
  request: APIRequestContext,
  accessToken: string,
  query: string,
): Promise<StaffApiResponse> {
  const { supabaseUrl, supabaseAnonKey } = readLocalSupabaseEnv();
  const response = await request.post(`${supabaseUrl}/graphql/v1`, {
    headers: { apikey: supabaseAnonKey, Authorization: `Bearer ${accessToken}` },
    data: { query },
  });
  return (await response.json()) as StaffApiResponse;
}

function readUserId(accessToken: string): string {
  const payload = accessToken.split(".")[1] ?? "";
  return (JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { sub: string }).sub;
}

test.describe("staff management through the API", () => {
  for (const staffKey of ["usher", "pastor", "secretary"] as const) {
    test(`should get no staff emails and no staff changes when the ${staffKey} calls the API`, async ({
      request,
    }) => {
      const accessToken = await signInWithPassword(request, staffKey);

      const listed = await postGraphql(request, accessToken, STAFF_EMAILS_QUERY);
      const edges =
        (
          listed.data?.staffCollection as
            { edges: { node: { email: string | null; lastSignInAt: string | null } }[] } | undefined
        )?.edges ?? [];
      expect(edges.every(({ node }) => node.email === null && node.lastSignInAt === null)).toBe(
        true,
      );

      for (const mutation of [
        DEACTIVATE_SUPER_ADMIN,
        GRANT_SUPER_ADMIN_TO_SELF(readUserId(accessToken)),
        CHECK_INVITE,
      ]) {
        const body = await postGraphql(request, accessToken, mutation);
        expect(body.errors?.length ?? 0).toBeGreaterThan(0);
        expect(Object.values(body.data ?? {}).every((field) => field === null)).toBe(true);
      }

      const { supabaseUrl, supabaseAnonKey } = readLocalSupabaseEnv();
      const invite = await request.post(`${supabaseUrl}/functions/v1/invite-staff`, {
        headers: { apikey: supabaseAnonKey, Authorization: `Bearer ${accessToken}` },
        data: {
          email: `qa-gate-${staffKey}-${String(Date.now())}@demo.church`,
          fullName: "QA Gate",
          roles: ["super_admin"],
        },
      });
      expect(invite.ok()).toBe(false);
      expect(((await invite.json()) as { error: { code: string } }).error.code).toBe(
        "AUTH_FORBIDDEN",
      );
    });
  }
});
