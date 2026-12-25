// SPDX-License-Identifier: GPL-3.0-or-later
// The file permission saves of this session (slice 23): the task helper's id for each shared folder's
// ShareMgmt.setFileACL, so the folder's File permissions page shows its output and result while the
// session lasts, also after leaving the page and coming back. The task handle itself never leaves the
// task helper (UI-5): only the registry's id is kept here, in memory (UI-13), emptied when the
// session ends (app.ts).
import { createMemoryStore } from "../shell/memoryStore.ts";

export interface FileAclRun {
  /** The task registry's id. */
  taskId: number;
  /** The shared folder's name when it started, for the result's words. */
  folder: string;
}

export interface FileAclRunsState {
  /** By shared folder `uuid`. */
  runs: Readonly<Record<string, FileAclRun>>;
}

export const fileAclRuns = createMemoryStore<FileAclRunsState>({ runs: {} });

export const recordFileAclRun = (uuid: string, run: FileAclRun): void =>
  fileAclRuns.set((s) => ({ runs: { ...s.runs, [uuid]: run } }));

export const forgetFileAclRun = (uuid: string): void =>
  fileAclRuns.set((s) => {
    if (s.runs[uuid] === undefined) {
      return {};
    }
    const { [uuid]: _done, ...runs } = s.runs;
    return { runs };
  });
