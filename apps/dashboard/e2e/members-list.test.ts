import { expect, test } from "@playwright/test";

import {
  AREA_LEADER_MEMBER_COUNT,
  ARCHIVED_MEMBER_NAME,
  CHILD_MEMBER_NAME,
  CHOIR_MEMBER_COUNT,
  CHOIR_NAME,
  LARGEST_PAGE_SIZE,
  MEMBERS_PATH,
  MEMBERSHIP_NUMBER_SEARCH,
  NORTH_AREA_NAME,
  NORTH_VISITOR_COUNT,
  PAGE_SIZE,
  PHONE_SEARCH,
  SECRETARY_MEMBER_COUNT,
  allEntries,
  memberEntries,
  memberPages,
  openMembers,
  pageSizeSelect,
  readMemberNames,
  resultsStatus,
  searchBox,
  shownEntries,
} from "./support/members-page";
import {
  DASHBOARD_NAME,
  expectNoAxeViolations,
  hasHorizontalOverflow,
  mainNavigation,
  readRoleModules,
} from "./support/overview-page";
import { authStatePath } from "./support/seed-staff";
import { chooseOption } from "./support/select-field";

// LBC-27 (MEM-04, MEM-06): the member list, per role, at 375px and desktop (the two projects).

const FIRST_PAGE_OF_EVERYONE = shownEntries(1, PAGE_SIZE, SECRETARY_MEMBER_COUNT);
/** Total pages for the secretary list at the default page size. */
const SECRETARY_LAST_PAGE = Math.ceil(SECRETARY_MEMBER_COUNT / PAGE_SIZE);
const SECRETARY_LAST_PAGE_FIRST_ROW = (SECRETARY_LAST_PAGE - 1) * PAGE_SIZE + 1;
const SECOND_PAGE_FIRST_ROW = 11;
const SECOND_PAGE_LAST_ROW = 20;
const THIRD_PAGE_FIRST_ROW = 21;
const THIRD_PAGE_LAST_ROW = 30;
const NO_MATCH_MESSAGE = "No members match your search and filters.";

