// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import {
  BASE_PAGE_SETUPS,
  indexWithCorrections,
  pageSetupOf,
  setCorrections,
  statusOf,
  type PageSetupCorrections,
} from "./pageSetupScenarios.ts";
import { PLUGIN_INDEX } from "./pluginScenarios.ts";

const USB = "openmediavault-usbbackup";
const usb = BASE_PAGE_SETUPS[USB]!;

/** The USB backup page setup with its delete lowered to `kind`. */
function lowered(kind: "access" | "none") {
  const doc = structuredClone(usb.pageSetup);
  doc.calls = {
    ...doc.calls,
    "UsbBackup.delete": { destructive: { kind }, readonly: false },
  };
  return doc;
}

describe("the mock's page setup", () => {
  it("keeps only what differs, and applies it to the view and the plugin index", () => {
    const corrections: PageSetupCorrections = new Map();
    const result = setCorrections(corrections, USB, lowered("access"));
    expect(result).toMatchObject({ saved: true, refused: [] });
    expect(corrections.get(USB)).toEqual({
      format: 1,
      package: USB,
      pluginVersion: usb.pageSetup.pluginVersion,
      calls: { "UsbBackup.delete": { destructive: { kind: "access" } } },
    });
    const view = pageSetupOf(USB, corrections)!;
    expect(view.corrected).toBe(true);
    expect(view.calls.find((c) => c.key === "UsbBackup.delete")).toMatchObject({
      kind: "access",
      lost: "Only its settings are removed.",
      typeField: null,
      from: { kind: "correction" },
    });
    const plugin = indexWithCorrections(PLUGIN_INDEX, corrections).plugins.find(
      (p) => p.package === USB,
    )!;
    expect(plugin.corrected).toBe(true);
    expect(plugin.calls["UsbBackup.delete"]?.destructive).toMatchObject({
      kind: "access",
      typeField: null,
    });
    expect(plugin.calls["UsbBackup.delete"]?.from).toMatchObject({
      destructive: "correction",
    });
    // The tool's own file is never changed.
    expect(
      PLUGIN_INDEX.plugins.find((p) => p.package === USB)?.calls[
        "UsbBackup.delete"
      ]?.destructive?.kind,
    ).toBe("data");
    expect(statusOf(corrections).find((s) => s.package === USB)).toMatchObject({
      corrected: true,
    });
  });

  it("forgets the corrections when the setup says what the plugin says", () => {
    const corrections: PageSetupCorrections = new Map();
    setCorrections(corrections, USB, lowered("none"));
    expect(corrections.has(USB)).toBe(true);
    setCorrections(corrections, USB, usb.pageSetup);
    expect(corrections.has(USB)).toBe(false);
    expect(indexWithCorrections(PLUGIN_INDEX, corrections)).toBe(PLUGIN_INDEX);
  });

  it("refuses a setup for another plugin, an unknown call and markup, in words", () => {
    const corrections: PageSetupCorrections = new Map();
    const other = BASE_PAGE_SETUPS["openmediavault-ftp"]!.pageSetup;
    expect(setCorrections(corrections, USB, other)).toEqual({
      package: USB,
      saved: false,
      refused: [
        "the page setup: it is for openmediavault-ftp, not openmediavault-usbbackup",
      ],
    });
    const unknown = {
      ...usb.pageSetup,
      calls: { "UsbBackup.format": { destructive: { kind: "none" } } },
    };
    expect(setCorrections(corrections, USB, unknown).refused).toEqual([
      "it names the call UsbBackup.format, which the plugin's services do not offer",
    ]);
    const page = usb.pages[0]!.component;
    const markup = {
      ...usb.pageSetup,
      pages: { [page]: { title: "<b>Jobs</b>" } },
    };
    expect(setCorrections(corrections, USB, markup).refused).toEqual([
      `pages.${page}.title holds HTML; a page setup holds plain text only`,
    ]);
    expect(corrections.size).toBe(0);
  });
});
