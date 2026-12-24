// SPDX-License-Identifier: GPL-3.0-or-later
// Diagnostics > Report through the whole app on MSW: nothing is asked for when the page opens (UI-4),
// the caution comes before the button, the busy state while the server makes the report, the report
// as unwrapped text (UI-2) with copy and "Save as file" (a blob named after the host and the day),
// "Make it again", the failure with the server's message and "Try again", an empty report, and a
// normal user kept off the page without a call.
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import { screen, waitFor, within } from "@testing-library/react";
import { http } from "msw";
import { describe, expect, it, vi } from "vitest";
import { isoDay } from "../../report/reportFile.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls, server } from "../../test/server.ts";

const REPORT = CONTRACT_EXAMPLES.systemGetDiagnosticReport.report.value;

async function report(options: Parameters<typeof renderApp>[0] = {}) {
  const app = await renderApp({
    signedIn: true,
    path: "/diagnostics/report",
    ...options,
  });
  await screen.findByRole("heading", { level: 1, name: "Report" });
  return app;
}

const reads = () =>
  seenCalls.filter((c) => c.call === "System.getDiagnosticReport");

/** Holds every report call until `release()`, as a NAS that takes its time to run omv-sysinfo. */
function holdReports() {
  const wake: ((value: unknown) => void)[] = [];
  const held = new Promise((resolve) => {
    wake.push(resolve);
  });
  server.use(
    http.post("*/rpc.php", async ({ request }) => {
      const body = (await request.clone().json()) as { method?: unknown };
      if (body.method === "getDiagnosticReport") {
        await held;
      }
      return undefined;
    }),
  );
  return () => {
    wake[0]?.(undefined);
  };
}

