#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
// Writes the debian/changelog entry of the version on a release-please pull request
// (docs/releasing.md). release-please keeps the version in .release-please-manifest.json and the
// notes in CHANGELOG.md; it has no Debian updater, so the workflow runs this on the release pull
// request's branch and commits the result.
//
// - The version: semver "8.0.0-beta11" is Debian "8.0.0~beta11", so a beta sorts before 8.0.0.
// - The words: the version's CHANGELOG.md section, one entry per line, without links or commit IDs.
// - The date: now, or a minute after the entry before it if that is later. lintian refuses an entry
//   that is not newer than the one before it.
// - Run again on the same version, it replaces its own entry, so the release pull request can be
//   rebuilt as often as release-please rewrites it.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const WIDTH = 76;

/** "8.0.0-beta11" -> "8.0.0~beta11"; "8.0.0" stays. */
export function debianVersion(semver) {
  if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(semver))
    throw new Error(`not a version: ${semver}`);
  return semver.replace("-", "~");
}

/** The bullet lines of one version's section in a release-please CHANGELOG.md, cleaned for Debian. */
export function changelogItems(markdown, semver) {
  const lines = markdown.split("\n");
  const start = lines.findIndex(
    (l) =>
      l.startsWith("## ") &&
      (l.includes(`[${semver}]`) || l.slice(3).trim().split(" ")[0] === semver),
  );
  if (start === -1)
    throw new Error(`CHANGELOG.md has no section for ${semver}`);
  const items = [];
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith("## ")) break;
    if (!line.startsWith("* ")) continue; // headings, blank lines and nested notes
    let text = line.slice(2);
    text = text.replace(/\s*\(\[[0-9a-f]{7,40}\]\([^)]*\)\)/g, ""); // ([abc1234](commit link))
    text = text.replace(/\[#(\d+)\]\([^)]*\)/g, "#$1"); // [#193](pull link) -> #193
    text = text.replace(/^\*\*[^*]+:\*\*\s*/, ""); // **scope:** prefix
    text = text
      .replace(/\*\*|`/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!text) continue;
    text = text[0].toUpperCase() + text.slice(1);
    if (!/[.!?]$/.test(text)) text += ".";
    items.push(text);
  }
  return items;
}

/** One "  * " item, wrapped to WIDTH with a four-space hanging indent. */
export function wrapItem(text) {
  const out = [];
  let line = "  *";
  for (const word of text.split(" ")) {
    if (
      line.length + 1 + word.length > WIDTH &&
      line.trim() !== "*" &&
      line.trim() !== ""
    ) {
      out.push(line);
      line = "   ";
    }
    line += ` ${word}`;
  }
  out.push(line);
  return out.join("\n");
}

/** RFC 2822 in UTC, as dpkg-parsechangelog reads it. */
export function rfc2822(date) {
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][
    date.getUTCDay()
  ];
  const month = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ][date.getUTCMonth()];
  const p = (n) => String(n).padStart(2, "0");
  return `${day}, ${p(date.getUTCDate())} ${month} ${date.getUTCFullYear()} ${p(date.getUTCHours())}:${p(date.getUTCMinutes())}:${p(date.getUTCSeconds())} +0000`;
}

/** Splits debian/changelog into entries, each from its "pkg (version)" line to its " -- " line. */
function entries(changelog) {
  const out = [];
  let current = null;
  for (const line of changelog.replace(/\n+$/, "").split("\n")) {
    if (current === null) {
      if (line.trim() === "") continue;
      current = [line];
    } else {
      current.push(line);
    }
    if (line.startsWith(" -- ")) {
      out.push(current.join("\n"));
      current = null;
    }
  }
  if (current) throw new Error("debian/changelog ends inside an entry");
  return out;
}

const header = /^(\S+) \(([^)]+)\)/;
const trailer = /^ -- (.+ <[^>]+>) {2}(.+)$/m;

/**
 * The changelog with the entry for `semver` first: added, or put in place of an entry for the same
 * version. `now` is the time to stamp it with, unless the entry below it is not older.
 */
export function withEntry(changelog, semver, items, now) {
  const version = debianVersion(semver);
  let list = entries(changelog);
  if (list.length === 0) throw new Error("debian/changelog has no entry");
  if (list[0].match(header)?.[2] === version) list = list.slice(1);
  const previous = list[0];
  const [, pkg] = previous.match(header) ?? [];
  const [, maintainer, previousDate] = previous.match(trailer) ?? [];
  if (!pkg || !maintainer)
    throw new Error("cannot read the newest debian/changelog entry");
  const floor = Date.parse(previousDate) + 60_000;
  if (Number.isNaN(floor))
    throw new Error(`cannot read the date ${previousDate}`);
  const stamp = new Date(Math.max(now.getTime(), floor));
  const body = (items.length ? items : ["Maintenance release."])
    .map(wrapItem)
    .join("\n");
  const entry = `${pkg} (${version}) stable; urgency=low\n\n${body}\n\n -- ${maintainer}  ${rfc2822(stamp)}`;
  return `${[entry, ...list].join("\n\n")}\n`;
}

function main() {
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const manifest = JSON.parse(
    readFileSync(`${root}.release-please-manifest.json`, "utf8"),
  );
  const semver = manifest["."];
  const items = changelogItems(
    readFileSync(`${root}CHANGELOG.md`, "utf8"),
    semver,
  );
  const path = `${root}debian/changelog`;
  const before = readFileSync(path, "utf8");
  // A rerun on the same version keeps that entry's date, so it changes nothing when the words are
  // the same and makes no new commit.
  const current = entries(before)[0];
  const own =
    current.match(header)?.[2] === debianVersion(semver)
      ? Date.parse(current.match(trailer)?.[2] ?? "")
      : NaN;
  const next = withEntry(
    before,
    semver,
    items,
    Number.isNaN(own) ? new Date() : new Date(own),
  );
  if (next === before) {
    console.log(`debian/changelog already has ${debianVersion(semver)}`);
    return;
  }
  writeFileSync(path, next);
  console.log(
    `debian/changelog: ${debianVersion(semver)}, ${items.length} item(s)`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
