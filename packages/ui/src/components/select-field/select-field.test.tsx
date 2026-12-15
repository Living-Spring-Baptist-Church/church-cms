import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { chooseSelectOption, openSelectOptions } from "#test/select-field-helpers";

import { SelectField } from "./select-field";

const OPTIONS = [
  { value: "usher", label: "Usher" },
  { value: "pastor", label: "Pastor" },
];

describe("SelectField", () => {
  it("should label the field, show the placeholder and list it first", async () => {
    const user = userEvent.setup();
    render(<SelectField label="Role" options={OPTIONS} placeholder="Choose a role" />);

    const field = screen.getByRole("combobox", { name: "Role" });
    expect(field).toHaveTextContent("Choose a role");
    expect(await openSelectOptions(user, field)).toEqual(["Choose a role", "Usher", "Pastor"]);
  });

  it("should start on the first option without a placeholder and let the user choose", async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    render(<SelectField label="Role" name="role" options={OPTIONS} onChange={handleChange} />);

    const field = screen.getByRole("combobox", { name: "Role" });
    expect(field).toHaveTextContent("Usher");

    await chooseSelectOption(user, field, "Pastor");

    expect(field).toHaveTextContent("Pastor");
    expect(handleChange).toHaveBeenCalledWith({ target: { name: "role", value: "pastor" } });
  });

  it("should give an empty string when the placeholder is chosen again", async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    render(
      <SelectField
        label="Status"
        options={OPTIONS}
        placeholder="All"
        value="usher"
        onChange={handleChange}
      />,
    );

    await chooseSelectOption(user, screen.getByRole("combobox", { name: "Status" }), "All");

    expect(handleChange).toHaveBeenCalledWith({ target: { name: "", value: "" } });
  });

  it("should show the controlled value and mark it chosen in the open list", async () => {
    const user = userEvent.setup();
    render(<SelectField label="Role" options={OPTIONS} value="pastor" placeholder="Any" />);

    const field = screen.getByRole("combobox", { name: "Role" });
    expect(field).toHaveTextContent("Pastor");

    await user.click(field);

    expect(await screen.findByRole("option", { name: "Pastor" })).toHaveAttribute(
      "data-state",
      "checked",
    );
    expect(screen.getByRole("option", { name: "Usher" })).toHaveAttribute(
      "data-state",
      "unchecked",
    );
  });

  it("should link the hint and show the error with the field marked invalid", () => {
    render(
      <SelectField label="Department" options={OPTIONS} hint="Pick one" error="Choose one." />,
    );

    const field = screen.getByRole("combobox", { name: "Department" });
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).toHaveAccessibleDescription("Pick one Choose one.");
  });

  it("should use a given id and stay shut when disabled", async () => {
    const user = userEvent.setup();
    render(<SelectField label="Role" options={OPTIONS} id="role-select" disabled />);

    const field = screen.getByRole("combobox", { name: "Role" });
    expect(field).toHaveAttribute("id", "role-select");
    expect(field).toBeDisabled();

    await user.click(field);

    expect(screen.queryByRole("option")).not.toBeInTheDocument();
  });
});

describe("SelectField closed label", () => {
  it("should put the chosen label in the server HTML, before any script runs", () => {
    const markup = renderToString(
      <SelectField label="Role" options={OPTIONS} value="pastor" placeholder="Any" />,
    );

    expect(markup).toContain("Pastor");
  });

  it("should show the placeholder, not a blank box, for a value no option matches", () => {
    render(<SelectField label="Area" options={[]} value="gone" placeholder="All areas" disabled />);

    expect(screen.getByRole("combobox", { name: "Area" })).toHaveTextContent("All areas");
  });

  it("should report when focus leaves the field", async () => {
    const user = userEvent.setup();
    const handleBlur = vi.fn();
    render(<SelectField label="Role" options={OPTIONS} onBlur={handleBlur} />);

    await user.click(screen.getByRole("combobox", { name: "Role" }));
    await user.keyboard("{Escape}");
    await user.tab();

    expect(handleBlur).toHaveBeenCalled();
  });
});

