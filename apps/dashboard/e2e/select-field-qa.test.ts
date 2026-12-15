import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

import { MEMBERS_PATH, openMembers, pageSizeSelect, searchBox } from "./support/members-page";
import {
  expectNoAxeViolations,
  hasHorizontalOverflow,
  tabUntilFocused,
} from "./support/overview-page";
import { authStatePath } from "./support/seed-staff";

// LBC-61 input polish QA: grey field fill, navy option highlight and a keyboard and screen reader
// usable dropdown, as the secretary at 375px and desktop (the two projects). Seed data only.

const LIGHT_FIELD_FILL = "rgb(236, 236, 236)";
const DARK_FIELD_FILL = "rgb(45, 63, 116)";
const LIGHT_PLACEHOLDER = "rgb(84, 88, 97)";
const LIGHT_HIGHLIGHT = { background: "rgb(230, 237, 254)", text: "rgb(17, 26, 61)" };
const DARK_HIGHLIGHT = { background: "rgb(61, 83, 150)", text: "rgb(245, 247, 251)" };
const TABLET_VIEWPORT = { width: 768, height: 1024 };
const OPEN_ANIMATION_MAX_MILLISECONDS = 300;
const LONG_SPACED_AREA_LABEL = `Ɔsu Christiansborg ${"Kwame Nkrumah Circle Adabraka ".repeat(4)}O'Brien Ñkansah Area`;
const LONG_UNBROKEN_AREA_LABEL = `Ɔsu ${"KwameNkrumahCircleAdabraka".repeat(3)} Area`;
// The list can sit flush with the screen edge; a fraction of a pixel there is rounding, not overflow.
const SUBPIXEL_TOLERANCE = 1;
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
// Radix aria-hides the rest of the page while a list is open but leaves it focusable (reported as a
// minor bug); the open-list scan skips only that rule and a separate test proves focus stays in the list.
const OPEN_LIST_KNOWN_RULE = "aria-hidden-focus";
const SCRIPT_CHUNK_PATTERN = /\/_next\/static\/chunks\//;

function statusSelect(page: Page): Locator {
  return page.getByRole("combobox", { name: "Status" });
}

function openList(page: Page): Locator {
  return page.getByRole("listbox");
}

async function readColours(target: Locator): Promise<{ background: string; text: string }> {
  return target.evaluate((element) => {
    const style = getComputedStyle(element);
    return { background: style.backgroundColor, text: style.color };
  });
}

/** The field's button by id: while its list is open Radix aria-hides it, so it has no role to find it by. */
async function fieldById(field: Locator): Promise<Locator> {
  const fieldId = await field.getAttribute("id");
  return field.page().locator(`[id="${fieldId ?? ""}"]`);
}

async function expectOpenListAxeClean(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(WCAG_TAGS)
    .disableRules([OPEN_LIST_KNOWN_RULE])
    .analyze();
  expect(results.violations.map((violation) => violation.id)).toEqual([]);
}

async function expectListInsideViewport(
  page: Page,
  fieldName: string,
  viewportWidth: number,
): Promise<void> {
  await page.getByRole("combobox", { name: fieldName }).click();
  await expect(openList(page)).toBeVisible();
  const listBox = await page.locator("[data-slot='select-content']").boundingBox();
  expect(listBox).not.toBeNull();
  const left = listBox?.x ?? -1;
  expect(left).toBeGreaterThanOrEqual(0);
  expect(left + (listBox?.width ?? 0)).toBeLessThanOrEqual(viewportWidth);
  expect(await hasHorizontalOverflow(page)).toBe(false);
  await page.keyboard.press("Escape");
}

async function readPlaceholderColour(target: Locator): Promise<string> {
  return target.evaluate((element) => getComputedStyle(element, "::placeholder").color);
}

