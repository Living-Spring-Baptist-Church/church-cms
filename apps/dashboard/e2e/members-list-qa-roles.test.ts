import { expect, test, type Page } from "@playwright/test";

import {
  ARCHIVED_MEMBER_NAME,
  CHILD_MEMBER_NAME,
  MEMBERS_PATH,
  PAGE_SIZE,
  allEntries,
  memberEntries,
  openMembers,
  readMemberNames,
  resultsStatus,
  searchBox,
  shownEntries,
} from "./support/members-page";
import { expectNoAxeViolations, mainNavigation } from "./support/overview-page";
import { authStatePath } from "./support/seed-staff";
import { signInAsSuperAdmin } from "./support/staff-admin";

// LBC-27 QA: who sees what on /members, and what URL tampering cannot change. Seed data only (supabase/seed.sql).

/** Every person who is not archived: 7 fixture people and 35 generated ones, minors included. */
const EVERYONE_NOT_ARCHIVED_COUNT = 42;
/** The secretary sees everyone but the youth minor. */
const SECRETARY_VISIBLE_COUNT = 41;
/** 42 people at 10 a page: the fifth page holds the last two. */
const EVERYONE_LAST_PAGE = 5;
const EVERYONE_LAST_PAGE_FIRST_ROW = 41;
/** The youth minor (not in the children's ministry): only super admin and pastor may see him. */
const YOUTH_MINOR_NAME = "Yaw Owusu";
const YOUTH_MINOR_LAST_NAME = "Owusu";
const OTHER_AREA_ID = "70000000-0000-4000-8000-000000000002";
/** Kojo Boateng sings in the Choir and serves in Youth; the Choir head must only see the Choir link. */
const CHOIR_AND_YOUTH_MEMBER = "Kojo Boateng";
const NO_MATCH_MESSAGE = "No members match your search and filters.";

async function expectArchivedIgnored(page: Page): Promise<void> {
  await openMembers(page, `${MEMBERS_PATH}?q=${ARCHIVED_MEMBER_NAME}&archived=true`);
  await expect(resultsStatus(page)).toHaveText(NO_MATCH_MESSAGE);
  await expect(page.getByRole("checkbox", { name: "Show archived records" })).toHaveCount(0);
}

test.describe("member list QA as super admin", () => {
  test("should list everyone including the youth minor and offer archived records when the super admin opens /members", async ({
    page,
  }, testInfo) => {
    await signInAsSuperAdmin(page);
    await openMembers(page, `${MEMBERS_PATH}?q=${YOUTH_MINOR_LAST_NAME}`);

    await expect(resultsStatus(page)).toHaveText(allEntries(2));
    expect(await readMemberNames(page, testInfo)).toContain(YOUTH_MINOR_NAME);

    await openMembers(page);
    await expect(resultsStatus(page)).toHaveText(
      shownEntries(1, PAGE_SIZE, EVERYONE_NOT_ARCHIVED_COUNT),
    );
    await page
      .getByRole("navigation", { name: "Member list pages" })
      .getByRole("link", { name: `Page ${String(EVERYONE_LAST_PAGE)}` })
      .click();
    await expect(resultsStatus(page)).toHaveText(
      shownEntries(
        EVERYONE_LAST_PAGE_FIRST_ROW,
        EVERYONE_NOT_ARCHIVED_COUNT,
        EVERYONE_NOT_ARCHIVED_COUNT,
      ),
    );

    await openMembers(page, `${MEMBERS_PATH}?q=${ARCHIVED_MEMBER_NAME}&archived=true`);
    await expect(page.getByRole("checkbox", { name: "Show archived records" })).toBeChecked();
    await expect(resultsStatus(page)).toHaveText(allEntries(1));
  });
});

test.describe("member list QA as pastor", () => {
  test.use({ storageState: authStatePath("pastor") });

  test("should show the pastor the youth minor and archived records only with the flag when the pastor searches", async ({
    page,
  }, testInfo) => {
    await openMembers(page, `${MEMBERS_PATH}?q=${YOUTH_MINOR_LAST_NAME}`);
    expect(await readMemberNames(page, testInfo)).toContain(YOUTH_MINOR_NAME);

    await openMembers(page, `${MEMBERS_PATH}?q=${ARCHIVED_MEMBER_NAME}`);
    await expect(resultsStatus(page)).toHaveText(NO_MATCH_MESSAGE);
    await page.getByRole("checkbox", { name: "Show archived records" }).check();
    await expect(resultsStatus(page)).toHaveText(allEntries(1));
    await expect(memberEntries(page, testInfo)).toContainText(["Archived"]);
  });
});

