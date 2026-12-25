// SPDX-License-Identifier: GPL-3.0-or-later
// The Foundations pages cover everything the stylesheet configures (owner, 2026-12-26: "the design
// system should cover all the tailwind token, utility classes etc that have been configured"). The
// pages draw their entries from css-ui-style's generated manifest, so the coverage that can break is
// here: the manifest is current with the CSS, every token falls in a group of a page, every variable
// stands on a page, and every utility, variant, theme reset and file has its words. A token, a
// utility or a class added to the stylesheet without a home on a page fails this test.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  groupOf,
  manifest,
  RESET_ABOUT,
  SET_ABOUT,
  TOKEN_GROUPS,
  UTILITY_ABOUT,
  VARIABLE_HOMES,
  VARIANT_ABOUT,
} from "./foundations-map";

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(here, "..");
const GENERATOR = path.resolve(
  here,
  "../../../css-ui-style/scripts/foundations.mjs",
);

function storyTitles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return storyTitles(full);
    }
    if (!entry.name.endsWith(".stories.tsx")) {
      return [];
    }
    const title = /title: "([^"]+)"/.exec(readFileSync(full, "utf8"))?.[1];
    return title ? [title] : [];
  });
}

describe("the Foundations pages", () => {
  it("draw from a manifest that is current with the stylesheet", () => {
    expect(() =>
      execFileSync(process.execPath, [GENERATOR, "--check"], {
        stdio: "pipe",
      }),
    ).not.toThrow();
  });

  it("give every token a group on a page", () => {
    const homeless = manifest.tokens
      .filter((token) => groupOf(token) === undefined)
      .map((token) => token.name);
    expect(homeless).toEqual([]);
  });

  it("have no group without a token", () => {
    const empty = TOKEN_GROUPS.filter(
      (group) => !manifest.tokens.some((t) => groupOf(t)?.id === group.id),
    ).map((group) => group.id);
    expect(empty).toEqual([]);
  });

  it("show every variable: on the row of a token that reads it, under its file, or on its own", () => {
    const read = new Set(manifest.tokens.flatMap((t) => t.reads));
    const homeless = manifest.variables
      .filter(
        (v) =>
          !read.has(v.name) &&
          v.file === "generated/tokens.css" &&
          !VARIABLE_HOMES.some((home) => home.match.test(v.name)),
      )
      .map((v) => v.name);
    expect(homeless).toEqual([]);
  });

  it("say what every utility, variant and theme reset is for", () => {
    expect(manifest.utilities.map((u) => u.name).sort()).toEqual(
      Object.keys(UTILITY_ABOUT).sort(),
    );
    expect(manifest.variants.map((v) => v.name).sort()).toEqual(
      Object.keys(VARIANT_ABOUT).sort(),
    );
    expect(manifest.resets.map((r) => r.name).sort()).toEqual(
      Object.keys(RESET_ABOUT).sort(),
    );
  });

  it("say what every file is for, and link stories that exist", () => {
    expect(manifest.sets.map((s) => s.file).sort()).toEqual(
      Object.keys(SET_ABOUT).sort(),
    );
    const titles = new Set(storyTitles(SRC));
    const missing = Object.values(SET_ABOUT)
      .flatMap((about) => about.stories)
      .filter((title) => !titles.has(title));
    expect(missing).toEqual([]);
  });

  it("list every class, data-slot and keyframe of a file under that file", () => {
    // The Class sets page draws each set's lists as they are; this pins that the reader found the
    // hooks a component sets, so an empty list is never mistaken for coverage.
    const rows = manifest.sets.find((s) => s.file === "src/rows.css");
    expect(rows?.slots).toContain("row-link");
    const icons = manifest.sets.find((s) => s.file === "src/icons.css");
    expect(icons?.classes).toContain("lucide");
    expect(icons?.keyframes.length).toBeGreaterThan(0);
    const shell = manifest.sets.find((s) => s.file === "src/shell.css");
    expect(shell?.viewTransitions).toContain("shell-main");
  });
});
