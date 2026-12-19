// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { fieldWidthFor, selectWidthFor, textWidthInCh } from "./control-class";

describe("fieldWidthFor", () => {
  it("takes the narrowest step that holds the characters", () => {
    expect(fieldWidthFor(5)).toBe("number");
    expect(fieldWidthFor(8)).toBe("number");
    expect(fieldWidthFor(9)).toBe("code");
    expect(fieldWidthFor(15)).toBe("address");
    expect(fieldWidthFor(20)).toBe("name");
    expect(fieldWidthFor(30)).toBe("wide");
    expect(fieldWidthFor(41)).toBe("full");
  });

  it("counts what the control adds beside the text", () => {
    expect(fieldWidthFor(8, 2)).toBe("code");
    expect(fieldWidthFor(0, -3)).toBe("number");
  });
});

describe("selectWidthFor", () => {
  it("fits the longest option and the chevron", () => {
    // A time: "03:00" and a chevron fit a short step, never the column.
    expect(selectWidthFor(["00:00", "03:00", "23:00"])).toBe("number");
    expect(selectWidthFor(["03:00 AM", "11:00 PM"])).toBe("address");
    expect(selectWidthFor(["GiB", "TiB"])).toBe("number");
    expect(selectWidthFor(["Every hour", "Every week", "Custom"])).toBe(
      "address",
    );
    expect(selectWidthFor(["Short self-test", "Offline immediate test"])).toBe(
      "name",
    );
    expect(selectWidthFor(["/dev/sda, Example Disk Model 4000, 3.6 TiB"])).toBe(
      "wide",
    );
    expect(
      selectWidthFor([
        "/dev/disk/by-id/ata-EXAMPLE_DISK_MODEL_4000_SERIAL, 3.6 TiB",
      ]),
    ).toBe("full");
  });

  it("is a number's width for no options", () => {
    expect(selectWidthFor([])).toBe("number");
  });
});

describe("textWidthInCh", () => {
  it("counts a digit or a capital as one ch, a small letter less, a space or a mark half", () => {
    expect(textWidthInCh("03:00")).toBe(4.5);
    expect(textWidthInCh("AM")).toBe(2);
    expect(textWidthInCh("ab")).toBeCloseTo(1.6);
    expect(textWidthInCh("")).toBe(0);
  });
});
