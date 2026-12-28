import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ChurchProfile } from "@core/types/church-profile.types";

import { SiteHeader } from "./site-header";

vi.mock("@lbc/ui/assets/brand/lbc-mark.png", () => ({
  default: { src: "/lbc-mark.png", width: 96, height: 96 },
}));

vi.mock("next/image", () => ({
  default: ({ src, alt, className }: { src: unknown; alt: string; className?: string }) => (
    // eslint-disable-next-line @next/next/no-img-element -- Test double for next/image.
    <img src={typeof src === "string" ? src : "/lbc-mark.png"} alt={alt} className={className} />
  ),
}));

const BASE_PROFILE: ChurchProfile = {
  churchName: "Living Spring Baptist Church",
  logoUrl: null,
  timeZone: "Africa/Accra",
  location: "Independence Avenue, Accra",
};

afterEach(() => {
  window.localStorage.clear();
  document.documentElement.className = "";
});

describe("SiteHeader", () => {
  it("should render the skip link, church name home link and theme toggle", () => {
    render(<SiteHeader profile={BASE_PROFILE} />);

    expect(screen.getByRole("link", { name: "Skip to main content" })).toHaveAttribute(
      "href",
      "#main-content",
    );
    expect(screen.getByRole("link", { name: "Living Spring Baptist Church home" })).toHaveAttribute(
      "href",
      "/",
    );
    expect(screen.getByRole("button", { name: "Use dark theme" })).toBeInTheDocument();
  });

  it("should render the uploaded church logo when logoUrl is provided", () => {
    const { container } = render(
      <SiteHeader profile={{ ...BASE_PROFILE, logoUrl: "https://cdn.example/logo.png" }} />,
    );

    expect(container.querySelector("img")).toHaveAttribute("src", "https://cdn.example/logo.png");
  });

  it("should toggle dark mode using the public site storage key", async () => {
    const user = userEvent.setup();
    render(<SiteHeader profile={BASE_PROFILE} />);

    await user.click(screen.getByRole("button", { name: "Use dark theme" }));

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(window.localStorage.getItem("lbc-web-theme")).toBe("dark");
  });
});
