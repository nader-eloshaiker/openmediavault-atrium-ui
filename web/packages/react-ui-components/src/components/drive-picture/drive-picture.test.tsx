// SPDX-License-Identifier: GPL-3.0-or-later
// The drive pictures: every kind at every size, decorative, drawn in the neutral inks from classes
// alone (no colour written into the drawing), at the pixel size of their box; the M.2 sticks lying
// flat or standing upright, keyed as NVMe or SATA; and the kind and form read from the contract's
// rows, never guessed.
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DrivePicture } from "./drive-picture";
import {
  DRIVE_PICTURE_BOX,
  driveFormOf,
  driveKindOf,
  driveKindOfForm,
  drivePictureBox,
  drivePictureShapeOf,
  isUsbDisk,
} from "./drive-picture-model";

const KINDS = ["hdd", "ssd", "nvme", "m2-sata", "usb", "emmc", "disk"] as const;
const SIZES = ["marker", "tile", "large"] as const;

describe("DrivePicture", () => {
  it("draws each kind at each size, decoratively, at its box's size", () => {
    const { container } = render(
      <>
        {KINDS.flatMap((kind) =>
          SIZES.map((size) => (
            <DrivePicture key={`${kind}-${size}`} kind={kind} size={size} />
          )),
        )}
      </>,
    );
    const svgs = container.querySelectorAll("svg[data-slot=drive-picture]");
    expect(svgs).toHaveLength(KINDS.length * SIZES.length);
    for (const kind of KINDS) {
      for (const size of SIZES) {
        const svg = container.querySelector(
          `svg[data-kind="${kind}"][data-size="${size}"]`,
        );
        expect(svg).not.toBeNull();
        expect(svg).toHaveAttribute("aria-hidden", "true");
        const { w, h } = DRIVE_PICTURE_BOX[size][kind];
        expect(svg).toHaveAttribute("width", String(w));
        expect(svg).toHaveAttribute("height", String(h));
      }
    }
  });

  it("writes no colour into the drawing: every part takes its ink from a class", () => {
    const { container } = render(
      <>
        {KINDS.flatMap((kind) =>
          SIZES.map((size) => (
            <DrivePicture key={`${kind}-${size}`} kind={kind} size={size} />
          )),
        )}
      </>,
    );
    for (const svg of container.querySelectorAll("svg")) {
      expect(svg.querySelectorAll("[fill], [stroke], [style]")).toHaveLength(0);
      for (const part of svg.querySelectorAll("svg > *")) {
        expect(part.getAttribute("data-part")).toMatch(/^[a-z]+$/u);
        // Only the neutral text and divider inks: no status, series, accent or brand colour.
        expect(part.getAttribute("class")).toMatch(
          /^((fill|stroke)-(none|muted|muted-foreground|foreground|border)\s?)+$/u,
        );
      }
    }
  });

  it("makes every drive as tall as the others at its size, as wide as its device's proportion", () => {
    for (const size of ["tile", "large"] as const) {
      const { hdd, ssd, disk, usb, emmc } = DRIVE_PICTURE_BOX[size];
      const stick = drivePictureBox("nvme", size, "upright");
      const sata = drivePictureBox("m2-sata", size, "upright");
      for (const box of [ssd, disk, stick, sata, usb, emmc]) {
        expect(box.h).toBe(hdd.h);
      }
      // 3.5" 101.6 x 147mm and 2.5" 69.85 x 100mm: one proportion; M.2 2280: 22 x 80mm, NVMe or
      // SATA; a USB flash drive about 20 x 58mm with its plug; an SD card 24 x 32mm.
      expect(ssd.w).toBe(hdd.w);
      expect(sata).toEqual(stick);
      expect(stick.w / stick.h).toBeGreaterThan(0.25);
      expect(stick.w / stick.h).toBeLessThan(0.3);
      expect(usb.w / usb.h).toBeGreaterThan(0.33);
      expect(usb.w / usb.h).toBeLessThan(0.38);
      expect(emmc.w / emmc.h).toBe(0.75);
    }
    expect(DRIVE_PICTURE_BOX.marker.ssd).toEqual(DRIVE_PICTURE_BOX.marker.hdd);
    expect(DRIVE_PICTURE_BOX.tile.hdd.h).toBe(56);
  });

  it("stands the M.2 sticks upright on request, its lying box turned on its side, and leaves the others as they are", () => {
    const { container } = render(
      <>
        {KINDS.flatMap((kind) =>
          SIZES.map((size) => (
            <DrivePicture
              key={`${kind}-${size}`}
              kind={kind}
              size={size}
              orientation="upright"
            />
          )),
        )}
      </>,
    );
    for (const [size, stick] of SIZES.flatMap((z) =>
      (["nvme", "m2-sata"] as const).map((k) => [z, k] as const),
    )) {
      const lying = DRIVE_PICTURE_BOX[size][stick];
      expect(drivePictureBox(stick, size, "upright")).toEqual({
        w: lying.h,
        h: lying.w,
      });
      expect(drivePictureBox(stick, size)).toEqual(lying);
      const svg = container.querySelector(
        `svg[data-kind="${stick}"][data-size="${size}"]`,
      );
      expect(svg).toHaveAttribute("data-orientation", "upright");
      expect(svg).toHaveAttribute("width", String(lying.h));
      expect(svg).toHaveAttribute("height", String(lying.w));
      // The same drawing, turned a quarter round in its own coordinates: no style, no colour.
      const turn = svg?.querySelector(":scope > g");
      expect(turn?.getAttribute("transform")).toBe(
        `translate(0 ${String(lying.w)}) rotate(-90)`,
      );
      expect(turn?.getAttribute("class")).toBeNull();
      expect(turn?.getAttribute("style")).toBeNull();
      for (const kind of ["hdd", "ssd", "usb", "disk"] as const) {
        const other = container.querySelector(
          `svg[data-kind="${kind}"][data-size="${size}"]`,
        );
        expect(other).not.toHaveAttribute("data-orientation");
        // No turn: the only group is the hard disk's head arm, a part.
        expect(other?.querySelector(":scope > g:not([data-part])")).toBeNull();
        expect(drivePictureBox(kind, size, "upright")).toEqual(
          DRIVE_PICTURE_BOX[size][kind],
        );
      }
    }
    // The tile stick standing up is the temperature scale's length tall.
    expect(drivePictureBox("nvme", "tile", "upright").h).toBe(56);
  });

  it("draws a disk of no known kind as a plain drive that claims none, in the hard disk's box", () => {
    const { container } = render(
      <>
        {SIZES.map((size) => (
          <DrivePicture key={size} kind="disk" size={size} />
        ))}
      </>,
    );
    for (const size of SIZES) {
      expect(DRIVE_PICTURE_BOX[size].disk).toEqual(DRIVE_PICTURE_BOX[size].hdd);
    }
    for (const svg of container.querySelectorAll("svg")) {
      const parts = [...svg.querySelectorAll("[data-part]")].map((p) =>
        p.getAttribute("data-part"),
      );
      expect(parts[0]).toBe("body");
      // A body and a blank label: no platter, hub or arm, no chips, no connector, no stick.
      expect(new Set(parts)).toEqual(
        new Set(
          svg.getAttribute("data-size") === "marker"
            ? ["body", "faint"]
            : ["body", "faint", "pin"],
        ),
      );
    }
  });
});

