// SPDX-License-Identifier: GPL-3.0-or-later
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import * as React from "react";
import {
  baseNas,
  dashboardReadsNas,
  diskCriticalNas,
  laneFailedNas,
  loadingNas,
  newNas,
  poolDisksUnreadNas,
  withFirstStorage,
  withSdbWarning,
} from "../../fixtures/nas-fixtures";
import { NAS_MAP_WORDS } from "../../fixtures/nas-words";
import { NasMap, type NasMapProps } from "./nas-map";
import { nasMapView, type NasMapInput } from "./nas-map-model";

function renderMap(input: NasMapInput, props: Partial<NasMapProps> = {}) {
  const onOpen = vi.fn();
  const view = nasMapView(input);
  const result = render(
    <NasMap
      view={view}
      words={NAS_MAP_WORDS}
      meter={(s) => <span data-testid="meter">{s.name}</span>}
      onOpen={onOpen}
      {...props}
    />,
  );
  return { ...result, onOpen };
}

const rows = () =>
  within(screen.getByRole("list", { name: "Your storage, a row each" }))
    .getAllByRole("listitem")
    .filter((li) => li.dataset.slot === "nas-map-row");

describe("NasMap", () => {
  it("draws a row per storage, named for assistive technology, the system drive last and unused disks at the end", () => {
    renderMap(baseNas());
    expect(
      rows().map((r) => r.getAttribute("aria-label")?.split(":")[0]),
    ).toEqual([
      "Data drive, on disk sda",
      "Backup, on disks sdb and sdc",
      "tank, on disk sdd",
      "System drive, on disk nvme0n1",
      "No file system",
    ]);
    expect(rows()[0]).toHaveAccessibleName(
      "Data drive, on disk sda: 62 percent used. Shared folders: Photos, Music and Documents.",
    );
  });

  it("draws no line between a row's disks, storage and folders, on any kind of row (owner, 2026-12-27)", () => {
    const kinds = new Set<string>();
    for (const [input, props] of [
      [baseNas(), {}],
      [withSdbWarning(dashboardReadsNas()), {}],
      [
        newNas(),
        {
          example: true,
          addStorage: <button type="button">Add storage</button>,
        },
      ],
      [loadingNas(), {}],
    ] as const) {
      const { container, unmount } = renderMap(input, props);
      const all = container.querySelectorAll('[data-slot="nas-map-row"]');
      expect(all.length).toBeGreaterThan(0);
      for (const row of all) {
        kinds.add(row.getAttribute("data-kind") ?? "");
        expect(row.querySelector('[data-part="wire"]')).toBeNull();
      }
      unmount();
    }
    expect([...kinds].sort()).toEqual(
      ["example", "raid", "skeleton", "storage", "unused"].sort(),
    );
  });

  it("puts each storage's meter, the page's own, in its row", () => {
    renderMap(baseNas());
    expect(screen.getAllByTestId("meter").map((m) => m.textContent)).toEqual([
      "Data drive",
      "Backup",
      "tank",
      "System drive",
    ]);
  });

  it("keeps a disk's problem on its row: the row's tone, its icon at the start and At risk", () => {
    const { container } = renderMap(diskCriticalNas());
    const row = rows()[0];
    expect(row).toHaveAttribute("data-tone", "critical");
    expect(within(row as HTMLElement).getByText("At risk")).toBeVisible();
    const edge = row?.querySelector('[data-part="edge"]');
    expect(edge).toHaveClass("text-critical-label");
    expect(edge?.querySelector("[data-icon]")).not.toBeNull();
    // Nothing on the other rows changes.
    expect(
      container.querySelectorAll(
        '[data-tone="critical"][data-slot="nas-map-row"]',
      ),
    ).toHaveLength(1);
    expect(
      screen.getByRole("button", {
        name: /^sda, Failing, 36.°C, Hard disk 3\.6.TiB$/,
      }),
    ).toBeVisible();
  });

  it("names each disk with its state in words and opens it", () => {
    const { onOpen } = renderMap(baseNas());
    const sdb = screen.getByRole("button", { name: /^sdb, .*Hard disk/ });
    expect(sdb).toHaveAccessibleName(
      `sdb, 35\u00a0°C, OK, Hard disk 3.6\u00a0TiB`,
    );
    fireEvent.click(sdb);
    expect(onOpen).toHaveBeenCalledWith({
      kind: "disk",
      rowId: "row:backup",
      id: "sdb",
    });
  });

  it("is one tab stop on the rows, moved by the arrow keys", () => {
    renderMap(baseNas());
    const first = screen.getByRole("button", { name: /^sda,/ });
    expect(first).toHaveAttribute("tabindex", "0");
    const storage = screen.getByRole("button", { name: /^Data drive/ });
    expect(storage).toHaveAttribute("tabindex", "-1");
    act(() => {
      first.focus();
    });
    fireEvent.keyDown(first, { key: "ArrowRight" });
    expect(storage).toHaveFocus();
    expect(storage).toHaveAttribute("tabindex", "0");
    fireEvent.keyDown(storage, { key: "ArrowDown" });
    expect(screen.getByRole("button", { name: /^Backup/ })).toHaveFocus();
  });

  it("names each control with the words it shows first, in their order (WCAG 2.5.3)", () => {
    // What a person sees and what voice control matches: commas and colons do not count.
    const words = (s: string) =>
      s.toLowerCase().replace(/[,:]/g, " ").replace(/\s+/g, " ").trim();
    for (const input of [baseNas(), diskCriticalNas(), dashboardReadsNas()]) {
      const { unmount, container } = renderMap(input);
      const named = [
        ...container.querySelectorAll<HTMLElement>("button[aria-label]"),
      ];
      expect(named.length).toBeGreaterThan(5);
      for (const el of named) {
        const shown = words(el.textContent);
        expect(words(el.getAttribute("aria-label") ?? "")).toContain(shown);
      }
      unmount();
    }
  });

  it("reads each heading of the band just before its own list", () => {
    renderMap(baseNas());
    const before = (a: Element, b: Element) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    const waysHead = screen.getByRole("heading", { name: "Ways in" });
    const ways = screen.getByRole("list", { name: "Ways in" });
    const netHead = screen.getByRole("heading", { name: "Network" });
    const net = screen.getByRole("list", { name: "Network" });
    expect(before(waysHead, ways)).toBe(true);
    expect(before(ways, netHead)).toBe(true);
    expect(before(netHead, net)).toBe(true);
  });

  it("keeps an interface's name apart from its speed and address", () => {
    renderMap(baseNas());
    expect(
      screen.getByRole("button", { name: /^enp2s0 1\sGbit\/s, / }),
    ).toBeInTheDocument();
  });

  it("lights a folder's row and the ways in it reaches, and dims nothing else", async () => {
    const onTraced = vi.fn();
    renderMap(baseNas(), { onTraced });
    const music = screen.getByRole("button", { name: /^Music,/ });
    fireEvent.pointerEnter(music);
    // Said only when the trace ends, so a tip it closes does not move the rows under the pointer.
    expect(onTraced).not.toHaveBeenCalled();
    expect(music).toHaveAttribute("data-trace", "lit");
    expect(rows()[0]).toHaveAttribute("data-trace", "lit");
    // A row in focus makes nothing else recede (owner, 2026-12-19).
    expect(rows()[1]).not.toHaveAttribute("data-trace");
    expect(
      screen.getByRole("button", { name: /^Linux and Unix, NFS/ }),
    ).toHaveAttribute("data-trace", "lit");
    expect(
      screen.getByRole("button", { name: /^Remote sign-in/ }),
    ).not.toHaveAttribute("data-trace");
    fireEvent.pointerLeave(music);
    // It lets go after a moment, so crossing a gap to the next thing does not blink.
    expect(rows()[0]).toHaveAttribute("data-trace", "lit");
    await waitFor(() => expect(rows()[0]).not.toHaveAttribute("data-trace"));
    // Said from an effect after the render that lets go, so it may land a moment later under load.
    await waitFor(() => expect(onTraced).toHaveBeenCalledTimes(1));
  });

  it("lights a row from anywhere on it, not only from its things, with the ways in its folders use", async () => {
    renderMap(baseNas());
    // The row itself, between its things.
    fireEvent.pointerEnter(rows()[0]!);
    expect(rows()[0]).toHaveAttribute("data-trace", "lit");
    expect(rows()[1]).not.toHaveAttribute("data-trace");
    expect(
      screen.getByRole("button", { name: /^Linux and Unix, NFS/ }),
    ).toHaveAttribute("data-trace", "lit");
    // Onto the next row: no plain moment between them.
    fireEvent.pointerLeave(rows()[0]!);
    fireEvent.pointerEnter(rows()[1]!);
    expect(rows()[1]).toHaveAttribute("data-trace", "lit");
    expect(rows()[1]).toHaveAttribute("data-focus", "in");
    expect(rows()[0]).not.toHaveAttribute("data-trace");
    expect(rows()[0]).not.toHaveAttribute("data-focus");
    fireEvent.pointerLeave(rows()[1]!);
    await waitFor(() => expect(rows()[1]).not.toHaveAttribute("data-trace"));
  });

  it("puts the row under the pointer in focus, with no fill, nothing receding, and each thing that opens something shown", () => {
    const { container } = renderMap(baseNas());
    fireEvent.pointerEnter(rows()[0]!);
    expect(rows()[0]).toHaveAttribute("data-focus", "in");
    // The row takes no fill of its own (owner, 2026-12-19): its things' plates are the highlight.
    expect(rows()[0]!.className).not.toMatch(/bg-selected/u);
    for (const other of rows().slice(1)) {
      expect(other).not.toHaveAttribute("data-focus");
      expect(other).not.toHaveAttribute("data-trace");
      expect(other.className).not.toMatch(/opacity-|saturate-/u);
    }
    // The other rows' things stay as they are.
    const backup = within(rows()[1]!).getByRole("button", { name: /^Backup/ });
    expect(backup.closest('[data-slot="nas-map-storage"]')).not.toHaveAttribute(
      "data-trace",
    );
    // Every thing on the row in focus that opens something has a plate: its disk, its storage, each
    // folder.
    const plates = rows()[0]!.querySelectorAll("[data-plate]");
    expect(plates).toHaveLength(5);
    // The band's things the row does not reach stay as they are too; the ones it reaches light.
    expect(
      screen.getByRole("button", { name: /^Remote sign-in/ }),
    ).not.toHaveAttribute("data-trace");
    expect(container.querySelectorAll("[data-target]")).toHaveLength(1);
  });

  it("gives keyboard focus the same row in focus as the pointer", () => {
    renderMap(baseNas());
    const storage = within(rows()[0]!).getByRole("button", {
      name: /^Data drive/,
    });
    act(() => {
      storage.focus();
    });
    expect(rows()[0]).toHaveAttribute("data-focus", "in");
    expect(rows()[0]).toHaveAttribute("data-trace", "lit");
    expect(storage.closest('[data-slot="nas-map-storage"]')).toHaveAttribute(
      "data-target",
      "",
    );
    for (const other of rows().slice(1)) {
      expect(other).not.toHaveAttribute("data-focus");
      expect(other).not.toHaveAttribute("data-trace");
    }
  });

  it("makes the storage the one target while the pointer is on the row's own space, and opens it from there", () => {
    const { onOpen } = renderMap(baseNas());
    const row = rows()[0]!;
    const storage = () =>
      within(row)
        .getByRole("button", { name: /^Data drive/ })
        .closest('[data-slot="nas-map-storage"]');
    expect(storage()).not.toHaveAttribute("data-target");
    fireEvent.pointerEnter(row);
    expect(storage()).toHaveAttribute("data-target", "");
    expect(row).toHaveAttribute("data-opens");
    fireEvent.click(row);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledWith({
      kind: "storage",
      rowId: "row:data",
      id: "data",
    });
  });

  it("moves the target to the thing under the pointer, one at a time, and a click on it opens only that", () => {
    const { onOpen, container } = renderMap(baseNas());
    const row = rows()[0]!;
    const music = within(row).getByRole("button", { name: /^Music,/ });
    fireEvent.pointerEnter(row);
    fireEvent.pointerEnter(music);
    expect(music).toHaveAttribute("data-target", "");
    expect(container.querySelectorAll("[data-target]")).toHaveLength(1);
    // Its lit fill gives way to the target's: one fill.
    expect(music).toHaveAttribute("data-trace", "lit");
    fireEvent.click(music);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "folder" }),
    );
  });

  it("gives the focused thing the target, and adds no tab stop or name to the row", () => {
    renderMap(baseNas());
    const storage = screen.getByRole("button", { name: /^Backup/ });
    act(() => {
      storage.focus();
    });
    expect(storage.closest('[data-slot="nas-map-storage"]')).toHaveAttribute(
      "data-target",
      "",
    );
    for (const row of rows()) {
      expect(row).not.toHaveAttribute("tabindex");
      expect(row).not.toHaveAttribute("role");
    }
  });

  it("gives an unused row's space to Add storage when it is offered, and to nothing when it is not", () => {
    const onAdd = vi.fn();
    renderMap(newNas(), {
      addStorage: (
        <button type="button" onClick={onAdd}>
          Add storage
        </button>
      ),
    });
    const unused = rows().find((r) => r.dataset.kind === "unused")!;
    fireEvent.pointerEnter(unused);
    const add = screen.getByRole("button", { name: "Add storage" });
    expect(add.closest("[data-plate]")).toHaveAttribute("data-target", "");
    fireEvent.click(unused);
    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  it("opens nothing from the space of a row whose space belongs to no one thing", () => {
    const { onOpen } = renderMap(newNas());
    const unused = rows().find((r) => r.dataset.kind === "unused")!;
    expect(unused).not.toHaveAttribute("data-opens");
    fireEvent.pointerEnter(unused);
    fireEvent.click(unused);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("lights every folder a way in reaches when it is focused, and dims nothing (owner, 2027-01-02)", () => {
    renderMap(baseNas());
    act(() => {
      screen.getByRole("button", { name: /^Linux and Unix/ }).focus();
    });
    expect(screen.getByRole("button", { name: /^Archive,/ })).toHaveAttribute(
      "data-trace",
      "lit",
    );
    expect(
      screen.getByRole("button", { name: /^Photos,/ }),
    ).not.toHaveAttribute("data-trace");
    expect(document.querySelector('[data-trace="dim"]')).toBeNull();
  });

  it("lists the ways in that are on with their state, says running once, and the rest in one line", () => {
    renderMap(baseNas());
    expect(screen.getByText("All running")).toBeVisible();
    expect(screen.queryByText("Running")).toBeNull();
    expect(screen.getByText("Off: Copies to other NAS")).toBeVisible();
    expect(
      screen.getByRole("button", {
        name: "Windows and Mac, SMB: running, over enp2s0",
      }),
    ).toBeVisible();
  });

  it("shows a way in's name alone when it has no second term", () => {
    const nas = baseNas();
    renderMap({
      ...nas,
      ways: nas.ways.map((w) =>
        w.id === "smb"
          ? { id: w.id, name: "SMB", enabled: true, running: true }
          : w,
      ),
    });
    const smb = screen.getByRole("button", {
      name: "SMB: running, over enp2s0",
    });
    expect(smb.querySelector('[data-part="band-name"]')).toHaveTextContent(
      /^SMB$/,
    );
    // No empty second term after the name.
    expect(smb.querySelector(".text-tertiary-foreground")).toBeNull();
  });

  it("shows a failed read's message as text in place, and reads it again", () => {
    const onRetry = vi.fn();
    renderMap(laneFailedNas(), {
      errors: { disks: "<b>The request timed out</b>" },
      onRetry,
    });
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Could not read the disks");
    expect(
      within(alert).getByText("<b>The request timed out</b>"),
    ).toBeVisible();
    expect(alert.querySelector("b")).toBeNull();
    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledWith("disks");
    // The rows stand; the unused disks are not claimed while the disks are unread.
    expect(screen.getAllByText("Disks: not read").length).toBeGreaterThan(0);
    expect(rows().some((r) => r.dataset.kind === "unused")).toBe(false);
  });

  it("stands still while the first read is in flight", () => {
    renderMap(loadingNas());
    expect(screen.getByRole("region", { name: "Your NAS" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    expect(screen.queryByText("All running")).toBeNull();
  });

  it("gives a new NAS its unused disks, said once, an example hidden from assistive technology, and the captions", () => {
    const { container } = renderMap(newNas(), {
      captions: ["disks", "storage", "folders", "ways", "network"],
      example: true,
      addStorage: <button type="button">Add storage</button>,
    });
    expect(
      screen.getByText("Not checked yet: sda, sdb, sdc, sdd and sde"),
    ).toBeVisible();
    expect(
      screen.getByText(
        "Disks sda, sdb, sdc, sdd and sde hold no file system. They may be in a RAID array or LVM: the Disks page shows their use.",
      ),
    ).toBeVisible();
    const add = screen.getByRole("button", { name: "Add storage" });
    expect(add).toHaveAttribute("data-key", "add-storage");
    const example = container.querySelector('[data-kind="example"]');
    expect(example).toHaveAttribute("aria-hidden", "true");
    expect(
      screen.getByText("The drives the NAS found inside it."),
    ).toBeInTheDocument();
  });

  it("draws a row that appears later as a ghost becoming real", () => {
    const words = NAS_MAP_WORDS;
    function Grow() {
      const [input, setInput] = React.useState(newNas);
      return (
        <>
          <button
            type="button"
            onClick={() => {
              setInput(withFirstStorage(input));
            }}
          >
            Add
          </button>
          <NasMap
            view={nasMapView(input)}
            words={words}
            meter={() => null}
            onOpen={() => undefined}
          />
        </>
      );
    }
    const { container } = render(<Grow />);
    expect(container.querySelector("[data-fresh]")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(
      container.querySelector('[data-fresh][data-kind="storage"]'),
    ).toHaveAttribute("aria-label", expect.stringMatching(/^Data drive/));
  });

  it("assembles on a first visit only, and says it has been seen", () => {
    const onSeen = vi.fn();
    const { container, unmount } = renderMap(baseNas(), {
      seen: false,
      onSeen,
    });
    expect(container.querySelector('[data-slot="nas-map"]')).toHaveAttribute(
      "data-assemble",
      "full",
    );
    expect(onSeen).toHaveBeenCalledTimes(1);
    unmount();
    const later = renderMap(baseNas(), { seen: true });
    expect(
      later.container.querySelector('[data-slot="nas-map"]'),
    ).not.toHaveAttribute("data-assemble");
  });

  it("marks the row a problem arrives on", () => {
    const { container } = renderMap(diskCriticalNas(), {
      arrival: { id: "sda", n: 1 },
    });
    expect(container.querySelector("[data-arrival]")).toHaveAttribute(
      "aria-label",
      expect.stringMatching(/^Data drive/),
    );
  });

  it("says where an array's disks are in their place", () => {
    renderMap(dashboardReadsNas());
    const backup = rows().find((r) =>
      r.getAttribute("aria-label")?.startsWith("Backup"),
    );
    expect(backup).toHaveAccessibleName(
      "Backup: 41 percent used. Shared folders: Time Machine and a4share. Its disks are listed on the RAID page.",
    );
    const cell = within(backup as HTMLElement);
    expect(
      cell.getByText("Its disks are listed on the RAID page."),
    ).toBeVisible();
    expect(cell.queryByText("Disks: none")).toBeNull();
  });

  it("draws the RAID members on a row of their own, before the unused disks", () => {
    renderMap(dashboardReadsNas());
    const labels = rows().map((r) => r.getAttribute("aria-label"));
    expect(labels.slice(-2)).toEqual([
      "In a RAID array: disks sdb and sdc. The RAID page shows the array.",
      "No file system: disk sde. It may be in a RAID array or LVM. The Disks page shows its use.",
    ]);
    const raid = rows().at(-2) as HTMLElement;
    expect(raid).toHaveAttribute("data-kind", "raid");
    expect(
      within(raid).getByText(
        "Disks sdb and sdc are part of a RAID array, shown on the RAID page.",
      ),
    ).toBeVisible();
    expect(screen.queryByText(/sdb.*not in use/u)).toBeNull();
  });

  it("shows a RAID member's warning in place and moves its row up", () => {
    const { onOpen } = renderMap(withSdbWarning(dashboardReadsNas()));
    const raid = rows()[0] as HTMLElement;
    expect(raid).toHaveAttribute("data-kind", "raid");
    expect(raid).toHaveAttribute("data-tone", "warning");
    expect(raid.querySelector('[data-part="edge"]')).toHaveClass(
      "text-warning-label",
    );
    expect(raid).toHaveAccessibleName(
      "In a RAID array: disks sdb and sdc, disk sdb warning. The RAID page shows the array.",
    );
    const sdb = within(raid).getByRole("button", { name: /^sdb, .*Hard disk/ });
    expect(within(raid).getByText("Warning")).toBeVisible();
    fireEvent.click(sdb);
    expect(onOpen).toHaveBeenCalledWith({
      kind: "disk",
      rowId: "row:raid",
      id: "sdb",
    });
  });

  it("moves into the RAID row with the arrow keys", () => {
    renderMap(dashboardReadsNas());
    const system = screen.getByRole("button", { name: /^System drive/ });
    act(() => {
      system.focus();
    });
    fireEvent.keyDown(system, { key: "ArrowDown" });
    expect(
      screen.getByRole("button", { name: /^sdb, .*Hard disk/ }),
    ).toHaveFocus();
  });

  it("says a pool's disks could not be read, and calls no disk unused", () => {
    renderMap(poolDisksUnreadNas(), {
      addStorage: <button type="button">Add storage</button>,
    });
    expect(
      screen.getByText("Which disks it is on could not be read."),
    ).toBeVisible();
    expect(rows().some((r) => r.dataset.kind === "unused")).toBe(false);
    expect(screen.queryByRole("button", { name: "Add storage" })).toBeNull();
  });

  it("writes no style attribute but its own custom properties", () => {
    const { container } = renderMap(baseNas());
    for (const el of container.querySelectorAll("[style]")) {
      const declarations = (el.getAttribute("style") ?? "")
        .split(";")
        .map((d) => d.trim())
        .filter((d) => d !== "");
      expect(declarations.length).toBeGreaterThan(0);
      for (const declaration of declarations) {
        expect(declaration).toMatch(/^--[a-z-]+:/u);
      }
    }
  });

  it("counts spare ports in one quiet line, off the list and never as Not connected", () => {
    const base = baseNas();
    const { container } = renderMap({
      ...base,
      interfaces: base.interfaces.filter((i) => i.up),
      unusedInterfaces: 5,
    });
    expect(screen.getByText("5 unused ports")).toBeInTheDocument();
    expect(screen.queryByText("Not connected")).toBeNull();
    expect(
      container.querySelector('[data-part="unused-interfaces"]')?.closest("ul"),
    ).toBeNull();
  });

  it("draws no spare-port line when there is none", () => {
    renderMap(baseNas());
    expect(screen.queryByText(/unused port/)).toBeNull();
  });
});
