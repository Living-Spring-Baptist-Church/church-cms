import { expect, test, type Locator, type Page } from "@playwright/test";

import {
  dashboardHeading,
  expectNoAxeViolations,
  hasHorizontalOverflow,
} from "./support/overview-page";
import { authStatePath, type SeedStaffKey } from "./support/seed-staff";

// QA for OVR-01 (LBC-61): the exact numbers each seed role must see from the LBC-37 demo dataset
// (251 live counted members: 225 active and 26 inactive; 25 visitors; deceased and transferred excluded;
// nobody joined or first visited in the current month). Written out so the test never reuses the app's logic.
const MEMBERS_HEADING = "Members";
const CARD_LABELS = [
  "Total members",
  "Active members",
  "Visitors",
  "New members this month",
  "First-time visitors this month",
] as const;
const THIS_MONTH_CARDS = ["New members this month", "First-time visitors this month"] as const;
const AREA_CHART = "Members per area";
const AUXILIARY_CHART = "Members per auxiliary";
const GENDER_CHART = "Members by gender";
const CHART_TITLES = [AREA_CHART, AUXILIARY_CHART, GENDER_CHART] as const;
const ATTENDANCE_HEADING = "Last Sunday's attendance";
const CHURCH_TIME_ZONE = "Africa/Accra";
const COUNT_PATTERN = /^\d{1,3}(,\d{3})*$/;
const LONG_AREA_NAME =
  "Ɔkɔdeɛ Mmɔfra Nkwankwaa ne Mpanimfoɔ Fellowship of the Greater Accra Kasoa Ofankor Amasaman Extension";
const UNBROKEN_AREA_NAME = "Abɔdenkwanmmɔfrakuokɛseɛ'sMinistryOfTheGreaterAccraRegionExtension";
const PHONE_VIEWPORT = { width: 375, height: 812 } as const;
const VIEWPORTS = [
  { name: "phone", ...PHONE_VIEWPORT },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1280, height: 800 },
] as const;
const COLOR_SCHEMES = ["light", "dark"] as const;

type ChartRow = readonly [label: string, count: number];

type RoleNumbers = {
  readonly cards: readonly number[];
  readonly area: readonly ChartRow[];
  readonly auxiliary: readonly ChartRow[];
  readonly gender: readonly ChartRow[];
};

const EXPECTED_NUMBERS: Partial<Record<SeedStaffKey, RoleNumbers>> = {
  pastor: {
    cards: [251, 225, 25, 0, 0],
    area: [
      ["East Demo Area", 57],
      ["North Demo Area", 56],
      ["West Demo Area", 47],
      ["Central Demo Area", 39],
      ["South Demo Area", 39],
      ["No area", 13],
    ],
    auxiliary: [
      ["MENS", 38],
      ["Children's Ministry", 33],
      ["Choir", 33],
      ["WMU", 32],
      ["Youth", 24],
      ["Evangelism & Welfare", 17],
      ["Ushering", 17],
      ["Media & Tech", 13],
      ["No auxiliary", 84],
    ],
    gender: [
      ["Male", 130],
      ["Female", 121],
    ],
  },
  secretary: {
    cards: [242, 216, 25, 0, 0],
    area: [
      ["East Demo Area", 56],
      ["North Demo Area", 55],
      ["West Demo Area", 45],
      ["Central Demo Area", 37],
      ["South Demo Area", 37],
      ["No area", 12],
    ],
    auxiliary: [
      ["MENS", 38],
      ["Children's Ministry", 33],
      ["Choir", 33],
      ["WMU", 32],
      ["Evangelism & Welfare", 17],
      ["Ushering", 17],
      ["Youth", 15],
      ["Media & Tech", 13],
      ["No auxiliary", 84],
    ],
    gender: [
      ["Male", 125],
      ["Female", 117],
    ],
  },
  departmentHead: {
    cards: [33, 28, 4, 0, 0],
    area: [
      ["North Demo Area", 13],
      ["East Demo Area", 6],
      ["Central Demo Area", 5],
      ["West Demo Area", 4],
      ["South Demo Area", 3],
      ["No area", 2],
    ],
    auxiliary: [["Choir", 33]],
    gender: [
      ["Male", 19],
      ["Female", 14],
    ],
  },
  areaLeader: {
    cards: [47, 27, 8, 0, 0],
    area: [["North Demo Area", 47]],
    auxiliary: [
      ["Choir", 13],
      ["MENS", 7],
      ["WMU", 6],
      ["Evangelism & Welfare", 5],
      ["Ushering", 4],
      ["Media & Tech", 3],
      ["Youth", 3],
      ["No auxiliary", 16],
    ],
    gender: [
      ["Male", 25],
      ["Female", 22],
    ],
  },
};

function memberSection(page: Page): Locator {
  return page.getByRole("region", { name: MEMBERS_HEADING, exact: true });
}

function statCard(page: Page, label: string): Locator {
  return memberSection(page)
    .getByRole("listitem")
    .filter({ has: page.getByText(label, { exact: true }) });
}

function chartList(page: Page, chartTitle: string): Locator {
  return memberSection(page).getByRole("list", { name: chartTitle, exact: true });
}

function toCount(countText: string): number {
  return Number(countText.replaceAll(",", ""));
}

async function readCardCount(page: Page, label: string): Promise<number> {
  return toCount(await statCard(page, label).getByText(COUNT_PATTERN).innerText());
}

async function readChartRows(page: Page, chartTitle: string): Promise<ChartRow[]> {
  const rowTexts = await chartList(page, chartTitle).getByRole("listitem").allInnerTexts();
  return rowTexts.map((rowText) => {
    const [label = "", countText = ""] = rowText.split("\n").map((line) => line.trim());
    return [label, toCount(countText)] as const;
  });
}

