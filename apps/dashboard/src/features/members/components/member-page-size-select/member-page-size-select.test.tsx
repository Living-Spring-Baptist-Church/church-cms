import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EMPTY_MEMBER_LIST_FILTERS } from "@core/data/members.data";
import type { MemberListQuery } from "@core/types/members.types";

import { MemberPageSizeSelect } from "./member-page-size-select";

const router = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => router }));

const THIRD_PAGE: MemberListQuery = {
  filters: { ...EMPTY_MEMBER_LIST_FILTERS, status: "visitor" },
  page: 3,
  pageSize: 10,
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("MemberPageSizeSelect", () => {
  it("should offer 10, 20 and 30 rows per page with the current size chosen", () => {
    render(<MemberPageSizeSelect query={{ ...THIRD_PAGE, pageSize: 20 }} />);

    const select = screen.getByRole("combobox", { name: "Per page" });
    expect(select).toHaveValue("20");
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
      "10",
      "20",
      "30",
    ]);
  });

  it("should go to page 1 of the new size, keeping the filters, when a size is chosen", () => {
    render(<MemberPageSizeSelect query={THIRD_PAGE} />);

    act(() => {
      fireEvent.change(screen.getByRole("combobox", { name: "Per page" }), {
        target: { value: "30" },
      });
    });

    expect(router.push).toHaveBeenCalledWith("/members?status=visitor&size=30", {
      scroll: false,
    });
  });

  it("should drop the size from the address when the default is chosen again", () => {
    render(<MemberPageSizeSelect query={{ ...THIRD_PAGE, pageSize: 30 }} />);

    act(() => {
      fireEvent.change(screen.getByRole("combobox", { name: "Per page" }), {
        target: { value: "10" },
      });
    });

    expect(router.push).toHaveBeenCalledWith("/members?status=visitor", { scroll: false });
  });
});
