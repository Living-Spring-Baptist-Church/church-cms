import { buildColorSchemeScript } from "@lbc/ui";
import type { Metadata, Viewport } from "next";
import { Cinzel, Inter } from "next/font/google";
import type { ReactNode } from "react";

import { SITE_COPY } from "@core/copy/site.copy";
import { ROUTES } from "@core/data/routes.data";
import { WEB_THEME_STORAGE_KEY } from "@core/data/site.data";
import { loadChurchProfile } from "@core/services/church-profile/church-profile.service";
import { SiteFooter, SiteHeader } from "@features/site/components";
import { resolveSiteBaseUrl } from "@helpers/site.utils";

import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const cinzel = Cinzel({ subsets: ["latin"], variable: "--font-cinzel", display: "swap" });
const COLOR_SCHEME_SCRIPT = buildColorSchemeScript(WEB_THEME_STORAGE_KEY);

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export async function generateMetadata(): Promise<Metadata> {
  const profile = await loadChurchProfile();
  return {
    metadataBase: resolveSiteBaseUrl(process.env),
    title: { default: profile.churchName, template: `%s | ${profile.churchName}` },
    description: SITE_COPY.description,
    openGraph: {
      title: profile.churchName,
      description: SITE_COPY.description,
      siteName: profile.churchName,
      type: "website",
      url: ROUTES.home,
    },
    twitter: {
      card: "summary_large_image",
      title: profile.churchName,
      description: SITE_COPY.description,
    },
  };
}

type RootLayoutProps = {
  children: ReactNode;
};

export default async function RootLayout({ children }: RootLayoutProps) {
  const profile = await loadChurchProfile();
  return (
    // The color scheme script adds the dark class before hydration, so React must not flag it.
    <html lang="en" className={`${inter.variable} ${cinzel.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: COLOR_SCHEME_SCRIPT }} />
      </head>
      <body>
        <div className="flex min-h-screen flex-col">
          <SiteHeader profile={profile} />
          <div className="flex-1">{children}</div>
          <SiteFooter profile={profile} />
        </div>
      </body>
    </html>
  );
}
