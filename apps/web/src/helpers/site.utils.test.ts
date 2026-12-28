import { describe, expect, it } from "vitest";

import {
  buildContentMediaUrl,
  buildHomeMetaDescription,
  formatAnnouncementDate,
  formatServiceSchedule,
  resolveSiteBaseUrl,
} from "./site.utils";

describe("resolveSiteBaseUrl", () => {
  it("should prefer PUBLIC_SITE_URL and strip any path", () => {
    expect(
      resolveSiteBaseUrl({
        PUBLIC_SITE_URL: "https://living-spring.example/news",
        VERCEL_URL: "preview.vercel.app",
      }).toString(),
    ).toBe("https://living-spring.example/");
  });

  it("should fall back to Vercel hostnames with https and then localhost", () => {
    expect(
      resolveSiteBaseUrl({ VERCEL_PROJECT_PRODUCTION_URL: "lbc-web.vercel.app" }).toString(),
    ).toBe("https://lbc-web.vercel.app/");
    expect(resolveSiteBaseUrl({ VERCEL_URL: "preview.vercel.app" }).toString()).toBe(
      "https://preview.vercel.app/",
    );
    expect(resolveSiteBaseUrl({ PUBLIC_SITE_URL: "ftp://invalid.example" }).toString()).toBe(
      "http://localhost:3001/",
    );
    expect(resolveSiteBaseUrl({ PUBLIC_SITE_URL: "not a url" }).toString()).toBe(
      "http://localhost:3001/",
    );
    expect(resolveSiteBaseUrl({}).toString()).toBe("http://localhost:3001/");
  });
});

describe("buildContentMediaUrl", () => {
  it("should build a public URL and return null when empty", () => {
    expect(buildContentMediaUrl("http://127.0.0.1:54321", "content/pic.webp")).toBe(
      "http://127.0.0.1:54321/storage/v1/object/public/content-media/content/pic.webp",
    );
    expect(buildContentMediaUrl("http://127.0.0.1:54321", null)).toBeNull();
    expect(buildContentMediaUrl("http://127.0.0.1:54321", "   ")).toBeNull();
  });
});

describe("formatAnnouncementDate", () => {
  it("should format dates in the church time zone and tolerate invalid inputs", () => {
    expect(formatAnnouncementDate("2026-10-12T23:30:00Z", "Africa/Accra")).toBe("12 October 2026");
    expect(formatAnnouncementDate("2026-10-12T23:30:00Z", "Asia/Tokyo")).toBe("13 October 2026");
    expect(formatAnnouncementDate("2026-10-12T00:00:00Z", "Invalid/Zone")).toBe("12 October 2026");
    expect(formatAnnouncementDate(null, "Africa/Accra")).toBe("");
    expect(formatAnnouncementDate("not-a-date", "Africa/Accra")).toBe("");
  });
});

describe("formatServiceSchedule", () => {
  it("should format weekdays and 12-hour times without timezone drift", () => {
    expect(formatServiceSchedule(7, "08:00:00")).toBe("Sunday at 8:00 AM");
    expect(formatServiceSchedule(7, "10:30")).toBe("Sunday at 10:30 AM");
    expect(formatServiceSchedule(3, "18:00:00")).toBe("Wednesday at 6:00 PM");
    expect(formatServiceSchedule(1, "00:15:00")).toBe("Monday at 12:15 AM");
    expect(formatServiceSchedule(5, "12:00:00")).toBe("Friday at 12:00 PM");
    expect(formatServiceSchedule(9, "09:00:00")).toBe("9:00 AM");
    expect(formatServiceSchedule(7, "bad-time")).toBe("Sunday");
  });
});

describe("buildHomeMetaDescription", () => {
  it("should return the fallback when no quote exists", () => {
    expect(buildHomeMetaDescription(null, "Default description")).toBe("Default description");
  });

  it("should combine the quote body and source and truncate long quotes", () => {
    expect(
      buildHomeMetaDescription(
        { id: "1", source: "Psalm 23:1", body: "The Lord is my shepherd.", publishAt: null },
        "Fallback",
      ),
    ).toBe("The Lord is my shepherd. (Psalm 23:1)");

    const longQuote = {
      id: "2",
      source: "Psalm 119",
      body: "Word ".repeat(40),
      publishAt: null,
    };
    const description = buildHomeMetaDescription(longQuote, "Fallback");
    expect(description.length).toBeLessThanOrEqual(160);
    expect(description.endsWith("...")).toBe(true);
  });
});
