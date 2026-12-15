import { expect, test, type Page } from "@playwright/test";

import {
  MEMBERS_PATH,
  NORTH_AREA_NAME,
  openMembers,
  pageSizeSelect,
  searchBox,
} from "./support/members-page";
import { isMobileProject } from "./support/overview-page";
import { authStatePath } from "./support/seed-staff";
import { chooseOption } from "./support/select-field";

// LBC-61 QA round 2: regression tests for the dropdown fixes (Back closes an open list, the list is
// named after its field, the phone tab bar stays clear) and the darker field border. Seed data only.

const LIGHT_FIELD_BORDER = "rgb(132, 137, 147)";
const DARK_FIELD_BORDER = "rgb(61, 83, 150)";
const MIN_EDGE_CONTRAST = 3;
const SRGB_LINEAR_THRESHOLD = 0.03928;
const SRGB_LINEAR_DIVISOR = 12.92;
const SRGB_OFFSET = 0.055;
const SRGB_SCALE = 1.055;
const SRGB_GAMMA = 2.4;
const RGB_CHANNEL_MAX = 255;
const LUMINANCE_WEIGHTS = [0.2126, 0.7152, 0.0722] as const;
const CONTRAST_FLARE = 0.05;
const RGB_PATTERN = /rgba?\((\d+),\s*(\d+),\s*(\d+)/;

function relativeLuminance(cssColour: string): number {
  const channels = RGB_PATTERN.exec(cssColour)?.slice(1).map(Number);
  if (!channels) {
    throw new Error(`Cannot read the colour "${cssColour}"`);
  }
  return channels.reduce((total, channel, index) => {
    const ratio = channel / RGB_CHANNEL_MAX;
    const linear =
      ratio <= SRGB_LINEAR_THRESHOLD
        ? ratio / SRGB_LINEAR_DIVISOR
        : ((ratio + SRGB_OFFSET) / SRGB_SCALE) ** SRGB_GAMMA;
    return total + linear * (LUMINANCE_WEIGHTS[index] ?? 0);
  }, 0);
}

function contrastRatio(firstColour: string, secondColour: string): number {
  const [darker, lighter] = [relativeLuminance(firstColour), relativeLuminance(secondColour)].sort(
    (first, second) => first - second,
  );
  return ((lighter ?? 0) + CONTRAST_FLARE) / ((darker ?? 0) + CONTRAST_FLARE);
}

async function readFieldEdge(page: Page): Promise<{ border: string; pageBackground: string }> {
  return page.getByRole("combobox", { name: "Status" }).evaluate((element) => ({
    border: getComputedStyle(element).borderTopColor,
    pageBackground: getComputedStyle(document.body).backgroundColor,
  }));
}

test.describe("dropdown fixes as secretary", () => {
  test.use({ storageState: authStatePath("secretary") });

  test("should close an open list and leave the page clickable when the user goes Back", async ({
    page,
  }) => {
    await openMembers(page);
    const areaField = page.getByRole("combobox", { name: "Area" });
    await chooseOption(areaField, NORTH_AREA_NAME);
    await expect(page).toHaveURL(/area=/);
    await areaField.click();
    await expect(page.getByRole("listbox")).toBeVisible();

    await page.goBack();

    await expect(page).toHaveURL(MEMBERS_PATH);
    await expect(page.getByRole("listbox")).toHaveCount(0);
    await expect(areaField).toHaveText("All areas");
    expect(await page.evaluate(() => getComputedStyle(document.body).pointerEvents)).not.toBe(
      "none",
    );
    await searchBox(page).click();
    await expect(searchBox(page)).toBeFocused();
  });

  test("should close an open list when the user goes Forward", async ({ page }) => {
    await openMembers(page);
    await chooseOption(page.getByRole("combobox", { name: "Status" }), "Visitor");
    await expect(page).toHaveURL(/status=visitor/);
    await page.goBack();
    await expect(page).toHaveURL(MEMBERS_PATH);
    await page.getByRole("combobox", { name: "Status" }).click();
    await expect(page.getByRole("listbox")).toBeVisible();

    await page.goForward();

    await expect(page).toHaveURL(/status=visitor/);
    await expect(page.getByRole("listbox")).toHaveCount(0);
    await expect(page.getByRole("combobox", { name: "Status" })).toHaveText("Visitor");
  });

  test("should announce the open list with its field name when a screen reader user opens it", async ({
    page,
  }) => {
    await openMembers(page);
    for (const fieldName of ["Status", "Auxiliary", "Area", "Per page"]) {
      await page.getByRole("combobox", { name: fieldName }).click();
      await expect(page.getByRole("listbox", { name: fieldName, exact: true })).toBeVisible();
      await page.keyboard.press("Escape");
    }
  });

  test("should keep the Per page list clear of the phone tab bar when it opens at the bottom", async ({
    page,
  }, testInfo) => {
    test.skip(!isMobileProject(testInfo), "The tab bar only exists below the md breakpoint.");
    await openMembers(page);
    const pageSizeField = pageSizeSelect(page);
    await pageSizeField.scrollIntoViewIfNeeded();
    // Measured before opening: an open list aria-hides the rest of the page, tab bar included.
    const tabBarTop = await page
      .getByRole("navigation", { name: "Main" })
      .evaluate((element) => element.getBoundingClientRect().top);
    await pageSizeField.tap();
    const list = page.locator("[data-slot='select-content']");
    await expect(list).toBeVisible();
    const listBox = await list.boundingBox();
    expect((listBox?.y ?? 0) + (listBox?.height ?? 0)).toBeLessThanOrEqual(tabBarTop);
    await page.getByRole("option", { name: "30", exact: true }).tap();
    await expect(page).toHaveURL(/size=30/);
  });

  test("should draw the field edge at 3:1 against the page when the page is light", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await openMembers(page);
    const edge = await readFieldEdge(page);
    expect(edge.border).toBe(LIGHT_FIELD_BORDER);
    expect(contrastRatio(edge.border, edge.pageBackground)).toBeGreaterThanOrEqual(
      MIN_EDGE_CONTRAST,
    );
    expect(
      await searchBox(page).evaluate((element) => getComputedStyle(element).borderTopColor),
    ).toBe(LIGHT_FIELD_BORDER);
  });

  test("should draw the field edge in navy-700 when the page is dark", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await openMembers(page);
    expect((await readFieldEdge(page)).border).toBe(DARK_FIELD_BORDER);
  });
});
