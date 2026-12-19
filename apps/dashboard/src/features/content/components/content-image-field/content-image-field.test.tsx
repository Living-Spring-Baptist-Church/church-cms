import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ContentImageField } from "./content-image-field";

describe("ContentImageField", () => {
  it("should show the saved preview and allow removing it", () => {
    const onFileChange = vi.fn();
    const onRemove = vi.fn();
    render(
      <ContentImageField
        savedImageUrl="https://example.supabase.co/storage/v1/object/public/content-media/content/a.png"
        onFileChange={onFileChange}
        onRemove={onRemove}
      />,
    );

    expect(screen.getByRole("img", { name: "Content image preview" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove image" }));
    expect(onFileChange).toHaveBeenCalledWith(null);
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it("should reject unsupported image types inline", async () => {
    const user = userEvent.setup({ applyAccept: false });
    const onFileChange = vi.fn();
    render(
      <ContentImageField savedImageUrl={null} onFileChange={onFileChange} onRemove={vi.fn()} />,
    );
    const input = screen.getByLabelText("Image");
    const svg = new File(["<svg></svg>"], "bad.svg", { type: "image/svg+xml" });

    await user.upload(input, svg);

    expect(screen.getByText("Choose a PNG, JPEG or WebP image.")).toBeInTheDocument();
    expect(onFileChange).not.toHaveBeenCalled();
  });

  it("should accept a valid image and emit it through onFileChange", async () => {
    const user = userEvent.setup();
    const onFileChange = vi.fn();
    const createObjectUrl = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:preview-1");
    const revokeObjectUrl = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});

    const { unmount } = render(
      <ContentImageField savedImageUrl={null} onFileChange={onFileChange} onRemove={vi.fn()} />,
    );
    const input = screen.getByLabelText("Image");
    const png = new File([new Uint8Array(64)], "ok.png", { type: "image/png" });

    await user.upload(input, png);

    expect(onFileChange).toHaveBeenCalledWith(png);
    expect(screen.getByRole("img", { name: "Content image preview" })).toHaveAttribute(
      "src",
      "blob:preview-1",
    );
    unmount();
    expect(revokeObjectUrl).toHaveBeenCalledWith("blob:preview-1");
    createObjectUrl.mockRestore();
    revokeObjectUrl.mockRestore();
  });
});
