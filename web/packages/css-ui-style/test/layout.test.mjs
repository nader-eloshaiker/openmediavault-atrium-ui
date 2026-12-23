// SPDX-License-Identifier: GPL-3.0-or-later
// Real-data layout (owner, 2026-12-23): a data table's frame marks itself stacked when its columns do
// not fit (react-ui-components table-fit.ts), and the variants follow that mark, not a width; the
// index's arrival plays only while the index arrives, so nothing can start it again later.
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
  css = compiler.build([
    "stacked:block",
    "unstacked:whitespace-nowrap",
    "@min-[40rem]:stacked:col-span-1",
  ]);
});

/** Every rule (selector and declarations) in the compiled stylesheet. */
function rules() {
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selector: m[1].trim(),
    body: m[2],
  }));
}

describe("a data table's layout", () => {
  it("stacks by the frame's mark, at zero specificity", () => {
    assert.match(
      css,
      /\.stacked\\:block:where\(\[data-stacked\], \[data-stacked\] \*\)\s*\{\s*display: block;/,
    );
  });

  it("keeps the columns' rules off a stacked table", () => {
    assert.match(
      css,
      /\.unstacked\\:whitespace-nowrap:not\(:where\(\[data-stacked\], \[data-stacked\] \*\)\)\s*\{\s*white-space: nowrap;/,
    );
  });

  it("flows a stacked row's lines into columns only in a wide frame", () => {
    assert.match(
      css,
      /@container \(width >= 40rem\)\s*\{\s*\.\\@min-\\\[40rem\\\]\\:stacked\\:col-span-1:where/,
    );
  });
});

describe("the index's arrival", () => {
  it("plays only while the index wears data-arriving", () => {
    const arrival = rules().filter(({ body }) =>
      /animation: nav-(draw|fade|led|drop)/.test(body),
    );
    assert.ok(arrival.length >= 4, "the arrival's rules");
    for (const { selector } of arrival) {
      for (const part of selector.split(",")) {
        assert.match(
          part,
          /\[data-slot="nav-index"\]\[data-arriving\]/,
          `${part.trim()} plays outside the arrival`,
        );
      }
    }
  });
});