describe("the M.2 sticks", () => {
  it("cut one key notch for NVMe (M key) and two for SATA (B and M keys)", () => {
    for (const size of SIZES) {
      const { container } = render(
        <>
          <DrivePicture kind="nvme" size={size} />
          <DrivePicture kind="m2-sata" size={size} />
        </>,
      );
      // Each notch is two steps across the connector edge in the outline.
      const steps = (kind: string) =>
        (
          container
            .querySelector(`svg[data-kind="${kind}"] [data-part="body"]`)
            ?.getAttribute("d")
            ?.match(/H/gu) ?? []
        ).length;
      expect(steps("m2-sata") - steps("nvme")).toBe(2);
    }
  });
});

describe("a drive's form", () => {
  const sata = (formfactor?: string) => ({
    rotationrate: "Solid State Device",
    ...(formfactor === undefined ? {} : { formfactor }),
  });
  const usbLinks = {
    devicefile: "/dev/disk/by-id/usb-Example_Flash_Drive_EXAMPLE-0:0",
    devicelinks: [
      "/dev/disk/by-id/usb-Example_Flash_Drive_EXAMPLE-0:0",
      "/dev/disk/by-path/pci-0000:00:14.0-usb-0:3:1.0-scsi-0:0:0:0",
    ],
  };

  it("tells an M.2 SATA SSD from a 2.5-inch SATA SSD by smartctl's form factor", () => {
    expect(driveFormOf({ devicename: "sdc" }, sata("M.2"))).toBe("m2-sata");
    expect(driveFormOf({ devicename: "sde" }, sata("2.5 inches"))).toBe(
      "sata-ssd",
    );
    expect(driveFormOf({ devicename: "sde" }, sata("mSATA"))).toBe("sata-ssd");
    // An SSD whose form smartctl does not say is an SSD, no more.
    expect(driveFormOf({ devicename: "sdf" }, sata())).toBe("ssd");
    expect(driveFormOf({ devicename: "sdf" }, sata(""))).toBe("ssd");
  });

  it("knows NVMe by its name, a hard disk by its speed, whatever its form factor", () => {
    expect(driveFormOf({ devicename: "nvme0n1" })).toBe("nvme");
    expect(
      driveFormOf(
        { devicename: "sda" },
        { rotationrate: "7200 rpm", formfactor: "3.5 inches" },
      ),
    ).toBe("hdd");
    expect(
      driveFormOf(
        { devicename: "sda" },
        { rotationrate: "5400 rpm", formfactor: "2.5 inches" },
      ),
    ).toBe("hdd");
  });

  it("calls a disk on USB that reports no kind a USB flash drive, and a USB disk that does its kind", () => {
    expect(driveFormOf({ devicename: "sdi", ...usbLinks })).toBe("usb");
    expect(driveFormOf({ devicename: "sdi", ...usbLinks }, {})).toBe("usb");
    expect(
      driveFormOf(
        { devicename: "sdk", ...usbLinks },
        { rotationrate: "5400 rpm" },
      ),
    ).toBe("hdd");
  });

  it("never guesses: no read and no USB link is no form", () => {
    expect(driveFormOf({ devicename: "sdc" })).toBeNull();
    expect(
      driveFormOf({
        devicename: "sdc",
        devicefile: "/dev/disk/by-id/ata-Example_SSD_EXAMPLE-SERIAL-0004",
        devicelinks: ["/dev/disk/by-path/pci-0000:00:17.0-ata-3"],
      }),
    ).toBeNull();
  });

  it("knows a disk on USB by its by-id or its by-path link only", () => {
    expect(isUsbDisk(usbLinks)).toBe(true);
    expect(
      isUsbDisk({
        devicelinks: [
          "/dev/disk/by-path/pci-0000:00:14.0-usb-0:3:1.0-scsi-0:0:0:0",
        ],
      }),
    ).toBe(true);
    expect(
      isUsbDisk({
        devicefile: "/dev/disk/by-id/ata-Example_usb-ish_name",
        devicelinks: ["/dev/disk/by-id/wwn-0x5000"],
      }),
    ).toBe(false);
    expect(isUsbDisk({})).toBe(false);
  });

  it("gives each form its kind for the temperatures and its picture", () => {
    expect(
      (
        [
          "hdd",
          "ssd",
          "sata-ssd",
          "m2-sata",
          "nvme",
          "usb",
          "emmc",
          null,
        ] as const
      ).map((form) => [driveKindOfForm(form), drivePictureShapeOf(form)]),
    ).toEqual([
      ["hdd", "hdd"],
      ["ssd", "ssd"],
      ["ssd", "ssd"],
      ["ssd", "m2-sata"],
      ["nvme", "nvme"],
      ["usb", "usb"],
      ["emmc", "emmc"],
      [null, "disk"],
    ]);
  });
});

