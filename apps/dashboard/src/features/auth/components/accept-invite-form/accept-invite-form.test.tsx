import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { FAKE_NEW_PASSWORD, FAKE_OTHER_PASSWORD } from "@test/fake-passwords";

import { AcceptInviteForm } from "./accept-invite-form";

const INVALID_LINK_MESSAGE =
  "This invite link is invalid or has expired. Ask your administrator for a new invite.";

function renderForm() {
  const acceptInvite = vi.fn().mockResolvedValue({
    ok: false,
    error: { code: "invite_link_invalid", message: INVALID_LINK_MESSAGE },
  });
  render(<AcceptInviteForm tokenHash="hash-1" acceptInvite={acceptInvite} />);
  return { acceptInvite };
}

async function fillIn(password: string, confirmPassword: string) {
  await userEvent.type(screen.getByLabelText("New password"), password);
  await userEvent.type(screen.getByLabelText("Confirm password"), confirmPassword);
  await userEvent.click(screen.getByRole("button", { name: "Set password" }));
}

describe("AcceptInviteForm", () => {
  it("should describe the password rules on the password field", () => {
    renderForm();

    expect(screen.getByLabelText("New password")).toHaveAccessibleDescription(
      "At least 12 characters, with upper and lower case letters and a number.",
    );
    expect(screen.getByLabelText("New password")).toHaveAttribute("autocomplete", "new-password");
  });

  it("should send the token hash with a valid, matching password", async () => {
    const { acceptInvite } = renderForm();

    await fillIn(FAKE_NEW_PASSWORD, FAKE_NEW_PASSWORD);

    expect(acceptInvite).toHaveBeenCalledWith({
      tokenHash: "hash-1",
      password: FAKE_NEW_PASSWORD,
      confirmPassword: FAKE_NEW_PASSWORD,
    });
  });

  it("should show a refusal from the server in plain words", async () => {
    renderForm();

    await fillIn(FAKE_NEW_PASSWORD, FAKE_NEW_PASSWORD);

    expect(await screen.findByText(INVALID_LINK_MESSAGE)).toBeInTheDocument();
  });

  it("should stop a weak password before anything is sent", async () => {
    const { acceptInvite } = renderForm();

    await fillIn("weakpassword", "weakpassword");

    expect(await screen.findByText("Add an upper case letter.")).toBeInTheDocument();
    expect(acceptInvite).not.toHaveBeenCalled();
  });

  it("should flag passwords that do not match on the confirm field", async () => {
    const { acceptInvite } = renderForm();

    await fillIn(FAKE_NEW_PASSWORD, FAKE_OTHER_PASSWORD);

    expect(screen.getByLabelText("Confirm password")).toHaveAccessibleDescription(
      "The passwords do not match.",
    );
    expect(acceptInvite).not.toHaveBeenCalled();
  });
});
