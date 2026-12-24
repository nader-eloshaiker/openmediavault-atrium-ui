// SPDX-License-Identifier: GPL-3.0-or-later
// A command's output drawn as a report (slice 17): the report by default, "Show as text" for the text
// as it came (remembered for the kind of report), Copy of the text, a pool's tree with its states as
// status labels, and text that is not a report on the terminal block alone. Backend text stays text.
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import "../../services/i18n/index.ts";
import { useConsoleViewStore } from "../../stores/useConsoleViewStore.ts";
import { ConsoleReport } from "./ConsoleReport.tsx";

const POOL = String(
  CONTRACT_EXAMPLES.zfsGetObjectDetails.mirrorDegraded.value,
).replace(/\r/gu, "");

function show(text: string, view: "zfsPool" | "md" = "zfsPool") {
  return render(
    <ConsoleReport
      view={view}
      text={text}
      label="zpool status of pool tank"
      copyLabel="Copy report"
      copiedLabel="Copied"
      selectedLabel="Selected"
    />,
  );
}

afterEach(() => {
  useConsoleViewStore.setState({ asText: {} });
});

describe("ConsoleReport", () => {
  it("draws a pool's report: its values, its tree and its states as labels", () => {
    show(POOL);
    const report = screen.getByRole("group", {
      name: "zpool status of pool tank",
    });
    expect(
      within(report).getByRole("heading", {
        name: "Pool status (zpool status -v)",
      }),
    ).toBeVisible();
    expect(within(report).getByText("pool")).toBeVisible();
    const tree = within(report).getByRole("table");
    const rows = within(tree).getAllByRole("row");
    expect(
      within(rows[0] as HTMLElement)
        .getAllByRole("columnheader")
        .map((h) => h.textContent),
    ).toEqual(["NAME", "STATE", "READ", "WRITE", "CKSUM"]);
    expect(rows).toHaveLength(5);
    // A state is its word with its icon, the status label.
    const degraded = within(rows[1] as HTMLElement).getByText("DEGRADED");
    expect(degraded.closest("[data-slot=status-pill]")).toHaveAttribute(
      "data-status",
      "warning",
    );
    expect(
      within(rows[4] as HTMLElement)
        .getByText("OFFLINE")
        .closest("[data-slot=status-pill]"),
    ).toHaveAttribute("data-status", "stopped");
    // The tree's names stand deeper by depth.
    expect(within(rows[3] as HTMLElement).getAllByRole("cell")[0]).toHaveClass(
      "ps-11",
    );
    expect(
      screen.queryByRole("region", { name: "zpool status of pool tank" }),
    ).toBeNull();
  });

  it("shows the text as it came, and keeps that choice for the kind of report", async () => {
    const user = userEvent.setup();
    const { unmount } = show(POOL);
    const toggle = screen.getByRole("button", { name: "Show as text" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    const output = screen.getByRole("region", {
      name: "zpool status of pool tank",
    });
    expect(output).toHaveTextContent("errors: No known data errors");
    expect(screen.queryByRole("table")).toBeNull();
    unmount();
    // Another pool's report opens as text too; another kind of report does not.
    show(POOL).unmount();
    expect(useConsoleViewStore.getState().asText).toEqual({ zfsPool: true });
    show(POOL, "md");
    expect(
      screen.getByRole("button", { name: "Show as text" }),
    ).toHaveAttribute("aria-pressed", "false");
  });

  it("copies the text as it came", async () => {
    const user = userEvent.setup();
    Object.defineProperty(window, "isSecureContext", {
      configurable: true,
      value: true,
    });
    show(POOL);
    const writeText = vi.spyOn(navigator.clipboard, "writeText");
    await user.click(screen.getByRole("button", { name: "Copy report" }));
    await vi.waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(POOL);
    });
  });

  it("shows text that is not a report on the terminal block alone", () => {
    show("Service disabled\nNothing else to say.");
    expect(
      screen.getByRole("region", { name: "zpool status of pool tank" }),
    ).toHaveTextContent("Service disabled");
    expect(screen.queryByRole("button", { name: "Show as text" })).toBeNull();
  });

  it("draws zfs get's properties with where each value comes from, in two lists for a wide page", () => {
    const text = String(
      CONTRACT_EXAMPLES.zfsGetObjectDetails.filesystem.value,
    ).replace(/\r/gu, "");
    render(
      <ConsoleReport
        view="zfsFilesystem"
        text={text}
        label="Details of tank/media"
        copyLabel="Copy report"
        copiedLabel="Copied"
        selectedLabel="Selected"
      />,
    );
    const report = screen.getByRole("group", { name: "Details of tank/media" });
    const quota = within(report).getByText("quota", { selector: "dt" });
    expect(quota.nextElementSibling).toHaveTextContent(/^6G\s*local$/u);
    // About a hundred properties: read down two lists, the second carrying on from the first.
    const lists = quota.closest("dl")?.parentElement?.querySelectorAll("dl");
    expect(lists).toHaveLength(2);
  });

  it("keeps markup in the output as text", () => {
    const hostile = POOL.replace(
      "pool: tank",
      'pool: <img src=x onerror="alert(1)">',
    ).replace("ONLINE ", "<b>x</b> ");
    const { container } = show(hostile);
    expect(screen.getByText('<img src=x onerror="alert(1)">')).toBeVisible();
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("b")).toBeNull();
  });
});
