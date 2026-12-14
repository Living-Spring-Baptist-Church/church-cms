import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GoBackButton } from "./go-back-button";

const router = vi.hoisted(() => ({ back: vi.fn(), push: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => router }));

function setHistoryLength(length: number) {
  vi.spyOn(window.history, "length", "get").mockReturnValue(length);
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("GoBackButton", () => {
  it("should return to the previous page when there is one", async () => {
    setHistoryLength(3);
    render(<GoBackButton />);

    await userEvent.click(screen.getByRole("button", { name: "Go back" }));

    expect(router.back).toHaveBeenCalledTimes(1);
    expect(router.push).not.toHaveBeenCalled();
  });

  it("should go to the Dashboard when the tab has no previous page", async () => {
    setHistoryLength(1);
    render(<GoBackButton />);

    await userEvent.click(screen.getByRole("button", { name: "Go back" }));

    expect(router.push).toHaveBeenCalledWith("/");
    expect(router.back).not.toHaveBeenCalled();
  });

  it("should go back one page only when clicked twice", async () => {
    setHistoryLength(3);
    render(<GoBackButton />);

    await userEvent.dblClick(screen.getByRole("button", { name: "Go back" }));

    expect(router.back).toHaveBeenCalledTimes(1);
  });
});
