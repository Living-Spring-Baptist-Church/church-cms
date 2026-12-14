import { useId, type ReactNode } from "react";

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

export type ErrorStateProps = (RetryByCallback | RetryByLink) & {
  title: string;
  /** A plain, actionable message. Never backend wording. */
  message: string;
  retryLabel: string;
  /** Heading level that fits the page outline: h1 when the whole page failed, h2 for one part of it. */
  titleAs?: "h1" | "h2";
  children?: ReactNode;
};

/** Shown when a screen could not load or something unexpected failed, with a way to try again. */
export function ErrorState({
  title,
  message,
  retryLabel,
  onRetry,
  retryHref,
  titleAs: TitleElement = "h1",
  children,
}: ErrorStateProps) {
  const titleId = useId();
  return (
    <section data-slot="error-state" aria-labelledby={titleId} className="flex flex-col gap-4">
      <TitleElement id={titleId} className="text-2xl font-semibold text-primary">
        {title}
      </TitleElement>
      <Alert variant="destructive" role="alert">
        {message}
      </Alert>
      <div className="flex flex-wrap gap-3">
        {retryHref === undefined ? (
          <Button onClick={onRetry}>{retryLabel}</Button>
        ) : (
          <Button asChild>
            <a href={retryHref}>{retryLabel}</a>
          </Button>
        )}
        {children}
      </div>
    </section>
  );
}
