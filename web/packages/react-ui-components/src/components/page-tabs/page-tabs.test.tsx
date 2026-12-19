// SPDX-License-Identifier: GPL-3.0-or-later
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { segmentTrackInsetClass } from "../segmented-choice/segment-thumb";
import { PageTab, PageTabs } from "./page-tabs";

describe("PageTabs", () => {
  it("is a named navigation of links, the current one marked as the page", () => {
    render(
      <PageTabs aria-label="Services">
        <PageTab href="/smb">SMB/CIFS</PageTab>
        <PageTab href="/nfs" current>
          NFS
        </PageTab>
        <PageTab href="/ssh">SSH</PageTab>
      </PageTabs>,
    );
    const nav = screen.getByRole("navigation", { name: "Services" });
    expect(nav).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByRole("link", { name: "NFS" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "SMB/CIFS" })).not.toHaveAttribute(
      "aria-current",
    );
    // Not ARIA tabs: each view is an address of its own.
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
  });

  it("is reached link by link with Tab", async () => {
    const user = userEvent.setup();
    render(
      <PageTabs aria-label="Services">
        <PageTab href="/smb" current>
          SMB/CIFS
        </PageTab>
        <PageTab href="/nfs">NFS</PageTab>
      </PageTabs>,
    );
    await user.tab();
    expect(screen.getByRole("link", { name: "SMB/CIFS" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("link", { name: "NFS" })).toHaveFocus();
  });

  it("renders through the caller's link element", () => {
    render(
      <PageTabs aria-label="Services">
        <PageTab render={<a href="/routed" data-router="yes" />} current>
          SSH
        </PageTab>
      </PageTabs>,
    );
    const link = screen.getByRole("link", { name: "SSH" });
    expect(link).toHaveAttribute("data-router", "yes");
    expect(link).toHaveAttribute("aria-current", "page");
  });

  it("fills the current tab inside the bar's edge, and moves the fill to a new current tab", () => {
    const tabs = (current: "smb" | "nfs") => (
      <PageTabs aria-label="Shares">
        <PageTab href="/smb" current={current === "smb"}>
          SMB/CIFS
        </PageTab>
        <PageTab href="/nfs" current={current === "nfs"}>
          NFS
        </PageTab>
      </PageTabs>
    );
    const { container, rerender } = render(tabs("smb"));
    const nav = screen.getByRole("navigation", { name: "Shares" });
    expect(nav.querySelector("ul")).toHaveClass(segmentTrackInsetClass);
    const thumb = container.querySelector<HTMLElement>(
      '[data-slot="page-tabs-thumb"]',
    );
    expect(thumb).toHaveClass("bg-selected-fill", "rounded-control-thumb");
    expect(thumb?.dataset.shown).toBe("true");
    rerender(tabs("nfs"));
    expect(thumb?.dataset.shown).toBe("true");
    expect(screen.getByRole("link", { name: "NFS" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("drawn again under the same name a moment later (another route), starts from the last tab and slides", () => {
    const first = render(
      <PageTabs aria-label="Disk health">
        <PageTab href="/overview" current>
          Overview
        </PageTab>
        <PageTab href="/tests">Self-tests</PageTab>
      </PageTabs>,
    );
    first.unmount();
    const { container } = render(
      <PageTabs aria-label="Disk health">
        <PageTab href="/overview">Overview</PageTab>
        <PageTab href="/tests" current>
          Self-tests
        </PageTab>
      </PageTabs>,
    );
    const thumb = container.querySelector<HTMLElement>(
      '[data-slot="page-tabs-thumb"]',
    );
    // Sliding is on from the first drawing: it moves from where the last bar left it.
    expect(thumb?.dataset.moved).toBe("true");
  });

  it("shows a bar with no remembered tab without a slide", () => {
    const { container } = render(
      <PageTabs aria-label="Kind of certificate">
        <PageTab href="/https" current>
          HTTPS
        </PageTab>
      </PageTabs>,
    );
    const thumb = container.querySelector<HTMLElement>(
      '[data-slot="page-tabs-thumb"]',
    );
    expect(thumb?.dataset.moved).not.toBe("true");
  });
});
