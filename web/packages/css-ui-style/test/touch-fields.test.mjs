// SPDX-License-Identifier: GPL-3.0-or-later
// Text fields on a touch screen (src/touch-fields.css, slice 28): at least 16px, so Safari on iOS does
// not zoom the page in when one takes focus and leave every later page wider than the phone. Outside
// any layer, so a field's own text-size utility cannot bring it under 16px again.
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
  css = compiler.build(["text-sm"]);
});

/** The touch screen's block: from its media query to its closing brace. */
function touchBlock() {
  const start = css.indexOf("@media (pointer: coarse)");
  assert.notEqual(start, -1, "no (pointer: coarse) block");
  let depth = 0;
  for (let i = css.indexOf("{", start); i < css.length; i += 1) {
    if (css[i] === "{") {
      depth += 1;
    }
    if (css[i] === "}") {
      depth -= 1;
    }
    if (depth === 0) {
      return { start, text: css.slice(start, i + 1) };
    }
  }
  throw new Error("unclosed block");
}

describe("text fields on a touch screen", () => {
  it("are at least 16px: text inputs, selects, text areas and editable text", () => {
    const { text } = touchBlock();
    for (const part of [
      "input:not(",
      "select",
      "textarea",
      "[contenteditable]",
    ]) {
      assert.ok(text.includes(part), `${part} is missing`);
    }
    assert.match(text, /font-size:\s*max\(1rem,\s*1em\)/);
  });

  it("leave check boxes, radios, sliders and buttons alone", () => {
    const { text } = touchBlock();
    for (const type of ["checkbox", "radio", "range", "button", "submit"]) {
      assert.match(text, new RegExp(`\\[type="${type}"\\]`));
    }
  });

  it("are in no layer, so a field's text-size utility does not win", () => {
    const { start } = touchBlock();
    // Tailwind's layers close before the unlayered rules; the block opens outside every @layer.
    let depth = 0;
    for (let i = 0; i < start; i += 1) {
      if (css[i] === "{") {
        depth += 1;
      }
      if (css[i] === "}") {
        depth -= 1;
      }
    }
    assert.equal(depth, 0, "the block is inside another block");
    assert.match(css, /@layer utilities\s*\{[^]*\.text-sm\s*\{/);
  });
});
