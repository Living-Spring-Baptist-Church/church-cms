import { describe, expect, it } from "vitest";

import { churchLogoFileSchema, churchSettingsSchema } from "./settings.schema";

const VALID = {
  churchName: "  Living Spring Baptist Church  ",
  currency: "GHS",
  timeZone: "Africa/Accra",
  financeMode: "summary",
  logoPath: "",
  location: "  Independence Avenue, Accra  ",
};

function firstMessage(input: unknown): string | undefined {
  const parsed = churchSettingsSchema.safeParse(input);
  return parsed.success ? undefined : parsed.error.issues[0]?.message;
}

describe("churchSettingsSchema", () => {
  it("should trim the name and location and turn empty optional fields into null", () => {
    expect(churchSettingsSchema.parse(VALID)).toMatchObject({
      churchName: "Living Spring Baptist Church",
      logoPath: null,
      location: "Independence Avenue, Accra",
    });
    expect(churchSettingsSchema.parse({ ...VALID, location: "   " })).toMatchObject({
      location: null,
    });
  });

  it("should reject a location longer than 200 characters", () => {
    expect(firstMessage({ ...VALID, location: "l".repeat(201) })).toBe(
      "Use 200 characters or fewer.",
    );
  });

  it("should require a name of at most 200 characters", () => {
    expect(firstMessage({ ...VALID, churchName: "   " })).toBe("Enter the church name.");
    expect(firstMessage({ ...VALID, churchName: "a".repeat(201) })).toBe(
      "Use 200 characters or fewer.",
    );
  });

  it("should reject an unsupported currency, unknown zone and finance mode", () => {
    expect(firstMessage({ ...VALID, currency: "JPY" })).toBe("Choose a currency.");
    expect(firstMessage({ ...VALID, timeZone: "Mars/Olympus" })).toBe("Choose a time zone.");
    expect(firstMessage({ ...VALID, financeMode: "" })).toBe("Choose how offerings are recorded.");
  });
});

describe("churchLogoFileSchema", () => {
  it("should accept a small png", () => {
    const logo = new File(["png"], "logo.png", { type: "image/png" });

    expect(churchLogoFileSchema.safeParse(logo).success).toBe(true);
  });

  it("should reject an svg and a file over 1 MiB", () => {
    const svg = new File(["<svg/>"], "logo.svg", { type: "image/svg+xml" });
    const large = new File([new Uint8Array(1_048_577)], "big.png", { type: "image/png" });

    expect(churchLogoFileSchema.safeParse(svg).error?.issues[0]?.message).toBe(
      "Choose a PNG, JPEG or WebP image.",
    );
    expect(churchLogoFileSchema.safeParse(large).error?.issues[0]?.message).toBe(
      "Choose an image of 1 MB or less.",
    );
  });
});