describe("Report", () => {
  it("does not make the report when the page opens, and puts the caution before the button", async () => {
    await report();
    const make = screen.getByRole("button", { name: "Make the report" });
    const caution = screen.getByText("The report hides nothing");
    expect(
      caution.compareDocumentPosition(make) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      screen.getByText(
        "It shows the host name, the IP and MAC addresses of this NAS and the addresses of the computers connected to it. Read it before you post it in a public forum.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /^The report lists the software versions, network settings/u,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Diagnostic report" })).toBe(
      null,
    );
    // Give a stray read on open the chance to happen.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(callNames()).not.toContain("System.getDiagnosticReport");
  });

  it("says it is busy while the server makes the report, then shows it as a report, and as text", async () => {
    const { user } = await report();
    const release = holdReports();
    const make = screen.getByRole("button", { name: "Make the report" });
    await user.click(make);
    expect(
      await screen.findByText("Making the report. This can take a minute."),
    ).toHaveAttribute("role", "status");
    expect(make).toHaveAttribute("aria-busy", "true");
    expect(reads()).toHaveLength(1);
    expect(reads()[0]?.background).toBe(false);

    release();
    const drawn = await screen.findByRole("group", {
      name: "Diagnostic report",
    });
    // Its ruled titles are headings; its values, tables and blocks under them.
    expect(
      within(drawn).getByRole("heading", { name: "OS/Debian information" }),
    ).toBeVisible();
    expect(
      within(drawn).getByText("Distributor ID").nextElementSibling,
    ).toHaveTextContent("Debian");
    expect(
      within(drawn).getByRole("group", { name: "Hostname: lines as printed" }),
    ).toHaveTextContent("nas.example.org");
    expect(screen.getByText(/^Made at /u)).toHaveAttribute("role", "status");
    // The same button, now to make it again, keeps the focus.
    const again = screen.getByRole("button", { name: "Make it again" });
    expect(again).toBe(make);
    expect(again).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Show as text" }));
    const output = screen.getByRole("region", { name: "Diagnostic report" });
    expect(output).toHaveTextContent("= OS/Debian information");
    expect(output).toHaveTextContent("nas.example.org");
    // Columns keep their width: the block scrolls sideways instead of wrapping.
    expect(output).toHaveAttribute("data-wrap", "false");
    // One element a line, blank lines kept.
    expect(output.querySelectorAll('[data-slot="task-log-line"]')).toHaveLength(
      REPORT.split("\n").length,
    );
  });

  it("copies the whole report as the server sent it", async () => {
    // happy-dom has no secure context; the browser the interface runs in does.
    Object.defineProperty(window, "isSecureContext", {
      configurable: true,
      value: true,
    });
    const { user } = await report();
    const writeText = vi.spyOn(navigator.clipboard, "writeText");
    await user.click(screen.getByRole("button", { name: "Make the report" }));
    await screen.findByRole("group", { name: "Diagnostic report" });
    await user.click(screen.getByRole("button", { name: "Copy the report" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(REPORT));
    expect(await screen.findByText("Report copied")).toBeInTheDocument();
  });

  it("saves the report as a file named after the host and the day, made in the browser", async () => {
    const createObjectURL = vi.fn((blob: Blob) => {
      saved.push(blob);
      return "blob:report";
    });
    const saved: Blob[] = [];
    vi.stubGlobal(
      "URL",
      Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }),
    );
    const clicked: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push(this.download);
    });
    try {
      const { user } = await report();
      await user.click(screen.getByRole("button", { name: "Make the report" }));
      await screen.findByRole("group", { name: "Diagnostic report" });
      const callsBefore = seenCalls.length;
      await user.click(screen.getByRole("button", { name: "Save as file" }));
      await waitFor(() => expect(clicked).toHaveLength(1));
      expect(clicked[0]).toBe(`omv-report-nas-${isoDay(new Date())}.txt`);
      expect(await saved[0]?.text()).toBe(REPORT);
      // Nothing is fetched for the file.
      expect(seenCalls.length).toBe(callsBefore);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("makes the report again on request", async () => {
    let value = "First report";
    const { user } = await report({
      answers: {
        systemGetDiagnosticReport: () => ({ status: 200, value }),
      },
    });
    await user.click(screen.getByRole("button", { name: "Make the report" }));
    const output = await screen.findByRole("region", {
      name: "Diagnostic report",
    });
    expect(output).toHaveTextContent("First report");
    value = "Second report";
    await user.click(screen.getByRole("button", { name: "Make it again" }));
    await waitFor(() => expect(output).toHaveTextContent("Second report"));
    expect(reads()).toHaveLength(2);
  });

  it("says plainly when the report cannot be made, with the server's message, and tries again", async () => {
    let fail = true;
    const { user } = await report({
      answers: {
        systemGetDiagnosticReport: () => (fail ? "scriptFailed" : "report"),
      },
    });
    await user.click(screen.getByRole("button", { name: "Make the report" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Cannot make the report.");
    expect(alert).toHaveTextContent(
      "/usr/share/openmediavault/sysinfo/modules.d/30-mdadm exited with return code 1",
    );
    expect(alert).not.toHaveTextContent("mock trace");
    // Not asked for again on its own.
    expect(reads()).toHaveLength(1);
    fail = false;
    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("group", { name: "Diagnostic report" }),
    ).toHaveTextContent("Hostname");
    expect(reads()).toHaveLength(2);
  });

  it("fails in the mock's failing scenario", async () => {
    const { user } = await report({ scenario: "reportFails" });
    await user.click(screen.getByRole("button", { name: "Make the report" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Cannot make the report.",
    );
  });

  it("shows markup in the report as text", async () => {
    const hostile =
      '<img src=x onerror="alert(1)">\n<script>alert(2)</script>\n\u202Egnp.exe';
    const { user } = await report({
      answers: {
        systemGetDiagnosticReport: { status: 200, value: hostile },
      },
    });
    await user.click(screen.getByRole("button", { name: "Make the report" }));
    const output = await screen.findByRole("region", {
      name: "Diagnostic report",
    });
    expect(output).toHaveTextContent('<img src=x onerror="alert(1)">');
    expect(output).toHaveTextContent("<script>alert(2)</script>");
    expect(output.querySelector("img, script")).toBeNull();
    // The bidirectional override is removed.
    expect(output.textContent).not.toContain("\u202E");
  });

  it("says so when the report is empty", async () => {
    const { user } = await report({
      answers: { systemGetDiagnosticReport: { status: 200, value: "" } },
    });
    await user.click(screen.getByRole("button", { name: "Make the report" }));
    expect(await screen.findByText("The report is empty.")).toBeInTheDocument();
  });

  it("refuses a normal user without asking for anything", async () => {
    await renderApp({
      signedIn: true,
      scenario: "user",
      path: "/diagnostics/report",
    });
    expect(await screen.findByText(/only administrators/i)).toBeInTheDocument();
    expect(callNames()).not.toContain("System.getDiagnosticReport");
  });
});
