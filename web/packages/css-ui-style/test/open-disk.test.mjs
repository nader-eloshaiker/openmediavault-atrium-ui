// SPDX-License-Identifier: GPL-3.0-or-later
// The opened hard disk on the sign-in page (src/open-disk.css): its arm swings in once on arrival, on
// the motion tokens, from the park angle the drawing gives it; only the hub turns for good (the disk
// spinning is its state); both stand still under the reduced-motion preference.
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

describe("the opened hard disk", () => {
  it("swings the arm in once, on the motion tokens, from its park angle", () => {
    const found = css.match(
      /\[data-slot="open-disk-picture"\] \[data-part="arm"\]\s*\{([^}]*)\}/,
    );
    assert.ok(found, "a rule for the arm");
    assert.match(found[1], /transform-origin: 0 0;/);
    assert.match(
      found[1],
      /animation: open-disk-arm-in calc\(var\(--duration-glide\) \* 2\)\s+var\(--ease-settle\) var\(--duration-slow\) both;/,
    );
    assert.match(
      css,
      /@keyframes open-disk-arm-in \{\s*from \{\s*rotate: var\(--open-disk-park, 0deg\);/,
    );
    // The one loop is the hub's spin; nothing else in the drawing repeats.
    const loops = [...css.matchAll(/([^{}]*)\{[^}]*infinite[^}]*\}/g)]
      .map((m) => m[1].trim())
      .filter((selector) => selector.includes("open-disk"));
    assert.deepEqual(loops, [
      '[data-slot="open-disk-picture"] [data-part="spin"]',
    ]);
  });

  it("turns the hub about the spindle, slowly and evenly", () => {
    const found = css.match(
      /\[data-slot="open-disk-picture"\] \[data-part="spin"\]\s*\{([^}]*)\}/,
    );
    assert.ok(found, "a rule for the hub");
    assert.match(found[1], /transform-origin: 0 0;/);
    assert.match(found[1], /animation: open-disk-spin 9s linear infinite;/);
    assert.match(css, /@keyframes open-disk-spin \{\s*to \{\s*rotate: 360deg;/);
  });

  it("keeps the arm and the hub still under the Animations preference Reduced", () => {
    assert.match(
      css,
      /\[data-motion="reduced"\] \[data-slot="open-disk-picture"\] \[data-part="arm"\],\s*\[data-motion="reduced"\] \[data-slot="open-disk-picture"\] \[data-part="spin"\] \{\s*animation-name: none;/,
    );
  });
});
