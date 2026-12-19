import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { ContentDetail } from "@core/types/content.types";

import { ContentPreviewCard } from "./content-preview-card";

const ITEM: ContentDetail = {
  id: "c1000000-0000-4000-8000-000000000001",
  kind: "page",
  slug: "history",
  title: "Our History",
  body: "Founded with **faith**.",
  imagePath: "content/h.png",
  status: "published",
  publishAt: "2026-09-01T09:00:00.000Z",
  expiresAt: "2027-01-01T09:00:00.000Z",
  authorId: "u1",
  authorName: "Demo Editor",
  approvedBy: "p1",
  approvedByName: "Demo Pastor",
  createdAt: "2026-08-01T09:00:00.000Z",
  updatedAt: "2026-08-15T09:00:00.000Z",
};

describe("ContentPreviewCard", () => {
  it("should display metadata, image, notice and safe Markdown body", () => {
    render(
      <ContentPreviewCard
        item={ITEM}
        imageUrl="https://example.supabase.co/storage/v1/object/public/content-media/content/h.png"
        viewerId="u2"
        timeZone="Africa/Accra"
        notice="Only drafts can be edited directly."
      />,
    );

    expect(screen.getByText("Only drafts can be edited directly.")).toBeInTheDocument();
    expect(screen.getByText("Demo Editor")).toBeInTheDocument();
    expect(screen.getByText("Demo Pastor")).toBeInTheDocument();
    expect(screen.getByText("/history")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Content image preview" })).toBeInTheDocument();
    expect(screen.getByText("faith").tagName).toBe("STRONG");
  });
});
