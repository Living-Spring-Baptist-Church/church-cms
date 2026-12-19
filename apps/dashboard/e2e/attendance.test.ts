import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { expect, test, type Locator } from "@playwright/test";

import {
  expectNoAxeViolations,
  hasHorizontalOverflow,
  isMobileProject,
} from "./support/overview-page";
import { authStatePath } from "./support/seed-staff";

const REPOSITORY_ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const SUPABASE_CONFIG_FILE = `${REPOSITORY_ROOT}supabase/config.toml`;
const TODAY_SERVICE_ID = "b1990000-0000-4000-8000-000000000032";
const TODAY_SERVICE_NAME = "LBC-32 Today Service";
const MIN_TAP_TARGET_PX = 44;
const MAX_INTERACTIONS = 10;
const SLOW_4G_THROUGHPUT_BYTES_PER_SECOND = (400 * 1024) / 8;
const SLOW_4G_LATENCY_MS = 400;

function databaseContainer(): string {
  const match = /^project_id\s*=\s*"([^"]+)"/m.exec(readFileSync(SUPABASE_CONFIG_FILE, "utf8"));
  const projectId = match?.[1];
  if (!projectId) {
    throw new Error("Missing project_id in supabase/config.toml");
  }
  return `supabase_db_${projectId}`;
}

function runLocalSql(sql: string): string {
  return execFileSync(
    "docker",
    [
      "exec",
      "-i",
      databaseContainer(),
      "psql",
      "-U",
      "postgres",
      "-d",
      "postgres",
      "--tuples-only",
      "--no-align",
      "--set",
      "ON_ERROR_STOP=1",
    ],
    { encoding: "utf8", input: sql },
  ).trim();
}

function ensureTodayService(): void {
  runLocalSql(`
    insert into public.services (id, name, type, starts_at)
    values (
      '${TODAY_SERVICE_ID}',
      '${TODAY_SERVICE_NAME}',
      'sunday',
      date_trunc('minute', now())
    )
    on conflict (id) do update
      set starts_at = excluded.starts_at,
          archived_at = null;
    delete from public.attendance_counts where service_id = '${TODAY_SERVICE_ID}';
  `);
}

function cleanupTodayService(): void {
  runLocalSql(`
    delete from public.attendance_counts where service_id = '${TODAY_SERVICE_ID}';
    delete from public.services where id = '${TODAY_SERVICE_ID}';
  `);
}

function countRowsForTodayService(): number {
  const output = runLocalSql(
    `select count(*) from public.attendance_counts where service_id = '${TODAY_SERVICE_ID}';`,
  );
  return Number.parseInt(output, 10);
}

async function expectMinTapTarget(locator: Locator, label: string): Promise<void> {
  const box = await locator.boundingBox();
  expect(box, `${label} should have a bounding box`).not.toBeNull();
  expect(box?.height ?? 0, `${label} height`).toBeGreaterThanOrEqual(MIN_TAP_TARGET_PX);
  expect(box?.width ?? 0, `${label} width`).toBeGreaterThanOrEqual(MIN_TAP_TARGET_PX);
}

test.describe.configure({ mode: "serial" });

test.beforeAll(() => {
  ensureTodayService();
});

test.afterAll(() => {
  cleanupTodayService();
});

