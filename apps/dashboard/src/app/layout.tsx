import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";

import { Toaster } from "@lbc/ui";

import { SHELL_COPY } from "@core/copy/shell.copy";
import { SITE_COPY } from "@core/copy/site.copy";
import { buildColorSchemeScript } from "@helpers/theme.utils";

import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const COLOR_SCHEME_SCRIPT = buildColorSchemeScript();

export const metadata: Metadata = {
  title: SITE_COPY.title,
  description: SITE_COPY.description,
  robots: { index: false, follow: false },
};

// viewport-fit=cover lets the phone tab bar sit above the home indicator using the safe-area insets.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

type RootLayoutProps = {
  children: ReactNode;
};

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    // The color scheme script adds the dark class before hydration, so React must not flag it.
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: COLOR_SCHEME_SCRIPT }} />
      </head>
      <body>
        <Toaster regionLabel={SHELL_COPY.toastRegion} dismissLabel={SHELL_COPY.dismissToast}>
          {children}
        </Toaster>
      </body>
    </html>
  );
}
