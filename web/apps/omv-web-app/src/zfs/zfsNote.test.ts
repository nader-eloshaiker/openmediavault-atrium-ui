// SPDX-License-Identifier: GPL-3.0-or-later
// ZFS's own note on a pool, read from zpool status as each OpenZFS version prints it. The strings are
// those of cmd/zpool/zpool_main.c at zfs-2.2.12 (status_callback), zfs-2.3.10 and zfs-2.4.5
// (print_status_reason). Read side by side, the three print the same English text for every reason
// but one: 2.2 words ZPOOL_STATUS_REMOVED_DEV differently. Each version's table is tested whole.
import { describe, expect, it } from "vitest";
import { parsePoolReport, poolState, type PoolReport } from "./zfsModel.ts";
import {
  noteToShow,
  noteTone,
  readZfsNote,
  type ZfsNoteKind,
} from "./zfsNote.ts";

/** Each reason's status and action, as gettext() gives them to printf in 2.3.10 and 2.4.5. */
const V23: Record<string, [string, string | null]> = {
  MISSING_DEV_R: [
    "One or more devices could not be opened.  Sufficient replicas exist for\n\tthe pool to continue functioning in a degraded state.\n",
    "Attach the missing device and online it using 'zpool online'.\n",
  ],
  MISSING_DEV_NR: [
    "One or more devices could not be opened.  There are insufficient\n\treplicas for the pool to continue functioning.\n",
    "Attach the missing device and online it using 'zpool online'.\n",
  ],
  CORRUPT_LABEL_R: [
    "One or more devices could not be used because the label is missing or\n\tinvalid.  Sufficient replicas exist for the pool to continue\n\tfunctioning in a degraded state.\n",
    "Replace the device using 'zpool replace'.\n",
  ],
  CORRUPT_LABEL_NR: [
    "One or more devices could not be used because the label is missing \n\tor invalid.  There are insufficient replicas for the pool to continue\n\tfunctioning.\n",
    null,
  ],
  FAILING_DEV: [
    "One or more devices has experienced an unrecoverable error.  An\n\tattempt was made to correct the error.  Applications are unaffected.\n",
    "Determine if the device needs to be replaced, and clear the errors\n\tusing 'zpool clear' or replace the device with 'zpool replace'.\n",
  ],
  OFFLINE_DEV: [
    "One or more devices has been taken offline by the administrator.\n\tSufficient replicas exist for the pool to continue functioning in a\n\tdegraded state.\n",
    "Online the device using 'zpool online' or replace the device with\n\t'zpool replace'.\n",
  ],
  REMOVED_DEV: [
    "One or more devices have been removed.\n\tSufficient replicas exist for the pool to continue functioning in a\n\tdegraded state.\n",
    "Online the device using zpool online' or replace the device with\n\t'zpool replace'.\n",
  ],
  RESILVERING: [
    "One or more devices is currently being resilvered.  The pool will\n\tcontinue to function, possibly in a degraded state.\n",
    "Wait for the resilver to complete.\n",
  ],
  REBUILD_SCRUB: [
    "One or more devices have been sequentially resilvered, scrubbing\n\tthe pool is recommended.\n",
    "Use 'zpool scrub' to verify all data checksums.\n",
  ],
  CORRUPT_DATA: [
    "One or more devices has experienced an error resulting in data\n\tcorruption.  Applications may be affected.\n",
    "Restore the file in question if possible.  Otherwise restore the\n\tentire pool from backup.\n",
  ],
  CORRUPT_POOL: [
    "The pool metadata is corrupted and the pool cannot be opened.\n",
    null,
  ],
  VERSION_OLDER: [
    "The pool is formatted using a legacy on-disk format.  The pool can\n\tstill be used, but some features are unavailable.\n",
    "Upgrade the pool using 'zpool upgrade'.  Once this is done, the\n\tpool will no longer be accessible on software that does not support\n\tfeature flags.\n",
  ],
  VERSION_NEWER: [
    "The pool has been upgraded to a newer, incompatible on-disk version.\n\tThe pool cannot be accessed on this system.\n",
    "Access the pool from a system running more recent software, or\n\trestore the pool from backup.\n",
  ],
  FEAT_DISABLED: [
    "Some supported and requested features are not enabled on the pool.\n\tThe pool can still be used, but some features are unavailable.\n",
    "Enable all features using 'zpool upgrade'. Once this is done,\n\tthe pool may no longer be accessible by software that does not support\n\tthe features. See zpool-features(7) for details.\n",
  ],
  COMPATIBILITY_ERR: [
    "This pool has a compatibility list specified, but it could not be\n\tread/parsed at this time. The pool can still be used, but this\n\tshould be investigated.\n",
    "Check the value of the 'compatibility' property against the\n\tappropriate file in /etc/zfs/compatibility.d or /usr/share/zfs/compatibility.d.\n",
  ],
  INCOMPATIBLE_FEAT: [
    "One or more features are enabled on the pool despite not being\n\trequested by the 'compatibility' property.\n",
    "Consider setting 'compatibility' to an appropriate value, or\n\tadding needed features to the relevant file in\n\t/etc/zfs/compatibility.d or /usr/share/zfs/compatibility.d.\n",
  ],
  UNSUP_FEAT_READ: [
    "The pool cannot be accessed on this system because it uses the\n\tfollowing feature(s) not supported on this system:\n",
    "Access the pool from a system that supports the required feature(s),\n\tor restore the pool from backup.\n",
  ],
  UNSUP_FEAT_WRITE: [
    "The pool can only be accessed in read-only mode on this system. It\n\tcannot be accessed in read-write mode because it uses the following\n\tfeature(s) not supported on this system:\n",
    'The pool cannot be accessed in read-write mode. Import the pool with\n\t"-o readonly=on", access the pool from a system that supports the\n\trequired feature(s), or restore the pool from backup.\n',
  ],
  FAULTED_DEV_R: [
    "One or more devices are faulted in response to persistent errors.\n\tSufficient replicas exist for the pool to continue functioning in a\n\tdegraded state.\n",
    "Replace the faulted device, or use 'zpool clear' to mark the device\n\trepaired.\n",
  ],
  FAULTED_DEV_NR: [
    "One or more devices are faulted in response to persistent errors.  There are insufficient replicas for the pool to\n\tcontinue functioning.\n",
    "Destroy and re-create the pool from a backup source.  Manually marking the device\n\trepaired using 'zpool clear' may allow some data to be recovered.\n",
  ],
  IO_FAILURE_MMP: [
    "The pool is suspended because multihost writes failed or were delayed;\n\tanother system could import the pool undetected.\n",
    "Make sure the pool's devices are connected, then reboot your system and\n\timport the pool or run 'zpool clear' to resume the pool.\n",
  ],
  IO_FAILURE_WAIT: [
    "One or more devices are faulted in response to IO failures.\n",
    "Make sure the affected devices are connected, then run 'zpool clear'.\n",
  ],
  BAD_LOG: [
    "An intent log record could not be read.\n\tWaiting for administrator intervention to fix the faulted pool.\n",
    "Either restore the affected device(s) and run 'zpool online',\n\tor ignore the intent log records by running 'zpool clear'.\n",
  ],
  NON_NATIVE_ASHIFT: [
    "One or more devices are configured to use a non-native block size.\n\tExpect reduced performance.\n",
    "Replace affected devices with devices that support the\n\tconfigured block size, or migrate data to a properly configured\n\tpool.\n",
  ],
  HOSTID_MISMATCH: [
    "Mismatch between pool hostid and system hostid on imported pool.\n\tThis pool was previously imported into a system with a different hostid,\n\tand then was verbatim imported into this system.\n",
    "Export this pool on all systems on which it is imported.\n\tThen import it to correct the mismatch.\n",
  ],
  ERRATA: [
    "Errata #2 detected.\n",
    "To correct the issue run 'zpool scrub'.\n",
  ],
};
const V22: Record<string, [string, string | null]> = {
  ...V23,
  REMOVED_DEV: [
    "One or more devices has been removed by the administrator.\n\tSufficient replicas exist for the pool to continue functioning in a\n\tdegraded state.\n",
    "Online the device using zpool online' or replace the device with\n\t'zpool replace'.\n",
  ],
};
const VERSIONS = { "2.2": V22, "2.3": V23, "2.4": V23 } as const;

