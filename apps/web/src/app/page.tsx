import { Alert, ErrorState } from "@lbc/ui";
import type { Metadata } from "next";

import { HOME_COPY } from "@core/copy/home.copy";
import { SITE_COPY } from "@core/copy/site.copy";
import { ROUTES } from "@core/data/routes.data";
import { loadChurchProfile } from "@core/services/church-profile/church-profile.service";
import { loadHomePageData } from "@core/services/home/home.service";
import { AnnouncementsSection, HeroBanner, VisitInfoSection } from "@features/home/components";
import { buildHomeMetaDescription } from "@helpers/site.utils";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const [profile, homeData] = await Promise.all([loadChurchProfile(), loadHomePageData()]);
  const description = buildHomeMetaDescription(homeData.quote, SITE_COPY.description);
  return {
    title: profile.churchName,
    description,
    openGraph: {
      title: profile.churchName,
      description,
      siteName: profile.churchName,
      type: "website",
      url: ROUTES.home,
    },
    twitter: { card: "summary_large_image", title: profile.churchName, description },
  };
}

export default async function HomePage() {
  const [profile, homeData] = await Promise.all([loadChurchProfile(), loadHomePageData()]);
  const hasAnyContent =
    homeData.quote !== null ||
    homeData.announcements.length > 0 ||
    homeData.serviceTimes.length > 0;
  if (homeData.hasError && !hasAnyContent) {
    return (
      <main id="main-content" className="mx-auto w-full max-w-5xl px-4 py-12">
        <ErrorState
          title={HOME_COPY.errors.title}
          message={HOME_COPY.errors.message}
          retryLabel={HOME_COPY.errors.retry}
          retryHref={ROUTES.home}
        />
      </main>
    );
  }
  return (
    <main id="main-content" className="flex flex-col gap-12 pb-16">
      <HeroBanner churchName={profile.churchName} quote={homeData.quote} />
      {homeData.hasError ? (
        <div className="mx-auto w-full max-w-5xl px-4">
          <Alert variant="warning">{HOME_COPY.errors.partialMessage}</Alert>
        </div>
      ) : null}
      <AnnouncementsSection announcements={homeData.announcements} timeZone={profile.timeZone} />
      <VisitInfoSection
        serviceTimes={homeData.serviceTimes}
        location={profile.location}
        timeZone={profile.timeZone}
      />
    </main>
  );
}
