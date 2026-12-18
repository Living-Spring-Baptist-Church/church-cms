import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FAKE_MEMBER_ID } from "@test/member-profile-fakes";

import {
  addMemberPastoralNoteSchema,
  memberMedicalNotesFormSchema,
  memberPhotoFileSchema,
  memberProfileDetailsFormSchema,
  pastoralNoteFormSchema,
  saveMemberProfileDetailsSchema,
} from "./member-profile.schema";

const TODAY = new Date("2026-12-16T10:00:00Z");
const LONG_TEXT = "a".repeat(201);

const BLANK_DETAILS = {
  preferredName: "",
  secondPhone: "",
  preferredContactMethod: "",
  occupation: "",
  employer: "",
  nationality: "",
  primaryLanguage: "",
  emergencyContactName: "",
  emergencyContactRelationship: "",
  emergencyContactPhone: "",
  marriedOn: "",
  savedOn: "",
  baptisedOn: "",
  baptismPlace: "",
  howJoined: "",
  leadershipTitles: "",
};

function firstMessage(result: { success: boolean; error?: { issues: { message: string }[] } }) {
  return result.error?.issues[0]?.message;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(TODAY);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("memberProfileDetailsFormSchema", () => {
  it("should turn blanks into nulls and an empty title list into none", () => {
    expect(memberProfileDetailsFormSchema.parse(BLANK_DETAILS)).toEqual({
      ...Object.fromEntries(Object.keys(BLANK_DETAILS).map((key) => [key, null])),
      leadershipTitles: [],
    });
  });

  it("should normalise Ghana phones and split titles by line", () => {
    const parsed = memberProfileDetailsFormSchema.parse({
      ...BLANK_DETAILS,
      secondPhone: "024 000 0902",
      emergencyContactPhone: "+233 20 000 0903",
      preferredContactMethod: "whatsapp",
      howJoined: "profession_of_faith",
      leadershipTitles: " Deacon \n\nChoir leader\n",
    });

    expect(parsed.secondPhone).toBe("+233240000902");
    expect(parsed.emergencyContactPhone).toBe("+233200000903");
    expect(parsed.leadershipTitles).toEqual(["Deacon", "Choir leader"]);
  });

  it("should parse its own output again, as the server action does", () => {
    const parsed = memberProfileDetailsFormSchema.parse({
      ...BLANK_DETAILS,
      leadershipTitles: "Deacon",
    });

    expect(
      saveMemberProfileDetailsSchema.parse({ memberId: FAKE_MEMBER_ID, details: parsed }).details,
    ).toEqual(parsed);
  });

  it.each([
    ["secondPhone", "12345", "Enter a Ghana number, for example 024 123 4567."],
    ["occupation", LONG_TEXT, "Keep this to 200 characters or fewer."],
    ["savedOn", "2026-12-17", "The date cannot be in the future."],
    ["preferredContactMethod", "pigeon", "Choose a contact method from the list."],
    ["howJoined", "magic", "Choose how they joined from the list."],
    [
      "leadershipTitles",
      Array.from({ length: 11 }, (_, index) => `T${String(index)}`).join("\n"),
      "Enter at most 10 titles.",
    ],
    ["leadershipTitles", LONG_TEXT, "Keep this to 200 characters or fewer."],
  ])("should refuse an invalid %s", (field, typed, message) => {
    const result = memberProfileDetailsFormSchema.safeParse({ ...BLANK_DETAILS, [field]: typed });

    expect(result.success).toBe(false);
    expect(firstMessage(result)).toBe(message);
  });

  it("should accept today as a date", () => {
    expect(
      memberProfileDetailsFormSchema.safeParse({ ...BLANK_DETAILS, baptisedOn: "2026-12-16" })
        .success,
    ).toBe(true);
  });
});

describe("memberMedicalNotesFormSchema", () => {
  it("should accept notes up to 4000 characters and clear blanks", () => {
    expect(
      memberMedicalNotesFormSchema.parse({ allergies: "a".repeat(4000), medicalNotes: "  " }),
    ).toEqual({ allergies: "a".repeat(4000), medicalNotes: null });
  });

  it("should refuse a note over 4000 characters", () => {
    const result = memberMedicalNotesFormSchema.safeParse({
      allergies: null,
      medicalNotes: "a".repeat(4001),
    });

    expect(firstMessage(result)).toBe("Keep this to 4000 characters or fewer.");
  });
});

describe("pastoralNoteFormSchema", () => {
  it("should trim the note", () => {
    expect(pastoralNoteFormSchema.parse({ body: "  Visited at home.  " })).toEqual({
      body: "Visited at home.",
    });
  });

  it("should refuse an empty note", () => {
    expect(firstMessage(pastoralNoteFormSchema.safeParse({ body: "   " }))).toBe(
      "Write the note first.",
    );
  });

  it("should require a member id", () => {
    expect(
      addMemberPastoralNoteSchema.safeParse({ memberId: "nope", note: { body: "Hi" } }).success,
    ).toBe(false);
  });
});

describe("memberPhotoFileSchema", () => {
  it("should accept a small PNG", () => {
    const photo = new File(["png"], "me.png", { type: "image/png" });

    expect(memberPhotoFileSchema.safeParse(photo).success).toBe(true);
  });

  it.each([
    [null, "Choose a photo."],
    [new File([], "empty.png", { type: "image/png" }), "Choose a photo."],
    [new File(["gif"], "me.gif", { type: "image/gif" }), "Choose a PNG, JPEG or WebP image."],
    [
      new File([new Uint8Array(2 * 1_048_576 + 1)], "big.jpg", { type: "image/jpeg" }),
      "Choose an image of at most 2 MB.",
    ],
  ])("should refuse %s", (photo, message) => {
    expect(firstMessage(memberPhotoFileSchema.safeParse(photo))).toBe(message);
  });
});
