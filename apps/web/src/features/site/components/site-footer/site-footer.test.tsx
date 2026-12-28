import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { ChurchProfile } from "@core/types/church-profile.types";

import { SiteFooter } from "./site-footer";

const PROFILE: ChurchProfile = {
  churchName: "Living Spring Baptist Church",
  logoUrl: null,
  timeZone: "Africa/Accra",
  location: "Independence Avenue, Accra",
};

describe("SiteFooter", () => {
  it("should render the church copyright, location and legal links", () => {
    render(<SiteFooter profile={PROFILE} />);

    expect(screen.getByText(/Living Spring Baptist Church\./)).toBeInTheDocument();
    expect(screen.getByText("Independence Avenue, Accra")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute(
      "href",
      "/privacy",
    );
    expect(screen.getByRole("link", { name: "Terms of Use" })).toHaveAttribute("href", "/terms");
  });

  it("should omit the location when not set", () => {
    render(<SiteFooter profile={{ ...PROFILE, location: null }} />);

    expect(screen.queryByText("Independence Avenue, Accra")).not.toBeInTheDocument();
  });
});
