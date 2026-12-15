import { expect, test, type Page } from "@playwright/test";

import {
  MEMBERS_PATH,
  PAGE_SIZE,
  SECRETARY_MEMBER_COUNT,
  allEntries,
  openMembers,
  readMemberNames,
  resultsStatus,
  searchBox,
  shownEntries,
} from "./support/members-page";
import {
  dashboardHeading,
  expectNoAxeViolations,
  hasHorizontalOverflow,
  isMobileProject,
  mainNavigation,
  readFocusRing,
  tabUntilFocused,
} from "./support/overview-page";
import { authStatePath } from "./support/seed-staff";
import { slowDownNavigations, waitForPrefetch } from "./support/slow-navigation";
import { querySql } from "./support/staff-admin";

// LBC-27 QA: trying to break the member list as the secretary. Every name and number below is invented.

const NO_MATCH_MESSAGE = "No members match your search and filters.";
const SEARCH_MAX_LENGTH = 100;
const TABLET_VIEWPORT = { width: 768, height: 1024 };
const SHEET_COLUMN_LABELS = [
  "Name",
  "Gender",
  "Contact number",
  "Membership no.",
  "Auxiliary",
  "Area",
  "Status",
];
const CARD_DETAIL_LABELS = [
  "Gender",
  "Contact number",
  "Membership no.",
  "Auxiliary",
  "Area",
  "Status",
];

const FIRST_PAGE_OF_EVERYONE = shownEntries(1, PAGE_SIZE, SECRETARY_MEMBER_COUNT);
const MENSAH_COUNT = 3;

/** Two fake people with long names, in the West Demo Area so no role count used elsewhere changes. */
const LONG_NAME_MEMBERS = [
  {
    id: "40000000-0000-4000-8000-000000000901",
    firstName: "Nana Ɛfua Adwoa",
    lastName: "O'Neil-Ofori-Atta-Kwarteng-Ampɔnsah-Asamoah",
    phone: "+233240000901",
  },
  {
    id: "40000000-0000-4000-8000-000000000902",
    firstName: "Abenaakosuaafuaadwoaamaesi",
    lastName: "Ampofoasamoahboakyedanquahowusuansahofori",
    phone: "+233240000902",
  },
] as const;

function insertLongNameMembers(): void {
  const values = LONG_NAME_MEMBERS.map(
    (member) =>
      `('${member.id}', '${member.firstName.replaceAll("'", "''")}', '${member.lastName.replaceAll("'", "''")}', '${member.phone}', 'female', 'active', '70000000-0000-4000-8000-000000000003', '1985-03-15')`,
  ).join(", ");
  querySql(
    `insert into public.members (id, first_name, last_name, phone, gender, status, area_id, date_of_birth) values ${values};`,
  );
}

function deleteLongNameMembers(): void {
  const ids = LONG_NAME_MEMBERS.map((member) => `'${member.id}'`).join(", ");
  querySql(`delete from public.members where id in (${ids});`);
}

async function expectSearchHandled(page: Page, typed: string): Promise<void> {
  await openMembers(page, `${MEMBERS_PATH}?q=${encodeURIComponent(typed)}`);
  await expect(resultsStatus(page)).toBeVisible();
  await expect(page.locator("[data-slot='error-state']")).toHaveCount(0);
  await expect(searchBox(page)).toHaveValue(typed.trim().slice(0, SEARCH_MAX_LENGTH));
}

