import Link from "next/link";

import { cn } from "@lbc/ui";

import { CONTENT_COPY } from "@core/copy/content.copy";
import { CONTENT_KIND_FILTERS, CONTENT_STATUS_FILTERS } from "@core/data/content.data";
import type { ContentKindFilter, ContentStatusFilter } from "@core/types/content.types";
import { buildContentListHref } from "@helpers/content.utils";

type ContentFilterNavProps = {
  currentKind: ContentKindFilter;
  currentStatus: ContentStatusFilter;
};

type PillOption = {
  readonly id: string;
  readonly label: string;
  readonly href: string;
  readonly isCurrent: boolean;
};

function FilterPillRow({
  ariaLabel,
  options,
}: {
  ariaLabel: string;
  options: readonly PillOption[];
}) {
  return (
    <nav aria-label={ariaLabel}>
      <ul className="flex flex-wrap gap-2">
        {options.map((option) => (
          <li key={option.id}>
            <Link
              href={option.href}
              aria-current={option.isCurrent ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center rounded-full border border-border px-4 text-sm",
                option.isCurrent
                  ? "bg-primary font-semibold text-primary-foreground"
                  : "bg-card text-foreground hover:bg-secondary",
              )}
            >
              {option.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** URL-driven kind and status filters so selections survive refresh and work with browser history. */
export function ContentFilterNav({ currentKind, currentStatus }: ContentFilterNavProps) {
  const copy = CONTENT_COPY.list;
  const kindOptions: readonly PillOption[] = CONTENT_KIND_FILTERS.map((kind) => ({
    id: kind,
    label: kind === "all" ? copy.allKinds : CONTENT_COPY.kinds[kind],
    href: buildContentListHref({ kind, status: currentStatus, after: null }),
    isCurrent: kind === currentKind,
  }));
  const statusOptions: readonly PillOption[] = CONTENT_STATUS_FILTERS.map((status) => ({
    id: status,
    label: status === "all" ? copy.allStatuses : CONTENT_COPY.statuses[status],
    href: buildContentListHref({ kind: currentKind, status, after: null }),
    isCurrent: status === currentStatus,
  }));
  return (
    <div className="flex flex-col gap-3">
      <FilterPillRow ariaLabel={copy.kindFilterLabel} options={kindOptions} />
      <FilterPillRow ariaLabel={copy.statusFilterLabel} options={statusOptions} />
    </div>
  );
}
