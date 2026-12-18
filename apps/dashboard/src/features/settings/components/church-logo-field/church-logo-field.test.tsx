import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ChurchLogoField } from "./church-logo-field";

const SAVED_URL = "http://127.0.0.1:54321/storage/v1/object/public/church-logo/logo-1.png";
const PREVIEW_URL = "blob:preview";

function renderField(savedLogoUrl: string | null = null) {
  const onFileChange = vi.fn();
  const onRemove = vi.fn();
  render(
    <ChurchLogoField savedLogoUrl={savedLogoUrl} onFileChange={onFileChange} onRemove={onRemove} />,
  );
  return { onFileChange, onRemove };
}

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => PREVIEW_URL);
  URL.revokeObjectURL = vi.fn();
});

describe("ChurchLogoField", () => {
  it("should say no logo is set when there is none", () => {
    renderField();

    expect(screen.getByText("No logo set. The church mark is shown instead.")).toBeInTheDocument();
  });

  it("should preview the saved logo", () => {
    renderField(SAVED_URL);

    expect(screen.getByRole("img", { name: "Logo preview" })).toHaveAttribute("src", SAVED_URL);
  });

  it("should preview a valid image and report it", async () => {
    const { onFileChange } = renderField();
    const logo = new File(["png"], "logo.png", { type: "image/png" });

    await userEvent.upload(screen.getByLabelText("Choose a logo image"), logo);

    expect(onFileChange).toHaveBeenCalledWith(logo);
    expect(screen.getByRole("img", { name: "Logo preview" })).toHaveAttribute("src", PREVIEW_URL);
  });

  it("should reject a file of the wrong type with a plain message", async () => {
    const { onFileChange } = renderField();
    const svg = new File(["<svg/>"], "logo.svg", { type: "image/svg+xml" });

    await userEvent.upload(screen.getByLabelText("Choose a logo image"), svg, {
      applyAccept: false,
    });

    expect(screen.getByText("Choose a PNG, JPEG or WebP image.")).toBeInTheDocument();
    expect(onFileChange).not.toHaveBeenCalled();
  });

  it("should reject a file over 1 MB", async () => {
    renderField();
    const large = new File([new Uint8Array(1_048_577)], "big.png", { type: "image/png" });

    await userEvent.upload(screen.getByLabelText("Choose a logo image"), large);

    expect(screen.getByText("Choose an image of 1 MB or less.")).toBeInTheDocument();
  });

  it("should remove the logo", async () => {
    const { onFileChange, onRemove } = renderField(SAVED_URL);

    await userEvent.click(screen.getByRole("button", { name: "Remove logo" }));

    expect(onRemove).toHaveBeenCalledOnce();
    expect(onFileChange).toHaveBeenCalledWith(null);
  });
});
