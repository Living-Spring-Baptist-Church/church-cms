import { describe, expect, it } from "vitest";

import {
  buildLogoObjectPath,
  timeZoneOf,
  toChurchSettings,
  toTimeZoneOptions,
} from "./settings.utils";

const NODE = {
  churchName: "Living Spring Baptist Church (Demo)",
  currency: "GHS",
  timeZone: "Africa/Accra",
  financeMode: "summary" as const,
  logoPath: null,
  location: "Accra",
  updatedAt: "2026-12-16T10:00:00Z",
};

describe("toChurchSettings", () => {
  it("should keep a supported currency", () => {
    expect(toChurchSettings({ ...NODE, currency: "USD" }).currency).toBe("USD");
  });

  it("should fall back to the first currency for an unknown code", () => {
    expect(toChurchSettings({ ...NODE, currency: "XYZ" }).currency).toBe("GHS");
  });
});

describe("toTimeZoneOptions", () => {
  it("should list Accra first", () => {
    expect(toTimeZoneOptions("Africa/Accra")[0]?.value).toBe("Africa/Accra");
  });

  it("should add a saved zone that is not in the common list", () => {
    const options = toTimeZoneOptions("Asia/Tokyo");

    expect(options[0]).toEqual({ value: "Asia/Tokyo", label: "Asia/Tokyo" });
    expect(options.filter((option) => option.value === "Africa/Accra")).toHaveLength(1);
  });
});

describe("timeZoneOf", () => {
  it("should use the configured zone", () => {
    expect(timeZoneOf(toChurchSettings({ ...NODE, timeZone: "Europe/London" }))).toBe(
      "Europe/London",
    );
  });

  it("should fall back to Africa/Accra when there is no profile", () => {
    expect(timeZoneOf(null)).toBe("Africa/Accra");
  });
});

describe("buildLogoObjectPath", () => {
  it("should name the object by its unique id and image type", () => {
    expect(buildLogoObjectPath("image/jpeg", "abc")).toBe("logo-abc.jpg");
    expect(buildLogoObjectPath("image/webp", "abc")).toBe("logo-abc.webp");
  });

  it("should fall back to png for an unexpected type", () => {
    expect(buildLogoObjectPath("image/gif", "abc")).toBe("logo-abc.png");
  });
});
