// SPDX-License-Identifier: GPL-3.0-or-later
// An area's icon (src/areas.css, owner 2026-12-07): no tile behind it, two tones. The outline is the
// area's ink and the inside of its closed shapes the area's fill; an open lucide path stays a line.
// The page's icon arrives once, on the motion tokens.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(PKG, "package.json"));

async function loadStylesheet(id, base) {
  let file;
  if (id.startsWith(".") || id.startsWith("/")) {
    file = path.resolve(base, id);
  } else if (id === "tailwindcss") {
    file = require.resolve("tailwindcss/index.css");
  } else {
    file = createRequire(path.join(base, "index.js")).resolve(id);
  }
  return {
    path: file,
    base: path.dirname(file),
    content: await readFile(file, "utf8"),
  };
}

const SLOTS = String.raw`:is\(\s*\[data-slot="area-tile"\],\s*\[data-slot="section-icon"\],\s*\[data-slot="area-tile-nav"\],\s*\[data-slot="row-icon"\],\s*\[data-slot="flow-picture"\] \[data-part="device"\]\s*\)`;

let css;
before(async () => {
  const tailwind = await import(require.resolve("tailwindcss"));
  const compile = tailwind.compile ?? tailwind.default.compile;
  const entry = path.join(PKG, "index.css");
  const compiler = await compile(await readFile(entry, "utf8"), {
    base: PKG,
    from: entry,
    loadStylesheet,
  });
  css = compiler.build([]);
});

describe("an area's icon", () => {
  it("takes one palette in every area: each area resolves to the same tokens", () => {
    // owner, 2026-12-29: "the colour coded subsystems produce inconsistency; move it to the original
    // theme palette". Every `data-area` resolves to Racing blue's family; no area has a hue of its own.
    const rule = /:root,\s*\[data-area\]\s*\{([^}]*)\}/.exec(css);
    assert.ok(rule, "one rule for :root and every data-area");
    for (const part of ["", "-fill", "-wash", "-title"]) {
      assert.match(
        rule[1],
        new RegExp(
          String.raw`--area${part}: var\(--theme-area-brand${part}\);`,
        ),
        part,
      );
    }
    for (const retired of [
      "storage",
      "network",
      "users",
      "services",
      "system",
    ]) {
      assert.doesNotMatch(css, new RegExp(`--theme-area-${retired}`), retired);
      assert.doesNotMatch(css, new RegExp(`data-area="${retired}"`), retired);
    }
    // A group the reader is not in is neutral.
    assert.match(
      css,
      /\[data-area="neutral"\]\s*\{[^}]*--area: var\(--theme-muted-foreground\);/,
    );
  });

  it("fills a custom icon's plane with the area's fill", () => {
    assert.match(
      css,
      new RegExp(
        SLOTS +
          String.raw`\s*\[data-slot="icon"\]\s*\[data-part="plane"\] \{\s*fill: var\(--area-fill\);`,
      ),
    );
  });

  it("fills only the closed shapes of a lucide icon, so an open path stays a line", () => {
    const rule = css.match(
      new RegExp(
        SLOTS + String.raw`\s*svg\.lucide\s*:is\(([^)]*)\) \{([^}]*)\}`,
      ),
    );
    assert.ok(rule, "the lucide fill rule is compiled");
    const shapes = rule[1].split(",").map((s) => s.trim());
    assert.deepEqual(shapes, [
      "circle",
      "ellipse",
      "rect",
      "polygon",
      'path[d$="z" i]',
    ]);
    assert.match(rule[2], /fill: var\(--area-fill\);/);
  });

  it("has no tile: no rule of its own paints a ground behind it", () => {
    const own = [
      ...css.matchAll(
        /\[data-slot="(?:area-tile|section-icon|area-tile-nav)"\][^{]*\{([^}]*)\}/g,
      ),
    ];
    assert.ok(own.length > 0);
    for (const [, body] of own) {
      assert.doesNotMatch(body, /background/);
    }
  });

  it("brings the page's icon in once, on the motion tokens", () => {
    assert.match(
      css,
      /\[data-slot="area-tile"\] > svg \{\s*animation: area-icon-in var\(--duration-slow\) var\(--ease-settle\) both;/,
    );
    assert.doesNotMatch(css, /area-tile-in/);
  });
});

// The page's tint (owner, 2026-12-29, slice 33): the top of the content in a faint wash of Racing
// blue, the same in every area, a vertical linear fade from the top edge only, to nothing over the
// reach token.
describe("the page's tint", () => {
  let built;
  before(async () => {
    const tailwind = await import(require.resolve("tailwindcss"));
    const compile = tailwind.compile ?? tailwind.default.compile;
    const entry = path.join(PKG, "index.css");
    const compiler = await compile(await readFile(entry, "utf8"), {
      base: PKG,
      from: entry,
      loadStylesheet,
    });
    built = compiler.build(["page-tint"]);
  });

  it("takes one tint in every area, and no area tint is left", () => {
    assert.match(built, /--theme-page-tint: color-mix\(/);
    assert.doesNotMatch(built, /--area-tint|--theme-area-\w+-tint/);
  });

  it("fades from the top to nothing over the reach, never radial, never repeated", () => {
    const rule = /\.page-tint \{([^}]*)\}/.exec(built);
    assert.ok(rule, "page-tint is built");
    assert.match(
      rule[1],
      /background-image: linear-gradient\(\s*to bottom,\s*var\(--theme-page-tint\),\s*transparent var\(--page-tint-reach\)\s*\);/,
    );
    assert.match(rule[1], /background-repeat: no-repeat;/);
    assert.doesNotMatch(built, /radial-gradient/);
  });

  it("registers the rail notch's place as a length, so it rides the disc's spring", () => {
    assert.match(
      built,
      /@property --rail-disc-mid \{\s*syntax: "<length>";\s*inherits: true;\s*initial-value: 0px;\s*\}/,
    );
  });
});
