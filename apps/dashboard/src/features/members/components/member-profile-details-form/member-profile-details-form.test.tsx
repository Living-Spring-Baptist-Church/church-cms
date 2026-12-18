import { chooseSelectOption } from "@lbc/ui/testing/select-field";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { SaveMemberProfileDetailsAction } from "@core/types/member-profile.types";
import { toMemberProfileDetailsDefaults } from "@helpers/member-profile-tabs.utils";
import { buildMemberProfileExtras, FAKE_MEMBER_ID } from "@test/member-profile-fakes";
import { renderWithToaster } from "@test/render-with-toaster";

import { MemberProfileDetailsForm } from "./member-profile-details-form";

const mocks = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));

// A long form under a busy full run: wait longer than the defaults, never the logic.
const SLOW_TEST_MILLISECONDS = 20_000;
const SLOW_FIND = { timeout: 5_000 };
const PROFILE_HREF = `/members/${FAKE_MEMBER_ID}`;

function renderForm(saveDetails: SaveMemberProfileDetailsAction) {
  renderWithToaster(
    <MemberProfileDetailsForm
      memberId={FAKE_MEMBER_ID}
      fullName="Abena Quaye"
      defaultValues={toMemberProfileDetailsDefaults(null)}
      profileHref={PROFILE_HREF}
      saveDetails={saveDetails}
    />,
  );
}

describe("MemberProfileDetailsForm", () => {
  it(
    "should save every field, show a toast and return to the profile",
    { timeout: SLOW_TEST_MILLISECONDS },
    async () => {
      const saveDetails = vi
        .fn<SaveMemberProfileDetailsAction>()
        .mockResolvedValue({ ok: true, data: undefined });
      renderForm(saveDetails);
      const user = userEvent.setup();

      await user.type(screen.getByLabelText("Preferred name"), "Maame");
      await user.type(screen.getByLabelText("Second phone"), "024 000 0902");
      await chooseSelectOption(
        user,
        screen.getByRole("combobox", { name: "Preferred contact" }),
        "WhatsApp",
      );
      await chooseSelectOption(
        user,
        screen.getByRole("combobox", { name: "How they joined" }),
        "Transfer",
      );
      await user.type(screen.getByLabelText("Leadership titles"), "Deacon{Enter}Usher lead");
      await user.click(screen.getByRole("button", { name: "Save details" }));

      await waitFor(() => {
        expect(saveDetails).toHaveBeenCalledOnce();
      }, SLOW_FIND);
      expect(saveDetails.mock.calls[0]?.[0]).toMatchObject({
        memberId: FAKE_MEMBER_ID,
        details: {
          preferredName: "Maame",
          secondPhone: "+233240000902",
          preferredContactMethod: "whatsapp",
          howJoined: "transfer",
          leadershipTitles: ["Deacon", "Usher lead"],
          occupation: null,
        },
      });
      expect(
        await screen.findByText("Profile details of Abena Quaye saved", {}, SLOW_FIND),
      ).toBeInTheDocument();
      expect(mocks.push).toHaveBeenCalledWith(PROFILE_HREF);
    },
  );

  it("should show inline errors and not save", { timeout: SLOW_TEST_MILLISECONDS }, async () => {
    const saveDetails = vi.fn<SaveMemberProfileDetailsAction>();
    renderForm(saveDetails);
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Emergency contact phone"), "123");
    await user.type(screen.getByLabelText("Baptism date"), "2999-01-01");
    await user.click(screen.getByRole("button", { name: "Save details" }));

    expect(
      await screen.findByText("Enter a Ghana number, for example 024 123 4567.", {}, SLOW_FIND),
    ).toBeInTheDocument();
    expect(screen.getByText("The date cannot be in the future.")).toBeInTheDocument();
    expect(saveDetails).not.toHaveBeenCalled();
  });

  it(
    "should show the plain error when the save fails",
    { timeout: SLOW_TEST_MILLISECONDS },
    async () => {
      const saveDetails = vi.fn<SaveMemberProfileDetailsAction>().mockResolvedValue({
        ok: false,
        error: { code: "forbidden", message: "You do not have permission to do that." },
      });
      renderWithToaster(
        <MemberProfileDetailsForm
          memberId={FAKE_MEMBER_ID}
          fullName="Abena Quaye"
          defaultValues={toMemberProfileDetailsDefaults(buildMemberProfileExtras())}
          profileHref={PROFILE_HREF}
          saveDetails={saveDetails}
        />,
      );

      await userEvent.click(screen.getByRole("button", { name: "Save details" }));

      expect(
        await screen.findByText("You do not have permission to do that.", {}, SLOW_FIND),
      ).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute("href", PROFILE_HREF);
    },
  );
});
