import {
  ConvertVisitorToMemberDocument,
  CreateVisitorDocument,
  CreateVisitorFollowupDocument,
  UpdateVisitorFollowupDocument,
} from "@lbc/db/dashboard";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createAppError } from "@core/errors/app-error";

import { convertVisitor, createVisitor, saveFollowUp } from "./visitor-write.service";

const mocks = vi.hoisted(() => ({ runMutation: vi.fn() }));

vi.mock("@config/graphql-client", () => ({ runMutation: mocks.runMutation }));

const CLIENT = {} as never;
const MEMBER_ID = "40000000-0000-4000-8000-000000000950";
const FOLLOW_UP_ID = "50000000-0000-4000-8000-000000000950";
const FAILURE = { ok: false, error: createAppError("forbidden", "AUTH_FORBIDDEN") };
const VISITOR = {
  firstName: "Yaw",
  lastName: "Ofori",
  phone: null,
  firstVisitOn: null,
  howHeard: "A friend",
  consentGiven: true,
};
const FOLLOW_UP = {
  followupId: null,
  memberId: MEMBER_ID,
  status: "done" as const,
  assignedTo: null,
  dueOn: "2026-12-20",
  notes: null,
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("createVisitor", () => {
  it("should send the visitor and return the new id", async () => {
    mocks.runMutation.mockResolvedValue({ ok: true, data: { createVisitor: { id: MEMBER_ID } } });

    await expect(createVisitor(CLIENT, VISITOR)).resolves.toEqual({ ok: true, data: MEMBER_ID });
    expect(mocks.runMutation).toHaveBeenCalledWith({
      client: CLIENT,
      document: CreateVisitorDocument,
      variables: VISITOR,
    });
  });

  it("should treat a null row as a server error", async () => {
    mocks.runMutation.mockResolvedValue({ ok: true, data: { createVisitor: null } });

    await expect(createVisitor(CLIENT, VISITOR)).resolves.toMatchObject({
      ok: false,
      error: { code: "server" },
    });
  });
});

describe("convertVisitor", () => {
  it("should send the join date and pass a failure through", async () => {
    mocks.runMutation.mockResolvedValueOnce({
      ok: true,
      data: { convertVisitorToMember: { id: MEMBER_ID } },
    });
    mocks.runMutation.mockResolvedValueOnce(FAILURE);

    await expect(convertVisitor(CLIENT, MEMBER_ID, "2026-12-16")).resolves.toEqual({
      ok: true,
      data: MEMBER_ID,
    });
    expect(mocks.runMutation).toHaveBeenCalledWith(
      expect.objectContaining({
        document: ConvertVisitorToMemberDocument,
        variables: { memberId: MEMBER_ID, joinedOn: "2026-12-16" },
      }),
    );
    await expect(convertVisitor(CLIENT, MEMBER_ID, null)).resolves.toBe(FAILURE);
  });
});

describe("saveFollowUp", () => {
  it("should create a new follow-up without a status, since it starts pending", async () => {
    mocks.runMutation.mockResolvedValue({
      ok: true,
      data: { createVisitorFollowup: { id: FOLLOW_UP_ID } },
    });

    await expect(saveFollowUp(CLIENT, FOLLOW_UP)).resolves.toEqual({
      ok: true,
      data: FOLLOW_UP_ID,
    });
    expect(mocks.runMutation).toHaveBeenCalledWith(
      expect.objectContaining({
        document: CreateVisitorFollowupDocument,
        variables: { memberId: MEMBER_ID, assignedTo: null, dueOn: "2026-12-20", notes: null },
      }),
    );
  });

  it("should send every field when saving an existing follow-up", async () => {
    mocks.runMutation.mockResolvedValue({
      ok: true,
      data: { updateVisitorFollowup: { id: FOLLOW_UP_ID } },
    });

    await saveFollowUp(CLIENT, { ...FOLLOW_UP, followupId: FOLLOW_UP_ID });

    expect(mocks.runMutation).toHaveBeenCalledWith(
      expect.objectContaining({
        document: UpdateVisitorFollowupDocument,
        variables: {
          followupId: FOLLOW_UP_ID,
          status: "done",
          assignedTo: null,
          dueOn: "2026-12-20",
          notes: null,
        },
      }),
    );
  });

  it("should pass a failed update through", async () => {
    mocks.runMutation.mockResolvedValue(FAILURE);

    await expect(saveFollowUp(CLIENT, { ...FOLLOW_UP, followupId: FOLLOW_UP_ID })).resolves.toBe(
      FAILURE,
    );
  });
});
