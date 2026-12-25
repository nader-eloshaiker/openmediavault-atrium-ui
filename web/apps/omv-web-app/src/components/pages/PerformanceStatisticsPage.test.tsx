// SPDX-License-Identifier: GPL-3.0-or-later
// Diagnostics > Performance statistics through the whole app on MSW (slice 24; UI-10): six
// route-backed tabs, OMV's graph pictures at the one address the transport builds, the period that
// holds on every tab, the interface and file system choices from OMV's list reads, a name the
// transport refuses shown as a note with no picture, statistics off, the loading, error and empty
// states, "Redraw graphs" as a task that reads the pictures again, and no call for a normal user.
import { act, screen, waitFor, within } from "@testing-library/react";
import { delay, http } from "msw";
import { describe, expect, it } from "vitest";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, server } from "../../test/server.ts";

async function graphs(
  path: string,
  options: Parameters<typeof renderApp>[0] = {},
) {
  const app = await renderApp({ signedIn: true, path, ...options });
  await screen.findByRole("heading", {
    level: 1,
    name: "Performance statistics",
  });
  return app;
}

const tabs = () => screen.getByRole("navigation", { name: "Graphs" });

/** The picture's address, read back as the parameters the transport wrote. */
function pictureOf(img: HTMLElement) {
  const url = new URL(img.getAttribute("src") ?? "", "http://nas.example");
  return {
    path: url.pathname,
    service: url.searchParams.get("service"),
    method: url.searchParams.get("method"),
    params: JSON.parse(url.searchParams.get("params") ?? "null") as unknown,
    time: Number(url.searchParams.get("time")),
  };
}

