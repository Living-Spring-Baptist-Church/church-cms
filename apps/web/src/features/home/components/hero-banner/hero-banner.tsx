import { Icon } from "@lbc/ui";

import { HOME_COPY } from "@core/copy/home.copy";
import type { PublicQuote } from "@core/types/home.types";

type HeroBannerProps = {
  churchName: string;
  quote: PublicQuote | null;
};

/** Home hero with the church name, welcome message and featured quote of the week. */
export function HeroBanner({ churchName, quote }: HeroBannerProps) {
  return (
    <section
      aria-labelledby="home-heading"
      className="border-b border-border bg-card px-4 py-12 md:py-16"
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-8">
        <div className="flex flex-col gap-4">
          <div aria-hidden="true" className="h-1 w-12 bg-crimson" />
          <h1
            id="home-heading"
            className="font-display text-3xl leading-tight text-primary md:text-5xl"
          >
            {churchName}
          </h1>
          <p className="max-w-2xl text-base text-muted-foreground md:text-lg">
            {HOME_COPY.welcomeSubtitle}
          </p>
        </div>
        {quote === null ? null : (
          <figure className="max-w-3xl rounded-xl border border-border bg-background p-6 shadow-soft md:p-8">
            <div className="mb-3 flex items-center gap-2">
              <Icon name="quote" className="size-5 text-crimson-text" />
              <span className="text-sm font-semibold tracking-wide text-brand-text uppercase">
                {HOME_COPY.quote.heading}
              </span>
            </div>
            <blockquote className="font-display text-xl leading-relaxed text-foreground md:text-2xl">
              {quote.body}
            </blockquote>
            <figcaption className="mt-4 text-sm font-medium text-muted-foreground">
              {quote.source}
            </figcaption>
          </figure>
        )}
      </div>
    </section>
  );
}