test.describe("mobile headcount recording as usher", () => {
  test.use({ storageState: authStatePath("usher") });

  test("should complete a count on today's service in under 10 interactions on slow 4G at 375px", async ({
    page,
    context,
  }, testInfo) => {
    test.skip(!isMobileProject(testInfo), "Slow 4G 375px journey runs in mobile-375 project");
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: SLOW_4G_LATENCY_MS,
      downloadThroughput: SLOW_4G_THROUGHPUT_BYTES_PER_SECOND,
      uploadThroughput: SLOW_4G_THROUGHPUT_BYTES_PER_SECOND,
    });

    await page.goto("/attendance");
    await expect(page.getByRole("heading", { level: 1, name: "Attendance" })).toBeVisible();
    await expect(page.getByLabel("Service")).toContainText(TODAY_SERVICE_NAME);
    expect(await hasHorizontalOverflow(page)).toBe(false);

    const menInput = page.getByLabel("Men", { exact: true });
    const womenInput = page.getByLabel("Women", { exact: true });
    const childrenInput = page.getByLabel("Children", { exact: true });
    const visitorsInput = page.getByLabel("Visitors", { exact: true });
    const saveButton = page.getByRole("button", { name: "Save attendance" });

    await expectMinTapTarget(page.getByRole("button", { name: "Decrease men" }), "Decrease men");
    await expectMinTapTarget(page.getByRole("button", { name: "Increase men" }), "Increase men");
    await expectMinTapTarget(menInput, "Men input");
    await expectMinTapTarget(saveButton, "Save button");

    let interactions = 0;
    await menInput.fill("40");
    interactions += 1;
    await womenInput.fill("55");
    interactions += 1;
    await childrenInput.fill("25");
    interactions += 1;
    await visitorsInput.fill("4");
    interactions += 1;
    await page.getByRole("button", { name: "Increase visitors" }).click();
    interactions += 1;

    await expect(page.locator("output")).toHaveText("125");

    await saveButton.click();
    interactions += 1;

    expect(interactions).toBeLessThan(MAX_INTERACTIONS);
    await expect(
      page.getByText(`Attendance saved: 125 total for ${TODAY_SERVICE_NAME}.`),
    ).toBeVisible();
    expect(countRowsForTodayService()).toBe(1);

    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1,
    });

    await page.reload();
    await expect(page.getByLabel("Men", { exact: true })).toHaveValue("40");
    await expect(page.getByLabel("Visitors", { exact: true })).toHaveValue("5");
    await expect(page.getByText(/Last recorded by Demo Usher on/)).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test("should never create duplicate rows when double-tapping save", async ({ page }) => {
    await page.goto("/attendance");
    await expect(page.getByLabel("Service")).toContainText(TODAY_SERVICE_NAME);

    const saveButton = page.getByRole("button", { name: /Save attendance|Update attendance/ });
    await saveButton.dblclick();

    await expect(
      page.getByText(new RegExp(`Attendance saved: .* total for ${TODAY_SERVICE_NAME}\\.`)),
    ).toBeVisible();
    expect(countRowsForTodayService()).toBe(1);
  });

  test("should let an usher pick another service and lock services older than 7 days", async ({
    page,
  }) => {
    await page.goto("/attendance");
    await page.getByLabel("Service").click();
    await page.getByRole("option", { name: /Harvest Thanksgiving Service/ }).click();

    await expect(page.getByText(/Ushers can record or edit counts up to 7 days/)).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Save attendance|Update attendance/ }),
    ).toBeDisabled();
  });
});

test.describe("recent services list for secretary", () => {
  test.use({ storageState: authStatePath("secretary") });

  test("should show both the recorder and recent services list with recorder names", async ({
    page,
  }, testInfo) => {
    await page.goto("/attendance");
    await expect(page.getByRole("heading", { name: "Record headcount" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Recent services" })).toBeVisible();
    const listRegion = isMobileProject(testInfo) ? page.getByRole("main") : page.getByRole("table");
    await expect(listRegion.getByText(/Demo Usher/).first()).toBeVisible();
    await expectNoAxeViolations(page);
  });
});

test.describe("recent services list for pastor", () => {
  test.use({ storageState: authStatePath("pastor") });

  test("should show recent totals and recorder names without the recording form", async ({
    page,
  }, testInfo) => {
    await page.goto("/attendance");
    await expect(page.getByRole("heading", { name: "Recent services" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Record headcount" })).toHaveCount(0);
    const listRegion = isMobileProject(testInfo) ? page.getByRole("main") : page.getByRole("table");
    await expect(listRegion.getByText(/Demo Usher/).first()).toBeVisible();
    await expectNoAxeViolations(page);
  });
});

for (const deniedRole of ["treasurer", "contentEditor", "areaLeader"] as const) {
  test.describe(`${deniedRole} opening attendance directly`, () => {
    test.use({ storageState: authStatePath(deniedRole) });

    test(`should see page not found when ${deniedRole} opens /attendance`, async ({ page }) => {
      await page.goto("/attendance");
      await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    });
  });
}
