// SPDX-License-Identifier: GPL-3.0-or-later
// One row, one destination (style guide 5.2, owner 2026-12-23): a row whose RowLink opens a page holds
// no other link and no link-styled text. Its names are plain text, and the cross-links are on the page
// it opens. Actions stay, as buttons (a button drawn as a router link carries `data-slot="button"`).
// Checked after every test, on whatever the test rendered, so a new row cannot bring a link back.

/** The class names that make text look like a link. */
const LINK_LOOK = /(^|\s)(underline|text-link|text-action-label)(\s|$)/u;

/** What breaks the rule in the document, one line each: the stray element and the row it is in. */
export function rowLinkOffences(root: ParentNode = document): string[] {
  const out: string[] = [];
  for (const row of root.querySelectorAll("[data-row]")) {
    const own = row.querySelector('[data-slot="row-link"]');
    if (own === null) {
      continue;
    }
    const where = (own.textContent ?? "").trim().slice(0, 40);
    for (const el of row.querySelectorAll("a, [role=link], [class]")) {
      if (
        el === own ||
        own.contains(el) ||
        el.closest('[data-slot="button"]')
      ) {
        continue;
      }
      const words = (el.textContent ?? "").trim().slice(0, 40);
      if (el.matches("a, [role=link]")) {
        out.push(`a link "${words}" in the row "${where}"`);
      } else if (
        LINK_LOOK.test(el.getAttribute("class") ?? "") &&
        words !== ""
      ) {
        out.push(`link-styled text "${words}" in the row "${where}"`);
      }
    }
  }
  return out;
}
