// SPDX-License-Identifier: GPL-3.0-or-later
// The File permissions page's shape while it is read (slice 23): the three sections, Owner and group
// (five rows), Users and groups (five rows) and Save options (two), at their own heights, so nothing
// moves when the read arrives.
import { Skeleton } from "@atrium-ui/react-ui-components";

const SECTIONS = [
  { id: "owner", rows: ["owner", "group", "user", "groupPerms", "other"] },
  { id: "entries", rows: ["a", "b", "c", "d", "e"] },
  { id: "options", rows: ["recursive", "replace"] },
] as const;

export function FileAclSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-section">
      {SECTIONS.map(({ id, rows }) => (
        <div key={id} className="flex max-w-3xl flex-col gap-pair">
          <Skeleton shape="block" className="h-6 w-48" />
          {rows.map((row) => (
            <Skeleton key={row} shape="block" className="h-11 w-full" />
          ))}
        </div>
      ))}
    </div>
  );
}
