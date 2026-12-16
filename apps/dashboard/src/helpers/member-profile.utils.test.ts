import { describe, expect, it } from "vitest";

import { MEMBER_GENDER_OPTIONS } from "@core/data/members.data";
import { buildMemberProfile, buildMemberProfileNode } from "@test/member-profile-fakes";

import { labelForStoredAnswer, toMemberDuplicate, toMemberProfile } from "./member-profile.utils";

describe("toMemberProfile", () => {
  it("should map the member with household, area, departments and attendance", () => {
    expect(toMemberProfile(buildMemberProfileNode())).toEqual(buildMemberProfile());
  });

  it("should flag an archived record and cope with missing nested data", () => {
    const profile = toMemberProfile(
      buildMemberProfileNode({
        archivedAt: "2026-12-10T10:00:00Z",
        archiveReason: "Moved away",
        memberDepartmentsCollection: null,
        attendanceCheckinsCollection: {
          edges: [
            { node: { id: "checkin-2", checkedInAt: "2026-12-06T08:00:00Z", service: null } },
          ],
        },
      }),
    );

    expect(profile.isArchived).toBe(true);
    expect(profile.archiveReason).toBe("Moved away");
    expect(profile.departments).toEqual([]);
    expect(profile.recentAttendance[0]?.serviceName).toBeNull();
  });

  it("should give no attendance when check-ins are hidden", () => {
    expect(
      toMemberProfile(buildMemberProfileNode({ attendanceCheckinsCollection: null }))
        .recentAttendance,
    ).toEqual([]);
  });
});

describe("toMemberDuplicate", () => {
  it("should map a likely duplicate with its full name and archive flag", () => {
    expect(
      toMemberDuplicate({
        id: "d1",
        firstName: "Kwesi",
        lastName: "Arthur",
        phone: null,
        dateOfBirth: null,
        status: "visitor",
        archivedAt: "2026-01-01T00:00:00Z",
      }),
    ).toEqual({
      id: "d1",
      fullName: "Kwesi Arthur",
      phone: null,
      dateOfBirth: null,
      isArchived: true,
    });
  });
});

describe("labelForStoredAnswer", () => {
  it("should label a usual answer, keep an unusual one and pass null through", () => {
    expect(labelForStoredAnswer(MEMBER_GENDER_OPTIONS, "female")).toBe("Female");
    expect(labelForStoredAnswer(MEMBER_GENDER_OPTIONS, "prefer not to say")).toBe(
      "prefer not to say",
    );
    expect(labelForStoredAnswer(MEMBER_GENDER_OPTIONS, null)).toBeNull();
  });
});
