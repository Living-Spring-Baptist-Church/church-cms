import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { buildMemberProfile } from "@test/member-profile-fakes";

import { MemberProfileDetails } from "./member-profile-details";

describe("MemberProfileDetails", () => {
  it("should show the details and the household with its address, area and departments", () => {
    render(<MemberProfileDetails timeZone="Africa/Accra" profile={buildMemberProfile()} />);

    const details = screen.getByRole("region", { name: "Details" });
    expect(within(details).getByText("+233240000901")).toBeInTheDocument();
    expect(within(details).getByText("9 March 1985")).toBeInTheDocument();
    expect(within(details).getByText("Female")).toBeInTheDocument();
    expect(within(details).getByText("Married")).toBeInTheDocument();
    expect(within(details).getByText("Allowed")).toBeInTheDocument();
    const household = screen.getByRole("region", { name: "Household and groups" });
    expect(within(household).getByText("Quaye household")).toBeInTheDocument();
    expect(within(household).getByText("12 Demo Street")).toBeInTheDocument();
    expect(within(household).getByText("East Demo Area")).toBeInTheDocument();
    expect(within(household).getByText("Choir")).toBeInTheDocument();
  });

  it("should say what is missing in plain words", () => {
    render(
      <MemberProfileDetails
        timeZone="Africa/Accra"
        profile={buildMemberProfile({
          dateOfBirth: null,
          adultConfirmed: true,
          household: null,
          departments: [],
          smsOptOut: true,
          consentRecordedAt: null,
        })}
      />,
    );

    expect(screen.getByText("Confirmed adult, no date of birth")).toBeInTheDocument();
    expect(screen.getByText("Not in a household")).toBeInTheDocument();
    expect(screen.getByText("No departments")).toBeInTheDocument();
    expect(screen.getByText("Does not want SMS")).toBeInTheDocument();
  });
});