function sumRows(rows: readonly ChartRow[]): number {
  return rows.reduce((total, [, count]) => total + count, 0);
}

/** The current month as staff in Accra would name it, worked out apart from the app. */
function currentChurchMonth(): string {
  return new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: CHURCH_TIME_ZONE,
  }).format(new Date());
}

async function openDashboard(page: Page): Promise<void> {
  await page.goto("/");
  await expect(dashboardHeading(page)).toBeVisible();
}

for (const [staffKey, expected] of Object.entries(EXPECTED_NUMBERS) as [
  SeedStaffKey,
  RoleNumbers,
][]) {
  test.describe(`member statistics numbers as ${staffKey}`, () => {
    test.use({ storageState: authStatePath(staffKey) });

    test.beforeEach(async ({ page }) => {
      await openDashboard(page);
    });

    test("should show the counts the database holds for the role when the Dashboard loads", async ({
      page,
    }) => {
      const shownCounts: number[] = [];
      for (const label of CARD_LABELS) {
        shownCounts.push(await readCardCount(page, label));
      }
      expect(shownCounts).toEqual(expected.cards);
    });

    test("should draw each chart with the role's groups, largest first and unassigned last, when the Dashboard loads", async ({
      page,
    }) => {
      expect(await readChartRows(page, AREA_CHART)).toEqual(expected.area);
      expect(await readChartRows(page, AUXILIARY_CHART)).toEqual(expected.auxiliary);
      expect(await readChartRows(page, GENDER_CHART)).toEqual(expected.gender);
    });

    test("should add the area and gender charts up to Total members when every member is counted once", async ({
      page,
    }) => {
      const totalMembers = await readCardCount(page, "Total members");
      expect(sumRows(await readChartRows(page, AREA_CHART))).toBe(totalMembers);
      expect(sumRows(await readChartRows(page, GENDER_CHART))).toBe(totalMembers);
    });

    test("should name the current Accra month under both this month cards when the Dashboard loads", async ({
      page,
    }) => {
      const monthName = currentChurchMonth();
      for (const label of THIS_MONTH_CARDS) {
        await expect(statCard(page, label).getByText(monthName, { exact: true })).toBeVisible();
      }
    });
  });
}

test.describe("member statistics layout and accessibility as pastor", () => {
  test.use({ storageState: authStatePath("pastor") });

  // The viewports are set by hand below, so the phone project would only repeat the same checks.
  test.skip(({ isMobile }) => isMobile, "viewports are covered inside the desktop project");

  for (const viewport of VIEWPORTS) {
    for (const colorScheme of COLOR_SCHEMES) {
      test(`should be axe clean without sideways scroll when shown at ${viewport.name} width in ${colorScheme} mode`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.emulateMedia({ colorScheme });
        await openDashboard(page);
        await expect(memberSection(page)).toBeVisible();
        expect(await hasHorizontalOverflow(page)).toBe(false);
        await expectNoAxeViolations(page);
      });
    }
  }

  test("should keep the headings in order from Dashboard to Members to each chart when the page is read", async ({
    page,
  }) => {
    await openDashboard(page);
    const headings = await page
      .locator("main")
      .getByRole("heading")
      .evaluateAll((elements) =>
        elements.map((element) => `${element.tagName.toLowerCase()} ${element.textContent}`),
      );
    expect(headings.slice(0, 6)).toEqual([
      "h1 Dashboard",
      `h2 ${MEMBERS_HEADING}`,
      ...CHART_TITLES.map((chartTitle) => `h3 ${chartTitle}`),
      `h2 ${ATTENDANCE_HEADING}`,
    ]);
  });

  for (const [nameKind, areaName] of [
    ["long", LONG_AREA_NAME],
    ["unbroken", UNBROKEN_AREA_NAME],
  ] as const) {
    test(`should wrap a ${nameKind} area name inside its chart without sideways scroll when shown on a phone`, async ({
      page,
    }) => {
      await page.setViewportSize(PHONE_VIEWPORT);
      await openDashboard(page);
      const rowLabels = chartList(page, AREA_CHART)
        .getByRole("listitem")
        .locator("span:first-child");
      await expect(rowLabels.first()).toBeVisible();
      await rowLabels.first().evaluate((label, name) => {
        label.textContent = name;
      }, areaName);
      expect(await hasHorizontalOverflow(page)).toBe(false);
      const labelBox = await rowLabels.first().boundingBox();
      expect(labelBox?.width ?? Infinity).toBeLessThanOrEqual(PHONE_VIEWPORT.width);
    });
  }

  test("should draw the unassigned bar in a quieter colour than the named bars when the chart shows both", async ({
    page,
  }) => {
    await openDashboard(page);
    const bars = chartList(page, AREA_CHART).locator('[data-slot="chart-bar"]');
    const barColours = await bars.evaluateAll((elements) =>
      elements.map((element) => getComputedStyle(element).backgroundColor),
    );
    const namedColour = barColours.at(0);
    const unassignedColour = barColours.at(-1);
    expect(barColours.slice(0, -1).every((colour) => colour === namedColour)).toBe(true);
    expect(unassignedColour).not.toBe(namedColour);
  });

  test("should put no focus stop inside the member numbers when tabbing past them", async ({
    page,
  }) => {
    await openDashboard(page);
    const focusableCount = await memberSection(page)
      .locator("a, button, input, select, textarea, [tabindex]:not([tabindex='-1'])")
      .count();
    expect(focusableCount).toBe(0);
  });
});
