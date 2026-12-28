export const HOME_COPY = {
  welcomeSubtitle: "A family of believers gathering to worship, pray and grow together.",
  quote: {
    heading: "Quote of the week",
  },
  announcements: {
    heading: "Announcements",
    empty: "No announcements right now. Check back soon for upcoming news and events.",
    imageAlt: (title: string) => `Image for ${title}`,
    publishedLabel: "Published",
  },
  visit: {
    heading: "Service times and location",
    serviceTimesHeading: "Service times",
    serviceTimesEmpty: "Service times will be posted here soon.",
    locationHeading: "Location",
    locationFallback: "Contact the church office for directions and meeting details.",
    timeZoneNote: (timeZone: string) => `All times are shown in ${timeZone} time.`,
  },
  errors: {
    title: "Could not load church updates",
    message: "Some information is temporarily unavailable. Please try again in a moment.",
    partialMessage: "Part of the page could not be loaded right now. Please refresh to try again.",
    retry: "Try again",
  },
} as const;
