// SPDX-License-Identifier: GPL-3.0-or-later
// The debian/changelog entry written on a release-please pull request. The changelog below has the
// shape of the real one; the maintainer is a documentation name.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  changelogItems,
  debianVersion,
  rfc2822,
  withEntry,
  wrapItem,
} from "./debian-changelog.mjs";

const OLD = `openmediavault-atrium-ui (8.0.0~beta10) stable; urgency=low

  * The rail is a navy gradient.

 -- Example Maintainer <maintainer@example.org>  Tue, 29 Dec 2026 23:30:00 +1100

openmediavault-atrium-ui (8.0.0~beta9) stable; urgency=low

  * The menu lists each pool.

 -- Example Maintainer <maintainer@example.org>  Tue, 29 Dec 2026 23:00:00 +1100
`;

const NOTES = `# Changelog

## [8.0.0-beta11](https://github.com/example/repo/compare/v8.0.0-beta10...v8.0.0-beta11) (2026-12-30)


### Features

* **zfs:** a pool's page lists its trim jobs ([#201](https://github.com/example/repo/issues/201)) ([0123abc](https://github.com/example/repo/commit/0123abcdef))
* the dashboard draws \`bcache\` disks as in use ([#202](https://github.com/example/repo/issues/202)) ([4567def](https://github.com/example/repo/commit/4567def0))


### Bug fixes

* Disks: a long model name no longer pushes the size off the row on a phone, which made the size unreadable on narrow screens ([#203](https://github.com/example/repo/issues/203)) ([89abcde](https://github.com/example/repo/commit/89abcde1))

## [8.0.0-beta10](https://github.com/example/repo/compare/v8.0.0-beta9...v8.0.0-beta10) (2026-12-29)

* an older entry ([1111111](https://github.com/example/repo/commit/1111111))
`;

test("a beta's version takes a tilde, so it sorts before the release", () => {
  assert.equal(debianVersion("8.0.0-beta11"), "8.0.0~beta11");
  assert.equal(debianVersion("8.0.0"), "8.0.0");
  assert.throws(() => debianVersion("v8.0.0"));
});

test("the version's section loses its links, commit IDs and scopes", () => {
  assert.deepEqual(changelogItems(NOTES, "8.0.0-beta11"), [
    "A pool's page lists its trim jobs (#201).",
    "The dashboard draws bcache disks as in use (#202).",
    "Disks: a long model name no longer pushes the size off the row on a phone, which made the size unreadable on narrow screens (#203).",
  ]);
  assert.deepEqual(changelogItems(NOTES, "8.0.0-beta10"), ["An older entry."]);
  assert.throws(() => changelogItems(NOTES, "8.0.0-beta12"), /no section/);
});

test("an item wraps at 76 columns with a hanging indent", () => {
  const text = changelogItems(NOTES, "8.0.0-beta11")[2];
  const lines = wrapItem(text).split("\n");
  assert.ok(lines.length > 1);
  assert.ok(lines[0].startsWith("  * Disks:"));
  for (const line of lines) assert.ok(line.length <= 76, line);
  for (const line of lines.slice(1)) assert.match(line, /^ {4}\S/);
  assert.equal(lines.join(" ").replace(/\s+/g, " ").replace(/^ \* /, ""), text);
});

test("the new entry goes first, signed like the one before it", () => {
  const items = changelogItems(NOTES, "8.0.0-beta11");
  const now = new Date("2026-12-30T09:15:00Z");
  const out = withEntry(OLD, "8.0.0-beta11", items, now);
  const head = out.split("\n\n")[0];
  assert.equal(
    head,
    "openmediavault-atrium-ui (8.0.0~beta11) stable; urgency=low",
  );
  assert.match(
    out,
    / -- Example Maintainer <maintainer@example.org> {2}Wed, 30 Dec 2026 09:15:00 \+0000\n\nopenmediavault-atrium-ui \(8\.0\.0~beta10\)/,
  );
  assert.ok(out.endsWith("Tue, 29 Dec 2026 23:00:00 +1100\n"));
  assert.equal(out.split("8.0.0~beta11").length, 2);
});

test("the date is never older than the entry before it", () => {
  // beta10 is 12:30 UTC; a release at 12:00 UTC the same day is stamped a minute after it.
  const out = withEntry(
    OLD,
    "8.0.0-beta11",
    ["One."],
    new Date("2026-12-29T12:00:00Z"),
  );
  assert.match(out, /Tue, 29 Dec 2026 12:31:00 \+0000/);
});

test("a rerun replaces its own entry and leaves one entry per version", () => {
  const now = new Date("2026-12-30T09:15:00Z");
  const once = withEntry(OLD, "8.0.0-beta11", ["First words."], now);
  const twice = withEntry(once, "8.0.0-beta11", ["Better words."], now);
  assert.equal(twice.split("(8.0.0~beta11)").length, 2);
  assert.match(twice, /Better words\./);
  assert.doesNotMatch(twice, /First words/);
  assert.equal(withEntry(once, "8.0.0-beta11", ["First words."], now), once);
});

test("a section with nothing to list still makes a valid entry", () => {
  const out = withEntry(
    OLD,
    "8.0.0-beta11",
    [],
    new Date("2026-12-30T09:15:00Z"),
  );
  assert.match(out, /\n {2}\* Maintenance release\.\n/);
});

test("the date reads as RFC 2822 in UTC", () => {
  assert.equal(
    rfc2822(new Date("2027-01-02T03:04:05Z")),
    "Sat, 02 Jan 2027 03:04:05 +0000",
  );
});
