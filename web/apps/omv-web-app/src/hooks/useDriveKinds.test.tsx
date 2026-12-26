// SPDX-License-Identifier: GPL-3.0-or-later
// Each disk's kind, kept in OMV's per-user store (journal 2026-11-28 and 2026-12-04): a sleeping disk
// is drawn as its stored kind, a stored kind is never read again, and what an awake disk's read gives
// is stored, under a hash and never a serial number. A store that fails to answer is never written.
import { createQueryClient } from "@atrium-ui/react-api-omv/query";
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import {
  newMockSession,
  scenarioAnswers,
  type MockSession,
} from "../mocks/scenarios.ts";
import { answer, seenCalls } from "../test/server.ts";
import { useDiskList } from "./useDiskReads.ts";
import {
  formWithoutRead,
  useDriveForms,
  useDriveKinds,
} from "./useDriveKinds.ts";

const reads = () =>
  seenCalls
    .filter((c) => c.call === "Smart.getInformation")
    .map((c) => (c.params as { devicefile: string }).devicefile);
const writes = () =>
  seenCalls.filter((c) => c.call === "WebGui.setLocalStorageItem");

function render(
  session: MockSession,
  scenario: "disksNas" | "disksAsleep" | "dashboardMixed" = "disksNas",
  overrides = {},
) {
  answer({ ...scenarioAnswers(scenario, session), ...overrides });
  const queryClient = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(
    () => {
      const list = useDiskList();
      return {
        disks: list.data?.data,
        kinds: useDriveKinds(list.data?.data, true),
        forms: useDriveForms(list.data?.data, true),
      };
    },
    { wrapper },
  );
}

describe("a disk's kind", () => {
  it("comes from the store for a sleeping disk, which is never read", async () => {
    const { result } = render(newMockSession(true), "disksAsleep");
    await waitFor(() => expect(result.current.disks).toBeDefined());
    const asleep = (result.current.disks ?? []).filter(
      (d) => d.powermode.toUpperCase() === "STANDBY",
    );
    expect(asleep.length).toBeGreaterThan(0);
    await waitFor(() =>
      for_each(asleep, (d) =>
        expect(result.current.kinds.get(d.devicename)).toBe("hdd"),
      ),
    );
    for (const d of asleep) {
      expect(reads()).not.toContain(d.devicefile);
    }
  });

  it("is read once from an awake disk and stored under a hash, then never read again", async () => {
    const session = newMockSession(true);
    const first = render(session);
    await waitFor(() => expect(first.result.current.disks).toBeDefined());
    const disks = first.result.current.disks ?? [];
    const asked = disks.filter((d) => !d.devicename.startsWith("nvme"));
    // Every awake disk read once, and what they gave stored.
    await waitFor(() => expect(reads()).toHaveLength(asked.length));
    // What a read taught is stored; a USB flash drive is known by its links and never stored.
    const learned = asked.filter((d) => {
      const kind = first.result.current.kinds.get(d.devicename);
      return typeof kind === "string" && kind !== "usb";
    });
    expect(learned.length).toBeGreaterThan(0);
    await waitFor(() => {
      const last = writes().at(-1)?.params as { value: string } | undefined;
      expect(
        Object.keys(JSON.parse(last?.value ?? "{}").kinds ?? {}),
      ).toHaveLength(learned.length);
    });
    for (const write of writes()) {
      expect(write.params).toMatchObject({
        devicetype: "desktop",
        key: "atriumui_drivekinds",
      });
      expect(JSON.stringify(write.params)).not.toMatch(/SERIAL/);
    }
    const readBefore = reads().length;
    const writesBefore = writes().length;
    first.unmount();

    // A new visit (a fresh query client) takes them from the store, and reads none of them again.
    const second = render(session);
    await waitFor(() =>
      for_each(learned, (d) =>
        expect(second.result.current.kinds.get(d.devicename)).toBe(
          first.result.current.kinds.get(d.devicename),
        ),
      ),
    );
    await waitFor(() => expect(second.result.current.disks).toBeDefined());
    const again = reads().slice(readBefore);
    for (const d of learned) {
      expect(again).not.toContain(d.devicefile);
    }
    expect(writes()).toHaveLength(writesBefore);
  });

  it("is still read from an awake disk when the store fails, and nothing is written", async () => {
    const { result } = render(newMockSession(true), "disksNas", {
      webGuiGetLocalStorageItems: { status: 500, message: "No store", code: 0 },
    });
    await waitFor(() => expect(result.current.kinds.get("sda")).toBe("hdd"));
    expect(writes()).toHaveLength(0);
  });
});

