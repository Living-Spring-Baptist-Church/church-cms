import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  MAX_VISIBLE_TOASTS,
  dismissAllToasts,
  readServerToasts,
  showToast,
} from "#helpers/toast-store";

import { TOAST_DURATION_MILLISECONDS } from "./toast-item";
import { Toaster } from "./toaster";

function renderToaster() {
  render(
    <Toaster regionLabel="Notifications" dismissLabel="Dismiss">
      <p>Page</p>
    </Toaster>,
  );
  return screen.getByRole("region", { name: "Notifications" });
}

afterEach(() => {
  vi.useRealTimers();
  act(() => {
    dismissAllToasts();
  });
});

describe("Toaster", () => {
  it("should render the page and an empty polite live region", () => {
    const region = renderToaster();

    expect(screen.getByText("Page")).toBeInTheDocument();
    expect(within(region).getByRole("list")).toHaveAttribute("aria-live", "polite");
    expect(within(region).queryAllByRole("listitem")).toHaveLength(0);
  });

  it("should show a success toast with a dismiss button", () => {
    const region = renderToaster();

    act(() => {
      showToast("Member saved");
    });

    const toast = within(region).getByRole("listitem");
    expect(toast).toHaveTextContent("Member saved");
    expect(within(toast).getByRole("button", { name: "Dismiss" })).toBeInTheDocument();
    expect(toast.querySelector("[data-slot='alert']")).toHaveClass("border-success");
  });

  it("should style an error toast as destructive", () => {
    const region = renderToaster();

    act(() => {
      showToast("Not saved", "error");
    });

    expect(within(region).getByRole("listitem").querySelector("[data-slot='alert']")).toHaveClass(
      "border-destructive",
    );
  });

  it("should remove a toast when its dismiss button is pressed", async () => {
    const region = renderToaster();
    act(() => {
      showToast("Member saved");
    });

    await userEvent.click(within(region).getByRole("button", { name: "Dismiss" }));

    expect(within(region).queryAllByRole("listitem")).toHaveLength(0);
  });

  it("should dismiss itself after the toast duration", () => {
    vi.useFakeTimers();
    const region = renderToaster();
    act(() => {
      showToast("Member saved");
    });

    act(() => {
      vi.advanceTimersByTime(TOAST_DURATION_MILLISECONDS);
    });

    expect(within(region).queryAllByRole("listitem")).toHaveLength(0);
  });

  it("should stay while the pointer is on it and leave once the pointer goes", () => {
    vi.useFakeTimers();
    const region = renderToaster();
    act(() => {
      showToast("Member saved");
    });
    const toast = within(region).getByRole("listitem");

    fireEvent.mouseEnter(toast);
    act(() => {
      vi.advanceTimersByTime(TOAST_DURATION_MILLISECONDS);
    });
    expect(within(region).getAllByRole("listitem")).toHaveLength(1);

    fireEvent.mouseLeave(toast);
    act(() => {
      vi.advanceTimersByTime(TOAST_DURATION_MILLISECONDS);
    });
    expect(within(region).queryAllByRole("listitem")).toHaveLength(0);
  });

  it("should stay while focus is inside it", () => {
    vi.useFakeTimers();
    const region = renderToaster();
    act(() => {
      showToast("Member saved");
    });
    const dismissButton = within(region).getByRole("button", { name: "Dismiss" });

    fireEvent.focus(dismissButton);
    act(() => {
      vi.advanceTimersByTime(TOAST_DURATION_MILLISECONDS);
    });
    expect(within(region).getAllByRole("listitem")).toHaveLength(1);

    fireEvent.blur(dismissButton);
    act(() => {
      vi.advanceTimersByTime(TOAST_DURATION_MILLISECONDS);
    });
    expect(within(region).queryAllByRole("listitem")).toHaveLength(0);
  });

  it("should keep only the newest toasts when many arrive", () => {
    const region = renderToaster();

    act(() => {
      ["First", "Second", "Third", "Fourth"].forEach((message) => {
        showToast(message);
      });
    });

    const toasts = within(region).getAllByRole("listitem");
    expect(toasts).toHaveLength(MAX_VISIBLE_TOASTS);
    expect(toasts[0]).toHaveTextContent("Second");
  });

  it("should hide itself while a modal dialog is open", () => {
    expect(renderToaster()).toHaveClass("modal-open:hidden");
  });

  it("should have no toasts in the server render", () => {
    showToast("Member saved");

    expect(readServerToasts()).toEqual([]);
  });
});