describe("Performance statistics", () => {
  it("opens on the CPU tab from the menu's address, with OMV's picture of the day", async () => {
    const { app } = await graphs("/diagnostics/performance-statistics");
    await waitFor(() =>
      expect(app.router.state.location.pathname).toBe(
        "/diagnostics/performance-statistics/cpu",
      ),
    );
    expect(within(tabs()).getByRole("link", { name: "CPU" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(
      within(tabs()).getByRole("link", { name: "File systems" }),
    ).toHaveAttribute("href", "/ui/diagnostics/performance-statistics/df");
    await waitFor(() =>
      expect(document.title).toBe(
        "CPU – Performance statistics – openmediavault",
      ),
    );
    const img = await screen.findByRole("img", {
      name: "Graph of CPU usage over the last day, drawn by openmediavault.",
    });
    expect(pictureOf(img)).toMatchObject({
      path: "/download.php",
      service: "Rrd",
      method: "getGraph",
      params: { kind: "cpu-0", period: "day" },
    });
    // The menu marks Performance statistics on every tab.
    expect(
      screen
        .getByRole("navigation", { name: "Main navigation" })
        .querySelector('[aria-current="page"]'),
    ).toHaveTextContent("Performance statistics");
    // Opening the page draws nothing (UI-4).
    expect(callNames()).not.toContain("Rrd.generate");
  });

  it("shows the chosen period, and keeps it on the next tab", async () => {
    const { user } = await graphs("/diagnostics/performance-statistics/load");
    await user.click(
      within(
        await screen.findByRole("radiogroup", { name: "Period" }),
      ).getByRole("radio", { name: "Week" }),
    );
    const img = await screen.findByRole("img", {
      name: "Graph of Load average over the last week, drawn by openmediavault.",
    });
    expect(pictureOf(img).params).toEqual({ kind: "load", period: "week" });
    expect(screen.getByText("Last week")).toBeInTheDocument();

    await user.click(within(tabs()).getByRole("link", { name: "Memory" }));
    const memory = await screen.findByRole("img", {
      name: "Graph of Memory usage over the last week, drawn by openmediavault.",
    });
    expect(pictureOf(memory).params).toEqual({
      kind: "memory",
      period: "week",
    });
  });

  it("chooses an interface, and shows a note with no picture for a name the transport does not send", async () => {
    const { user } = await graphs(
      "/diagnostics/performance-statistics/network-interfaces",
      { answers: { networkGetInterfaceList: "layers" } },
    );
    const choice = await screen.findByRole("radiogroup", { name: "Interface" });
    for (const name of ["bond0", "bond0.10", "enp2s0"]) {
      expect(within(choice).getByRole("radio", { name })).toBeInTheDocument();
    }
    expect(
      within(choice)
        .getAllByRole("radio")
        .map((r) => r.getAttribute("aria-checked")),
    ).toEqual(["true", "false", "false"]);
    expect(
      pictureOf(
        screen.getByRole("img", {
          name: "Graph of bond0 over the last day, drawn by openmediavault.",
        }),
      ).params,
    ).toEqual({ kind: "interface-bond0", period: "day" });

    await user.click(within(choice).getByRole("radio", { name: "bond0.10" }));
    expect(
      await screen.findByText("No graph on this page"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/The graph name of bond0\.10 has characters/u),
    ).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /^Graph of/u })).toBeNull();
  });

  it("names each file system, the system drive first, with its mount point", async () => {
    const { user } = await graphs("/diagnostics/performance-statistics/df", {
      answers: { fileSystemMgmtEnumerateMountedFilesystems: "withRoot" },
    });
    const choice = await screen.findByRole("radiogroup", {
      name: "File system",
    });
    const options = within(choice).getAllByRole("radio");
    expect(options[0]).toHaveTextContent("System");
    expect(options[0]).toBeChecked();
    expect(
      pictureOf(
        screen.getByRole("img", {
          name: "Graph of System over the last day, drawn by openmediavault.",
        }),
      ).params,
    ).toEqual({ kind: "df-root", period: "day" });
    expect(
      screen.getByText("/", { selector: "span.font-mono" }),
    ).toBeInTheDocument();

    await user.click(options[1]!);
    await waitFor(() =>
      expect(
        screen.getByText(
          "/srv/dev-disk-by-uuid-00000000-0000-4000-8000-000000000001",
        ),
      ).toBeInTheDocument(),
    );
    const img = screen.getByRole("img", { name: /^Graph of/u });
    expect(pictureOf(img).params).toEqual({
      kind: "df-srv-dev-disk-by-uuid-00000000-0000-4000-8000-000000000001",
      period: "day",
    });
  });

  it("says when no file system is mounted, and links to File systems", async () => {
    await graphs("/diagnostics/performance-statistics/df", {
      answers: { fileSystemMgmtEnumerateMountedFilesystems: "empty" },
    });
    expect(
      await screen.findByText(
        "There is no usage graph because no file system is mounted.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Open File systems" }),
    ).toHaveAttribute("href", "/ui/storage/filesystems");
    expect(screen.queryByRole("img", { name: /^Graph of/u })).toBeNull();
  });

  it("says when the interfaces cannot be read, with the server's message and Try again", async () => {
    await graphs("/diagnostics/performance-statistics/network-interfaces", {
      answers: {
        networkGetInterfaceList: {
          status: 500,
          message: "Cannot open netlink socket.",
        },
      },
    });
    expect(
      await screen.findByText("Cannot read the network interfaces."),
    ).toBeInTheDocument();
    expect(screen.getByText("Cannot open netlink socket.")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Try again" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /^Graph of/u })).toBeNull();
  });

  it("shows no graph while statistics are off, and points to Monitoring", async () => {
    await graphs("/diagnostics/performance-statistics/network-interfaces", {
      answers: { perfStatsGet: "disabled" },
    });
    expect(
      await screen.findByText("Performance statistics are off"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Turn them on in Monitoring" }),
    ).toHaveAttribute("href", "/ui/system/monitoring");
    expect(screen.queryByRole("img", { name: /^Graph of/u })).toBeNull();
    expect(screen.queryByRole("button", { name: "Redraw graphs" })).toBeNull();
    // Nothing is listed for graphs that are not shown.
    expect(callNames()).not.toContain("Network.getInterfaceList");
  });

  it("says it is reading while it does not know whether statistics are collected", async () => {
    const { app } = await renderApp({ signedIn: true, path: "/about" });
    // Answered after the scenario's own answers, so this one is asked first.
    server.use(
      http.post("*/rpc.php", async ({ request }) => {
        const body = (await request.clone().json()) as { service?: string };
        if (body.service === "PerfStats") {
          await delay("infinite");
        }
        return undefined;
      }),
    );
    await app.router.navigate({
      to: "/diagnostics/performance-statistics/uptime",
    });
    expect(
      await screen.findByText("Reading whether statistics are collected…"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /^Graph of/u })).toBeNull();
  });

  it("says when it cannot read whether statistics are collected", async () => {
    await graphs("/diagnostics/performance-statistics/uptime", {
      answers: { perfStatsGet: { status: 500, message: "Failed to read." } },
    });
    expect(
      await screen.findByText(
        "Cannot read whether openmediavault collects performance statistics.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Failed to read.")).toBeInTheDocument();
  });

  it("redraws the graphs as a task, then reads the pictures again", async () => {
    const { user } = await graphs("/diagnostics/performance-statistics/uptime");
    const before = pictureOf(
      await screen.findByRole("img", { name: /^Graph of System uptime/u }),
    ).time;
    // A second later, so the new time differs.
    await act(() => new Promise((resolve) => setTimeout(resolve, 1100)));
    await user.click(screen.getByRole("button", { name: "Redraw graphs" }));
    await waitFor(() => expect(callNames()).toContain("Rrd.generate"));
    expect(
      await screen.findByText(
        /^openmediavault drew the graphs at /u,
        {},
        {
          timeout: 4000,
        },
      ),
    ).toHaveAttribute("role", "status");
    const after = pictureOf(
      screen.getByRole("img", { name: /^Graph of System uptime/u }),
    ).time;
    expect(after).toBeGreaterThan(before);
    expect(callNames().filter((c) => c === "Rrd.generate")).toHaveLength(1);
  });

  it("refuses a normal user without reading anything", async () => {
    await renderApp({
      signedIn: true,
      scenario: "user",
      path: "/diagnostics/performance-statistics/cpu",
    });
    expect(await screen.findByText(/only administrators/i)).toBeInTheDocument();
    for (const call of [
      "PerfStats.get",
      "Network.getInterfaceList",
      "FileSystemMgmt.enumerateMountedFilesystems",
    ]) {
      expect(callNames()).not.toContain(call);
    }
    expect(screen.queryByRole("img", { name: /^Graph of/u })).toBeNull();
  });
});
