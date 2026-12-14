import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { buildMemberListRow } from "@test/member-list-fakes";

import { MemberTable } from "./member-table";

describe("MemberTable", () => {
  it("should be a real table named by its caption, with the sheet's columns in order and no S/N", () => {
    render(<MemberTable rows={[buildMemberListRow()]} />);

    const table = screen.getByRole("table", { name: "Members and visitors, sorted by last name" });
    const headers = within(table)
      .getAllByRole("columnheader")
      .map((header) => header.textContent);
    expect(headers).toEqual([
      "Name",
      "Gender",
      "Contact number",
      "Membership no.",
      "Auxiliary",
      "Area",
      "Status",
    ]);
    within(table)
      .getAllByRole("columnheader")
      .forEach((header) => {
        expect(header).toHaveAttribute("scope", "col");
      });
  });

  it("should show each row as on the sheet, with the name as the row header", () => {
    render(<MemberTable rows={[buildMemberListRow()]} />);

    const row = screen.getByRole("row", { name: /Akua Appiah/ });
    expect(within(row).getByRole("rowheader", { name: "Akua Appiah" })).toHaveAttribute(
      "scope",
      "row",
    );
    const cellTexts = within(row)
      .getAllByRole("cell")
      .map((cell) => cell.textContent);
    expect(cellTexts).toEqual([
      "female",
      "+233240000001",
      "0001",
      "Choir, WMU",
      "North Demo Area",
      "Active",
    ]);
  });

  it("should say Not recorded and None for missing details instead of leaving cells blank", () => {
    render(
      <MemberTable
        rows={[
          buildMemberListRow({
            gender: null,
            phone: null,
            membershipNumber: "  ",
            areaName: null,
            auxiliaries: [],
          }),
        ]}
      />,
    );

    expect(screen.getAllByText("Not recorded")).toHaveLength(4);
    expect(screen.getByRole("cell", { name: "None" })).toBeInTheDocument();
  });

  it("should shade the header row and keep the caption for screen readers only", () => {
    const { container } = render(<MemberTable rows={[buildMemberListRow()]} />);

    expect(container.querySelector("thead")).toHaveClass("bg-secondary");
    expect(container.querySelector("caption")).toHaveClass("sr-only");
  });

  it("should let keyboard users reach the scroll container", () => {
    render(<MemberTable rows={[buildMemberListRow()]} />);

    expect(screen.getByRole("region", { name: "Member list, scrolls sideways" })).toHaveAttribute(
      "tabindex",
      "0",
    );
  });
});
