import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SettingsNav } from "./settings-nav";

describe("SettingsNav", () => {
  it("should link every settings section and mark the current one", () => {
    render(<SettingsNav currentSectionId="church" />);

    const navigation = screen.getByRole("navigation", { name: "Settings sections" });
    expect(navigation).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Staff" })).toHaveAttribute("href", "/settings/staff");
    expect(screen.getByRole("link", { name: "Church profile" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Staff" })).not.toHaveAttribute("aria-current");
  });
});
