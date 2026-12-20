import { expect, test, type Locator, type Page } from "@playwright/test";

import {
  AREA_LEADER_MEMBER_COUNT,
  CHOIR_MEMBER_COUNT,
  LARGEST_PAGE_SIZE,
  MEMBERS_PATH,
  PAGE_SIZE,
  SECRETARY_MEMBER_COUNT,
  memberPages,
  openMembers,
  pageSizeSelect,
  resultsStatus,
  searchBox,
  shownEntries,
} from "./support/members-page";
import {
  expectNoAxeViolations,
  hasHorizontalOverflow,
  readFocusRing,
  tabUntilFocused,
} from "./support/overview-page";
import { authStatePath } from "./support/seed-staff";
import { chooseOption } from "./support/select-field";
import { slowDownNavigations } from "./support/slow-navigation";

// LBC-27 QA round 2: numbered pages under URL tampering, page and size combinations, every role's
// page count, and the footer at 375px, tablet and desktop. Seed data only (supabase/seed.sql).

const MIDDLE_PAGE_SIZE = 20;
const SECRETARY_LAST_PAGE = Math.ceil(SECRETARY_MEMBER_COUNT / PAGE_SIZE);
const SECRETARY_LAST_PAGE_FIRST_ROW = (SECRETARY_LAST_PAGE - 1) * PAGE_SIZE + 1;
const SECRETARY_LAST_PAGE_AT_TWENTY = Math.ceil(SECRETARY_MEMBER_COUNT / MIDDLE_PAGE_SIZE);
const SECRETARY_LAST_PAGE_AT_TWENTY_FIRST_ROW =
  (SECRETARY_LAST_PAGE_AT_TWENTY - 1) * MIDDLE_PAGE_SIZE + 1;
const TWENTY_FIRST_ROW = 21;
const THIRTY_FIRST_ROW = 31;
const FOURTH_PAGE = 4;
const SECOND_PAGE_FIRST_ROW = 11;
const TABLET_VIEWPORT = { width: 768, height: 1024 };
/** WCAG 2.5.5 target size: every page link and step is at least 44px high and wide. */
const MINIMUM_TARGET_PIXELS = 44;
const FIRST_PAGE = shownEntries(1, PAGE_SIZE, SECRETARY_MEMBER_COUNT);
const LAST_ROW_RANGE = shownEntries(
  SECRETARY_LAST_PAGE_FIRST_ROW,
  SECRETARY_MEMBER_COUNT,
  SECRETARY_MEMBER_COUNT,
);
const LAST_PAGE_AT_TWENTY_RANGE = shownEntries(
  SECRETARY_LAST_PAGE_AT_TWENTY_FIRST_ROW,
  SECRETARY_MEMBER_COUNT,
  SECRETARY_MEMBER_COUNT,
);

async function expectFirstPageOfTen(page: Page): Promise<void> {
  await expect(resultsStatus(page)).toHaveText(FIRST_PAGE);
  await expect(pageSizeSelect(page)).toHaveText(String(PAGE_SIZE));
  await expect(memberPages(page).getByRole("link", { name: "Page 1" })).toHaveAttribute(
    "aria-current",
    "page",
  );
}

type Box = { readonly x: number; readonly width: number; readonly height: number };

async function readBox(target: Locator): Promise<Box> {
  const box = await target.boundingBox();
  expect(box).not.toBeNull();
  return box ?? { x: 0, width: 0, height: 0 };
}

/** Every visible page link and step is at least 44px square and sits inside the pages landmark. */
async function expectLargeTargetsInsideNavigation(page: Page): Promise<void> {
  const navigationBox = await readBox(memberPages(page));
  const visibleTargets = memberPages(page).locator("a:visible, button:visible");
  for (const target of await visibleTargets.all()) {
    const box = await readBox(target);
    expect(box.width).toBeGreaterThanOrEqual(MINIMUM_TARGET_PIXELS);
    expect(box.height).toBeGreaterThanOrEqual(MINIMUM_TARGET_PIXELS);
    expect(box.x + box.width).toBeLessThanOrEqual(navigationBox.x + navigationBox.width + 1);
  }
}

