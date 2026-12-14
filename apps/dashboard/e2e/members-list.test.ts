import { expect, test } from "@playwright/test";

import {
  AREA_LEADER_MEMBER_COUNT,
  ARCHIVED_MEMBER_NAME,
  CHILD_MEMBER_NAME,
  CHOIR_MEMBER_COUNT,
  CHOIR_NAME,
  MEMBERS_PATH,
  MEMBERSHIP_NUMBER_SEARCH,
  NORTH_AREA_NAME,
  NORTH_VISITOR_COUNT,
  PAGE_SIZE,
  PHONE_SEARCH,
  SECRETARY_MEMBER_COUNT,
  memberEntries,
  openMembers,
  readMemberNames,
  resultsStatus,
  searchBox,
} from "./support/members-page";
import {
  DASHBOARD_NAME,
  expectNoAxeViolations,
  hasHorizontalOverflow,
  mainNavigation,
  readRoleModules,
} from "./support/overview-page";
import { authStatePath } from "./support/seed-staff";

// LBC-27 (MEM-04, MEM-06): the member list, per role, at 375px and desktop (the two projects).

test.describe("member list as secretary", () => {
  test.use({ storageState: authStatePath("secretary") });

  test("should page through more than 30 people with Next and Previous, keeping the page in the URL", async ({
    page,
  }, testInfo) => {
    await openMembers(page);
    await expect(resultsStatus(page)).toHaveText(`Showing 1 to ${String(PAGE_SIZE)}`);
    expect(await readMemberNames(page, testInfo)).toHaveLength(PAGE_SIZE);
    const firstPageNames = await readMemberNames(page, testInfo);

    await page.getByRole("link", { name: "Next" }).click();
    await expect(resultsStatus(page)).toHaveText(
      `Showing 31 to ${String(SECRETARY_MEMBER_COUNT)} of ${String(SECRETARY_MEMBER_COUNT)}`,
    );
    await expect(page).toHaveURL(/after=/);
    await expect(page.getByRole("button", { name: "Next" })).toBeDisabled();
    const secondPageNames = await readMemberNames(page, testInfo);
    expect(secondPageNames).toHaveLength(SECRETARY_MEMBER_COUNT - PAGE_SIZE);
    expect(secondPageNames.some((name) => firstPageNames.includes(name))).toBe(false);

    await page.goBack();
    await expect(resultsStatus(page)).toHaveText(`Showing 1 to ${String(PAGE_SIZE)}`);
    await page.goForward();
    await expect(resultsStatus(page)).toHaveText(/^Showing 31 to /);
    await page.getByRole("link", { name: "Previous" }).click();
    await expect(page).toHaveURL(MEMBERS_PATH);
    expect(await readMemberNames(page, testInfo)).toEqual(firstPageNames);
  });

  test("should find a person by a local 024 phone number typed with spaces, as you type, and go Back to the full list", async ({
    page,
  }, testInfo) => {
    await openMembers(page);
    await searchBox(page).pressSequentially(PHONE_SEARCH.typed);

    await expect(resultsStatus(page)).toHaveText("1 person found");
    expect(await readMemberNames(page, testInfo)).toEqual([PHONE_SEARCH.name]);
    await expect(page).toHaveURL(/q=024/);
    await expect(searchBox(page)).toBeFocused();

    await page.goBack();
    await expect(page).toHaveURL(MEMBERS_PATH);
    await expect(resultsStatus(page)).toHaveText(`Showing 1 to ${String(PAGE_SIZE)}`);
    await expect(searchBox(page)).toHaveValue("");
  });

  test("should find a person by membership number and keep the search after a reload", async ({
    page,
  }, testInfo) => {
    await openMembers(page);
    await searchBox(page).fill(MEMBERSHIP_NUMBER_SEARCH.typed);
    await searchBox(page).press("Enter");

    await expect(resultsStatus(page)).toHaveText("1 person found");
    await expect(memberEntries(page, testInfo)).toContainText([MEMBERSHIP_NUMBER_SEARCH.typed]);
    await page.reload();
    await expect(searchBox(page)).toHaveValue(MEMBERSHIP_NUMBER_SEARCH.typed);
    expect(await readMemberNames(page, testInfo)).toEqual([MEMBERSHIP_NUMBER_SEARCH.name]);
  });

  test("should apply filters at once, keep them in the URL through reload and back, and clear them", async ({
    page,
  }, testInfo) => {
    await openMembers(page);
    await page.getByRole("combobox", { name: "Status" }).selectOption({ label: "Visitor" });
    await expect(page).toHaveURL(/status=visitor/);
    await page.getByRole("combobox", { name: "Area" }).selectOption({ label: NORTH_AREA_NAME });
    await expect(page).toHaveURL(/status=visitor&area=/);
    await expect(resultsStatus(page)).toHaveText(`${String(NORTH_VISITOR_COUNT)} people found`);
    const filteredEntries = await memberEntries(page, testInfo).allInnerTexts();
    expect(filteredEntries).toHaveLength(NORTH_VISITOR_COUNT);
    filteredEntries.forEach((entryText) => {
      expect(entryText).toContain("Visitor");
      expect(entryText).toContain(NORTH_AREA_NAME);
    });

    await page.reload();
    await expect(page.getByRole("combobox", { name: "Status" })).toHaveValue("visitor");
    await page.goBack();
    await expect(page).toHaveURL(/status=visitor$/);
    await expect(page.getByRole("combobox", { name: "Area" })).toHaveValue("");

    await page.getByRole("link", { name: "Clear search and filters" }).click();
    await expect(page).toHaveURL(MEMBERS_PATH);
    await expect(page.getByRole("combobox", { name: "Status" })).toHaveValue("");
    await expect(resultsStatus(page)).toHaveText(`Showing 1 to ${String(PAGE_SIZE)}`);
  });

  test("should say no members match and offer to clear filters when nothing matches", async ({
    page,
  }) => {
    await openMembers(page, `${MEMBERS_PATH}?q=nobody-has-this-name`);

    await expect(resultsStatus(page)).toHaveText("No members match your search and filters.");
    await expect(page.locator("[data-slot='empty-state']")).toContainText(
      "No members match your search and filters.",
    );
    const clearLinks = page.getByRole("link", { name: "Clear search and filters" });
    await expect(clearLinks).toHaveCount(2);
    await clearLinks.last().click();
    await expect(page).toHaveURL(MEMBERS_PATH);
    await expect(resultsStatus(page)).toHaveText(`Showing 1 to ${String(PAGE_SIZE)}`);
  });

  test("should show archived records only when asked", async ({ page }, testInfo) => {
    await openMembers(page, `${MEMBERS_PATH}?q=${ARCHIVED_MEMBER_NAME}`);
    await expect(resultsStatus(page)).toHaveText("No members match your search and filters.");

    await page.getByRole("checkbox", { name: "Show archived records" }).check();
    await expect(page).toHaveURL(/archived=true/);
    await expect(resultsStatus(page)).toHaveText("1 person found");
    await expect(memberEntries(page, testInfo)).toContainText(["Archived"]);
  });

  test("should show a plain message and offer page 1 when the page cursor in the URL is broken", async ({
    page,
  }) => {
    await openMembers(page, `${MEMBERS_PATH}?q=a&after=not-a-real-cursor`);

    await expect(
      page.getByRole("heading", { level: 2, name: "The member list could not load" }),
    ).toBeVisible();
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      "Something went wrong on our side. Try again in a moment.",
    );
    await expect(page.getByText(/decode|cursor/i)).toHaveCount(0);

    await page.getByRole("link", { name: "Start again from the first page" }).click();
    await expect(page).toHaveURL(`${MEMBERS_PATH}?q=a`);
    await expect(resultsStatus(page)).toHaveText(/^Showing 1 to |found$/);
  });

  test("should fit a 375px screen without sideways scrolling and pass axe in light and dark", async ({
    page,
  }) => {
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await openMembers(page);
      await expect(resultsStatus(page)).toHaveText(`Showing 1 to ${String(PAGE_SIZE)}`);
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
    await openMembers(page);

    await expect(resultsStatus(page)).toHaveText(`${String(CHOIR_MEMBER_COUNT)} people found`);
    const entries = await memberEntries(page, testInfo).allInnerTexts();
    expect(entries).toHaveLength(CHOIR_MEMBER_COUNT);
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
    await openMembers(page);

    await expect(resultsStatus(page)).toHaveText(
      `${String(AREA_LEADER_MEMBER_COUNT)} people found`,
    );
    const entries = await memberEntries(page, testInfo).allInnerTexts();
    expect(entries).toHaveLength(AREA_LEADER_MEMBER_COUNT);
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
