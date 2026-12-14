import { expect, type Locator, type Page, type TestInfo } from "@playwright/test";

import { isMobileProject } from "./overview-page";

// What the seed (supabase/seed.sql, LBC-27 fixture) gives each role on /members. Written out by hand on
// purpose, so the test does not reuse the app's own data. Every name and number is invented.
export const MEMBERS_PATH = "/members";
export const MEMBERS_HEADING = "Members";
/** Adults plus the children's ministry child, not archived: 35 generated people and 6 fixture people. */
export const SECRETARY_MEMBER_COUNT = 41;
/** Kwame and Ama Mensah plus every third generated adult; never the child Kofi or the archived Akosua. */
export const AREA_LEADER_MEMBER_COUNT = 14;
/** The Choir: Esi Owusu, Kojo Boateng and every third generated adult. */
export const CHOIR_MEMBER_COUNT = 14;
export const PAGE_SIZE = 30;

export const PHONE_SEARCH = { typed: "024 100 0003", name: "Adwoa Ofori" } as const;
export const MEMBERSHIP_NUMBER_SEARCH = { typed: "0012", name: "Fiifi Ofori" } as const;
export const ARCHIVED_MEMBER_NAME = "Akosua Darko";
export const CHILD_MEMBER_NAME = "Kofi Mensah";
export const NORTH_AREA_NAME = "North Demo Area";
/** Generated visitors 9, 18, 27 and 36 all live in the North Demo Area. */
export const NORTH_VISITOR_COUNT = 4;
export const CHOIR_NAME = "Choir";

export function resultsStatus(page: Page): Locator {
  return page.getByRole("main").getByRole("status");
}

export function searchBox(page: Page): Locator {
  return page.getByRole("searchbox", { name: "Search" });
}

/** Each visible member: a table row on desktop, a card on phones. */
export function memberEntries(page: Page, testInfo: TestInfo): Locator {
  if (isMobileProject(testInfo)) {
    return page.getByRole("main").getByRole("article");
  }
  return page
    .getByRole("table")
    .getByRole("row")
    .filter({ has: page.getByRole("rowheader") });
}

/** The names on the page, in order, from the table on desktop and the cards on phones. */
export async function readMemberNames(page: Page, testInfo: TestInfo): Promise<string[]> {
  const nameRole = isMobileProject(testInfo) ? "heading" : "rowheader";
  const names = await memberEntries(page, testInfo).getByRole(nameRole).allInnerTexts();
  return names.map((name) => name.trim());
}

export async function openMembers(page: Page, path: string = MEMBERS_PATH): Promise<void> {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1, name: MEMBERS_HEADING })).toBeVisible();
}
