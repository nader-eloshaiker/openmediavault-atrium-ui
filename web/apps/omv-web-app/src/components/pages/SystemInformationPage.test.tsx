// SPDX-License-Identifier: GPL-3.0-or-later
// Diagnostics > System information through the whole app on MSW: the four lists from the captured
// System.getInformation reply, "Not reported" for a fact the reply leaves out and for that fact only,
// the facts copied as plain text lines, a failed read with "Try again", server text as text (UI-2),
// and a normal user kept off the page without a call (UI-4).
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import { getSystemGetInformationQueryKey } from "@atrium-ui/react-api-omv/generated";
import { act, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "../../test/renderApp.tsx";
import { seenCalls } from "../../test/server.ts";

const ADMIN = CONTRACT_EXAMPLES.systemGetInformation.admin.value;

async function systemInformation(options: Parameters<typeof renderApp>[0]) {
  const app = await renderApp({
    signedIn: true,
    path: "/diagnostics/system-information",
    ...options,
  });
  await screen.findByRole("heading", { level: 1, name: "System information" });
  return app;
}

/** The captured reply, with some fields changed: fixed, so the figures do not move between reads. */
const reply = (change: Record<string, unknown> = {}) => ({
  systemGetInformation: () => ({
    status: 200,
    value: { ...ADMIN, ...change },
  }),
});

const section = (name: string) => screen.getByRole("region", { name });

function fact(region: string, label: string) {
  const term = within(section(region)).getByText(label, { selector: "dt" });
  return term.nextElementSibling;
}

describe("System information", () => {
  it("shows the facts of the reply in four lists, with Not reported where the NAS gives none", async () => {
    await systemInformation({
      answers: reply({
        cpuModelName: "Intel(R) Celeron(R) N5105 @ 2.00GHz",
        cpuCores: 4,
        cpuMhz: 2800.012,
      }),
    });
    expect(
      await within(section("This NAS")).findByText("nas", { selector: "dd" }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
    ).toEqual(["This NAS", "Hardware", "Software", "Load and memory"]);

    expect(fact("This NAS", "Time on the NAS")).toHaveTextContent(
      "Thu Nov 19 11:50:29 2026",
    );
    expect(fact("This NAS", "Running for")).toHaveTextContent(
      "5 hours, 25 minutes",
    );
    expect(fact("Hardware", "Processor")).toHaveTextContent(
      "Intel(R) Celeron(R) N5105 @ 2.00GHz",
    );
    expect(fact("Hardware", "Processor cores")).toHaveTextContent("4");
    expect(fact("Hardware", "Clock speed")).toHaveTextContent("2,800 MHz");
    expect(fact("Hardware", "Memory")).toHaveTextContent("3.8 GiB");
    expect(fact("Software", "openmediavault version")).toHaveTextContent(
      "8.6.1-1 (Synchrony)",
    );
    expect(fact("Software", "Kernel")).toHaveTextContent(
      "Linux 6.12.117+deb13-arm64",
    );
    expect(
      within(section("Software")).getByRole("link", { name: "33 to install" }),
    ).toHaveAttribute("href", "/ui/system/updatemgmt");
    expect(fact("Software", "Restart")).toHaveTextContent("Not needed");
    expect(fact("Software", "Configuration changes")).toHaveTextContent(
      "All applied",
    );
    expect(fact("Load and memory", "Processor use")).toHaveTextContent("1%");
    expect(fact("Load and memory", "Average load")).toHaveTextContent(
      "1 min 0.04, 5 min 0.04, 15 min 0.00",
    );
    expect(
      within(section("Load and memory")).getByRole("meter"),
    ).toHaveAttribute(
      "aria-valuetext",
      "338.5\u00a0MiB of 3.8\u00a0GiB in use (9%)",
    );
    expect(fact("Load and memory", "Memory available")).toHaveTextContent(
      "3.5 GiB",
    );
    expect(screen.getByText(/^Updated every 10 seconds\./)).toBeInTheDocument();
    expect(screen.queryByText("Not reported")).toBeNull();
    // After the sign-in probe, every read is the shell's background one: the page adds none (UI-14).
    const reads = seenCalls.filter((c) => c.call === "System.getInformation");
    expect(reads.slice(1).every((c) => c.background)).toBe(true);
  });

  it("says Not reported for each fact the reply leaves out, and for that fact only", async () => {
    // The captured ARM board reports no processor model, cores or speed: the processor gets one row.
    // (`version` is always in an administrator's reply: it is what tells the role.)
    const { kernel: _kernel, loadAverage: _load, ...rest } = ADMIN;
    await systemInformation({
      answers: {
        systemGetInformation: () => ({ status: 200, value: rest }),
      },
    });
    await within(section("This NAS")).findByText("nas", { selector: "dd" });
    for (const [region, label] of [
      ["Hardware", "Processor"],
      ["Software", "Kernel"],
      ["Load and memory", "Average load"],
    ] as const) {
      expect(fact(region, label)).toHaveTextContent(/^Not reported$/);
    }
    expect(screen.getAllByText("Not reported")).toHaveLength(3);
    expect(
      within(section("Hardware"))
        .getAllByRole("term")
        .map((term) => term.textContent),
    ).toEqual(["Processor", "Memory"]);
    expect(fact("Software", "openmediavault version")).toHaveTextContent(
      "8.6.1-1 (Synchrony)",
    );
  });

  it("keeps the processor rows when the reply gives any of them, with Not reported for the rest", async () => {
    await systemInformation({ answers: reply({ cpuCores: 4 }) });
    await within(section("This NAS")).findByText("nas", { selector: "dd" });
    expect(
      within(section("Hardware"))
        .getAllByRole("term")
        .map((term) => term.textContent),
    ).toEqual(["Processor", "Processor cores", "Clock speed", "Memory"]);
    expect(fact("Hardware", "Processor")).toHaveTextContent(/^Not reported$/);
    expect(fact("Hardware", "Processor cores")).toHaveTextContent(/^4$/);
    expect(fact("Hardware", "Clock speed")).toHaveTextContent(/^Not reported$/);
  });

  it("copies the facts as plain text lines, Label: value, with one processor line when none is reported", async () => {
    const { user } = await systemInformation({
      answers: reply({ rebootRequired: true, configDirty: true }),
    });
    await within(section("This NAS")).findByText("nas", { selector: "dd" });
    await user.click(screen.getByRole("button", { name: "Copy as text" }));
    // The test browser has no clipboard (as over plain HTTP): the text is selected to copy by hand.
    const field = await screen.findByRole("textbox", { name: "Copy as text" });
    expect(field).toHaveFocus();
    expect((field as HTMLTextAreaElement).value).toBe(
      [
        "Name: nas",
        "Time on the NAS: Thu Nov 19 11:50:29 2026",
        "Running for: 5 hours, 25 minutes",
        "Processor: Not reported",
        "Memory: 3.8 GiB",
        "openmediavault version: 8.6.1-1 (Synchrony)",
        "Kernel: Linux 6.12.117+deb13-arm64",
        "Updates: 33 to install",
        "Restart: Needed to finish installing updates",
        "Configuration changes: Saved, waiting to be applied",
        "Processor use: 1%",
        "Average load: 1 min 0.04, 5 min 0.04, 15 min 0.00",
        "Memory in use: 338.5 MiB of 3.8 GiB in use (9%)",
        "Memory available: 3.5 GiB",
      ].join("\n"),
    );
    expect(
      screen.getByText("Selected. Press Ctrl+C to copy."),
    ).toBeInTheDocument();
  });

  it("copies every processor line when the reply gives the processor", async () => {
    const { user } = await systemInformation({
      answers: reply({
        cpuModelName: "Intel(R) Celeron(R) N5105 @ 2.00GHz",
        cpuCores: 4,
        cpuMhz: 2800,
      }),
    });
    await within(section("This NAS")).findByText("nas", { selector: "dd" });
    await user.click(screen.getByRole("button", { name: "Copy as text" }));
    const field = await screen.findByRole("textbox", { name: "Copy as text" });
    expect((field as HTMLTextAreaElement).value).toContain(
      [
        "Processor: Intel(R) Celeron(R) N5105 @ 2.00GHz",
        "Processor cores: 4",
        "Clock speed: 2,800 MHz",
        "Memory: 3.8 GiB",
      ].join("\n"),
    );
  });

  it("shows server text as text", async () => {
    await systemInformation({
      answers: reply({ hostname: "<b>nas</b>", kernel: "<img src=x>" }),
    });
    const name = await within(section("This NAS")).findByText("<b>nas</b>", {
      selector: "dd",
    });
    expect(name.querySelector("b")).toBeNull();
    expect(fact("Software", "Kernel")).toHaveTextContent("<img src=x>");
    expect(section("Software").querySelector("img")).toBeNull();
  });

  it("keeps the facts when a later read fails, says since when, and tries again in the foreground", async () => {
    let fail = false;
    const { app, user } = await systemInformation({
      answers: {
        systemGetInformation: () =>
          fail ? { status: 500, message: "uname failed." } : "admin",
      },
    });
    await within(section("This NAS")).findByText("nas", { selector: "dd" });
    fail = true;
    await act(() =>
      app.queryClient.invalidateQueries({
        queryKey: getSystemGetInformationQueryKey(),
      }),
    );
    expect(await screen.findByText(/^Not updated since /)).toBeInTheDocument();
    expect(fact("This NAS", "Name")).toHaveTextContent("nas");
    fail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByText(/^Updated every 10 seconds\./),
    ).toBeInTheDocument();
    expect(
      seenCalls.filter((c) => c.call === "System.getInformation").at(-1)
        ?.background,
    ).toBe(false);
  });

  it("says plainly when there is nothing read to show, with the server's message, and tries again", async () => {
    let fail = false;
    const { app, user } = await systemInformation({
      answers: {
        systemGetInformation: () =>
          fail ? { status: 500, message: "uname failed." } : "admin",
      },
    });
    await within(section("This NAS")).findByText("nas", { selector: "dd" });
    fail = true;
    // Signed in, the shell has always read it once; a reset empties the entry, as no sign-in does.
    await act(() =>
      app.queryClient.resetQueries({
        queryKey: getSystemGetInformationQueryKey(),
      }),
    );
    const alert = await screen.findByRole("alert", {}, { timeout: 5000 });
    expect(alert).toHaveTextContent("Cannot read the system information.");
    expect(alert).toHaveTextContent("uname failed.");
    expect(screen.queryByRole("region", { name: "This NAS" })).toBeNull();
    fail = false;
    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(
      await within(section("This NAS")).findByText("nas", { selector: "dd" }),
    ).toBeInTheDocument();
  });

  it("refuses a normal user", async () => {
    await renderApp({
      signedIn: true,
      scenario: "user",
      path: "/diagnostics/system-information",
    });
    expect(await screen.findByText(/only administrators/i)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Copy as text" }),
    ).not.toBeInTheDocument();
  });
});