/** What each reason means here. */
const KIND: Record<string, ZfsNoteKind> = {
  MISSING_DEV_R: "shown",
  MISSING_DEV_NR: "shown",
  CORRUPT_LABEL_R: "shown",
  CORRUPT_LABEL_NR: "shown",
  FAILING_DEV: "shown",
  OFFLINE_DEV: "shown",
  REMOVED_DEV: "shown",
  RESILVERING: "shown",
  REBUILD_SCRUB: "scrub",
  CORRUPT_DATA: "shown",
  CORRUPT_POOL: "shown",
  VERSION_OLDER: "features",
  VERSION_NEWER: "other",
  FEAT_DISABLED: "features",
  COMPATIBILITY_ERR: "other",
  INCOMPATIBLE_FEAT: "other",
  UNSUP_FEAT_READ: "other",
  UNSUP_FEAT_WRITE: "other",
  FAULTED_DEV_R: "shown",
  FAULTED_DEV_NR: "shown",
  IO_FAILURE_MMP: "shown",
  IO_FAILURE_WAIT: "shown",
  BAD_LOG: "other",
  NON_NATIVE_ASHIFT: "blockSize",
  HOSTID_MISMATCH: "hostid",
  ERRATA: "other",
};

/** A healthy mirror's report with this note, its lines joined as the plugin joins them. */
function reportWith(
  status: string,
  action: string | null,
  see: string | null = null,
): string {
  const para = (key: string, text: string) =>
    `${key}: ${text.replace(/\n$/, "")}`.split("\n");
  return [
    "Pool status (zpool status -v):",
    "",
    "  pool: tank",
    " state: ONLINE",
    ...para("status", status),
    ...(action === null ? [] : para("action", action)),
    ...(see === null ? [] : [`   see: ${see}`]),
    "  scan: scrub repaired 0B in 00:00:03 with 0 errors on Sat Nov 21 12:00:00 2026",
    "config:",
    "",
    "\tNAME        STATE     READ WRITE CKSUM",
    "\ttank        ONLINE       0     0     0",
    "\t  mirror-0  ONLINE       0     0     0",
    "\t    sdb     ONLINE       0     0     0",
    "\t    sdc     ONLINE       0     0     0",
    "",
    "errors: No known data errors",
  ].join("\n\r");
}

