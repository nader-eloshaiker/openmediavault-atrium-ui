# Release checklist

The release gate of [docs/08](08-test-and-verification.md#release-gate), one row per item, with how
to run it and its last result. Copy this table into the release's pull request and fill in the
result column there. A release is cut only when every row passes.

## The gate

| #   | Item                                                                                                        | How to run it                                                                                                      | Last result                                                                                                                                                                                                                                                         |
| --- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Static, unit, component and contract checks                                                                 | `make test`; CI runs it on every pull request                                                                      | Pass on `main` at d456fa4 (2026-12-19): lint, typecheck, format, contract, 147 tool tests, build-check, colour, drift; unit 2485 + 959 + 6358                                                                                                                       |
| 1a  | Every page in both themes passes axe (WCAG 2.2 AA)                                                          | `make build && make browser`, which includes `e2e/a11y.spec.ts`; CI runs it                                        | 151 checks pass in the full browser suite, 251 tests (2026-12-19)                                                                                                                                                                                                   |
| 1b  | The library's stories pass axe                                                                              | `cd web && pnpm test:browser:stories`, which builds Storybook first (about 25 minutes with two workers; not in CI) | 606 of 608 pass (2026-12-20); the other two (the access picture's "changes not saved" at 1440 and 390) ran out of time under load, and its 30 stories pass alone with no violation                                                                                  |
| 2   | Integration and browser suites on a freshly installed OMV 8 VM, at the lowest and highest supported version | `make package-test NAS=<vm>`, then `pnpm test:browser:vm`                                                          | Not run for 8.0.0 yet (owner)                                                                                                                                                                                                                                       |
| 3   | `tools/contract-drift` clean against both versions                                                          | `OMV_SOURCE_DIR=<tree> OMV_ZFS_SOURCE_DIR=<zfs tree> make drift`, once per version; CI runs it at `OMV_REF`        | Clean against OMV 8.6.2 (the pinned `OMV_REF`; 207 agree, 58 accepted) and 8.9.4 (207 agree, 56 accepted), each with openmediavault-zfs (2026-12-20). An accepted divergence may name the versions it holds for (`from`, `before`); 8.8.4 changed the SSH key types |
| 4   | `pnpm audit` clean, or each finding triaged in writing                                                      | `cd web && pnpm audit`                                                                                             | Clean (2026-12-20)                                                                                                                                                                                                                                                  |
| 5   | `node tools/colour-audit.mjs` exits 0                                                                       | `node tools/colour-audit.mjs contrast --quiet`                                                                     | 0 failed of 694 pairs (2026-12-19)                                                                                                                                                                                                                                  |
| 6   | Install, upgrade, remove and purge; the stock interface is unaffected                                       | `make package-test NAS=<vm>` at each supported version                                                             | Not run for 8.0.0 yet (owner)                                                                                                                                                                                                                                       |
| 7   | Review items signed by the owner                                                                            | See below                                                                                                          | Not signed yet                                                                                                                                                                                                                                                      |
| 8   | No journal entry is marked blocking                                                                         | `grep -in blocking docs/journal.md`                                                                                | None (2026-12-19)                                                                                                                                                                                                                                                   |

## Review items for the owner

Sign each one in the release's pull request with your name and the date.

- [ ] **UI-3 and UI-4:** the routes. `web/apps/omv-web-app/src/routes/` lists every page. Each route
      parameter only selects an object, and no page changes anything on load.
      Evidence (2026-12-20): each of the 14 object routes checks its parameter in `params.parse`, and
      a value that fails becomes "not found". `$group/$item` looks its segments up in the fixed menu.
      No route reads a query string. Query hooks exist only for `x-omv-readonly` operations, and no
      effect calls a mutation. The one write on load is the one UI-4 names: the drive-kind cache
      (`hooks/useStoredDriveKinds.ts`). The page to resume after sign-in is held in memory
      (`session/sessionStore.ts`) and only a known in-app page is accepted.
- [ ] **UI-8:** the destructive flows. Every operation marked `x-omv-destructive` in the contract
      opens a confirmation that names the object and says what is lost. A `data` one asks for the
      typed name.
      Evidence (2026-12-20): 51 operations are marked, 19 of them `data`. Every delete, wipe, erase,
      rollback, power action, unmount, apply and upgrade asks first, names the object and says what
      is lost; 16 of the `data` ones ask for the typed name. **Not as worded, for your decision:** 1. `Rsync.execute` and `Cron.execute` are `data` and ask for no typed name (a task run as root
      asks for the word "run"). Design 7.2 chose no typing for a run. 2. `UserMgmt.setSettings` (home folders on or off) is `data`, but its dialog says nothing is
      erased and asks for no typed name. The mark or the dialog is wrong. 3. Saving from a save bar asks no question on the shared folder page (privileges, SMB and NFS
      share deletes), the group page (members) and the SMB, NFS and Rsync server pages (turning a
      service off shows a warning in the bar). Some settings pages ask only when the change moves
      or cuts this page. Each of these is staged: it takes effect only at Apply, which always asks
      and lists what changes. Either Apply counts as the confirmation for staged changes, or these
      need their own dialogs.
- [ ] **UI-11:** the runtime dependencies in `web/apps/omv-web-app/package.json` and the packages it
      uses.
      Evidence (2026-12-20): React 19.3, TanStack Query 5.108 and Router 1.170, i18next and
      react-i18next, lucide-react, recharts 3.11 (with its Redux toolkit, immer and es-toolkit),
      zustand, valibot, Base UI, class-variance-authority, clsx, tailwind-merge, Tailwind 4.3 and the
      self-hosted IBM Plex fonts. No analytics, telemetry, CDN or remote font, and no `eval`.
      `ignore-scripts=true`, no package may run an install script, and CI installs frozen.
- [ ] **EXCLUDED.md:** `web/packages/spec-api-omv/EXCLUDED.md` is current.
      Evidence (2026-12-20): none of its methods is in the contract. The methods the phase 5
      designs keep out (users, file systems, shared folders, RAID) were added to it.
- [ ] **User documentation:** [the user guide](user-guide.md) has the section "What it does not
      change about security", and it is current.

## Cutting the release

1. Pass every row above.
2. Set the version in `debian/changelog` to the release version (`8.0.0`), with the summary from
   [the release notes](release-notes.md).
3. Mark the release in the release notes with its date.
4. Merge the release pull request, then tag the merge commit `v8.0.0`.