test.describe("member list QA as secretary", () => {
  test.use({ storageState: authStatePath("secretary") });

  test("should never show the secretary the youth minor when the secretary searches the family name", async ({
    page,
  }, testInfo) => {
    await openMembers(page, `${MEMBERS_PATH}?q=${YOUTH_MINOR_LAST_NAME}`);

    await expect(resultsStatus(page)).toHaveText(allEntries(1));
    expect(await readMemberNames(page, testInfo)).not.toContain(YOUTH_MINOR_NAME);
  });

  test("should show the children's ministry child to the secretary when the secretary searches for them", async ({
    page,
  }, testInfo) => {
    await openMembers(page, `${MEMBERS_PATH}?q=${CHILD_MEMBER_NAME}`);

    expect(await readMemberNames(page, testInfo)).toEqual([CHILD_MEMBER_NAME]);
  });

  test("should read a malformed page or page size as page 1 of 10 when the URL is tampered with", async ({
    page,
  }) => {
    await openMembers(page, `${MEMBERS_PATH}?page=-3&size=abc`);

    await expect(resultsStatus(page)).toHaveText(
      shownEntries(1, PAGE_SIZE, SECRETARY_VISIBLE_COUNT),
    );
    await expect(page.getByRole("combobox", { name: "Per page" })).toHaveValue(String(PAGE_SIZE));
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  });

  test("should drop malformed status, area and auxiliary values when the URL is tampered with", async ({
    page,
  }) => {
    await openMembers(
      page,
      `${MEMBERS_PATH}?status=dead&area=not-a-uuid&department=%27%20or%201%3D1&archived=yes`,
    );

    await expect(resultsStatus(page)).toHaveText(
      shownEntries(1, PAGE_SIZE, SECRETARY_VISIBLE_COUNT),
    );
    await expect(page.getByRole("combobox", { name: "Status" })).toHaveValue("");
    await expect(page.getByRole("checkbox", { name: "Show archived records" })).not.toBeChecked();
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  });

  test("should show what is filtered in the area select when the URL names an area that is not offered", async ({
    page,
  }) => {
    // Known minor bug (LBC-27 QA bug 1): the select shows "All areas" while the list is filtered.
    await openMembers(page, `${MEMBERS_PATH}?area=00000000-0000-4000-8000-0000000000ff`);

    await expect(resultsStatus(page)).toHaveText(NO_MATCH_MESSAGE);
    const areaSelect = page.getByRole("combobox", { name: "Area" });
    const shownLabel = await areaSelect.evaluate(
      (element: HTMLSelectElement) => element.selectedOptions[0]?.text ?? "",
    );
    // The list is filtered, so the select must not claim "All areas".
    expect(shownLabel).not.toBe("All areas");
  });
});

test.describe("member list QA as department head", () => {
  test.use({ storageState: authStatePath("departmentHead") });

  test("should show only the Choir link of a member who is also in Youth when the Choir head opens the list", async ({
    page,
  }, testInfo) => {
    await openMembers(page, `${MEMBERS_PATH}?q=${CHOIR_AND_YOUTH_MEMBER}`);

    await expect(resultsStatus(page)).toHaveText(allEntries(1));
    const entryText = (await memberEntries(page, testInfo).allInnerTexts()).join(" ");
    expect(entryText).toContain("Choir");
    expect(entryText).not.toContain("Youth");
  });

  test("should ignore archived=true in the URL when the department head opens it", async ({
    page,
  }) => {
    await expectArchivedIgnored(page);
  });
});

test.describe("member list QA as area leader", () => {
  test.use({ storageState: authStatePath("areaLeader") });

  test("should ignore archived=true in the URL when the area leader opens it", async ({ page }) => {
    await expectArchivedIgnored(page);
  });

  test("should list nobody when the area leader filters on another area by URL", async ({
    page,
  }) => {
    await openMembers(page, `${MEMBERS_PATH}?area=${OTHER_AREA_ID}`);

    await expect(resultsStatus(page)).toHaveText(NO_MATCH_MESSAGE);
    await expect(page.getByRole("combobox", { name: "Area" })).toHaveValue(OTHER_AREA_ID);
    await expect(page.getByRole("table")).toHaveCount(0);
  });

  test("should not find the child or the youth minor when the area leader searches for them", async ({
    page,
  }) => {
    for (const hiddenName of [CHILD_MEMBER_NAME, YOUTH_MINOR_NAME, ARCHIVED_MEMBER_NAME]) {
      await openMembers(page, `${MEMBERS_PATH}?q=${encodeURIComponent(hiddenName)}`);
      await expect(resultsStatus(page)).toHaveText(NO_MATCH_MESSAGE);
    }
  });

  test("should offer no edit or add action when the area leader reads the list", async ({
    page,
  }) => {
    await openMembers(page);

    await expect(
      page.getByRole("main").getByRole("button", { name: /add|edit|delete|archive/i }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("main").getByRole("link", { name: /add|edit|delete|archive/i }),
    ).toHaveCount(0);
    await expectNoAxeViolations(page);
  });
});

test.describe("member list QA as content editor", () => {
  test.use({ storageState: authStatePath("contentEditor") });

  test("should show the not found page and no member data when the content editor opens /members", async ({
    page,
  }) => {
    await page.goto(`${MEMBERS_PATH}?q=Mensah`);

    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    await expect(searchBox(page)).toHaveCount(0);
    await expect(page.getByText("Mensah")).toHaveCount(0);
    await expect(mainNavigation(page).getByRole("link", { name: "Members" })).toHaveCount(0);
  });
});
