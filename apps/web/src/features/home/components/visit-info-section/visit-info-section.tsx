import { Card, CardContent, CardHeader, CardTitle, Icon } from "@lbc/ui";

import { HOME_COPY } from "@core/copy/home.copy";
import type { PublicServiceTime } from "@core/types/home.types";
import { formatServiceSchedule } from "@helpers/site.utils";

type VisitInfoSectionProps = {
  serviceTimes: readonly PublicServiceTime[];
  location: string | null;
  timeZone: string;
};

/** Shows weekly service times and the church location from church settings. */
export function VisitInfoSection({ serviceTimes, location, timeZone }: VisitInfoSectionProps) {
  return (
    <section aria-labelledby="visit-heading" className="mx-auto w-full max-w-5xl px-4">
      <div className="mb-6 flex flex-col gap-2">
        <div aria-hidden="true" className="h-1 w-10 bg-crimson" />
        <h2 id="visit-heading" className="font-display text-2xl text-primary md:text-3xl">
          {HOME_COPY.visit.heading}
        </h2>
      </div>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle as="h3" className="flex items-center gap-2">
              <Icon name="clock" className="size-5 text-brand-text" />
              {HOME_COPY.visit.serviceTimesHeading}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {serviceTimes.length === 0 ? (
              <p className="text-muted-foreground">{HOME_COPY.visit.serviceTimesEmpty}</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {serviceTimes.map((service) => (
                  <li
                    key={service.id}
                    className="flex flex-col gap-0.5 border-b border-border pb-3 last:border-b-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <span className="font-medium text-foreground">{service.name}</span>
                    <span className="text-sm text-muted-foreground">
                      {formatServiceSchedule(service.dayOfWeek, service.startsAtTime)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-muted-foreground">
              {HOME_COPY.visit.timeZoneNote(timeZone)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle as="h3" className="flex items-center gap-2">
              <Icon name="map-pin" className="size-5 text-brand-text" />
              {HOME_COPY.visit.locationHeading}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="leading-relaxed text-foreground">
              {location ?? HOME_COPY.visit.locationFallback}
            </p>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
