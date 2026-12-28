import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { PublicAnnouncement } from "@core/types/home.types";

import { AnnouncementsSection } from "./announcements-section";

vi.mock("next/image", () => ({
  default: ({ src, alt, className }: { src: string; alt: string; className?: string }) => (
    // eslint-disable-next-line @next/next/no-img-element -- Test double for next/image.
    <img src={src} alt={alt} className={className} />
  ),
}));

const ANNOUNCEMENTS: readonly PublicAnnouncement[] = [
  {
    id: "a1",
    title: "Harvest Thanksgiving Service",
    body: "# Details\nJoin us for thanksgiving.",
    imageUrl: "https://cdn.example/harvest.webp",
    publishAt: "2026-10-12T10:00:00Z",
  },
  {
    id: "a2",
    title: "Choir Rehearsal",
    body: null,
    imageUrl: null,
    publishAt: null,
  },
];

describe("AnnouncementsSection", () => {
  it("should render the empty state when there are no announcements", () => {
    render(<AnnouncementsSection announcements={[]} timeZone="Africa/Accra" />);

    expect(
      screen.getByText("No announcements right now. Check back soon for upcoming news and events."),
    ).toBeInTheDocument();
  });

  it("should render announcements with safe heading offsets, dates and optional images", () => {
    render(<AnnouncementsSection announcements={ANNOUNCEMENTS} timeZone="Africa/Accra" />);

    expect(screen.getByRole("heading", { level: 2, name: "Announcements" })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 3, name: "Harvest Thanksgiving Service" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 4, name: "Details" })).toBeInTheDocument();
    expect(screen.getByText("Published 12 October 2026")).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Image for Harvest Thanksgiving Service" }),
    ).toHaveAttribute("src", "https://cdn.example/harvest.webp");
    expect(screen.getByRole("heading", { level: 3, name: "Choir Rehearsal" })).toBeInTheDocument();
  });
});
