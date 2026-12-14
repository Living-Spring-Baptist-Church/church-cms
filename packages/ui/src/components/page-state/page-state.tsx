import { useId, type ReactNode } from "react";

import { Illustration, type IllustrationName } from "#illustrations/illustration";

export type PageStateProps = {
  title: string;
  /** Plain text under the title that says what happened and what to do next. */
  message: string;
  /** Decorative drawing above the title. */
  illustration?: IllustrationName;
  /** Heading level that fits the page outline: h1 when the state fills the page. */
  titleAs?: "h1" | "h2";
  /** Announce the message to screen readers at once, for failures. */
  isAlert?: boolean;
  /** The actions, secondary first and the main action last, as on the reference designs. */
  children?: ReactNode;
};

/** A centred whole page message with an illustration and actions: not found, errors. */
export function PageState({
  title,
  message,
  illustration,
  titleAs: TitleElement = "h1",
  isAlert = false,
  children,
}: PageStateProps) {
  const titleId = useId();
  return (
    <section
      data-slot="page-state"
      aria-labelledby={titleId}
      className="flex flex-col items-center gap-4 text-center"
    >
      {illustration === undefined ? null : <Illustration name={illustration} />}
      <TitleElement id={titleId} className="text-2xl font-semibold text-primary">
        {title}
      </TitleElement>
      <p role={isAlert ? "alert" : undefined} className="max-w-prose text-muted-foreground">
        {message}
      </p>
      <div className="flex flex-wrap justify-center gap-3">{children}</div>
    </section>
  );
}
