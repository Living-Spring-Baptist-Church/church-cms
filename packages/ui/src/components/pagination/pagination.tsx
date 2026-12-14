import type { ComponentProps, ComponentType, ReactNode } from "react";

import { buildPaginationItems, type PaginationItemVisibility } from "#helpers/pagination.utils";
import { cn } from "#helpers/cn.utils";
import { Icon } from "#icons/icon";
import { Button } from "#primitives/button/button";

/** What a page link needs: next/link in the apps, a plain anchor by default. */
export type PaginationLinkProps = ComponentProps<"a"> & { href: string };

export type PaginationLabels = {
  /** Names the navigation landmark, for example "Member list pages". */
  readonly navigation: string;
  readonly previous: string;
  readonly next: string;
  /** Read out for each numbered link, for example "Page 3". */
  readonly page: (page: number) => string;
  /** Read out for a gap of skipped pages. */
  readonly morePages: string;
};

export type PaginationProps = {
  /** 1 based. */
  currentPage: number;
  /** At least 1. */
  pageCount: number;
  getPageHref: (page: number) => string;
  labels: PaginationLabels;
  /** The link to render, such as next/link, so moving between pages stays a client navigation. */
  linkComponent?: ComponentType<PaginationLinkProps>;
  className?: string;
};

const VISIBILITY_CLASS_NAMES: Readonly<Record<PaginationItemVisibility, string>> = {
  all: "flex",
  narrow: "flex lg:hidden",
  wide: "hidden lg:flex",
};

function PlainLink({ children, ...linkProps }: PaginationLinkProps) {
  return <a {...linkProps}>{children}</a>;
}

type StepLinkProps = {
  targetPage: number | null;
  getPageHref: (page: number) => string;
  LinkComponent: ComponentType<PaginationLinkProps>;
  children: ReactNode;
};

/** Previous or Next: a link, or a disabled button at either end so it never moves on screen. */
function StepLink({ targetPage, getPageHref, LinkComponent, children }: StepLinkProps) {
  if (targetPage === null) {
    return (
      <Button variant="ghost" className="min-w-11 px-3" disabled>
        {children}
      </Button>
    );
  }
  return (
    <Button asChild variant="ghost" className="min-w-11 px-3">
      <LinkComponent href={getPageHref(targetPage)}>{children}</LinkComponent>
    </Button>
  );
}

/**
 * Numbered pages between Previous and Next, with gaps for long runs. Narrow screens show fewer
 * numbers and icon-only steps, so it fits a 375px phone. The current page is marked with aria-current.
 */
export function Pagination({
  currentPage,
  pageCount,
  getPageHref,
  labels,
  linkComponent: LinkComponent = PlainLink,
  className,
}: PaginationProps) {
  const items = buildPaginationItems(currentPage, pageCount);
  const stepProps = { getPageHref, LinkComponent };
  return (
    <nav data-slot="pagination" aria-label={labels.navigation} className={className}>
      <ul className="flex items-center lg:gap-1">
        <li className="flex">
          <StepLink targetPage={currentPage > 1 ? currentPage - 1 : null} {...stepProps}>
            <Icon name="chevron-left" />
            <span className="sr-only lg:not-sr-only">{labels.previous}</span>
          </StepLink>
        </li>
        {items.map((item) => {
          const visibilityClassName = VISIBILITY_CLASS_NAMES[item.visibility];
          if (item.kind === "ellipsis") {
            return (
              <li
                key={`gap-${item.position}`}
                className={cn("size-11 items-center justify-center", visibilityClassName)}
              >
                <Icon name="ellipsis" className="text-muted-foreground" />
                <span className="sr-only">{labels.morePages}</span>
              </li>
            );
          }
          const isCurrent = item.page === currentPage;
          return (
            <li key={item.page} className={visibilityClassName}>
              <Button
                asChild
                variant={isCurrent ? "default" : "ghost"}
                className="min-w-11 px-3 tabular-nums"
              >
                <LinkComponent
                  href={getPageHref(item.page)}
                  aria-label={labels.page(item.page)}
                  aria-current={isCurrent ? "page" : undefined}
                >
                  {item.page}
                </LinkComponent>
              </Button>
            </li>
          );
        })}
        <li className="flex">
          <StepLink targetPage={currentPage < pageCount ? currentPage + 1 : null} {...stepProps}>
            <span className="sr-only lg:not-sr-only">{labels.next}</span>
            <Icon name="chevron-right" />
          </StepLink>
        </li>
      </ul>
    </nav>
  );
}
