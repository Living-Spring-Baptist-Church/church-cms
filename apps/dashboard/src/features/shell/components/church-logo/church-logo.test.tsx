import { render } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";

import { ChurchLogo } from "./church-logo";

// next/image needs the Next.js asset pipeline for the bundled mark, so the test records what it was given.
const mocks = vi.hoisted(() => ({
  image: vi.fn<(props: ComponentProps<"img">) => null>(() => null),
}));
vi.mock("next/image", () => ({ default: mocks.image }));

const LOGO_URL = "http://127.0.0.1:54321/storage/v1/object/public/church-logo/logo-1.png";

describe("ChurchLogo", () => {
  it("should show the uploaded logo when one is set", () => {
    render(<ChurchLogo logoUrl={LOGO_URL} className="h-9 w-auto" />);

    expect(mocks.image.mock.lastCall?.[0]).toMatchObject({ src: LOGO_URL, alt: "" });
  });

  it("should fall back to the church mark when no logo is set", () => {
    render(<ChurchLogo logoUrl={null} />);

    expect(mocks.image.mock.lastCall?.[0].src).not.toBe(LOGO_URL);
  });
});
