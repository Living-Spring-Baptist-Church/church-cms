import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ChurchTimeZoneProvider, useChurchTimeZone } from "./church-time-zone-provider";

function ShowTimeZone() {
  return <p>{useChurchTimeZone()}</p>;
}

describe("ChurchTimeZoneProvider", () => {
  it("should give children the configured time zone", () => {
    render(
      <ChurchTimeZoneProvider timeZone="Europe/London">
        <ShowTimeZone />
      </ChurchTimeZoneProvider>,
    );

    expect(screen.getByText("Europe/London")).toBeInTheDocument();
  });

  it("should fall back to Africa/Accra outside the provider", () => {
    render(<ShowTimeZone />);

    expect(screen.getByText("Africa/Accra")).toBeInTheDocument();
  });
});
