import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { pushMock, refreshMock } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  refreshMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, refresh: refreshMock }),
}));

import { ContentEditorForm } from "./content-editor-form";

const EMPTY_DEFAULTS = {
  kind: "announcement" as const,
  title: "",
  slug: "",
  body: "",
  imagePath: null,
  publishAt: "",
  expiresAt: "",
};

describe("ContentEditorForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should validate required title inline and switch to Markdown preview", async () => {
    const saveItem = vi.fn();
    render(
      <ContentEditorForm
        itemId={null}
        defaultValues={{ ...EMPTY_DEFAULTS, body: "**Hello church**" }}
        savedImageUrl={null}
        timeZone="Africa/Accra"
        saveItem={saveItem}
      />,
    );

    fireEvent.click(screen.getByRole("tab", { name: "Preview" }));
    expect(screen.getByText("Hello church").tagName).toBe("STRONG");

    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    expect(await screen.findByText("Enter a title.")).toBeInTheDocument();
    expect(saveItem).not.toHaveBeenCalled();
  });

  it("should submit a new draft and navigate to its detail page", async () => {
    const saveItem = vi.fn().mockResolvedValue({ ok: true, data: "new-item-id" });
    render(
      <ContentEditorForm
        itemId={null}
        defaultValues={{ ...EMPTY_DEFAULTS, title: "Easter Service", body: "Welcome all." }}
        savedImageUrl={null}
        timeZone="Africa/Accra"
        saveItem={saveItem}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));

    await waitFor(() => {
      expect(saveItem).toHaveBeenCalledWith({
        itemId: null,
        item: expect.objectContaining({ title: "Easter Service", body: "Welcome all." }) as unknown,
        imageFile: null,
      });
    });
    expect(pushMock).toHaveBeenCalledWith("/content/new-item-id");
  });

  it("should show the slug field for pages and refresh after updating an existing draft", async () => {
    const saveItem = vi.fn().mockResolvedValue({ ok: true, data: "item-1" });
    render(
      <ContentEditorForm
        itemId="item-1"
        defaultValues={{
          ...EMPTY_DEFAULTS,
          kind: "page",
          title: "History",
          slug: "history",
        }}
        savedImageUrl={null}
        timeZone="Africa/Accra"
        saveItem={saveItem}
      />,
    );

    expect(screen.getByLabelText("Page address (slug)")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(refreshMock).toHaveBeenCalledTimes(1);
    });
    expect(pushMock).not.toHaveBeenCalled();
  });
});
