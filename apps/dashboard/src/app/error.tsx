"use client";

import { AppErrorPage } from "@features/shell/components/app-error-page/app-error-page";

type ErrorPageProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

// Next.js logs the error and its digest on the server; users only ever see the plain message.
export default function ErrorPage({ reset }: ErrorPageProps) {
  return <AppErrorPage onRetry={reset} />;
}