test.describe("member list QA break-it as secretary", () => {
  test.use({ storageState: authStatePath("secretary") });

  test("should lay the table out in sheet order with no S/N, a caption, column scopes and row scopes when on desktop", async ({
    page,
  }, testInfo) => {
    test.skip(isMobileProject(testInfo), "The table shows from lg up; phones get cards.");
    await openMembers(page);

    const table = page.getByRole("table");
    await expect(table.locator("caption")).toHaveText("Members and visitors, sorted by last name");
    const headers = table.locator("thead th");
    await expect(headers).toHaveCount(SHEET_COLUMN_LABELS.length);
    expect(
      await headers.evaluateAll((cells) => cells.map((cell) => cell.getAttribute("scope"))),
    ).toEqual(SHEET_COLUMN_LABELS.map(() => "col"));
    expect(
      (await table.getByRole("columnheader").allInnerTexts()).map(
        (label) => label.trim().split("\n")[0],
      ),
    ).toEqual(SHEET_COLUMN_LABELS);
    await expect(table.getByText(/S\/N|Row number/)).toHaveCount(0);
    await expect(table.locator("tbody th[scope='row']")).toHaveCount(PAGE_SIZE);
    await expect(table.getByRole("rowheader").first()).toBeVisible();
  });

  test("should show bordered cards with every sheet field, no S/N and no table when on a tablet", async ({
    page,
  }) => {
    await page.setViewportSize(TABLET_VIEWPORT);
    await openMembers(page);

    await expect(page.getByRole("table")).toBeHidden();
    const firstCard = page.getByRole("main").getByRole("article").first();
    await expect(firstCard).not.toContainText("S/N");
    for (const label of CARD_DETAIL_LABELS) {
      await expect(firstCard.locator("dt", { hasText: label })).toHaveCount(1);
    }
    expect(await hasHorizontalOverflow(page)).toBe(false);
  });

  test("should announce the count politely when the results change", async ({ page }) => {
    await openMembers(page);

    await expect(resultsStatus(page)).toHaveAttribute("aria-live", "polite");
    await searchBox(page).fill("Mensah");
    await expect(resultsStatus(page)).toHaveText(allEntries(MENSAH_COUNT));
  });

  test("should treat % _ \\ and ' as plain text when they are searched", async ({ page }) => {
    for (const typed of ["%", "_", "\\", "'", "%_%", "O'", "a%b"]) {
      await expectSearchHandled(page, typed);
    }
    await openMembers(page, `${MEMBERS_PATH}?q=${encodeURIComponent("%")}`);
    await expect(resultsStatus(page)).toHaveText(NO_MATCH_MESSAGE);
  });

  test("should cut an overlong search in the URL to 100 characters instead of failing", async ({
    page,
  }) => {
    await expectSearchHandled(page, "Mensah".repeat(30));
    await expectSearchHandled(page, `  ${"a ".repeat(70)}  `);
  });

  test("should stop typing at 100 characters when a long search is typed", async ({ page }) => {
    await openMembers(page);
    await searchBox(page).fill("b".repeat(150));

    await expect(searchBox(page)).toHaveValue("b".repeat(SEARCH_MAX_LENGTH));
    await expect(resultsStatus(page)).toHaveText(NO_MATCH_MESSAGE);
  });

  test("should not match everyone when 233 or +233 is searched", async ({ page }) => {
    for (const typed of ["233", "+233", "00233"]) {
      await openMembers(page, `${MEMBERS_PATH}?q=${encodeURIComponent(typed)}`);
      await expect(resultsStatus(page)).not.toHaveText(FIRST_PAGE_OF_EVERYONE);
    }
  });

  test("should find and fit long names with diacritics and apostrophes when on any screen", async ({
    page,
  }, testInfo) => {
    insertLongNameMembers();
    try {
      await openMembers(page, `${MEMBERS_PATH}?q=${encodeURIComponent("o'neil")}`);
      await expect(resultsStatus(page)).toHaveText(allEntries(1));
      await searchBox(page).fill("ɛfua adwoa o'neil");
      await expect(resultsStatus(page)).toHaveText(allEntries(1));
      await searchBox(page).fill("ampɔnsah-asamoah");
      await expect(resultsStatus(page)).toHaveText(allEntries(1));

      await openMembers(page, `${MEMBERS_PATH}?q=024%200000%20901`);
      expect(await readMemberNames(page, testInfo)).toHaveLength(1);
      expect(await hasHorizontalOverflow(page)).toBe(false);
    } finally {
      deleteLongNameMembers();
    }
  });

  test("should not scroll the page sideways when a name has one very long word at 375px", async ({
    page,
  }, testInfo) => {
    test.skip(
      !isMobileProject(testInfo),
      "Desktop shows a table that scrolls inside its own region.",
    );
    // Known minor bug (LBC-27 QA bug 3): the card title does not wrap a 41 character word.
    insertLongNameMembers();
    try {
      await openMembers(page, `${MEMBERS_PATH}?q=024%200000%20902`);
      expect(await readMemberNames(page, testInfo)).toHaveLength(1);
      expect(await hasHorizontalOverflow(page)).toBe(false);
    } finally {
      deleteLongNameMembers();
    }
  });

  test("should return to the full list with one Back when Search is double clicked", async ({
    page,
  }) => {
    await openMembers(page);
    await searchBox(page).fill("Mensah");
    await page.getByRole("button", { name: "Search", exact: true }).dblclick();
    await expect(resultsStatus(page)).toHaveText(allEntries(MENSAH_COUNT));

    await page.goBack();
    await expect(page).toHaveURL(MEMBERS_PATH);
    await expect(resultsStatus(page)).toHaveText(FIRST_PAGE_OF_EVERYONE);
  });

  test("should ignore an old after cursor link and show page 1", async ({ page }) => {
    await openMembers(page, `${MEMBERS_PATH}?after=not-a-real-cursor`);

    await expect(resultsStatus(page)).toHaveText(FIRST_PAGE_OF_EVERYONE);
    await expect(page.locator("[data-slot='error-state']")).toHaveCount(0);
  });

  test("should let a keyboard user reach every page link with a visible focus ring", async ({
    page,
  }) => {
    await openMembers(page);
    const pageTwo = page
      .getByRole("navigation", { name: "Member list pages" })
      .getByRole("link", { name: "Page 2" });

    await tabUntilFocused(page, pageTwo);
    expect(await readFocusRing(pageTwo)).not.toBe("none");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(`${MEMBERS_PATH}?page=2`);
    await expect(
      page
        .getByRole("navigation", { name: "Member list pages" })
        .getByRole("link", { name: "Page 2" }),
    ).toHaveAttribute("aria-current", "page");
  });

  test("should let a keyboard user search and filter with a visible focus ring", async ({
    page,
  }) => {
    await openMembers(page);
    await tabUntilFocused(page, searchBox(page));
    expect(await readFocusRing(searchBox(page))).not.toBe("none");
    await page.keyboard.type("Mensah");
    await expect(resultsStatus(page)).toHaveText(allEntries(MENSAH_COUNT));

    const statusSelect = page.getByRole("combobox", { name: "Status" });
    await tabUntilFocused(page, statusSelect);
    expect(await readFocusRing(statusSelect)).not.toBe("none");
    // Open, type ahead to the choice and take it, all from the keyboard.
    await page.keyboard.press("Enter");
    await page.keyboard.type("Active");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/status=active/);

    const clearLink = page.getByRole("link", { name: "Clear search and filters" });
    await tabUntilFocused(page, clearLink);
    expect(await readFocusRing(clearLink)).not.toBe("none");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(MEMBERS_PATH);
    await expect(searchBox(page)).toHaveValue("");
  });

  test("should pass axe in light and dark when the list is empty or on a later page", async ({
    page,
  }) => {
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await openMembers(page, `${MEMBERS_PATH}?q=nobody-has-this-name`);
      await expect(page.locator("[data-slot='empty-state']")).toBeVisible();
      await expectNoAxeViolations(page);
      await openMembers(page, `${MEMBERS_PATH}?page=3&size=20`);
      await expect(resultsStatus(page)).toHaveText(
        shownEntries(SECRETARY_MEMBER_COUNT, SECRETARY_MEMBER_COUNT, SECRETARY_MEMBER_COUNT),
      );
      await expectNoAxeViolations(page);
    }
  });

  test("should show a skeleton, not a spinner, when the list loads on a slow network", async ({
    page,
  }) => {
    const delayedNavigations = await slowDownNavigations(page);
    const membersPrefetch = waitForPrefetch(page, MEMBERS_PATH);
    await page.goto("/");
    await expect(dashboardHeading(page)).toBeVisible();
    await membersPrefetch;

    await mainNavigation(page).getByRole("link", { name: "Members" }).click();
    await expect(page.locator("[data-slot='skeleton']").first()).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "Members" })).toHaveCount(0);
    expect(delayedNavigations.count()).toBeGreaterThan(0);
    await expect(page.locator("[role='progressbar'], .animate-spin")).toHaveCount(0);
    await expect(resultsStatus(page)).toHaveText(FIRST_PAGE_OF_EVERYONE, {
      timeout: 60_000,
    });
  });

  test("should still list members with the auxiliary and area selects disabled when their choices fail", async ({
    page,
  }, testInfo) => {
    test.skip(isMobileProject(testInfo), "One run is enough: this changes a grant for a moment.");
    // Hides areas.archived_at, which only the area filter query reads, so the list still loads.
    querySql(
      "revoke select on public.areas from authenticated; grant select (id, name, location, leader_staff_id, created_at, updated_at) on public.areas to authenticated;",
    );
    try {
      await openMembers(page);
      await expect(resultsStatus(page)).toHaveText(FIRST_PAGE_OF_EVERYONE);
      await expect(page.getByRole("combobox", { name: "Auxiliary" })).toBeDisabled();
      await expect(page.getByRole("combobox", { name: "Area" })).toBeDisabled();
      await expect(page.getByRole("combobox", { name: "Status" })).toBeEnabled();
      await expect(
        page.getByText("These choices could not load. Reload the page to try again.").first(),
      ).toBeVisible();
      await expectNoAxeViolations(page);
    } finally {
      querySql(
        "revoke select (id, name, location, leader_staff_id, created_at, updated_at) on public.areas from authenticated; grant select on public.areas to authenticated;",
      );
    }
  });
});