const noteOf = (report: PoolReport) =>
  report.known ? report.zfsNote : undefined;

/** The text as one line: what the note holds. */
const flat = (text: string) => text.replace(/\s+/g, " ").trim();

describe("ZFS's note (status and action)", () => {
  describe.each(Object.entries(VERSIONS))("OpenZFS %s", (_, table) => {
    it("knows every reason zpool status prints", () => {
      expect(Object.keys(table).sort()).toEqual(Object.keys(KIND).sort());
    });

    it.each(Object.entries(table))(
      "%s: read as its kind, each paragraph joined",
      (reason, [status, action]) => {
        const report = parsePoolReport(reportWith(status, action));
        expect(report.known).toBe(true);
        expect(noteOf(report)).toEqual({
          kind: KIND[reason],
          status: flat(status),
          action: action === null ? null : flat(action),
        });
      },
    );
  });

  it("reads no note when ZFS writes no status", () => {
    const text = reportWith("x", null).replace(/status: x\n\r/, "");
    expect(noteOf(parsePoolReport(text))).toBeNull();
    expect(readZfsNote(undefined, undefined)).toBeNull();
    expect(readZfsNote(["  ", "\t"], ["action"])).toBeNull();
  });

  it("drops the see: line: never part of the action, never kept", () => {
    const [status, action] = V23.HOSTID_MISMATCH ?? ["", null];
    const note = noteOf(
      parsePoolReport(
        reportWith(
          status,
          action,
          "https://openzfs.github.io/openzfs-docs/msg/ZFS-8000-EY",
        ),
      ),
    );
    expect(note?.action).toBe(
      "Export this pool on all systems on which it is imported. Then import it to correct the mismatch.",
    );
    expect(JSON.stringify(note)).not.toContain("openzfs-docs");
  });

  it("takes out terminal colour codes and keeps markup as plain text", () => {
    const note = readZfsNote(
      [
        "\u001b[1;33mSome supported and requested features are not enabled\u001b[0m",
      ],
      ["<b>Enable</b> them."],
    );
    expect(note).toEqual({
      kind: "features",
      status: "Some supported and requested features are not enabled",
      action: "<b>Enable</b> them.",
    });
  });

  it("reads a status in another language as other, with ZFS's words", () => {
    expect(
      readZfsNote(["Einige unterstützte Funktionen sind aus."], []),
    ).toEqual({
      kind: "other",
      status: "Einige unterstützte Funktionen sind aus.",
      action: null,
    });
  });

  it("never changes whether the report is known, or the pool's state", () => {
    const [status, action] = V23.HOSTID_MISMATCH ?? ["", null];
    const withNote = parsePoolReport(reportWith(status, action));
    const without = parsePoolReport(reportWith("", null));
    expect(noteOf(withNote)?.kind).toBe("hostid");
    expect(noteOf(without)).toBeNull();
    const row = { state: "ONLINE", status: "OK" };
    expect(poolState(row, withNote)).toEqual(poolState(row, without));
    expect(poolState(row, withNote).kind).toBe("ok");
    // A tree this page cannot read stays not known, note or not (fail closed).
    expect(
      parsePoolReport(reportWith(status, action).replace("mirror-0", "weird 0"))
        .known,
    ).toBe(false);
  });
});

