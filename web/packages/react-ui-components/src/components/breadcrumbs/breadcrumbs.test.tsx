// SPDX-License-Identifier: GPL-3.0-or-later
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BreadcrumbItem, Breadcrumbs } from "./breadcrumbs";

describe("Breadcrumbs", () => {
  it("is a named navigation holding one link to the parent page, with no separator", () => {
    const { container } = render(
      <Breadcrumbs aria-label="Breadcrumb">
        <BreadcrumbItem href="/storage/shared-folders">
          Shared folders
        </BreadcrumbItem>
      </Breadcrumbs>,
    );
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(
      within(nav).getByRole("link", { name: "Shared folders" }),
    ).toHaveAttribute("href", "/storage/shared-folders");
    expect(within(nav).getAllByRole("link")).toHaveLength(1);
    expect(within(nav).getAllByRole("listitem")).toHaveLength(1);
    expect(nav).toHaveTextContent(/^Shared folders$/);
    expect(container.querySelector("svg")).toBeNull();
  });

  it("shows the whole trail in order, a chevron between, and never the current page", () => {
    render(
      <Breadcrumbs aria-label="Breadcrumb">
        <BreadcrumbItem href="/storage/zfs">ZFS</BreadcrumbItem>
        <BreadcrumbItem href="/storage/zfs/tank">tank</BreadcrumbItem>
        <BreadcrumbItem current>Add a file system</BreadcrumbItem>
      </Breadcrumbs>,
    );
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    const list = within(nav).getByRole("list");
    expect(list.tagName).toBe("OL");
    expect(
      within(list)
        .getAllByRole("link")
        .map((a) => [a.textContent, a.getAttribute("href")]),
    ).toEqual([
      ["ZFS", "/storage/zfs"],
      ["tank", "/storage/zfs/tank"],
    ]);
    expect(screen.queryByText("Add a file system")).toBeNull();
    expect(nav.querySelector("[aria-current]")).toBeNull();
    // One separator between two pages: a picture only, flipped for right to left.
    const separators = nav.querySelectorAll(
      '[data-slot="breadcrumb-separator"]',
    );
    expect(separators).toHaveLength(1);
    expect(separators[0]).toHaveAttribute("aria-hidden", "true");
    expect(separators[0]?.getAttribute("class")).toContain("rtl:-scale-x-100");
    expect(within(list).getAllByRole("listitem")[1]?.firstElementChild).toBe(
      separators[0],
    );
  });

  it("gives each page a taller target without growing the header", () => {
    render(
      <Breadcrumbs aria-label="Breadcrumb">
        <BreadcrumbItem href="/storage/zfs" className="extra">
          ZFS
        </BreadcrumbItem>
      </Breadcrumbs>,
    );
    const link = screen.getByRole("link", { name: "ZFS" });
    expect(link).toHaveAttribute("data-slot", "breadcrumb-item");
    expect(link).toHaveClass(
      "py-0.5",
      "-my-0.5",
      "pointer-coarse:py-2",
      "pointer-coarse:-my-2",
      "no-underline",
      "hover:underline",
      "focus-visible:underline",
      "[overflow-wrap:anywhere]",
      "extra",
    );
  });

  it("renders through the caller's link element", () => {
    render(
      <Breadcrumbs aria-label="Breadcrumb">
        <BreadcrumbItem render={<a href="/routed" data-router="yes" />}>
          Disk health
        </BreadcrumbItem>
        <BreadcrumbItem current>Set up monitoring</BreadcrumbItem>
      </Breadcrumbs>,
    );
    expect(screen.getByRole("link", { name: "Disk health" })).toHaveAttribute(
      "data-router",
      "yes",
    );
  });

  it("renders nothing when there is no page above to link to", () => {
    const { container } = render(
      <Breadcrumbs aria-label="Breadcrumb">
        <BreadcrumbItem current>Disks</BreadcrumbItem>
      </Breadcrumbs>,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
