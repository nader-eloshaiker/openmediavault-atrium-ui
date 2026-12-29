// SPDX-License-Identifier: GPL-3.0-or-later
// The breadcrumb trail of a ZFS page (owner, 2026-12-29: the whole way back up, not only the parent):
// "ZFS", then the pool, then each file system between the pool and the page's own object. The page's
// own object has no crumb; its title names it.

export type ZfsCrumb =
  | { kind: "zfs" }
  | { kind: "pool"; pool: string }
  | { kind: "fs"; path: string };

/**
 * The trail down to and including `under`: the pool or file system the page is under, by its full
 * name ("tank", "tank/media"); null for a page right under the ZFS page (a pool's own page, the
 * create form).
 */
export function zfsTrail(under: string | null): ZfsCrumb[] {
  const trail: ZfsCrumb[] = [{ kind: "zfs" }];
  if (under === null || under === "") {
    return trail;
  }
  const parts = under.split("/");
  trail.push({ kind: "pool", pool: parts[0] ?? under });
  for (let i = 2; i <= parts.length; i += 1) {
    trail.push({ kind: "fs", path: parts.slice(0, i).join("/") });
  }
  return trail;
}

/**
 * What a file system or volume is under: the file system that holds it ("tank/media" for
 * "tank/media/photos"), or its pool for a pool's own folder and anything right on the pool.
 */
export function zfsParentOf(path: string): string {
  const cut = path.lastIndexOf("/");
  return cut === -1 ? path : path.slice(0, cut);
}
