import { Button, PageState } from "@lbc/ui";
import type { Metadata } from "next";
import Link from "next/link";

import { SITE_COPY } from "@core/copy/site.copy";
import { ROUTES } from "@core/data/routes.data";

export const metadata: Metadata = {
  title: SITE_COPY.errors.notFoundTitle,
};

export default function NotFoundPage() {
  return (
    <main id="main-content" className="mx-auto flex w-full max-w-3xl flex-col px-4 py-16">
      <PageState
        illustration="not-found"
        title={SITE_COPY.errors.notFoundTitle}
        message={SITE_COPY.errors.notFoundMessage}
      >
        <Button asChild>
          <Link href={ROUTES.home}>{SITE_COPY.errors.goHome}</Link>
        </Button>
      </PageState>
    </main>
  );
}
