import type { Metadata } from "next";
import Link from "next/link";

import { Button, PageState } from "@lbc/ui";

import { AUTH_COPY } from "@core/copy/auth.copy";
import { ROUTES } from "@core/data/routes.data";
import { STATE_PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";
import { GoBackButton } from "@features/shell/components/go-back-button/go-back-button";

export const metadata: Metadata = { title: AUTH_COPY.errors.notFoundHeading };

export default function NotFoundPage() {
  return (
    <main id="main-content" className={STATE_PAGE_MAIN_CLASS_NAME}>
      <PageState
        illustration="not-found"
        title={AUTH_COPY.errors.notFoundHeading}
        message={AUTH_COPY.errors.notFoundBody}
      >
        <GoBackButton />
        <Button asChild>
          <Link href={ROUTES.home}>{AUTH_COPY.errors.goToDashboard}</Link>
        </Button>
      </PageState>
    </main>
  );
}
