// SPDX-License-Identifier: GPL-3.0-or-later
// The drawing of the NAS's drives as assistive technology and the stylesheet meet it: named by its
// label; the pictures hidden and the words read as lists, a group's name once over its drives; each
// drive drawn as its form with its name under it, no cage round it; one shared base under a storage's
// drives and a base of its own under each drive in none; the small drawing one image whose bases say
// whether the disks were checked; the motions keyed on data attributes; text shown as text.
import { render, screen, within } from "@testing-library/react";
import type * as React from "react";
import { describe, expect, it } from "vitest";
import {
  FRONT_LABELS,
  LONG_GROUPS,
  MIXED_GROUPS,
  NEW_FRONT_GROUPS,
} from "../../fixtures/nas-front-fixtures";
import { NasFront } from "./nas-front";

function large(props: Partial<React.ComponentProps<typeof NasFront>> = {}) {
  return render(
    <NasFront groups={MIXED_GROUPS} label={FRONT_LABELS.large} {...props} />,
  );
}

function small(props: Partial<React.ComponentProps<typeof NasFront>> = {}) {
  return render(
    <NasFront
      groups={MIXED_GROUPS}
      size="small"
      checked={false}
      label={FRONT_LABELS.before}
      {...props}
    />,
  );
}

const nb = (words: string) => words.replace(/\u00a0/gu, " ");
const parts = (root: ParentNode, part: string) => [
  ...root.querySelectorAll<HTMLElement>(`[data-part="${part}"]`),
];

describe("NasFront, large", () => {
  it("is a figure named by its label, a list of groups each with its name once and its drives", () => {
    large();
    const figure = screen.getByRole("figure", { name: FRONT_LABELS.large });
    const [groups] = within(figure).getAllByRole("list") as [HTMLElement];
    const items = [...groups.children] as HTMLElement[];
    expect(
      items.map((g) => [
        g.querySelector('[data-part="group-name"]')?.textContent,
        g.querySelector('[data-part="group-tech"]')?.textContent,
        within(g)
          .getAllByRole("listitem")
          .map((li) => nb(li.textContent)),
      ]),
    ).toEqual([
      [
        "apps",
        "ZFS pool, mirror",
        ["sdeSATA SSD931.5 GiB31 °C", "sdfSATA SSD931.5 GiB32 °C"],
      ],
      [
        "bulk",
        "ZFS pool, RAID-Z1",
        [
          "sdaHard disk10.9 TiB34 °C",
          "sdbHard disk10.9 TiB35 °C",
          "sdgHard disk10.9 TiB36 °C",
          "sdhHard disk10.9 TiBAsleep",
        ],
      ],
      ["System", "EXT4", ["sdcM.2 SATA SSD465.8 GiB38 °C"]],
      [
        "No file system",
        "",
        [
          "sddM.2 SATA SSD465.8 GiB37 °C",
          "sdiUSB flash drive114.6 GiB",
          "sdjUSB flash drive114.6 GiB",
        ],
      ],
    ]);
  });

  it("hides the pictures and the bases from assistive technology", () => {
    const { container } = large();
    for (const part of ["picture", "base"]) {
      for (const el of parts(container, part)) {
        expect(el).toHaveAttribute("aria-hidden", "true");
      }
    }
    for (const svg of container.querySelectorAll("svg")) {
      expect(svg).toHaveAttribute("aria-hidden", "true");
    }
  });

  it("draws each drive as its form, the sticks upright, with no cage, bay or chassis round it", () => {
    const { container } = large();
    const drives = parts(container, "drive");
    expect(
      drives.map((d) =>
        d
          .querySelector('[data-slot="drive-picture"]')
          ?.getAttribute("data-kind"),
      ),
    ).toEqual([
      "ssd",
      "ssd",
      "hdd",
      "hdd",
      "hdd",
      "hdd",
      "m2-sata",
      "m2-sata",
      "usb",
      "usb",
    ]);
    const stick = container.querySelector('[data-kind="m2-sata"]');
    expect(stick).toHaveAttribute("data-orientation", "upright");
    for (const gone of [
      "chassis",
      "bay",
      "caddy",
      "slot",
      "bracket",
      "board",
    ]) {
      expect(parts(container, gone)).toHaveLength(0);
    }
  });

  it("puts each drive's name and words under its own drawing", () => {
    const { container } = large();
    for (const drive of parts(container, "drive")) {
      expect(parts(drive, "picture")).toHaveLength(1);
      expect(parts(drive, "device")).toHaveLength(1);
      expect(parts(drive, "base")).toHaveLength(1);
    }
  });

  it("stands a storage's drives on one shared, filled base, and each loose drive on its own outline", () => {
    const { container } = large();
    const groups = parts(container, "group");
    const bulk = groups.find((g) => g.dataset.rank === "pool");
    const loose = groups.find((g) => g.dataset.rank === "loose");
    for (const base of parts(bulk as HTMLElement, "base")) {
      // Each drive's piece runs the full width of its column, so the pieces meet as one base.
      expect(base.className).toMatch(/(^| )w-full( |$)/u);
      expect(base.className).toMatch(/(^| )bg-art-line( |$)/u);
      expect(base.className).toMatch(/border-x-0/u);
    }
    for (const base of parts(loose as HTMLElement, "base")) {
      expect(base.className).not.toMatch(/bg-art-line/u);
      expect(base.className).toMatch(/rounded-\[4px\]/u);
    }
    // The drives of one base stand with no gap between them; loose ones stand apart.
    expect(parts(bulk as HTMLElement, "drives")[0]?.className).not.toMatch(
      /gap-x/u,
    );
    expect(parts(loose as HTMLElement, "drives")[0]?.className).toMatch(
      /gap-x-3/u,
    );
  });

  it("names a new NAS's disks ready for storage, under one muted name", () => {
    const { container } = large({ groups: NEW_FRONT_GROUPS });
    const names = parts(container, "group-name");
    expect(names.map((n) => n.textContent)).toEqual([
      "System",
      "Ready for storage",
    ]);
    expect(names[1]?.className).toMatch(/text-muted-foreground/u);
  });

  it("marks the first visit for the assembly, and nothing otherwise", () => {
    const { container, rerender } = large({ assemble: true });
    const figure = container.querySelector('[data-slot="nas-front"]');
    expect(figure).toHaveAttribute("data-assemble", "full");
    // Every drive carries its place in the whole drawing for the stagger.
    expect(
      parts(container, "drive").map((d) => d.style.getPropertyValue("--i")),
    ).toEqual(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]);
    rerender(<NasFront groups={MIXED_GROUPS} label={FRONT_LABELS.large} />);
    expect(figure).not.toHaveAttribute("data-assemble");
    expect(figure).not.toHaveAttribute("data-checked");
  });

  it("draws no health without `checked`: every base in the drawing's line", () => {
    const { container } = large();
    for (const base of parts(container, "base")) {
      expect(base.className).toMatch(/border-art-line/u);
      expect(base.className).not.toMatch(/border-dashed/u);
    }
  });

  it("shows text that looks like markup as text", () => {
    const { container } = large({ groups: LONG_GROUPS });
    expect(screen.getByText("<b>Not read</b>")).toBeInTheDocument();
    expect(container.querySelector("b")).toBeNull();
  });

  it("merges the caller's class name and props", () => {
    const { container } = large({ className: "mt-8", id: "front" });
    const figure = container.querySelector('[data-slot="nas-front"]');
    expect(figure).toHaveClass("mt-8");
    expect(figure).toHaveAttribute("id", "front");
  });
});