test.describe("select field and input fill as secretary", () => {
  test.use({ storageState: authStatePath("secretary") });

  test("should fill fields grey with a readable placeholder when the page is light", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await openMembers(page);
    expect((await readColours(searchBox(page))).background).toBe(LIGHT_FIELD_FILL);
    expect(await readPlaceholderColour(searchBox(page))).toBe(LIGHT_PLACEHOLDER);
    expect((await readColours(statusSelect(page))).background).toBe(LIGHT_FIELD_FILL);
    expect((await readColours(pageSizeSelect(page))).background).toBe(LIGHT_FIELD_FILL);
  });

  test("should fill fields navy when the page is dark", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await openMembers(page);
    expect((await readColours(searchBox(page))).background).toBe(DARK_FIELD_FILL);
    expect((await readColours(statusSelect(page))).background).toBe(DARK_FIELD_FILL);
  });

  for (const scheme of [
    { colorScheme: "light", highlight: LIGHT_HIGHLIGHT },
    { colorScheme: "dark", highlight: DARK_HIGHLIGHT },
  ] as const) {
    test(`should highlight the hovered option in navy when the page is ${scheme.colorScheme}`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: scheme.colorScheme });
      await openMembers(page);
      await statusSelect(page).click();
      const visitor = page.getByRole("option", { name: "Visitor", exact: true });
      await visitor.hover();
      await expect(visitor).toHaveAttribute("data-highlighted", "");
      await expect.poll(() => readColours(visitor)).toEqual(scheme.highlight);
      await expectOpenListAxeClean(page);
    });
  }

  test("should open, move, pick and close from the keyboard when a keyboard user filters", async ({
    page,
  }) => {
    await openMembers(page);
    const trigger = await fieldById(statusSelect(page));
    await tabUntilFocused(page, trigger);
    await expect(trigger).toHaveAttribute("aria-expanded", "false");

    await page.keyboard.press("Enter");
    await expect(openList(page)).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(openList(page)).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");

    await page.keyboard.press("Space");
    await expect(openList(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();

    await page.keyboard.press("ArrowDown");
    await expect(openList(page)).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(openList(page)).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await expect(page).toHaveURL(/status=/);
    const chosenLabel = (await trigger.innerText()).trim();
    expect(chosenLabel).not.toBe("All statuses");

    await page.keyboard.press("Enter");
    const chosenOption = page.getByRole("option", { name: chosenLabel, exact: true });
    await expect(chosenOption).toHaveAttribute("aria-selected", "true");
    await expect(chosenOption.locator("svg")).toBeVisible();
    await expect(page.getByRole("option", { selected: true })).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(statusSelect(page)).toHaveAttribute("aria-expanded", "false");
  });

  test("should keep focus in the open list when a keyboard user presses Tab", async ({ page }) => {
    await openMembers(page);
    await statusSelect(page).focus();
    await page.keyboard.press("Enter");
    const list = openList(page);
    await expect(list).toBeVisible();
    for (const key of ["Tab", "Tab", "Shift+Tab"]) {
      await page.keyboard.press(key);
      await expect(list.locator(":focus")).toHaveCount(1);
    }
    await page.keyboard.press("Escape");
    await expect(statusSelect(page)).toBeFocused();
  });

  test("should choose by type-ahead when a keyboard user types the option name", async ({
    page,
  }) => {
    await openMembers(page);
    await tabUntilFocused(page, statusSelect(page));
    await page.keyboard.press("Enter");
    await page.keyboard.type("Visitor");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/status=visitor/);
    await expect(statusSelect(page)).toHaveText("Visitor");
  });

  test("should open within 300ms and close at once when the dropdown is used", async ({ page }) => {
    await openMembers(page);
    await statusSelect(page).click();
    const timing = await page
      .locator("[data-slot='select-content']")
      .evaluate((element) => getComputedStyle(element).transitionDuration);
    for (const duration of timing.split(",")) {
      expect(Number.parseFloat(duration) * 1000).toBeLessThanOrEqual(
        OPEN_ANIMATION_MAX_MILLISECONDS,
      );
    }
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-slot='select-content']")).toHaveCount(0);
  });

  for (const motion of [
    { reducedMotion: "no-preference", animated: ["opacity", "scale"] },
    { reducedMotion: "reduce", animated: ["opacity"] },
  ] as const) {
    test(`should animate only ${motion.animated.join(" and ")} when the dropdown opens and reduced motion is ${motion.reducedMotion}`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: motion.reducedMotion });
      await openMembers(page);
      await page.evaluate(() => {
        const record = window as unknown as { openTransitions?: string[] };
        const observer = new MutationObserver(() => {
          const content = document.querySelector("[data-slot='select-content']");
          if (content) {
            observer.disconnect();
            requestAnimationFrame(() => {
              record.openTransitions = content
                .getAnimations()
                .map((animation) => (animation as CSSTransition).transitionProperty)
                .sort();
            });
          }
        });
        observer.observe(document.body, { childList: true, subtree: true });
      });
      await statusSelect(page).click();
      await expect
        .poll(() =>
          page.evaluate(
            () => (window as unknown as { openTransitions?: string[] }).openTransitions ?? null,
          ),
        )
        .toEqual(motion.animated);
    });
  }

  test("should not scroll sideways or break axe when a dropdown is open on any width", async ({
    page,
  }) => {
    for (const viewport of [page.viewportSize() ?? TABLET_VIEWPORT, TABLET_VIEWPORT]) {
      await page.setViewportSize(viewport);
      await openMembers(page);
      for (const fieldName of ["Status", "Auxiliary", "Area"]) {
        await expectListInsideViewport(page, fieldName, viewport.width);
      }
    }
    await page.getByRole("combobox", { name: "Area" }).click();
    await expectOpenListAxeClean(page);
    await page.keyboard.press("Escape");
    await expectNoAxeViolations(page);
  });

  for (const longLabel of [
    { kind: "spaced", text: LONG_SPACED_AREA_LABEL },
    { kind: "unbroken", text: LONG_UNBROKEN_AREA_LABEL },
  ] as const) {
    test(`should keep a long ${longLabel.kind} option label inside the list when an area name is very long`, async ({
      page,
    }) => {
      await openMembers(page);
      await page.getByRole("combobox", { name: "Area" }).click();
      // By position, not name: the name changes once the label is lengthened below.
      const option = page.getByRole("option").nth(1);
      await expect(option).toHaveText("East Demo Area");
      // No seed area has a long name, so the label is lengthened in place: this checks the layout rules.
      await option.evaluate((element, labelText) => {
        const itemText = element.querySelector("span:last-child");
        if (itemText) {
          itemText.textContent = labelText;
        }
      }, longLabel.text);
      const viewportWidth = page.viewportSize()?.width ?? 0;
      const optionBox = await option.boundingBox();
      expect((optionBox?.x ?? 0) + (optionBox?.width ?? 0)).toBeLessThanOrEqual(
        viewportWidth + SUBPIXEL_TOLERANCE,
      );
      expect(await option.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
        true,
      );
      expect(await hasHorizontalOverflow(page)).toBe(false);
    });
  }

  test("should keep a filter and page size after reload when chosen from the dropdown", async ({
    page,
  }) => {
    await openMembers(page, `${MEMBERS_PATH}?status=visitor&size=30`);
    await expect(statusSelect(page)).toHaveText("Visitor");
    await expect(pageSizeSelect(page)).toHaveText("30");
    await page.reload();
    await expect(statusSelect(page)).toHaveText("Visitor");
    await expect(pageSizeSelect(page)).toHaveText("30");
  });

  test("should show the chosen filter and page size in the server HTML when JavaScript has not run", async ({
    page,
  }) => {
    const response = await page.request.get(`${MEMBERS_PATH}?status=visitor&size=20`);
    expect(response.ok()).toBe(true);
    const html = await response.text();
    const triggers = [...html.matchAll(/<button[^>]*role="combobox"[^>]*>([\s\S]*?)<\/button>/g)];
    const triggerTexts = triggers.map((match) =>
      (match[1] ?? "").replace(/<[^>]+>/g, "").replace(/<!--.*?-->/g, ""),
    );
    expect(triggerTexts).toContain("Visitor");
    expect(triggerTexts).toContain("20");
  });

  test("should show the chosen filter and page size when the page has not hydrated yet", async ({
    page,
  }) => {
    // Inline streaming scripts still reveal the server HTML; only React's own bundles are held back.
    await page.route(SCRIPT_CHUNK_PATTERN, (route) => route.abort());
    await page.goto(`${MEMBERS_PATH}?status=visitor&size=20`);
    await expect(statusSelect(page)).toHaveText("Visitor");
    await expect(pageSizeSelect(page)).toHaveText("20");
    await expect(page.getByRole("combobox", { name: "Auxiliary" })).toHaveText("All auxiliaries");
  });
});
