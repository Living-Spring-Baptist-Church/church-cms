import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Table } from "./table";
import { TableBody } from "./table-body";
import { TableCaption } from "./table-caption";
import { TableCell } from "./table-cell";
import { TableHead } from "./table-head";
import { TableHeader } from "./table-header";
import { TableRow } from "./table-row";

type SampleTableProps = {
  scrollLabel?: string;
};

function SampleTable({ scrollLabel }: SampleTableProps) {
  return (
    <Table scrollLabel={scrollLabel} className="min-w-full">
      <TableCaption>Sunday services</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead scope="col">Service</TableHead>
          <TableHead scope="col">Headcount</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableHead scope="row">First service</TableHead>
          <TableCell>120</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  );
}

describe("Table", () => {
  it("should render a real table named by its caption", () => {
    render(<SampleTable />);

    expect(screen.getByRole("table", { name: "Sunday services" })).toHaveClass("min-w-full");
    expect(screen.getByRole("columnheader", { name: "Service" })).toHaveAttribute("scope", "col");
    expect(screen.getByRole("rowheader", { name: "First service" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "120" })).toBeInTheDocument();
  });

  it("should not add a focus stop when no scroll label is given", () => {
    render(<SampleTable />);

    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("should make the scroll container a named, focusable region when a scroll label is given", () => {
    render(<SampleTable scrollLabel="Services, scrolls sideways" />);

    const region = screen.getByRole("region", { name: "Services, scrolls sideways" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(region).toContainElement(screen.getByRole("table"));
  });
});
