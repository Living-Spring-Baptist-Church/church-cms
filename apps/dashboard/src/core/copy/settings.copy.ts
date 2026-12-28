export const SETTINGS_COPY = {
  navigationLabel: "Settings sections",
  sections: {
    staff: "Staff",
    church: "Church profile",
  },
  church: {
    pageTitle: "Church profile",
    heading: "Church profile",
    description:
      "The church name, location, logo, currency, time zone and how offerings are recorded. Changes apply across the dashboard and the public website.",
    error: {
      title: "The church profile could not load",
      retry: "Try again",
    },
    empty:
      "The church profile has not been set up yet. Ask your developer to run the database setup.",
    nameLabel: "Church name",
    locationLabel: "Location",
    locationHint: "Optional address or area shown on the public home page.",
    currencyLabel: "Currency",
    timeZoneLabel: "Time zone",
    timeZoneHint: "Every date and time in the dashboard is shown in this time zone.",
    financeModeLabel: "How offerings are recorded",
    financeModes: {
      summary: "Summary totals per service",
      itemised: "Itemised, one entry per giver",
    },
    submit: "Save changes",
    submitting: "Saving",
    saved: "Church profile saved",
    validation: {
      nameRequired: "Enter the church name.",
      nameTooLong: "Use 200 characters or fewer.",
      locationTooLong: "Use 200 characters or fewer.",
      currencyRequired: "Choose a currency.",
      timeZoneInvalid: "Choose a time zone.",
      financeModeRequired: "Choose how offerings are recorded.",
      logoType: "Choose a PNG, JPEG or WebP image.",
      logoTooLarge: "Choose an image of 1 MB or less.",
    },
    logo: {
      legend: "Logo",
      hint: "PNG, JPEG or WebP, up to 1 MB. Without a logo the church mark is shown.",
      chooseLabel: "Choose a logo image",
      previewAlt: "Logo preview",
      none: "No logo set. The church mark is shown instead.",
      remove: "Remove logo",
    },
  },
} as const;