describe("which note a pool shows", () => {
  const row = { state: "ONLINE", status: "OK" };
  const shown = (
    reason: string,
    text = reportWith(...(V23[reason] ?? ["", null])),
  ) => {
    const report = parsePoolReport(text);
    return noteToShow(report, poolState(row, report));
  };

  it("shows the own-words kinds on a pool that reads fine", () => {
    expect(shown("FEAT_DISABLED")?.kind).toBe("features");
    expect(shown("NON_NATIVE_ASHIFT")?.kind).toBe("blockSize");
    expect(shown("HOSTID_MISMATCH")?.kind).toBe("hostid");
    expect(shown("REBUILD_SCRUB")?.kind).toBe("scrub");
    expect(shown("BAD_LOG")?.kind).toBe("other");
  });

  it("does not repeat a condition the state shows", () => {
    const [status, action] = V23.FAILING_DEV ?? ["", null];
    const text = reportWith(status, action).replace(
      "\t    sdb     ONLINE       0     0     0",
      "\t    sdb     ONLINE       3     0    12",
    );
    const report = parsePoolReport(text);
    const state = poolState(row, report);
    expect(state.kind).toBe("diskErrors");
    expect(noteToShow(report, state)).toBeNull();
  });

  it("shows ZFS's words when it notes such a condition and the state reads fine", () => {
    expect(shown("REMOVED_DEV")).toMatchObject({
      kind: "other",
      status: expect.stringContaining("have been removed"),
    });
  });

  it("shows nothing for a report that is not known", () => {
    const report = parsePoolReport("not a report");
    expect(noteToShow(report, poolState(row, report))).toBeNull();
  });

  it("marks the row as a warning only for the hostid and ZFS's own words", () => {
    expect(noteTone("hostid")).toBe("warning");
    expect(noteTone("other")).toBe("warning");
    expect(noteTone("features")).toBe("neutral");
    expect(noteTone("blockSize")).toBe("neutral");
    expect(noteTone("scrub")).toBe("neutral");
  });
});
