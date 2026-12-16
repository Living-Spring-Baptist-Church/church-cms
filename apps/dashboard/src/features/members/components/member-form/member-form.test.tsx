import { chooseSelectOption } from "@lbc/ui/testing/select-field";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { MemberFormActions, MemberFormOptions } from "@core/types/members.types";
import { EMPTY_MEMBER_FORM, toMemberFormDefaults } from "@helpers/member-form.utils";
import {
  buildMemberProfile,
  FAKE_AREA_ID,
  FAKE_DEPARTMENT_ID,
  FAKE_HOUSEHOLD_ID,
  FAKE_MEMBER_ID,
} from "@test/member-profile-fakes";

import { renderWithToaster } from "@test/render-with-toaster";

import { MemberForm } from "./member-form";

const mocks = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));

const NEW_MEMBER_ID = "40000000-0000-4000-8000-000000000999";
const OPTIONS: MemberFormOptions = {
  departments: [
    { id: FAKE_DEPARTMENT_ID, name: "Choir" },
    { id: "20000000-0000-4000-8000-000000000902", name: "Ushering" },
  ],
  areas: [{ id: FAKE_AREA_ID, name: "East Demo Area" }],
  households: [{ id: FAKE_HOUSEHOLD_ID, name: "Quaye household", address: "12 Demo Street" }],
};
const DUPLICATE = {
  id: "40000000-0000-4000-8000-000000000101",
  fullName: "Kwame Mensah",
  phone: "+233200000101",
  dateOfBirth: "1980-04-12",
  isArchived: false,
};

function buildActions(overrides: Partial<MemberFormActions> = {}): MemberFormActions {
  return {
    saveMember: vi.fn<MemberFormActions["saveMember"]>().mockResolvedValue({
      ok: true,
      data: { memberId: NEW_MEMBER_ID, departmentsError: null },
    }),
    findDuplicates: vi
      .fn<MemberFormActions["findDuplicates"]>()
      .mockResolvedValue({ ok: true, data: [] }),
    ...overrides,
  };
}

function renderForm(actions: MemberFormActions, memberId: string | null = null) {
  const defaultValues =
    memberId === null ? EMPTY_MEMBER_FORM : toMemberFormDefaults(buildMemberProfile());
  renderWithToaster(
    <MemberForm
      memberId={memberId}
      defaultValues={defaultValues}
      options={OPTIONS}
      actions={actions}
      cancelHref="/members"
    />,
  );
  return userEvent.setup();
}

async function fillRequired(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("First name"), "Abena");
  await user.type(screen.getByLabelText("Last name"), "Quaye");
  await user.type(screen.getByLabelText("Phone"), "024 000 0901");
}

const consentBox = () =>
  screen.getByRole("checkbox", { name: "They agreed to the church keeping these details" });

beforeEach(() => {
  vi.clearAllMocks();
});

