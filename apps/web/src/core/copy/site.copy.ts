export const SITE_COPY = {
  title: "Living Spring Baptist Church",
  description:
    "Worship, sermons, weekly activities and announcements from Living Spring Baptist Church.",
  homeLinkLabel: (churchName: string) => `${churchName} home`,
  skipToContent: "Skip to main content",
  darkThemeToggle: "Use dark theme",
  footer: {
    navigationLabel: "Legal information",
    privacyLink: "Privacy Policy",
    termsLink: "Terms of Use",
    copyright: (churchName: string, year: number) => `${String(year)} ${churchName}.`,
  },
  errors: {
    notFoundTitle: "Page not found",
    notFoundMessage: "We could not find the page you were looking for. It may have moved.",
    goHome: "Back to home",
    unexpectedTitle: "Something went wrong",
    unexpectedMessage: "We could not load this page right now. Please try again in a moment.",
    retry: "Try again",
  },
} as const;
