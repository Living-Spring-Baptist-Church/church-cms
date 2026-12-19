import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { ContentSummary } from "@core/types/content.types";

import { ContentList } from "./content-list";

const SAMPLE_ROW: ContentSummary = {
  id: "c1000000-0000-4000-8000-000000000001",
  kind: "announcement",
  slug: null,
  title: "Harvest Thanksgiving",
  status: "published",
  publishAt: "2026-12-25T09:00:00.000Z",
  expiresAt: null,
  authorId: "u1",
  authorName: "Demo Editor",
  approvedBy: "p1",
  approvedByName: "Demo Pastor",
  createdAt: "2026-12-01T09:00:00.000Z",
  updatedAt: "2026-12-10T09:00:00.000Z",
};

describe("ContentList", () => {
  it("should show empty state with a create action when unfiltered and empty", () => {
    render(
      <ContentList
        rows={[]}
        viewerId="u1"
        timeZone="Africa/Accra"
        nowIso="2026-12-19T12:00:00.000Z"
        isFiltered={false}
      />,
    );
    expect(screen.getByText(/No content items yet/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "New item" })).toHaveAttribute("href", "/content/new");
  });

  it("should show filtered empty state without create button", () => {
    render(
      <ContentList
        rows={[]}
        viewerId="u1"
        timeZone="Africa/Accra"
        nowIso="2026-12-19T12:00:00.000Z"
        isFiltered
      />,
    );
    expect(screen.getByText("No content items match these filters.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "New item" })).not.toBeInTheDocument();
  });

  it("should render item title links and scheduled status in table and card views", () => {
    render(
      <ContentList
        rows={[SAMPLE_ROW]}
        viewerId="u1"
        timeZone="Africa/Accra"
        nowIso="2026-12-19T12:00:00.000Z"
        isFiltered={false}
      />,
    );
    const links = screen.getAllByRole("link", { name: "Harvest Thanksgiving" });
    expect(links.length).toBeGreaterThanOrEqual(1);
    expect(links[0]).toHaveAttribute("href", `/content/${SAMPLE_ROW.id}`);
    expect(screen.getAllByText("Scheduled").length).toBeGreaterThanOrEqual(1);
  });
});