describe("NasFront, small", () => {
  it("is one image named by its label, its parts hidden", () => {
    const { container } = small();
    const image = screen.getByRole("img", { name: FRONT_LABELS.before });
    expect(image.tagName).toBe("FIGURE");
    expect(screen.queryByRole("list")).toBeNull();
    expect(container.querySelector('[data-part="groups"]')).toHaveAttribute(
      "aria-hidden",
      "true",
    );
  });

  it("shows the drives, their bases and their names only: no words or group names", () => {
    const { container } = small();
    for (const gone of ["fact", "group-head"]) {
      expect(parts(container, gone)).toHaveLength(0);
    }
    expect(parts(container, "device").map((d) => d.textContent)).toEqual([
      "sde",
      "sdf",
      "sda",
      "sdb",
      "sdg",
      "sdh",
      "sdc",
      "sdd",
      "sdi",
      "sdj",
    ]);
    expect(parts(container, "drive")).toHaveLength(10);
    expect(parts(container, "base")).toHaveLength(10);
  });

  it("dashes each base in the Unknown stroke before the check", () => {
    const { container } = small({ checked: false });
    const figure = container.querySelector('[data-slot="nas-front"]');
    expect(figure).toHaveAttribute("data-checked", "false");
    expect(figure).not.toHaveAttribute("data-landed");
    for (const base of parts(container, "base")) {
      expect(base.className).toMatch(/border-dashed/u);
      expect(base.className).toMatch(/border-unknown-stroke/u);
      expect(base.className).not.toMatch(/bg-art-line/u);
    }
  });

  it("draws each base solid after the check", () => {
    const { container } = small({ checked: true, label: FRONT_LABELS.after });
    expect(
      screen.getByRole("img", { name: FRONT_LABELS.after }),
    ).toHaveAttribute("data-checked", "true");
    for (const base of parts(container, "base")) {
      expect(base.className).toMatch(/border-art-line/u);
      expect(base.className).not.toMatch(/border-dashed/u);
    }
  });

  it("wipes the dashed line away off the solid one when the result lands on the page", () => {
    const { container } = small({ checked: true, landed: true });
    const figure = container.querySelector('[data-slot="nas-front"]');
    expect(figure).toHaveAttribute("data-landed", "true");
    for (const base of parts(container, "base")) {
      // The base's own line is solid already; the dashed one lies over it only while it wipes.
      expect(base.className).toMatch(/(^| )border-art-line( |$)/u);
      expect(base.className).toMatch(/after:border-dashed/u);
    }
  });

  it("ignores `landed` before the check", () => {
    const { container } = small({ checked: false, landed: true });
    expect(
      container.querySelector('[data-slot="nas-front"]'),
    ).not.toHaveAttribute("data-landed");
  });
});
