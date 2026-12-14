"use client";

import { AppErrorPage } from "@features/shell/components/app-error-page/app-error-page";
import { buildColorSchemeScript } from "@helpers/theme.utils";

import "./globals.css";

const COLOR_SCHEME_SCRIPT = buildColorSchemeScript();

type GlobalErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

// Replaces the root layout when it fails, so it brings its own html, body and theme script.
export default function GlobalError({ reset }: GlobalErrorProps) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: COLOR_SCHEME_SCRIPT }} />
      </head>
      <body>
        <AppErrorPage onRetry={reset} />
      </body>
    </html>
  );
}