test.describe("member list as secretary", () => {
  test.use({ storageState: authStatePath("secretary") });

  test("should move between numbered pages, keeping the page in the URL through reload, back and forward", async ({
    page,
  }, testInfo) => {
    await openMembers(page);
    await expect(resultsStatus(page)).toHaveText(FIRST_PAGE_OF_EVERYONE);
    await expect(page.getByText(FIRST_PAGE_OF_EVERYONE, { exact: true }).last()).toBeVisible();
    const firstPageNames = await readMemberNames(page, testInfo);
    expect(firstPageNames).toHaveLength(PAGE_SIZE);
    await expect(memberPages(page).getByRole("link", { name: "Page 1" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(memberPages(page).getByRole("button", { name: "Previous" })).toBeDisabled();

    await memberPages(page).getByRole("link", { name: "Page 2" }).click();
    await expect(page).toHaveURL(`${MEMBERS_PATH}?page=2`);
    await expect(resultsStatus(page)).toHaveText(
      shownEntries(SECOND_PAGE_FIRST_ROW, SECOND_PAGE_LAST_ROW, SECRETARY_MEMBER_COUNT),
    );
    const secondPageNames = await readMemberNames(page, testInfo);
    expect(secondPageNames.some((name) => firstPageNames.includes(name))).toBe(false);

    await page.reload();
    await expect(memberPages(page).getByRole("link", { name: "Page 2" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await memberPages(page).getByRole("link", { name: "Next" }).click();
    await expect(resultsStatus(page)).toHaveText(
      shownEntries(THIRD_PAGE_FIRST_ROW, THIRD_PAGE_LAST_ROW, SECRETARY_MEMBER_COUNT),
    );
    await page.goBack();
    await expect(page).toHaveURL(`${MEMBERS_PATH}?page=2`);
    await page.goForward();
    await expect(page).toHaveURL(`${MEMBERS_PATH}?page=3`);
    await page.goBack();
    await memberPages(page).getByRole("link", { name: "Previous" }).click();
    await expect(page).toHaveURL(MEMBERS_PATH);
    expect(await readMemberNames(page, testInfo)).toEqual(firstPageNames);

    await memberPages(page)
      .getByRole("link", { name: `Page ${String(SECRETARY_LAST_PAGE)}` })
      .click();
    await expect(resultsStatus(page)).toHaveText(
      shownEntries(SECRETARY_LAST_PAGE_FIRST_ROW, SECRETARY_MEMBER_COUNT, SECRETARY_MEMBER_COUNT),
    );
    await expect(memberPages(page).getByRole("button", { name: "Next" })).toBeDisabled();
  });

  test("should change the rows per page, keep it in the URL with the filters, and clamp sizes that are not offered", async ({
    page,
  }, testInfo) => {
    await openMembers(page, `${MEMBERS_PATH}?page=2`);
    await chooseOption(pageSizeSelect(page), String(LARGEST_PAGE_SIZE));

    await expect(page).toHaveURL(`${MEMBERS_PATH}?size=${String(LARGEST_PAGE_SIZE)}`);
    await expect(resultsStatus(page)).toHaveText(
      shownEntries(1, LARGEST_PAGE_SIZE, SECRETARY_MEMBER_COUNT),
    );
    expect(await readMemberNames(page, testInfo)).toHaveLength(LARGEST_PAGE_SIZE);
    await page.reload();
    await expect(pageSizeSelect(page)).toHaveText(String(LARGEST_PAGE_SIZE));

    await chooseOption(page.getByRole("combobox", { name: "Status" }), "Visitor");
    await expect(page).toHaveURL(
      `${MEMBERS_PATH}?status=visitor&size=${String(LARGEST_PAGE_SIZE)}`,
    );

    await openMembers(page, `${MEMBERS_PATH}?size=500`);
    await expect(pageSizeSelect(page)).toHaveText(String(LARGEST_PAGE_SIZE));
    await openMembers(page, `${MEMBERS_PATH}?size=7`);
    await expect(pageSizeSelect(page)).toHaveText(String(PAGE_SIZE));
    await expect(resultsStatus(page)).toHaveText(FIRST_PAGE_OF_EVERYONE);
  });

  test("should send a page past the end to the last page, and show the empty state with no range when nothing matches", async ({
    page,
  }) => {
    await openMembers(page, `${MEMBERS_PATH}?page=99`);
    await expect(page).toHaveURL(`${MEMBERS_PATH}?page=${String(SECRETARY_LAST_PAGE)}`);
    await expect(resultsStatus(page)).toHaveText(
      shownEntries(SECRETARY_LAST_PAGE_FIRST_ROW, SECRETARY_MEMBER_COUNT, SECRETARY_MEMBER_COUNT),
    );

    await openMembers(page, `${MEMBERS_PATH}?q=nobody-has-this-name&page=3`);
    await expect(page).toHaveURL(`${MEMBERS_PATH}?q=nobody-has-this-name`);
    await expect(resultsStatus(page)).toHaveText(NO_MATCH_MESSAGE);
    await expect(page.getByText(/^Showing /)).toHaveCount(0);
    await expect(memberPages(page)).toHaveCount(0);
  });

  test("should find a person by a local 024 phone number typed with spaces, as you type, and go Back to the full list", async ({
    page,
  }, testInfo) => {
    await openMembers(page);
    await searchBox(page).pressSequentially(PHONE_SEARCH.typed);

    await expect(resultsStatus(page)).toHaveText(allEntries(1));
    expect(await readMemberNames(page, testInfo)).toEqual([PHONE_SEARCH.name]);
    await expect(page).toHaveURL(/q=024/);
    await expect(searchBox(page)).toBeFocused();

    await page.goBack();
    await expect(page).toHaveURL(MEMBERS_PATH);
    await expect(resultsStatus(page)).toHaveText(FIRST_PAGE_OF_EVERYONE);
    await expect(searchBox(page)).toHaveValue("");
  });

  test("should find a person by membership number and keep the search after a reload", async ({
    page,
  }, testInfo) => {
    await openMembers(page);
    await searchBox(page).fill(MEMBERSHIP_NUMBER_SEARCH.typed);
    await searchBox(page).press("Enter");

    await expect(resultsStatus(page)).toHaveText(allEntries(1));
    await expect(memberEntries(page, testInfo)).toContainText([MEMBERSHIP_NUMBER_SEARCH.typed]);
    await page.reload();
    await expect(searchBox(page)).toHaveValue(MEMBERSHIP_NUMBER_SEARCH.typed);
    expect(await readMemberNames(page, testInfo)).toEqual([MEMBERSHIP_NUMBER_SEARCH.name]);
  });

  test("should apply filters at once, keep them in the URL through reload and back, and clear them", async ({
    page,
  }, testInfo) => {
    await openMembers(page);
    await chooseOption(page.getByRole("combobox", { name: "Status" }), "Visitor");
    await expect(page).toHaveURL(/status=visitor/);
    await chooseOption(page.getByRole("combobox", { name: "Area" }), NORTH_AREA_NAME);
    await expect(page).toHaveURL(/status=visitor&area=/);
    await expect(resultsStatus(page)).toHaveText(allEntries(NORTH_VISITOR_COUNT));
    const filteredEntries = await memberEntries(page, testInfo).allInnerTexts();
    expect(filteredEntries).toHaveLength(NORTH_VISITOR_COUNT);
    filteredEntries.forEach((entryText) => {
      expect(entryText).toContain("Visitor");
      expect(entryText).toContain(NORTH_AREA_NAME);
    });

    await page.reload();
    await expect(page.getByRole("combobox", { name: "Status" })).toHaveText("Visitor");
    await page.goBack();
    await expect(page).toHaveURL(/status=visitor$/);
    await expect(page.getByRole("combobox", { name: "Area" })).toHaveText("All areas");

    await page.getByRole("link", { name: "Clear search and filters" }).click();
    await expect(page).toHaveURL(MEMBERS_PATH);
    await expect(page.getByRole("combobox", { name: "Status" })).toHaveText("All statuses");
    await expect(resultsStatus(page)).toHaveText(FIRST_PAGE_OF_EVERYONE);
  });

  test("should say no members match and offer to clear filters when nothing matches", async ({
    page,
  }) => {
    await openMembers(page, `${MEMBERS_PATH}?q=nobody-has-this-name`);

    await expect(resultsStatus(page)).toHaveText(NO_MATCH_MESSAGE);
    await expect(page.locator("[data-slot='empty-state']")).toContainText(NO_MATCH_MESSAGE);
    const clearLinks = page.getByRole("link", { name: "Clear search and filters" });
    await expect(clearLinks).toHaveCount(2);
    await clearLinks.last().click();
    await expect(page).toHaveURL(MEMBERS_PATH);
    await expect(resultsStatus(page)).toHaveText(FIRST_PAGE_OF_EVERYONE);
  });

  test("should show archived records only when asked", async ({ page }, testInfo) => {
    await openMembers(page, `${MEMBERS_PATH}?q=${ARCHIVED_MEMBER_NAME}`);
    await expect(resultsStatus(page)).toHaveText(NO_MATCH_MESSAGE);

    await page.getByRole("checkbox", { name: "Show archived records" }).check();
    await expect(page).toHaveURL(/archived=true/);
    await expect(resultsStatus(page)).toHaveText(allEntries(1));
    await expect(memberEntries(page, testInfo)).toContainText(["Archived"]);
  });

  test("should fit a 375px screen without sideways scrolling and pass axe in light and dark", async ({
    page,
  }) => {
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await openMembers(page);
      await expect(resultsStatus(page)).toHaveText(FIRST_PAGE_OF_EVERYONE);
      await expect(memberPages(page)).toBeVisible();
      expect(await hasHorizontalOverflow(page)).toBe(false);
      await expectNoAxeViolations(page);
    }
  });

  test("should mark Members as the current module in the navigation", async ({ page }) => {
    await openMembers(page);

    await expect(mainNavigation(page).getByRole("link", { name: "Members" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});

test.describe("member list as pastor", () => {
  test.use({ storageState: authStatePath("pastor") });

  test("should offer archived records to the pastor", async ({ page }) => {
    await openMembers(page);

    await expect(page.getByRole("checkbox", { name: "Show archived records" })).toBeVisible();
  });
});

test.describe("member list as department head", () => {
  test.use({ storageState: authStatePath("departmentHead") });

  test("should list only the members of the department they head, with no archived option", async ({
    page,
  }, testInfo) => {
    await openMembers(page, `${MEMBERS_PATH}?size=${String(LARGEST_PAGE_SIZE)}`);

    await expect(resultsStatus(page)).toHaveText(
      shownEntries(1, Math.min(LARGEST_PAGE_SIZE, CHOIR_MEMBER_COUNT), CHOIR_MEMBER_COUNT),
    );
    const entries = await memberEntries(page, testInfo).allInnerTexts();
    expect(entries).toHaveLength(Math.min(LARGEST_PAGE_SIZE, CHOIR_MEMBER_COUNT));
    entries.forEach((entryText) => {
      expect(entryText).toContain(CHOIR_NAME);
    });
    await expect(page.getByRole("checkbox", { name: "Show archived records" })).toHaveCount(0);
    await expectNoAxeViolations(page);
  });
});

test.describe("member list as area leader", () => {
  test.use({ storageState: authStatePath("areaLeader") });

  test("should list only the adults of their own area", async ({ page }, testInfo) => {
    await openMembers(page, `${MEMBERS_PATH}?size=${String(LARGEST_PAGE_SIZE)}`);

    await expect(resultsStatus(page)).toHaveText(
      shownEntries(
        1,
        Math.min(LARGEST_PAGE_SIZE, AREA_LEADER_MEMBER_COUNT),
        AREA_LEADER_MEMBER_COUNT,
      ),
    );
    const entries = await memberEntries(page, testInfo).allInnerTexts();
    expect(entries).toHaveLength(Math.min(LARGEST_PAGE_SIZE, AREA_LEADER_MEMBER_COUNT));
    entries.forEach((entryText) => {
      expect(entryText).toContain(NORTH_AREA_NAME);
    });
    const names = await readMemberNames(page, testInfo);
    expect(names).not.toContain(CHILD_MEMBER_NAME);
    expect(names).not.toContain(ARCHIVED_MEMBER_NAME);
    await expect(page.getByRole("checkbox", { name: "Show archived records" })).toHaveCount(0);
  });

  test("should see only the overview and members in the navigation", async ({ page }, testInfo) => {
    await openMembers(page);

    expect(await readRoleModules(page, testInfo)).toEqual([DASHBOARD_NAME, "Members"]);
  });
});

for (const staffKey of ["usher", "treasurer"] as const) {
  test.describe(`member list as ${staffKey}`, () => {
    test.use({ storageState: authStatePath(staffKey) });

    test(`should show the not found page and no member data when the ${staffKey} opens /members`, async ({
      page,
    }) => {
      await page.goto(MEMBERS_PATH);

      await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
      await expect(page.getByRole("searchbox", { name: "Search" })).toHaveCount(0);
      await expect(page.getByRole("table")).toHaveCount(0);
      await expect(mainNavigation(page).getByRole("link", { name: "Members" })).toHaveCount(0);
    });
  });
}
