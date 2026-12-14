/** Where a pagination item shows: on every screen, only on narrow screens, or only on wide ones. */
export type PaginationItemVisibility = "all" | "narrow" | "wide";

export type PaginationItem =
  | {
      readonly kind: "page";
      readonly page: number;
      readonly visibility: PaginationItemVisibility;
    }
  | {
      readonly kind: "ellipsis";
      readonly position: "start" | "end";
      readonly visibility: PaginationItemVisibility;
    };

type PageWindowOptions = {
  readonly currentPage: number;
  readonly pageCount: number;
  /** Pages shown on each side of the current one. */
  readonly siblingCount: number;
};

/** The page numbers on screen, with null for each gap. The first and last page always show. */
type PageWindow = readonly (number | null)[];

/** First page, last page, the current page and two gaps: the slots beside the siblings. */
const FIXED_SLOT_COUNT = 5;
/** The first page, then the page after it, which a gap would hide alone. */
const EDGE_ITEM_COUNT = 3;

/** Narrow screens show the current page alone between the gaps; wide screens add one page each side. */
export const NARROW_SIBLING_COUNT = 0;
export const WIDE_SIBLING_COUNT = 1;

function pageRange(firstPage: number, lastPage: number): number[] {
  return Array.from({ length: lastPage - firstPage + 1 }, (_unused, index) => firstPage + index);
}

/**
 * The classic ellipsis window: every page when they all fit, otherwise the first and last page, the
 * current page with its siblings, and a gap on whichever side skips pages.
 */
export function buildPageWindow({
  currentPage,
  pageCount,
  siblingCount,
}: PageWindowOptions): PageWindow {
  const slotCount = 2 * siblingCount + FIXED_SLOT_COUNT;
  if (pageCount <= slotCount) {
    return pageRange(1, pageCount);
  }
  const page = Math.min(Math.max(currentPage, 1), pageCount);
  const leftSibling = Math.max(page - siblingCount, 1);
  const rightSibling = Math.min(page + siblingCount, pageCount);
  const hasStartGap = leftSibling > 2;
  const hasEndGap = rightSibling < pageCount - 2;
  const edgeCount = EDGE_ITEM_COUNT + 2 * siblingCount;
  if (!hasStartGap) {
    return [...pageRange(1, edgeCount), null, pageCount];
  }
  if (!hasEndGap) {
    return [1, null, ...pageRange(pageCount - edgeCount + 1, pageCount)];
  }
  return [1, null, ...pageRange(leftSibling, rightSibling), null, pageCount];
}

function visibilityOf(isNarrow: boolean, isWide: boolean): PaginationItemVisibility {
  if (isNarrow && isWide) {
    return "all";
  }
  return isNarrow ? "narrow" : "wide";
}

/** A gap only ever sits second (after the first page) or second to last (before the last page). */
function gapsOf(window: PageWindow): { readonly start: boolean; readonly end: boolean } {
  return { start: window[1] === null, end: window[window.length - 2] === null };
}

/**
 * One list of items for both screen sizes, so the markup is rendered once: each item says whether it
 * belongs to the narrow window, the wide window or both. A gap always sits right after the first page
 * or right before the last, which keeps the merged order simple.
 */
export function buildPaginationItems(
  currentPage: number,
  pageCount: number,
): readonly PaginationItem[] {
  if (pageCount < 1) {
    return [];
  }
  const narrow = buildPageWindow({ currentPage, pageCount, siblingCount: NARROW_SIBLING_COUNT });
  const wide = buildPageWindow({ currentPage, pageCount, siblingCount: WIDE_SIBLING_COUNT });
  const narrowGaps = gapsOf(narrow);
  const wideGaps = gapsOf(wide);
  const pageItem = (page: number): PaginationItem => ({
    kind: "page",
    page,
    visibility: visibilityOf(narrow.includes(page), wide.includes(page)),
  });
  const middlePages = pageRange(2, pageCount - 1).filter(
    (page) => narrow.includes(page) || wide.includes(page),
  );
  const items: PaginationItem[] = [pageItem(1)];
  if (narrowGaps.start || wideGaps.start) {
    items.push({
      kind: "ellipsis",
      position: "start",
      visibility: visibilityOf(narrowGaps.start, wideGaps.start),
    });
  }
  items.push(...middlePages.map(pageItem));
  if (narrowGaps.end || wideGaps.end) {
    items.push({
      kind: "ellipsis",
      position: "end",
      visibility: visibilityOf(narrowGaps.end, wideGaps.end),
    });
  }
  if (pageCount > 1) {
    items.push(pageItem(pageCount));
  }
  return items;
}