test.describe("member list QA pages as secretary", () => {
  test.use({ storageState: authStatePath("secretary") });

  test("should read malformed page numbers as page 1 when the URL is tampered with", async ({
    page,
  }) => {
    for (const rawPage of ["0", "-2", "2.5", "abc", "%20", "1e2", "0x2", ""]) {
      await openMembers(page, `${MEMBERS_PATH}?page=${rawPage}`);
      await expectFirstPageOfTen(page);
      await expect(page.locator("[data-slot='error-state']")).toHaveCount(0);
    }
  });

  test("should send a huge or capped page number to the last page when the URL is tampered with", async ({
    page,
  }) => {
    for (const rawPage of ["100000", "100001", "99999999999999999999999"]) {
      await openMembers(page, `${MEMBERS_PATH}?page=${rawPage}`);
      await expect(page).toHaveURL(`${MEMBERS_PATH}?page=${String(SECRETARY_LAST_PAGE)}`);
      await expect(resultsStatus(page)).toHaveText(LAST_ROW_RANGE);
    }
  });

  test("should use the first page value when the page is repeated in the URL", async ({ page }) => {
    await openMembers(page, `${MEMBERS_PATH}?page=2&page=4`);

    await expect(resultsStatus(page)).toHaveText(
      shownEntries(SECOND_PAGE_FIRST_ROW, PAGE_SIZE * 2, SECRETARY_MEMBER_COUNT),
    );
  });

  test("should move a size that is not offered to the nearest one, the smaller on a tie, when the URL is tampered with", async ({
    page,
  }) => {
    const expectedSizes: readonly (readonly [string, number])[] = [
      ["15", PAGE_SIZE],
      ["25", MIDDLE_PAGE_SIZE],
      ["0", PAGE_SIZE],
      ["-30", PAGE_SIZE],
      ["abc", PAGE_SIZE],
      ["1e9", LARGEST_PAGE_SIZE],
      ["21.4", MIDDLE_PAGE_SIZE],
    ];
    for (const [rawSize, shownSize] of expectedSizes) {
      await openMembers(page, `${MEMBERS_PATH}?size=${rawSize}`);
      await expect(pageSizeSelect(page)).toHaveText(String(shownSize));
      await expect(resultsStatus(page)).toHaveText(
        shownEntries(1, shownSize, SECRETARY_MEMBER_COUNT),
      );
    }
  });

  test("should show the right range for each page and size combination, and send a past-end page to the last page of that size", async ({
    page,
  }) => {
    await openMembers(page, `${MEMBERS_PATH}?page=2&size=${String(MIDDLE_PAGE_SIZE)}`);
    await expect(resultsStatus(page)).toHaveText(
      shownEntries(TWENTY_FIRST_ROW, MIDDLE_PAGE_SIZE * 2, SECRETARY_MEMBER_COUNT),
    );
    await openMembers(page, `${MEMBERS_PATH}?page=2&size=${String(LARGEST_PAGE_SIZE)}`);
    await expect(resultsStatus(page)).toHaveText(
      shownEntries(
        THIRTY_FIRST_ROW,
        Math.min(LARGEST_PAGE_SIZE * 2, SECRETARY_MEMBER_COUNT),
        SECRETARY_MEMBER_COUNT,
      ),
    );
    await openMembers(page, `${MEMBERS_PATH}?page=99&size=${String(LARGEST_PAGE_SIZE)}`);
    await expect(memberPages(page).getByRole("button", { name: "Next" })).toBeDisabled();

    await openMembers(page, `${MEMBERS_PATH}?page=99&size=${String(MIDDLE_PAGE_SIZE)}`);
    await expect(page).toHaveURL(
      `${MEMBERS_PATH}?page=${String(SECRETARY_LAST_PAGE_AT_TWENTY)}&size=${String(MIDDLE_PAGE_SIZE)}`,
    );
    await expect(resultsStatus(page)).toHaveText(LAST_PAGE_AT_TWENTY_RANGE);
  });

  test("should go back to page 1 and keep the size when a filter changes on a later page", async ({
    page,
  }) => {
    await openMembers(
      page,
      `${MEMBERS_PATH}?page=${String(FOURTH_PAGE)}&size=${String(MIDDLE_PAGE_SIZE)}`,
    );
    await expect(page).toHaveURL(
      `${MEMBERS_PATH}?page=${String(FOURTH_PAGE)}&size=${String(MIDDLE_PAGE_SIZE)}`,
    );
    await chooseOption(page.getByRole("combobox", { name: "Status" }), "Active");

    await expect(page).toHaveURL(`${MEMBERS_PATH}?status=active&size=${String(MIDDLE_PAGE_SIZE)}`);
    await expect(memberPages(page).getByRole("link", { name: "Page 1" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  test("should go back to page 1 and keep the size when a search is typed on a later page", async ({
    page,
  }) => {
    await openMembers(page, `${MEMBERS_PATH}?page=3&size=${String(LARGEST_PAGE_SIZE)}`);
    await expect(page).toHaveURL(`${MEMBERS_PATH}?page=3&size=${String(LARGEST_PAGE_SIZE)}`);
    await searchBox(page).pressSequentially("Mensah");

    await expect(page).toHaveURL(`${MEMBERS_PATH}?q=Mensah&size=${String(LARGEST_PAGE_SIZE)}`);
    await expect(resultsStatus(page)).toHaveText(/^Showing 1 to /);
  });

  test("should keep the chosen size when Clear search and filters is used", async ({ page }) => {
    await openMembers(
      page,
      `${MEMBERS_PATH}?status=active&page=2&size=${String(MIDDLE_PAGE_SIZE)}`,
    );
    await page.getByRole("link", { name: "Clear search and filters" }).first().click();

    await expect(page).toHaveURL(`${MEMBERS_PATH}?size=${String(MIDDLE_PAGE_SIZE)}`);
    await expect(resultsStatus(page)).toHaveText(
      shownEntries(1, MIDDLE_PAGE_SIZE, SECRETARY_MEMBER_COUNT),
    );
  });

  test("should change the rows per page with the keyboard alone", async ({ page }) => {
    await openMembers(page, `${MEMBERS_PATH}?page=2`);
    await tabUntilFocused(page, pageSizeSelect(page));
    expect(await readFocusRing(pageSizeSelect(page))).not.toBe("none");
    // The dropdown opens on Enter with the current size highlighted; ArrowDown moves to the next.
    await page.keyboard.press("Enter");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");

    await expect(page).toHaveURL(`${MEMBERS_PATH}?size=${String(MIDDLE_PAGE_SIZE)}`);
    await expect(resultsStatus(page)).toHaveText(
      shownEntries(1, MIDDLE_PAGE_SIZE, SECRETARY_MEMBER_COUNT),
    );
  });

  test("should give every page and step a 44px target and never scroll sideways on any page when on any screen", async ({
    page,
  }) => {
    for (const pageNumber of [1, 2, 3, FOURTH_PAGE, SECRETARY_LAST_PAGE]) {
      await openMembers(page, `${MEMBERS_PATH}?page=${String(pageNumber)}`);
      await expect(memberPages(page)).toBeVisible();
      expect(await hasHorizontalOverflow(page)).toBe(false);
      await expectLargeTargetsInsideNavigation(page);
    }
  });

  test("should page through the cards at tablet width with no sideways scroll and pass axe in light and dark", async ({
    page,
  }) => {
    await page.setViewportSize(TABLET_VIEWPORT);
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await openMembers(page, `${MEMBERS_PATH}?page=3`);
      await expect(page.getByRole("table")).toBeHidden();
      await expect(page.getByRole("main").getByRole("article")).toHaveCount(PAGE_SIZE);
      expect(await hasHorizontalOverflow(page)).toBe(false);
      await expectNoAxeViolations(page);
    }
  });

  test("should keep the old list on screen, then show the new page, when Next is clicked on a slow network", async ({
    page,
  }) => {
    await openMembers(page);
    await expect(resultsStatus(page)).toHaveText(FIRST_PAGE);
    await slowDownNavigations(page);
    await memberPages(page).getByRole("link", { name: "Next" }).click();

    await expect(page.locator("[role='progressbar'], .animate-spin")).toHaveCount(0);
    await expect(page).toHaveURL(`${MEMBERS_PATH}?page=2`, { timeout: 60_000 });
    await expect(resultsStatus(page)).toHaveText(
      shownEntries(SECOND_PAGE_FIRST_ROW, PAGE_SIZE * 2, SECRETARY_MEMBER_COUNT),
      { timeout: 60_000 },
    );
  });

  test("should land on page 2 or 3, never an error, when Next is double clicked", async ({
    page,
  }) => {
    await openMembers(page);
    await memberPages(page).getByRole("link", { name: "Next" }).dblclick();

    await expect(page).toHaveURL(/\/members\?page=[23]$/);
    await expect(resultsStatus(page)).toHaveText(
      new RegExp(`^Showing (11 to 20|21 to 30) of ${String(SECRETARY_MEMBER_COUNT)} entries$`),
    );
    await expect(page.locator("[data-slot='error-state']")).toHaveCount(0);
  });
});

for (const [staffKey, memberCount] of [
  ["areaLeader", AREA_LEADER_MEMBER_COUNT],
  ["departmentHead", CHOIR_MEMBER_COUNT],
] as const) {
  test.describe(`member list QA pages as ${staffKey}`, () => {
    test.use({ storageState: authStatePath(staffKey) });

    test(`should count only the ${staffKey}'s own people across pages and cap a past-end page`, async ({
      page,
    }) => {
      const lastPage = Math.ceil(memberCount / PAGE_SIZE);
      const lastPageFirstRow = (lastPage - 1) * PAGE_SIZE + 1;
      await openMembers(page);
      await expect(resultsStatus(page)).toHaveText(shownEntries(1, PAGE_SIZE, memberCount));

      await openMembers(page, `${MEMBERS_PATH}?page=99`);
      await expect(page).toHaveURL(`${MEMBERS_PATH}?page=${String(lastPage)}`);
      await expect(resultsStatus(page)).toHaveText(
        shownEntries(lastPageFirstRow, memberCount, memberCount),
      );
      await expect(memberPages(page).getByRole("button", { name: "Next" })).toBeDisabled();
      await expectNoAxeViolations(page);
    });
  });
}
