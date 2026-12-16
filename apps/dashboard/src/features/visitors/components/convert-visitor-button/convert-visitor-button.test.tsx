import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ConvertVisitorAction } from "@core/types/visitors.types";
import { renderWithToaster } from "@test/render-with-toaster";

import { ConvertVisitorButton } from "./convert-visitor-button";

const MEMBER_ID = "40000000-0000-4000-8000-000000000950";

function renderButton(convertVisitor: ConvertVisitorAction) {
  renderWithToaster(
    <ConvertVisitorButton
      memberId={MEMBER_ID}
      fullName="Yaw Ofori"
      convertVisitor={convertVisitor}
    />,
  );
  return userEvent.setup();
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-16T10:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("ConvertVisitorButton", () => {
  it("should confirm with today as the join date, convert and announce it", async () => {
    const convertVisitor = vi
      .fn<ConvertVisitorAction>()
      .mockResolvedValue({ ok: true, data: undefined });
    const user = renderButton(convertVisitor);

    await user.click(screen.getByRole("button", { name: "Convert to member" }));
    expect(screen.getByRole("dialog", { name: "Make Yaw Ofori a member?" })).toBeInTheDocument();
    expect(screen.getByLabelText("Join date")).toHaveValue("2026-12-16");
    await user.click(screen.getByRole("button", { name: "Convert" }));

    await waitFor(() => {
      expect(convertVisitor).toHaveBeenCalledWith({ memberId: MEMBER_ID, joinedOn: "2026-12-16" });
    });
    expect(await screen.findByText("Yaw Ofori is now a member")).toBeInTheDocument();
  });

  it("should refuse a join date in the future without calling the server", async () => {
    const convertVisitor = vi.fn<ConvertVisitorAction>();
    const user = renderButton(convertVisitor);

    await user.click(screen.getByRole("button", { name: "Convert to member" }));
    await user.clear(screen.getByLabelText("Join date"));
    await user.type(screen.getByLabelText("Join date"), "2027-01-05");
    await user.click(screen.getByRole("button", { name: "Convert" }));

    expect(await screen.findByText("The date cannot be in the future.")).toBeInTheDocument();
    expect(convertVisitor).not.toHaveBeenCalled();
  });

  it("should keep the dialog open with a plain message when the server refuses", async () => {
    const convertVisitor = vi.fn<ConvertVisitorAction>().mockResolvedValue({
      ok: false,
      error: {
        code: "validation",
        message: "Some of the details are not valid. Check them and try again.",
      },
    });
    const user = renderButton(convertVisitor);

    await user.click(screen.getByRole("button", { name: "Convert to member" }));
    await user.click(screen.getByRole("button", { name: "Convert" }));

    expect(
      await screen.findByText("Some of the details are not valid. Check them and try again."),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
