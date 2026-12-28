import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HomeSkeleton } from "./home-skeleton";

describe("HomeSkeleton", () => {
  it("should render the main loading skeleton layout", () => {
    const { container } = render(<HomeSkeleton />);

    expect(container.querySelector("main#main-content")).toBeInTheDocument();
  });
});