describe("MemberForm", () => {
  it("should show inline errors and not save when names and consent are missing", async () => {
    const actions = buildActions();
    const user = renderForm(actions);

    await user.click(screen.getByRole("button", { name: "Save member" }));

    expect(await screen.findByText("Enter their first name.")).toBeInTheDocument();
    expect(screen.getByText("Record their consent before saving.")).toBeInTheDocument();
    expect(actions.saveMember).not.toHaveBeenCalled();
  });

  it("should refuse a phone that is not a Ghana number", async () => {
    const actions = buildActions();
    const user = renderForm(actions);
    await user.type(screen.getByLabelText("Phone"), "12345");

    await user.click(screen.getByRole("button", { name: "Save member" }));

    expect(
      await screen.findByText("Enter a Ghana number, for example 024 123 4567."),
    ).toBeInTheDocument();
  });

  it("should save a new member with the stored phone and chosen choices, then open the profile", async () => {
    const actions = buildActions();
    const user = renderForm(actions);
    await fillRequired(user);
    await chooseSelectOption(
      user,
      screen.getByRole("combobox", { name: "Household" }),
      "Quaye household, 12 Demo Street",
    );
    await user.click(screen.getByRole("checkbox", { name: "Choir" }));
    await user.click(consentBox());

    await user.click(screen.getByRole("button", { name: "Save member" }));

    await waitFor(() => {
      expect(mocks.push).toHaveBeenCalledWith(`/members/${NEW_MEMBER_ID}`);
    });
    expect(screen.getByRole("region", { name: "Updates" })).toHaveTextContent("Abena Quaye saved");
    expect(actions.findDuplicates).toHaveBeenCalledWith(
      expect.objectContaining({ phone: "+233240000901", excludeMemberId: null }),
    );
    expect(actions.saveMember).toHaveBeenCalledWith({
      memberId: null,
      member: expect.objectContaining({
        phone: "+233240000901",
        householdId: FAKE_HOUSEHOLD_ID,
        departmentIds: [FAKE_DEPARTMENT_ID],
        consentGiven: true,
      }) as unknown,
    });
  });

  it("should warn about a likely duplicate first and save only when asked again", async () => {
    const actions = buildActions({
      findDuplicates: vi
        .fn<MemberFormActions["findDuplicates"]>()
        .mockResolvedValue({ ok: true, data: [DUPLICATE] }),
    });
    const user = renderForm(actions);
    await fillRequired(user);
    await user.click(consentBox());

    await user.click(screen.getByRole("button", { name: "Save member" }));

    expect(await screen.findByText("This person may already be recorded")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Kwame Mensah/ })).toHaveAttribute(
      "href",
      `/members/${DUPLICATE.id}`,
    );
    expect(actions.saveMember).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Save anyway" }));

    await waitFor(() => {
      expect(actions.saveMember).toHaveBeenCalledTimes(1);
    });
    expect(actions.findDuplicates).toHaveBeenCalledTimes(1);
  });

  it("should still save when the duplicate check fails, since it only warns", async () => {
    const actions = buildActions({
      findDuplicates: vi.fn<MemberFormActions["findDuplicates"]>().mockResolvedValue({
        ok: false,
        error: { code: "network", message: "offline" },
      }),
    });
    const user = renderForm(actions);
    await fillRequired(user);
    await user.click(consentBox());

    await user.click(screen.getByRole("button", { name: "Save member" }));

    await waitFor(() => {
      expect(actions.saveMember).toHaveBeenCalledTimes(1);
    });
  });

  it("should show the plain message when the save is refused", async () => {
    const actions = buildActions({
      saveMember: vi.fn<MemberFormActions["saveMember"]>().mockResolvedValue({
        ok: false,
        error: { code: "validation", message: "Some of the details are not valid." },
      }),
    });
    const user = renderForm(actions);
    await fillRequired(user);
    await user.click(consentBox());

    await user.click(screen.getByRole("button", { name: "Save member" }));

    expect(await screen.findByText("Some of the details are not valid.")).toBeInTheDocument();
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it("should keep the new id after a department error, so the retry updates instead of creating", async () => {
    const saveMember = vi.fn<MemberFormActions["saveMember"]>().mockResolvedValue({
      ok: true,
      data: { memberId: NEW_MEMBER_ID, departmentsError: "You do not have permission to do that." },
    });
    const actions = buildActions({ saveMember });
    const user = renderForm(actions);
    await fillRequired(user);
    await user.click(consentBox());

    await user.click(screen.getByRole("button", { name: "Save member" }));
    expect(
      await screen.findByText(/The details were saved, but the departments were not/),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save member" }));
    await waitFor(() => {
      expect(saveMember).toHaveBeenLastCalledWith(
        expect.objectContaining({ memberId: NEW_MEMBER_ID }),
      );
    });
  });

  it("should start an edit from the stored values with consent unticked", async () => {
    const actions = buildActions();
    const user = renderForm(actions, FAKE_MEMBER_ID);

    expect(screen.getByLabelText("First name")).toHaveValue("Abena");
    expect(screen.getByRole("checkbox", { name: "Choir" })).toBeChecked();
    expect(consentBox()).not.toBeChecked();

    await user.click(consentBox());
    await user.click(screen.getByRole("button", { name: "Save member" }));

    await waitFor(() => {
      expect(actions.saveMember).toHaveBeenCalledWith(
        expect.objectContaining({ memberId: FAKE_MEMBER_ID }),
      );
    });
    expect(actions.findDuplicates).toHaveBeenCalledWith(
      expect.objectContaining({ excludeMemberId: FAKE_MEMBER_ID }),
    );
  });
});
