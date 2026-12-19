import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { HEADCOUNT_GROUPS } from "@core/data/attendance.data";

import { HeadcountStepperRow } from "./headcount-stepper-row";

const MEN_GROUP = HEADCOUNT_GROUPS[0];

if (!MEN_GROUP) {
  throw new Error("Expected men headcount group");
}

describe("HeadcountStepperRow", () => {
  it("should render label, numeric input, and accessible stepper buttons", () => {
    render(
      <ul>
        <HeadcountStepperRow
          group={MEN_GROUP}
          value="12"
          disabled={false}
          onChange={vi.fn()}
          onStep={vi.fn()}
        />
      </ul>,
    );

    expect(screen.getByLabelText("Men")).toHaveValue(12);
    expect(screen.getByRole("button", { name: "Decrease men" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Increase men" })).toBeEnabled();
  });

  it("should call onStep with -1 and +1 when stepper buttons are clicked", async () => {
    const user = userEvent.setup();
    const onStep = vi.fn();

    render(
      <ul>
        <HeadcountStepperRow
          group={MEN_GROUP}
          value="5"
          disabled={false}
          onChange={vi.fn()}
          onStep={onStep}
        />
      </ul>,
    );

    await user.click(screen.getByRole("button", { name: "Decrease men" }));
    await user.click(screen.getByRole("button", { name: "Increase men" }));

    expect(onStep).toHaveBeenNthCalledWith(1, -1);
    expect(onStep).toHaveBeenNthCalledWith(2, 1);
  });

  it("should disable controls when locked and show inline errors with aria-invalid", () => {
    render(
      <ul>
        <HeadcountStepperRow
          group={MEN_GROUP}
          value="-1"
          error="Enter a whole number from 0 to 100,000."
          disabled
          onChange={vi.fn()}
          onStep={vi.fn()}
        />
      </ul>,
    );

    expect(screen.getByLabelText("Men")).toBeDisabled();
    expect(screen.getByLabelText("Men")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: "Decrease men" })).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a whole number from 0 to 100,000.");
  });
});
