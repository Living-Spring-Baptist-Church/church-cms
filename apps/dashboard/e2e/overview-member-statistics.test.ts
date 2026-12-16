import { expect, test, type Locator, type Page } from "@playwright/test";

import { dashboardHeading, hasHorizontalOverflow } from "./support/overview-page";
import { ROLE_EXPECTATIONS } from "./support/role-expectations";
import { authStatePath, SEED_STAFF_KEYS } from "./support/seed-staff";

// OVR-01 (LBC-61): the member number cards and charts, written out by hand so the test does not reuse the app's copy.
const MEMBERS_HEADING = "Members";
const STAT_CARD_LABELS = [
  "Total members",
  "Active members",
  "Visitors",
  "New members this month",
  "First-time visitors this month",
] as const;
const AREA_CHART = "Members per area";
const AUXILIARY_CHART = "Members per auxiliary";
const GENDER_CHART = "Members by gender";
const CHART_TITLES = [AREA_CHART, AUXILIARY_CHART, GENDER_CHART] as const;
const AUXILIARY_NOTE = "A person in more than one auxiliary is counted in each.";
const OLD_VISITOR_CARD = "New visitors this month";
const COUNT_PATTERN = /^\d{1,3}(,\d{3})*$/;

function memberSection(page: Page): Locator {
  return page.getByRole("region", { name: MEMBERS_HEADING, exact: true });
}

function statCard(page: Page, label: string): Locator {
  return memberSection(page)
    .getByRole("listitem")
    .filter({ has: page.getByText(label, { exact: true }) });
}

/** The group names of one chart, read from its accessible list, in the order shown. */
async function readChartGroups(page: Page, chartTitle: string): Promise<string[]> {
  const rows = memberSection(page)
    .getByRole("list", { name: chartTitle, exact: true })
    .getByRole("listitem");
  const rowTexts = await rows.allInnerTexts();
  return rowTexts.map((rowText) => (rowText.split("\n").at(0) ?? "").trim());
}

for (const staffKey of SEED_STAFF_KEYS) {
  const expectation = ROLE_EXPECTATIONS[staffKey].memberStatistics;

  test.describe(`member statistics as ${staffKey}`, () => {
    test.use({ storageState: authStatePath(staffKey) });

    test.beforeEach(async ({ page }) => {
      await page.goto("/");
      await expect(dashboardHeading(page)).toBeVisible();
    });

    if (expectation === null) {
      test("should show no member numbers or charts to a role that reads no member", async ({
        page,
      }) => {
        await expect(page.getByRole("heading", { level: 2, name: MEMBERS_HEADING })).toHaveCount(0);
        for (const label of STAT_CARD_LABELS) {
          await expect(page.getByText(label, { exact: true })).toHaveCount(0);
        }
        await expect(page.getByRole("heading", { level: 3, name: AREA_CHART })).toHaveCount(0);
      });
      return;
    }

    test("should show the five number cards, each with a count, when the Dashboard loads", async ({
      page,
    }) => {
      await expect(memberSection(page)).toBeVisible();
      for (const label of STAT_CARD_LABELS) {
        const card = statCard(page, label);
        await expect(card).toHaveCount(1);
        const countText = await card.getByText(COUNT_PATTERN).innerText();
        expect(countText).toMatch(COUNT_PATTERN);
      }
      await expect(page.getByText(OLD_VISITOR_CARD, { exact: true })).toHaveCount(0);
    });

    test("should show the area, auxiliary and gender charts with the auxiliary note", async ({
      page,
    }) => {
      for (const chartTitle of CHART_TITLES) {
        await expect(
          memberSection(page).getByRole("heading", { level: 3, name: chartTitle }),
        ).toBeVisible();
      }
      await expect(memberSection(page).getByText(AUXILIARY_NOTE)).toBeVisible();
    });

    if (expectation.onlyAreas !== null) {
      const onlyAreas = expectation.onlyAreas;
      test("should count only the role's own area in the area chart", async ({ page }) => {
        expect(await readChartGroups(page, AREA_CHART)).toEqual(onlyAreas);
      });
    }

    if (expectation.onlyAuxiliaries !== null) {
      const onlyAuxiliaries = expectation.onlyAuxiliaries;
      test("should count only the role's own auxiliary in the auxiliary chart", async ({
        page,
      }) => {
        expect(await readChartGroups(page, AUXILIARY_CHART)).toEqual(onlyAuxiliaries);
      });
    }

    test("should not scroll sideways with the charts on screen", async ({ page }) => {
      expect(await hasHorizontalOverflow(page)).toBe(false);
    });
  });
}
