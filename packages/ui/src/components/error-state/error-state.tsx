import { useId, type ReactNode } from "react";

import { PageState } from "#components/page-state/page-state";
import type { IllustrationName } from "#illustrations/illustration";
import { Alert } from "#primitives/alert/alert";
import { Button } from "#primitives/button/button";

type RetryByCallback = {
  onRetry: () => void;
  retryHref?: never;
};

type RetryByLink = {
  /** Loads this address again to retry. A plain link, so a server component can render it. */
  retryHref: string;
  onRetry?: never;
};

/** Sits inside a page with the message in an alert box. Never illustrated. */
type SectionVariant = {
  variant?: "section";
  illustration?: never;
};

/** Fills a whole page: centred, with the extra actions before retry so retry ends the row. */
type PageVariant = {
  variant: "page";
  /** Decorative drawing above the title. */
  illustration?: IllustrationName;
};

export type ErrorStateProps = (RetryByCallback | RetryByLink) &
  (SectionVariant | PageVariant) & {
    title: string;
    /** A plain, actionable message. Never backend wording. */
    message: string;
    retryLabel: string;
    /** Heading level that fits the page outline: h1 when the whole page failed, h2 for one part of it. */
    titleAs?: "h1" | "h2";
    children?: ReactNode;
  };

type RetryButtonProps = Pick<ErrorStateProps, "onRetry" | "retryHref" | "retryLabel">;

function RetryButton({ onRetry, retryHref, retryLabel }: RetryButtonProps) {
  if (retryHref === undefined) {
    return <Button onClick={onRetry}>{retryLabel}</Button>;
  }
  return (
    <Button asChild>
      <a href={retryHref}>{retryLabel}</a>
    </Button>
  );
}

/** Shown when a screen could not load or something unexpected failed, with a way to try again. */
export function ErrorState({
  title,
  message,
  retryLabel,
  onRetry,
  retryHref,
  titleAs: TitleElement = "h1",
  variant = "section",
  illustration,
  children,
}: ErrorStateProps) {
  const titleId = useId();
  const retryButton = (
    <RetryButton onRetry={onRetry} retryHref={retryHref} retryLabel={retryLabel} />
  );
  if (variant === "page") {
    return (
      <PageState
        title={title}
        message={message}
        illustration={illustration}
        titleAs={TitleElement}
        isAlert
      >
        {children}
        {retryButton}
      </PageState>
    );
  }
  return (
    <section data-slot="error-state" aria-labelledby={titleId} className="flex flex-col gap-4">
      <TitleElement id={titleId} className="text-2xl font-semibold text-primary">
        {title}
      </TitleElement>
      <Alert variant="destructive" role="alert">
        {message}
      </Alert>
      <div className="flex flex-wrap gap-3">
        {retryButton}
        {children}
      </div>
    </section>
  );
}
