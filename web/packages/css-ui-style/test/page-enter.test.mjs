// SPDX-License-Identifier: GPL-3.0-or-later
// A page's entrance (src/page-enter.css; owner, 2026-12-29): the blocks come in once when the page
// opens, one after another, only while the page wears data-entering; on the motion tokens; not at
// all under the reduced-motion preference.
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
  css = compiler.build(["ease-spring", "duration-spring", "duration-enter"]);
});

/** Every rule (selector and declarations) in the compiled stylesheet. */
function rules() {
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selector: m[1].trim(),
    body: m[2],
  }));
}

describe("a page's entrance", () => {
  it("plays only while the page or an Entrance wears data-entering", () => {
    const entrance = rules().filter(({ body }) =>
      /animation: page-enter/.test(body),
    );
    assert.equal(entrance.length, 1, "one rule plays it");
    for (const part of entrance[0].selector.split(/,(?![^(]*\))/)) {
      assert.match(
        part,
        /\[data-entering\]/,
        `${part.trim()} plays outside the entrance`,
      );
    }
    assert.match(
      entrance[0].body,
      /animation: page-enter var\(--duration-enter\) var\(--ease-enter\) both;/,
    );
    assert.match(
      entrance[0].body,
      /animation-delay: calc\(var\(--enter-index, 0\) \* var\(--motion-stagger\)\)/,
    );
  });

  it("staggers at most eight blocks: the eighth and after come together", () => {
    const indexes = [...css.matchAll(/--enter-index: (\d+);/g)].map((m) =>
      Number(m[1]),
    );
    assert.ok(indexes.length >= 12);
    assert.equal(Math.max(...indexes), 7);
    assert.match(css, /> :nth-child\(n \+ 8\)\s*\{\s*--enter-index: 7;/);
  });

  it("starts transparent, half a rise lower and soft, from the tokens", () => {
    assert.match(
      css,
      /@keyframes page-enter \{\s*from \{\s*opacity: 0;\s*translate: 0 calc\(var\(--motion-rise\) \/ 2\);\s*filter: blur\(var\(--motion-enter-blur\)\);/,
    );
  });

  it("is not played under the reduced-motion preference", () => {
    assert.match(
      css,
      /\[data-motion="reduced"\] :is\(\[data-slot="page"\], \[data-slot="entrance"\]\)\[data-entering\] > \*,[^{]*\{\s*animation: none !important;/,
    );
  });
});

describe("the rail's spring", () => {
  it("is a utility on its own token, with a duration that reduced motion zeroes", () => {
    assert.match(css, /\.ease-spring \{[^}]*var\(--ease-spring\)/);
    assert.match(css, /\.duration-spring \{[^}]*var\(--duration-spring\)/);
    assert.match(css, /--ease-spring: linear\(/);
    assert.match(
      css,
      /@media \(prefers-reduced-motion: reduce\) \{[^}]*--duration-spring: 0ms;[^}]*--motion-enter-blur: 0px;/,
    );
  });
});
