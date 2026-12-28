import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { VisitInfoSection } from "./visit-info-section";

describe("VisitInfoSection", () => {
  it("should render service times, location and time zone note", () => {
    render(
      <VisitInfoSection
        serviceTimes={[
          {
            id: "s1",
            name: "Sunday First Service",
            dayOfWeek: 7,
            startsAtTime: "08:00:00",
            type: "sunday",
          },
          {
            id: "s2",
            name: "Wednesday Bible Study",
            dayOfWeek: 3,
            startsAtTime: "18:00:00",
            type: "midweek",
          },
        ]}
        location="Main Sanctuary, Independence Avenue, Accra"
        timeZone="Africa/Accra"
      />,
    );

    expect(screen.getByText("Sunday First Service")).toBeInTheDocument();
    expect(screen.getByText("Sunday at 8:00 AM")).toBeInTheDocument();
    expect(screen.getByText("Wednesday Bible Study")).toBeInTheDocument();
    expect(screen.getByText("Wednesday at 6:00 PM")).toBeInTheDocument();
    expect(screen.getByText("Main Sanctuary, Independence Avenue, Accra")).toBeInTheDocument();
    expect(screen.getByText("All times are shown in Africa/Accra time.")).toBeInTheDocument();
  });

  it("should show fallback copy when service times and location are empty", () => {
    render(<VisitInfoSection serviceTimes={[]} location={null} timeZone="Africa/Accra" />);

    expect(screen.getByText("Service times will be posted here soon.")).toBeInTheDocument();
    expect(
      screen.getByText("Contact the church office for directions and meeting details."),
    ).toBeInTheDocument();
  });
});
