// SPDX-License-Identifier: GPL-3.0-or-later
// A folderBrowser field's path (plugin contracts, section 3): the folders below the field's place, as
// OMV's folder field writes them ("srv/compose/"). Pure.

/** A path's folders: "srv/a/" gives ["srv", "a"]; `..` and `.` are never a folder here. */
export const segmentsOf = (path: string): string[] =>
  path.split("/").filter((s) => s !== "" && s !== "." && s !== "..");

/** The value a chosen folder gives, as OMV's field writes it: "srv/a/", the place itself "/". */
export const pathOf = (segments: readonly string[]): string =>
  `${segments.join("/")}/`;
