const WHOLE_NUMBER_PATTERN = /^\d+$/;

/** The rows a page shows, counted from 1 across the whole list. */
export type PageRowRange = {
  readonly firstRow: number;
  readonly lastRow: number;
  readonly totalCount: number;
};

type PageRowRangeOptions = {
  readonly page: number;
  readonly pageSize: number;
  /** Rows the API returned for this page. */
  readonly rowCount: number;
  readonly totalCount: number;
};

/**
 * The page number in a URL: a whole number from 1 up to `maxPage`. Anything else (missing, zero,
 * negative, decimal, text) is page 1, and a huge number is capped so the offset stays a valid Int.
 */
export function parsePageNumber(rawPage: string | null, maxPage: number): number {
  const candidate = rawPage?.trim() ?? "";
  if (!WHOLE_NUMBER_PATTERN.test(candidate)) {
    return 1;
  }
  return Math.min(Math.max(Number(candidate), 1), maxPage);
}

/**
 * The page size in a URL, moved to the nearest allowed size (the smaller one on a tie). A missing or
 * unreadable value gives the fallback.
 */
export function clampPageSize<PageSize extends number>(
  rawPageSize: string | null,
  allowedSizes: readonly PageSize[],
  fallbackSize: PageSize,
): PageSize {
  const candidate = rawPageSize?.trim() ?? "";
  const requestedSize = Number(candidate);
  if (candidate === "" || !Number.isFinite(requestedSize)) {
    return fallbackSize;
  }
  return allowedSizes.reduce((nearestSize, allowedSize) =>
    Math.abs(allowedSize - requestedSize) < Math.abs(nearestSize - requestedSize)
      ? allowedSize
      : nearestSize,
  );
}

/** How many rows come before a page: what the API's offset argument takes. */
export function pageOffset(page: number, pageSize: number): number {
  return (page - 1) * pageSize;
}

/** The last page that has rows. An empty list still has page 1, where its empty state shows. */
export function lastPageNumber(totalCount: number, pageSize: number): number {
  return Math.max(1, Math.ceil(totalCount / pageSize));
}

/** First and last row of a page, for "Showing 11 to 20 of 41 entries". */
export function pageRowRange({
  page,
  pageSize,
  rowCount,
  totalCount,
}: PageRowRangeOptions): PageRowRange {
  const firstRow = pageOffset(page, pageSize) + 1;
  return { firstRow, lastRow: firstRow + rowCount - 1, totalCount };
}
