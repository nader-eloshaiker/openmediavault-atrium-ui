// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { BASE_PAGE_SETUPS } from "../mocks/pageSetupScenarios.ts";
import {
  callEditOf,
  callTitle,
  contractRefusesCorrections,
  doingOf,
  exportFileName,
  exportText,
  IMPORT_LIMIT_BYTES,
  loweredBy,
  lowers,
  pageEditOf,
  readImport,
  tooLong,
  withCall,
  withoutEmpty,
  withPage,
} from "./pageSetupModel.ts";

const usb = BASE_PAGE_SETUPS["openmediavault-usbbackup"]!;
const ftp = BASE_PAGE_SETUPS["openmediavault-ftp"]!;
const usbDelete = usb.calls.find((c) => c.key === "UsbBackup.delete")!;

describe("page setup model", () => {
  it("knows which kinds ask less", () => {
    expect(lowers("data", "access")).toBe(true);
    expect(lowers("data", "service")).toBe(true);
    expect(lowers("access", "none")).toBe(true);
    expect(lowers("access", "service")).toBe(false);
    expect(lowers("access", "data")).toBe(false);
    expect(lowers("none", "none")).toBe(false);
  });

  it("writes one call's kind with the kind's own words when none are given", () => {
    const doc = withCall(
      usb.pageSetup,
      usbDelete.key,
      { ...callEditOf(usbDelete), kind: "access", lost: "" },
      usb,
    );
    expect(doc.calls?.["UsbBackup.delete"]).toMatchObject({
      destructive: { kind: "access", lost: "Only its settings are removed." },
      readonly: false,
    });
    // The rest of the setup is sent as it is.
    expect(doc.calls?.["UsbBackup.execute"]).toEqual(
      usb.pageSetup.calls?.["UsbBackup.execute"],
    );
    expect(usb.pageSetup.calls?.["UsbBackup.delete"]?.destructive?.kind).toBe(
      "data",
    );
  });

  it("writes only the words of a page that changed", () => {
    const page = ftp.pages.find((p) => p.slugs.includes("settings"))!;
    const original = pageEditOf(page);
    const edit = {
      ...original,
      title: "FTP settings",
      fields: {
        ...original.fields,
        port: { label: "Listening port", hint: original.fields.port!.hint },
      },
    };
    const doc = withPage(ftp.pageSetup, page.component, edit, original);
    const written = doc.pages?.[page.component];
    expect(written?.title).toBe("FTP settings");
    expect(written?.fields?.port?.label).toBe("Listening port");
    expect(tooLong(edit, original)).toEqual([]);
    expect(tooLong({ ...edit, title: "x".repeat(81) }, original)).toEqual([
      "title",
    ]);
  });

  it("names a call and what it does in words", () => {
    expect(callTitle("FTP.deleteShare")).toBe("Delete share");
    expect(callTitle("FTP.setModTLSSettings")).toBe("Set mod TLS settings");
    expect(doingOf("FTP.deleteShare", "Shares")).toBe("Deleting a share");
    expect(doingOf("UsbBackup.delete", "USB Backup")).toBe(
      "Deleting an entry of USB Backup",
    );
    expect(doingOf("UsbBackup.execute", "USB Backup")).toBe(
      "Running an entry of USB Backup",
    );
  });

  it("exports the page setup as a file named after the plugin, without empty objects", () => {
    expect(exportFileName("openmediavault-ftp")).toBe(
      "openmediavault-ftp.page-setup.json",
    );
    const text = exportText({ ...ftp.pageSetup, omv: {} });
    expect(JSON.parse(text)).toEqual(withoutEmpty(ftp.pageSetup));
    expect(text).not.toContain('"omv"');
    expect(text.endsWith("\n")).toBe(true);
  });

  it("reads a file as this plugin's page setup, or says why not", () => {
    const pkg = "openmediavault-usbbackup";
    expect(readImport("{", pkg)).toEqual({ refused: { kind: "notJson" } });
    expect(readImport("[]", pkg)).toEqual({
      refused: { kind: "notPageSetup" },
    });
    expect(readImport(exportText(ftp.pageSetup), pkg)).toEqual({
      refused: { kind: "otherPlugin", package: "openmediavault-ftp" },
    });
    expect(readImport(" ".repeat(IMPORT_LIMIT_BYTES + 1), pkg)).toEqual({
      refused: { kind: "tooLarge" },
    });
    const read = readImport(exportText(usb.pageSetup), pkg);
    expect(read).toEqual({ doc: withoutEmpty(usb.pageSetup) });
  });

  it("finds the calls a page setup would make ask less", () => {
    const doc = withCall(
      usb.pageSetup,
      usbDelete.key,
      { ...callEditOf(usbDelete), kind: "service" },
      usb,
    );
    expect(loweredBy(usb, doc).map(({ row, to }) => [row.key, to])).toEqual([
      ["UsbBackup.delete", "service"],
    ]);
    expect(loweredBy(usb, usb.pageSetup)).toEqual([]);
  });
});

describe("the contract's check of the corrections", () => {
  it("accepts every mock's page setup, and one with a page's and a call's change", () => {
    for (const view of Object.values(BASE_PAGE_SETUPS)) {
      expect(contractRefusesCorrections(view!.pageSetup)).toBe(false);
    }
    const page = ftp.pages[0]!;
    const changed = withPage(
      ftp.pageSetup,
      page.component,
      { ...pageEditOf(page), title: "Shares over FTP" },
      pageEditOf(page),
    );
    expect(contractRefusesCorrections(changed)).toBe(false);
    expect(
      contractRefusesCorrections(
        withCall(usb.pageSetup, usbDelete.key, callEditOf(usbDelete), usb),
      ),
    ).toBe(false);
  });
  it("refuses what the service would not take", () => {
    expect(
      contractRefusesCorrections({
        ...ftp.pageSetup,
        pages: { p: { title: "a".repeat(81) } },
      }),
    ).toBe(true);
    expect(
      contractRefusesCorrections({ ...ftp.pageSetup, package: "ftp" }),
    ).toBe(true);
  });
});
