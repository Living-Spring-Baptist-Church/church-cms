import { Card, CardContent, CardHeader, CardTitle, EmptyState, MarkdownContent } from "@lbc/ui";
import Image from "next/image";

import { HOME_COPY } from "@core/copy/home.copy";
import type { PublicAnnouncement } from "@core/types/home.types";
import { formatAnnouncementDate } from "@helpers/site.utils";

const ANNOUNCEMENT_IMAGE_WIDTH = 800;
const ANNOUNCEMENT_IMAGE_HEIGHT = 450;

type AnnouncementsSectionProps = {
  announcements: readonly PublicAnnouncement[];
  timeZone: string;
};

/** Lists active published announcements newest first, with optional images and safe Markdown. */
export function AnnouncementsSection({ announcements, timeZone }: AnnouncementsSectionProps) {
  return (
    <section aria-labelledby="announcements-heading" className="mx-auto w-full max-w-5xl px-4">
      <div className="mb-6 flex flex-col gap-2">
        <div aria-hidden="true" className="h-1 w-10 bg-crimson" />
        <h2 id="announcements-heading" className="font-display text-2xl text-primary md:text-3xl">
          {HOME_COPY.announcements.heading}
        </h2>
      </div>
      {announcements.length === 0 ? (
        <EmptyState message={HOME_COPY.announcements.empty} />
      ) : (
        <ul className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {announcements.map((announcement) => {
            const formattedDate = formatAnnouncementDate(announcement.publishAt, timeZone);
            return (
              <li key={announcement.id} className="flex">
                <article className="flex w-full">
                  <Card className="flex w-full flex-col overflow-hidden">
                    {announcement.imageUrl === null ? null : (
                      <div className="relative aspect-video w-full overflow-hidden bg-muted">
                        <Image
                          src={announcement.imageUrl}
                          alt={HOME_COPY.announcements.imageAlt(announcement.title)}
                          width={ANNOUNCEMENT_IMAGE_WIDTH}
                          height={ANNOUNCEMENT_IMAGE_HEIGHT}
                          sizes="(min-width: 768px) 50vw, 100vw"
                          unoptimized
                          className="size-full object-cover"
                        />
                      </div>
                    )}
                    <CardHeader className="gap-1">
                      {formattedDate === "" || announcement.publishAt === null ? null : (
                        <time
                          dateTime={announcement.publishAt}
                          className="text-xs font-medium tracking-wide text-muted-foreground uppercase"
                        >
                          {HOME_COPY.announcements.publishedLabel} {formattedDate}
                        </time>
                      )}
                      <CardTitle as="h3">{announcement.title}</CardTitle>
                    </CardHeader>
                    {announcement.body === null || announcement.body.trim() === "" ? null : (
                      <CardContent>
                        <MarkdownContent source={announcement.body} headingLevelOffset={2} />
                      </CardContent>
                    )}
                  </Card>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