describe("SelectField open list", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should name the open list after the field's label", async () => {
    const user = userEvent.setup();
    render(<SelectField label="Role" options={OPTIONS} />);

    await user.click(screen.getByRole("combobox", { name: "Role" }));

    expect(await screen.findByRole("listbox", { name: "Role" })).toBeInTheDocument();
  });

  it("should let a long label wrap anywhere on its row, since Radix drops styles on the label text", async () => {
    const user = userEvent.setup();
    render(<SelectField label="Role" options={OPTIONS} />);

    await user.click(screen.getByRole("combobox", { name: "Role" }));

    expect(await screen.findByRole("option", { name: "Pastor" })).toHaveClass("wrap-anywhere");
  });

  it("should close the list when the browser goes back or forward", async () => {
    const user = userEvent.setup();
    render(<SelectField label="Role" options={OPTIONS} />);
    await user.click(screen.getByRole("combobox", { name: "Role" }));
    expect(await screen.findByRole("listbox")).toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("should measure the room to keep clear at the bottom of the screen each time it opens", async () => {
    const user = userEvent.setup();
    const readStyle = vi.spyOn(window, "getComputedStyle");
    render(<SelectField label="Role" options={OPTIONS} />);
    expect(readStyle).not.toHaveBeenCalledWith(document.documentElement);

    await user.click(screen.getByRole("combobox", { name: "Role" }));

    expect(readStyle).toHaveBeenCalledWith(document.documentElement);
  });
});

describe("SelectField keyboard", () => {
  it("should open with the keyboard, move with the arrows and choose with Enter", async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    render(
      <SelectField label="Role" options={OPTIONS} defaultValue="usher" onChange={handleChange} />,
    );

    const field = screen.getByRole("combobox", { name: "Role" });
    field.focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("listbox")).toBeInTheDocument();

    await user.keyboard("{ArrowDown}{Enter}");

    expect(handleChange).toHaveBeenCalledWith({ target: { name: "", value: "pastor" } });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(field).toHaveFocus();
  });

  it("should close on Escape without changing the choice", async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    render(<SelectField label="Role" options={OPTIONS} onChange={handleChange} />);

    const field = screen.getByRole("combobox", { name: "Role" });
    await user.click(field);
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(handleChange).not.toHaveBeenCalled();
    expect(field).toHaveTextContent("Usher");
  });
});

describe("SelectField in a form", () => {
  it("should submit the chosen value under its name", async () => {
    const user = userEvent.setup();
    render(
      <form aria-label="Invite">
        <SelectField label="Role" name="role" options={OPTIONS} placeholder="Choose" />
      </form>,
    );
    const form = screen.getByRole("form", { name: "Invite" });
    expect(new FormData(form as HTMLFormElement).get("role")).toBe("");

    await chooseSelectOption(user, screen.getByRole("combobox", { name: "Role" }), "Pastor");

    expect(new FormData(form as HTMLFormElement).get("role")).toBe("pastor");
  });
});

describe("SelectField layout", () => {
  it("should stack the label over a full width field by default", () => {
    const { container } = render(<SelectField label="Role" options={OPTIONS} />);

    expect(container.querySelector("[data-slot='select-field']")).toHaveClass("flex-col");
    expect(screen.getByRole("combobox", { name: "Role" })).toHaveClass("w-full");
  });

  it("should put the label beside a narrow field when inline", () => {
    const { container } = render(
      <SelectField label="Per page" options={OPTIONS} layout="inline" />,
    );

    expect(container.querySelector("[data-slot='select-field']")).not.toHaveClass("flex-col");
    expect(screen.getByRole("combobox", { name: "Per page" })).toHaveClass("w-auto");
  });
});
