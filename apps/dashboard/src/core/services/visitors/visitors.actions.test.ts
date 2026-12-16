import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createAppError } from "@core/errors/app-error";

import { convertVisitorAction, createVisitorAction, saveFollowUpAction } from "./visitors.actions";

const mocks = vi.hoisted(() => ({
  requireStaff: vi.fn(),
  revalidatePath: vi.fn(),
  warn: vi.fn(),
  createVisitor: vi.fn(),
  convertVisitor: vi.fn(),
  saveFollowUp: vi.fn(),
}));

vi.mock("@core/services/visitors/visitor-write.service", () => ({
  createVisitor: mocks.createVisitor,
  convertVisitor: mocks.convertVisitor,
  saveFollowUp: mocks.saveFollowUp,
}));
vi.mock("@core/auth/session", () => ({ requireStaff: mocks.requireStaff }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@core/auth/request-context", () => ({ readRequestId: () => Promise.resolve("req-1") }));
vi.mock("@config/logger", () => ({ logger: { warn: mocks.warn } }));

const CLIENT = { name: "client" };
const MEMBER_ID = "40000000-0000-4000-8000-000000000950";
const VISITOR = {
  firstName: "Yaw",
  lastName: "Ofori",
  phone: "",
  firstVisitOn: "",
  howHeard: "",
  consentGiven: true,
};
const FOLLOW_UP = {
  followupId: null,
  memberId: MEMBER_ID,
  status: "pending" as const,
  assignedTo: "",
  dueOn: "",
  notes: "",
};
const FORBIDDEN_MESSAGE = "You do not have permission to do that.";

function signInAs(roles: readonly string[]) {
  mocks.requireStaff.mockResolvedValue({ profile: { roles }, client: CLIENT });
}

beforeEach(() => {
  signInAs(["secretary"]);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("createVisitorAction", () => {
  it("should register the visitor, refresh every page and return the new id", async () => {
    mocks.createVisitor.mockResolvedValue({ ok: true, data: MEMBER_ID });

    await expect(createVisitorAction(VISITOR)).resolves.toEqual({ ok: true, data: MEMBER_ID });
    expect(mocks.createVisitor).toHaveBeenCalledWith(
      CLIENT,
      expect.objectContaining({ firstName: "Yaw", phone: null, howHeard: null }),
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("should refuse the pastor, who may not register visitors", async () => {
    signInAs(["pastor"]);

    await expect(createVisitorAction(VISITOR)).resolves.toMatchObject({
      ok: false,
      error: { message: FORBIDDEN_MESSAGE },
    });
    expect(mocks.createVisitor).not.toHaveBeenCalled();
  });

  it("should refuse input without consent before reaching the API", async () => {
    await expect(createVisitorAction({ ...VISITOR, consentGiven: false })).resolves.toMatchObject({
      ok: false,
      error: { code: "validation" },
    });
    expect(mocks.requireStaff).not.toHaveBeenCalled();
  });
});

describe("convertVisitorAction", () => {
  it("should let the pastor convert with the join date", async () => {
    signInAs(["pastor"]);
    mocks.convertVisitor.mockResolvedValue({ ok: true, data: MEMBER_ID });

    await expect(
      convertVisitorAction({ memberId: MEMBER_ID, joinedOn: "2026-12-01" }),
    ).resolves.toEqual({ ok: true, data: undefined });
    expect(mocks.convertVisitor).toHaveBeenCalledWith(CLIENT, MEMBER_ID, "2026-12-01");
  });

  it("should refuse an usher and pass a database refusal through as a plain message", async () => {
    signInAs(["usher"]);
    await expect(
      convertVisitorAction({ memberId: MEMBER_ID, joinedOn: "" }),
    ).resolves.toMatchObject({ ok: false });
    expect(mocks.convertVisitor).not.toHaveBeenCalled();

    signInAs(["secretary"]);
    mocks.convertVisitor.mockResolvedValue({
      ok: false,
      error: createAppError("validation", "joined_on before first visit"),
    });
    const result = await convertVisitorAction({ memberId: MEMBER_ID, joinedOn: "" });
    expect(result).toMatchObject({ ok: false, error: { code: "validation" } });
    expect(JSON.stringify(result)).not.toContain("joined_on");
  });
});

describe("saveFollowUpAction", () => {
  it("should save the follow-up for a super admin", async () => {
    signInAs(["super_admin"]);
    mocks.saveFollowUp.mockResolvedValue({ ok: true, data: "f1" });

    await expect(saveFollowUpAction(FOLLOW_UP)).resolves.toEqual({ ok: true, data: undefined });
    expect(mocks.saveFollowUp).toHaveBeenCalledWith(
      CLIENT,
      expect.objectContaining({ assignedTo: null, dueOn: null, notes: null }),
    );
  });

  it("should refuse a department head", async () => {
    signInAs(["department_head"]);

    await expect(saveFollowUpAction(FOLLOW_UP)).resolves.toMatchObject({ ok: false });
    expect(mocks.saveFollowUp).not.toHaveBeenCalled();
  });
});
