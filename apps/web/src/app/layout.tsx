import type { Metadata } from "next";
import { Cinzel, Inter } from "next/font/google";
import { connection } from "next/server";
import type { ReactNode } from "react";

import { SITE_COPY } from "@core/copy/site.copy";
import { loadChurchProfile } from "@core/services/church-profile/church-profile.service";
import { SiteHeader } from "@features/site/components/site-header/site-header";

import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const cinzel = Cinzel({ subsets: ["latin"], variable: "--font-cinzel", display: "swap" });

export const metadata: Metadata = {
  title: SITE_COPY.title,
  description: SITE_COPY.description,
  openGraph: {
    title: SITE_COPY.title,
    description: SITE_COPY.description,
    siteName: SITE_COPY.title,
    type: "website",
  },
};

type RootLayoutProps = {
  children: ReactNode;
};

export default async function RootLayout({ children }: RootLayoutProps) {
  // Read per request, so a new name or logo shows as soon as the super admin saves it.
  await connection();
  const profile = await loadChurchProfile();
  return (
    <html lang="en" className={`${inter.variable} ${cinzel.variable}`}>
      <body>
        <SiteHeader profile={profile} />
        {children}
      </body>
    </html>
  );
}
