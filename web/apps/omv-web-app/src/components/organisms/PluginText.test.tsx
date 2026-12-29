// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin's text page drawn as a report (slice 16), through the whole app on the mock: the ZFS
// plugin's ARC Stats page (zfs.getArcStats answers arc_summary's text, its lines joined with "\n\r"),
// "Show as text" for the text as it came, and the FTP page, whose text is not a report, as text.
import { replyOf } from "@atrium-ui/react-api-omv/mocks";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http } from "msw";
import { describe, expect, it } from "vitest";
import { answerPlugins } from "../../test/plugins.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { server } from "../../test/server.ts";

const LONG = { timeout: 8000 };

async function open(path: string) {
  const view = await renderApp({ scenario: "admin", signedIn: true, path });
  answerPlugins({ session: view.mock });
  return view;
}

describe("PluginText", () => {
  it("draws arc_summary's text as a report, and shows the text as it came on request", async () => {
    const user = userEvent.setup();
    await open("/add-ons/zfs/arcstats");
    const report = await screen.findByRole(
      "group",
      { name: "ARC Stats report" },
      LONG,
    );
    const size = within(report).getByRole("region", {
      name: "ARC size (current)",
    });
    // The heading's own figures stand beside it; its rows are label and value pairs.
    // The mock's current size follows its live memory (mocks/zfsPluginAnswers.ts).
    expect(size).toHaveTextContent(/^ARC size \(current\)[\d.]+ %[\d.]+ GiB/u);
    const target = within(size).getByText("Target size (adaptive)");
    expect(target.tagName).toBe("DT");
    expect(target.nextElementSibling).toHaveTextContent("50.0 %7.8 GiB");
    expect(
      within(report).getByRole("heading", { level: 2, name: "Tunables" }),
    ).toBeVisible();
    expect(
      within(report).getByText("spl_hostid_path").nextElementSibling,
    ).toHaveTextContent("/etc/hostid");
    expect(screen.queryByLabelText("ARC Stats output")).toBeNull();
    expect(screen.getByRole("button", { name: "Copy" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Read again" })).toBeVisible();

    const asText = screen.getByRole("button", { name: "Show as text" });
    expect(asText).toHaveAttribute("aria-pressed", "false");
    await user.click(asText);
    expect(asText).toHaveAttribute("aria-pressed", "true");
    const output = screen.getByLabelText("ARC Stats output");
    expect(output.tagName).toBe("PRE");
    // The plugin's "\n\r" line ends are shown, and copied, as plain line ends.
    expect(output.textContent).not.toContain("\r");
    expect(output.textContent).toMatch(
      /^ARC size \(current\): {20,}[\d.]+ % +[\d.]+ GiB$/mu,
    );
    expect(
      screen.queryByRole("group", { name: "ARC Stats report" }),
    ).toBeNull();

    await user.click(asText);
    expect(
      screen.getByRole("group", { name: "ARC Stats report" }),
    ).toBeVisible();
  });

  it("shows text that is not a report as it came, with no choice to make", async () => {
    await open("/add-ons/ftp/diagnostics-services-ftp");
    const output = await screen.findByLabelText("FTP output", {}, LONG);
    expect(output.tagName).toBe("PRE");
    expect(screen.queryByRole("button", { name: "Show as text" })).toBeNull();
  });

  it("draws markup in a report as the text it is", async () => {
    const view = await renderApp({
      scenario: "admin",
      signedIn: true,
      path: "/add-ons/zfs/arcstats",
    });
    answerPlugins({ session: view.mock });
    server.use(
      http.post("*/rpc.php", async ({ request }) => {
        const body = (await request.clone().json()) as { method?: string };
        return body.method === "getArcStats"
          ? replyOf({
              status: 200,
              value: [
                "Report:",
                '    <img src=x onerror="alert(1)">:  <script>x</script>',
                "    Used:  50 %  1 GiB",
                "    Free:  50 %  1 GiB",
                "Other:",
                "    a:  1",
                "    b:  2",
              ].join("\n\r"),
            })
          : undefined;
      }),
    );
    const report = await screen.findByRole(
      "group",
      { name: "ARC Stats report" },
      LONG,
    );
    expect(
      within(report).getByText('<img src=x onerror="alert(1)">'),
    ).toBeVisible();
    expect(within(report).getByText("<script>x</script>")).toBeVisible();
    expect(report.querySelector("img, script")).toBeNull();
  });
});
