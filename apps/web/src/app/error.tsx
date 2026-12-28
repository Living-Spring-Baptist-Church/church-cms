"use client";

import { Button, PageState } from "@lbc/ui";

import { SITE_COPY } from "@core/copy/site.copy";

type ErrorPageProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function ErrorPage({ reset }: ErrorPageProps) {
  return (
    <main id="main-content" className="mx-auto flex w-full max-w-3xl flex-col px-4 py-16">
      <PageState
        illustration="error"
        title={SITE_COPY.errors.unexpectedTitle}
        message={SITE_COPY.errors.unexpectedMessage}
      >
        <Button onClick={reset}>{SITE_COPY.errors.retry}</Button>
      </PageState>
    </main>
  );
}
