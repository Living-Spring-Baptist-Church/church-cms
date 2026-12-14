import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { buildMemberListRow } from "@test/member-list-fakes";

import { MemberCardList } from "./member-card-list";

describe("MemberCardList", () => {
  it("should list one card per person, named by their name", () => {
    render(
      <MemberCardList
        rows={[
          buildMemberListRow(),
          buildMemberListRow({ id: "second", fullName: "Kwabena Ansah", rowNumber: 2 }),
        ]}
      />,
    );

    const cards = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(cards).toHaveLength(2);
    expect(screen.getByRole("article", { name: "Kwabena Ansah" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Akua Appiah" })).toBeInTheDocument();
  });

  it("should read the S/N out as a row number, and show it as on the sheet", () => {
    render(<MemberCardList rows={[buildMemberListRow({ rowNumber: 31 })]} />);

    expect(screen.getByText("S/N 31")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByText("Row number 31")).toHaveClass("sr-only");
  });

  it("should show every column of the sheet in its order: S/N, name, then gender to status", () => {
    render(<MemberCardList rows={[buildMemberListRow({ status: "visitor", rowNumber: 12 })]} />);

    const card = screen.getByRole("article", { name: "Akua Appiah" });
    const terms = within(card)
      .getAllByRole("term")
      .map((term) => term.textContent);
    const definitions = within(card)
      .getAllByRole("definition")
      .map((definition) => definition.textContent);
    expect(card).toHaveTextContent(/^S\/N 12Row number 12Akua Appiah/);
    expect(terms).toEqual([
      "Gender",
      "Contact number",
      "Membership no.",
      "Auxiliary",
      "Area",
      "Status",
    ]);
    expect(definitions).toEqual([
      "female",
      "+233240000001",
      "0001",
      "Choir, WMU",
      "North Demo Area",
      "Visitor",
    ]);
  });

  it("should say what is missing instead of leaving it blank", () => {
    render(
      <MemberCardList
        rows={[
          buildMemberListRow({
            gender: null,
            phone: null,
            membershipNumber: null,
            auxiliaries: [],
          }),
        ]}
      />,
    );

    expect(screen.getAllByText("Not recorded")).toHaveLength(3);
    expect(screen.getByText("None")).toBeInTheDocument();
  });

  it("should let a name with one very long word wrap instead of widening the page", () => {
    const longName = "Adwoaakosuaabenaamaefuaakuaadjoaafuayaa Mensah";
    render(<MemberCardList rows={[buildMemberListRow({ fullName: longName })]} />);

    expect(screen.getByRole("heading", { level: 3, name: longName })).toHaveClass("break-words");
  });
});
