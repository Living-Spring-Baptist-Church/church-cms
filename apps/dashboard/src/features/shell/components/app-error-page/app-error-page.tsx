import Link from "next/link";

import { Button, ErrorState } from "@lbc/ui";

import { AUTH_COPY } from "@core/copy/auth.copy";
import { ROUTES } from "@core/data/routes.data";
import { STATE_PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";
import { ERROR_MESSAGES } from "@core/errors/error-messages.data";

type AppErrorPageProps = {
  /** Renders the failed part of the app again (the `reset` Next.js passes to error boundaries). */
  onRetry: () => void;
};

/** The whole page shown when something unexpected failed: a plain message, the Dashboard and a retry. */
export function AppErrorPage({ onRetry }: AppErrorPageProps) {
  return (
    <main id="main-content" className={STATE_PAGE_MAIN_CLASS_NAME}>
      <ErrorState
        variant="page"
        illustration="error"
        title={AUTH_COPY.errors.heading}
        message={ERROR_MESSAGES.server}
        retryLabel={AUTH_COPY.errors.retry}
        onRetry={onRetry}
      >
        <Button asChild variant="outline">
          <Link href={ROUTES.home}>{AUTH_COPY.errors.goToDashboard}</Link>
        </Button>
      </ErrorState>
    </main>
  );
}