describe("a disk's form", () => {
  it("tells an M.2 SATA SSD from a 2.5-inch one, and knows a USB flash drive whose read fails", async () => {
    const { result } = render(newMockSession(true), "dashboardMixed");
    await waitFor(() => {
      expect(result.current.forms.get("sdc")).toBe("m2-sata");
      expect(result.current.forms.get("sde")).toBe("sata-ssd");
      expect(result.current.forms.get("sda")).toBe("hdd");
      expect(result.current.forms.get("sdi")).toBe("usb");
    });
    // The kinds are the forms': an SSD either way, and a USB flash drive its own.
    expect(result.current.kinds.get("sdc")).toBe("ssd");
    expect(result.current.kinds.get("sde")).toBe("ssd");
    expect(result.current.kinds.get("sdi")).toBe("usb");
    // sdh is asleep and never read; only a spinning disk spins down, so it is a hard disk.
    const sdh = result.current.disks?.find((d) => d.devicename === "sdh");
    expect(sdh?.powermode).toBe("STANDBY");
    expect(reads()).not.toContain(sdh?.devicefile);
    expect(result.current.forms.get("sdh")).toBe("hdd");
    expect(result.current.kinds.get("sdh")).toBe("hdd");
    // The forms are stored, never the flash drives'.
    await waitFor(() => expect(writes().length).toBeGreaterThan(0));
    const last = writes().at(-1)?.params as { value: string };
    const stored = Object.values(
      (JSON.parse(last.value) as { kinds: Record<string, string> }).kinds,
    );
    expect(stored).toContain("m2-sata");
    expect(stored).not.toContain("usb");
  });
});

describe("a disk's form with no read", () => {
  const plain = {
    devicefile: "/dev/disk/by-id/ata-EXAMPLE_HDD_EXAMPLE-SERIAL-0001",
    devicelinks: ["/dev/disk/by-id/ata-EXAMPLE_HDD_EXAMPLE-SERIAL-0001"],
  };
  const usb = {
    devicefile:
      "/dev/disk/by-id/usb-Example_Flash_Drive_EXAMPLE-SERIAL-0002-0:0",
    devicelinks: [
      "/dev/disk/by-id/usb-Example_Flash_Drive_EXAMPLE-SERIAL-0002-0:0",
      "/dev/disk/by-path/pci-0000:00:14.0-usb-0:2:1.0-scsi-0:0:0:0",
    ],
  };

  it("is a hard disk when the disk is asleep, since only a spinning disk spins down", () => {
    expect(formWithoutRead({ ...plain, powermode: "STANDBY" })).toBe("hdd");
    expect(formWithoutRead({ ...plain, powermode: "SLEEP" })).toBe("hdd");
  });

  it("is a USB flash drive on USB, asleep or not: a stick calls itself rotational", () => {
    expect(formWithoutRead({ ...usb, powermode: "STANDBY" })).toBe("usb");
    expect(formWithoutRead({ ...usb, powermode: "UNKNOWN" })).toBe("usb");
  });

  it("is not known for an awake disk, which is read instead", () => {
    expect(
      formWithoutRead({ ...plain, powermode: "ACTIVE or IDLE" }),
    ).toBeNull();
    expect(formWithoutRead({ ...plain, powermode: "UNKNOWN" })).toBeNull();
  });
});

function for_each<T>(items: readonly T[], check: (item: T) => void): void {
  for (const item of items) {
    check(item);
  }
}