describe("flash on the MMC bus", () => {
  it("is an eMMC or an SD card by its name alone: OMV lists no model and no type for it", () => {
    // DiskMgmt.getList's row for the mainboard's eMMC: no model, no vendor, an mmc- link.
    const mmc = {
      devicename: "mmcblk0",
      devicefile: "/dev/disk/by-id/mmc-EXAMPLE_0x00000001",
      devicelinks: ["/dev/disk/by-id/mmc-EXAMPLE_0x00000001"],
    };
    expect(driveFormOf(mmc)).toBe("emmc");
    // Even when smartctl says something, the name decides, as for NVMe.
    expect(driveFormOf(mmc, { rotationrate: "7200 rpm" })).toBe("emmc");
    // A partition's name or a look-alike is not one.
    expect(driveKindOf({ devicename: "mmcblk" })).toBeNull();
    expect(driveKindOf({ devicename: "sdmmcblk0" })).toBeNull();
  });

  it("is drawn as a flash card: its cut corner, its contacts and one chip", () => {
    const { container } = render(<DrivePicture kind="emmc" size="tile" />);
    const svg = container.querySelector("svg[data-kind=emmc]");
    expect(svg?.querySelectorAll("[data-part=body]")).toHaveLength(1);
    expect(svg?.querySelectorAll("[data-part=faint]")).toHaveLength(6);
    expect(svg?.querySelectorAll("[data-part=chip]")).toHaveLength(1);
  });
});

describe("driveKindOf", () => {
  it("knows an NVMe SSD by its name and the others by Smart.getInformation, and never guesses", () => {
    expect(driveKindOf({ devicename: "nvme0n1" })).toBe("nvme");
    expect(driveKindOf({ devicename: "mmcblk0" })).toBe("emmc");
    expect(
      driveKindOf(
        { devicename: "sda" },
        { rotationrate: "Solid State Device" },
      ),
    ).toBe("ssd");
    expect(
      driveKindOf({ devicename: "sdb" }, { rotationrate: "7200 rpm" }),
    ).toBe("hdd");
    expect(driveKindOf({ devicename: "sdc" })).toBeNull();
    expect(driveKindOf({ devicename: "sdc" }, { rotationrate: "" })).toBeNull();
  });
});
