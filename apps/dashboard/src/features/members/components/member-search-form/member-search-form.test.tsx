import { chooseSelectOption, openSelectOptions } from "@lbc/ui/testing/select-field";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_MEMBER_PAGE_SIZE, EMPTY_MEMBER_LIST_FILTERS } from "@core/data/members.data";
import type { MemberListFilters } from "@core/types/members.types";
import { FAKE_CHOIR_ID, FAKE_FILTER_OPTIONS, FAKE_NORTH_AREA_ID } from "@test/member-list-fakes";

import { MemberSearchForm } from "./member-search-form";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => router }));

const DEBOUNCE_MILLISECONDS = 300;
const NAVIGATION_OPTIONS = { scroll: false };

// Opening a dropdown waits for it on real timers; the tests that pick a filter need no debounce.
function setupUserWithRealTimers() {
  vi.useRealTimers();
  return userEvent.setup();
}

function filterField(name: string) {
  return screen.getByRole("combobox", { name });
}

function renderForm(filters: MemberListFilters = EMPTY_MEMBER_LIST_FILTERS, canSeeArchived = true) {
  return render(
    <MemberSearchForm
      pageSize={DEFAULT_MEMBER_PAGE_SIZE}
      filters={filters}
      options={FAKE_FILTER_OPTIONS}
      canSeeArchived={canSeeArchived}
    />,
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("MemberSearchForm", () => {
  it("should be a labelled search landmark with a plain hint, marked up as a GET form to /members", () => {
    const { container } = renderForm();

    // jsdom does not map <search> to the search landmark yet; browsers do, and the axe run checks it there.
    expect(container.querySelector("search")).toHaveAttribute(
      "aria-label",
      "Search and filter members",
    );
    const searchBox = screen.getByRole("searchbox", { name: "Search" });
    expect(searchBox).toHaveAccessibleDescription(
      "Name, phone (for example 024...) or membership number",
    );
    expect(searchBox).toHaveAttribute("name", "q");
    const form = searchBox.closest("form");
    expect(form).toHaveAttribute("method", "get");
    expect(form).toHaveAttribute("action", "/members");
    expect(screen.getByRole("button", { name: "Search" })).toHaveAttribute("type", "submit");
  });

  it("should put a search icon inside the box and join the Search button to its right edge", () => {
    const { container } = renderForm();

    const searchBox = screen.getByRole("searchbox", { name: "Search" });
    expect(searchBox).toHaveAttribute("placeholder", "Search members");
    expect(searchBox).toHaveClass("pl-10", "rounded-r-none");
    expect(container.querySelector("[data-slot='form-field'] [data-slot='icon']")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(screen.getByRole("button", { name: "Search" }).parentElement).toHaveClass(
      "*:rounded-l-none",
    );
  });

  it("should keep a chosen page size and go back to page 1 when searching or clearing", () => {
    render(
      <MemberSearchForm
        pageSize={30}
        filters={{ ...EMPTY_MEMBER_LIST_FILTERS, status: "visitor" }}
        options={FAKE_FILTER_OPTIONS}
        canSeeArchived
      />,
    );

    expect(screen.getByRole("link", { name: "Clear search and filters" })).toHaveAttribute(
      "href",
      "/members?size=30",
    );
    fireEvent.change(screen.getByRole("searchbox", { name: "Search" }), {
      target: { value: "ama" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(router.push).toHaveBeenCalledWith(
      "/members?q=ama&status=visitor&size=30",
      NAVIGATION_OPTIONS,
    );
  });

  it("should search after typing pauses, adding a history entry for the first search so Back returns to the full list", () => {
    renderForm();

    fireEvent.change(screen.getByRole("searchbox", { name: "Search" }), {
      target: { value: "024 " },
    });
    act(() => {
      vi.advanceTimersByTime(DEBOUNCE_MILLISECONDS - 1);
    });
    expect(router.push).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(router.push).toHaveBeenCalledWith("/members?q=024", NAVIGATION_OPTIONS);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("should replace the history entry while typing carries on after the first search", () => {
    renderForm();
    const searchBox = screen.getByRole("searchbox", { name: "Search" });

    fireEvent.change(searchBox, { target: { value: "am" } });
    act(() => {
      vi.advanceTimersByTime(DEBOUNCE_MILLISECONDS);
    });
    fireEvent.change(searchBox, { target: { value: "ama" } });
    act(() => {
      vi.advanceTimersByTime(DEBOUNCE_MILLISECONDS);
    });

    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith("/members?q=am", NAVIGATION_OPTIONS);
    expect(router.replace).toHaveBeenCalledTimes(1);
    expect(router.replace).toHaveBeenCalledWith("/members?q=ama", NAVIGATION_OPTIONS);
  });

  it("should replace the history entry when typing changes a search already in the address", () => {
    renderForm({ ...EMPTY_MEMBER_LIST_FILTERS, search: "ama" });

    fireEvent.change(screen.getByRole("searchbox", { name: "Search" }), {
      target: { value: "amar" },
    });
    act(() => {
      vi.advanceTimersByTime(DEBOUNCE_MILLISECONDS);
    });

    expect(router.replace).toHaveBeenCalledWith("/members?q=amar", NAVIGATION_OPTIONS);
    expect(router.push).not.toHaveBeenCalled();
  });

  it("should send only the last text when typing continues", () => {
    renderForm();
    const searchBox = screen.getByRole("searchbox", { name: "Search" });

    fireEvent.change(searchBox, { target: { value: "am" } });
    act(() => {
      vi.advanceTimersByTime(DEBOUNCE_MILLISECONDS - 1);
    });
    fireEvent.change(searchBox, { target: { value: "ama" } });
    act(() => {
      vi.advanceTimersByTime(DEBOUNCE_MILLISECONDS);
    });

    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith("/members?q=ama", NAVIGATION_OPTIONS);
  });

  it("should apply a filter at once and add a history entry", async () => {
    renderForm();

    await chooseSelectOption(setupUserWithRealTimers(), filterField("Auxiliary"), "Choir");

    expect(router.push).toHaveBeenCalledWith(
      `/members?department=${FAKE_CHOIR_ID}`,
      NAVIGATION_OPTIONS,
    );
    expect(filterField("Auxiliary")).toHaveTextContent("Choir");
  });

  it("should offer every status, the departments and the areas from the API, each with an All choice", async () => {
    const user = setupUserWithRealTimers();
    renderForm();

    expect(await openSelectOptions(user, filterField("Status"))).toEqual(
      expect.arrayContaining(["All statuses", "Visitor"]),
    );
    await user.keyboard("{Escape}");
    expect(await openSelectOptions(user, filterField("Auxiliary"))).toEqual(
      expect.arrayContaining(["WMU"]),
    );
    await user.keyboard("{Escape}");
    expect(await openSelectOptions(user, filterField("Area"))).toEqual([
      "All areas",
      "North Demo Area",
    ]);
  });

  it("should combine filters at once and drop one when its All choice is taken again", async () => {
    const user = setupUserWithRealTimers();
    renderForm();

    await chooseSelectOption(user, filterField("Status"), "Visitor");
    await chooseSelectOption(user, filterField("Area"), "North Demo Area");
    expect(router.push).toHaveBeenLastCalledWith(
      `/members?status=visitor&area=${FAKE_NORTH_AREA_ID}`,
      NAVIGATION_OPTIONS,
    );

    await chooseSelectOption(user, filterField("Status"), "All statuses");
    expect(router.push).toHaveBeenLastCalledWith(
      `/members?area=${FAKE_NORTH_AREA_ID}`,
      NAVIGATION_OPTIONS,
    );
  });

  it("should search at once when the form is submitted, without waiting for the pause", () => {
    renderForm();

    fireEvent.change(screen.getByRole("searchbox", { name: "Search" }), {
      target: { value: "0012" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    act(() => {
      vi.advanceTimersByTime(DEBOUNCE_MILLISECONDS);
    });

    expect(router.push).toHaveBeenCalledWith("/members?q=0012", NAVIGATION_OPTIONS);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("should show the archived box only to roles that may read archived records", () => {
    renderForm(EMPTY_MEMBER_LIST_FILTERS, false);
    expect(
      screen.queryByRole("checkbox", { name: "Show archived records" }),
    ).not.toBeInTheDocument();
  });

  it("should include archived records when the box is ticked", () => {
    renderForm();

    fireEvent.click(screen.getByRole("checkbox", { name: "Show archived records" }));

    expect(router.push).toHaveBeenCalledWith("/members?archived=true", NAVIGATION_OPTIONS);
  });

  it("should keep the clear and loading row at one button's height so the list does not move", () => {
    renderForm();
    const searchBox = screen.getByRole("searchbox", { name: "Search" });
    const form = searchBox.closest("form");
    const actionRow = form?.lastElementChild;

    expect(actionRow).toHaveClass("min-h-11");
    fireEvent.change(searchBox, { target: { value: "ama" } });
    expect(form?.lastElementChild).toBe(actionRow);
  });

  it("should offer clear all only when something is searched or filtered, and stop a waiting search", () => {
    renderForm();
    expect(
      screen.queryByRole("link", { name: "Clear search and filters" }),
    ).not.toBeInTheDocument();

    fireEvent.change(screen.getByRole("searchbox", { name: "Search" }), {
      target: { value: "ama" },
    });
    const clearLink = screen.getByRole("link", { name: "Clear search and filters" });
    expect(clearLink).toHaveAttribute("href", "/members");

    fireEvent.click(clearLink);
    act(() => {
      vi.advanceTimersByTime(DEBOUNCE_MILLISECONDS);
    });

    expect(router.push).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
    expect(screen.getByRole("searchbox", { name: "Search" })).toHaveValue("");
  });

  it("should take the filters of a new address, such as after the back button", () => {
    const { rerender } = renderForm({ ...EMPTY_MEMBER_LIST_FILTERS, search: "ama" });
    expect(screen.getByRole("searchbox", { name: "Search" })).toHaveValue("ama");

    rerender(
      <MemberSearchForm
        pageSize={DEFAULT_MEMBER_PAGE_SIZE}
        filters={{ ...EMPTY_MEMBER_LIST_FILTERS, status: "inactive" }}
        options={FAKE_FILTER_OPTIONS}
        canSeeArchived
      />,
    );

    expect(screen.getByRole("searchbox", { name: "Search" })).toHaveValue("");
    expect(filterField("Status")).toHaveTextContent("Inactive");
  });

  it("should keep text typed after a search was sent when that search's results arrive", () => {
    const { rerender } = renderForm();
    const searchBox = screen.getByRole("searchbox", { name: "Search" });

    fireEvent.change(searchBox, { target: { value: "am" } });
    act(() => {
      vi.advanceTimersByTime(DEBOUNCE_MILLISECONDS);
    });
    fireEvent.change(searchBox, { target: { value: "ama" } });
    rerender(
      <MemberSearchForm
        pageSize={DEFAULT_MEMBER_PAGE_SIZE}
        filters={{ ...EMPTY_MEMBER_LIST_FILTERS, search: "am" }}
        options={FAKE_FILTER_OPTIONS}
        canSeeArchived
      />,
    );

    expect(screen.getByRole("searchbox", { name: "Search" })).toHaveValue("ama");
  });

  it("should disable the auxiliary and area choices with a note when they could not load, keeping search and status", () => {
    render(
      <MemberSearchForm
        pageSize={DEFAULT_MEMBER_PAGE_SIZE}
        filters={EMPTY_MEMBER_LIST_FILTERS}
        options={null}
        canSeeArchived
      />,
    );

    const note = "These choices could not load. Reload the page to try again.";
    for (const name of ["Auxiliary", "Area"]) {
      const select = screen.getByRole("combobox", { name });
      expect(select).toBeDisabled();
      expect(select).toHaveAccessibleDescription(note);
    }
    expect(screen.getByRole("combobox", { name: "Status" })).toBeEnabled();
    expect(screen.getByRole("searchbox", { name: "Search" })).toBeEnabled();
  });

  it("should say when only the first page of areas is listed", () => {
    render(
      <MemberSearchForm
        pageSize={DEFAULT_MEMBER_PAGE_SIZE}
        filters={EMPTY_MEMBER_LIST_FILTERS}
        options={{ ...FAKE_FILTER_OPTIONS, hasMoreAreas: true }}
        canSeeArchived
      />,
    );

    expect(screen.getByRole("combobox", { name: "Area" })).toHaveAccessibleDescription(
      "Only the first 1 areas are listed.",
    );
    expect(screen.getByRole("combobox", { name: "Auxiliary" })).not.toHaveAccessibleDescription();
  });

  it("should show an area or auxiliary from the URL that is no longer offered instead of All", () => {
    const UNLISTED_ID = "00000000-0000-4000-8000-0000000000ff";
    renderForm({ ...EMPTY_MEMBER_LIST_FILTERS, areaId: UNLISTED_ID, departmentId: UNLISTED_ID });

    expect(filterField("Area")).toHaveTextContent("Area no longer listed");
    expect(filterField("Auxiliary")).toHaveTextContent("Auxiliary no longer listed");
  });

  it("should not invent a choice when the choices could not load", () => {
    render(
      <MemberSearchForm
        pageSize={DEFAULT_MEMBER_PAGE_SIZE}
        filters={{ ...EMPTY_MEMBER_LIST_FILTERS, areaId: FAKE_NORTH_AREA_ID }}
        options={null}
        canSeeArchived
      />,
    );

    expect(filterField("Area")).not.toHaveTextContent("Area no longer listed");
  });
});
