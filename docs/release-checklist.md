# Release checklist

The release gate of [docs/08](08-test-and-verification.md#release-gate), one row per item, with how
to run it and its last result. Copy this table into the release's pull request and fill in the
result column there. A release is cut only when every row passes.

## The gate

| #   | Item                                                                                                        | How to run it                                                                                                      | Last result                                                                                                                                                                                                                                                                                                            |
| --- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Static, unit, component and contract checks                                                                 | `make test`; CI runs it on every pull request                                                                      | Pass on `main` at 56f1bb3 (2026-12-21): lint, typecheck, format, contract, 149 tool tests, build-check, colour (756 pairs), drift at 8.6.2 (207 agree, 58 accepted); unit 2485 + 1019 + 6375                                                                                                                           |
| 1a  | Every page in both themes passes axe (WCAG 2.2 AA)                                                          | `make build && make browser`, which includes `e2e/a11y.spec.ts`; CI runs it                                        | Pass in the full browser suite on `main` at 56f1bb3, 253 tests (2026-12-21)                                                                                                                                                                                                                                            |
| 1b  | The library's stories pass axe                                                                              | `cd web && pnpm test:browser:stories`, which builds Storybook first (about 25 minutes with two workers; not in CI) | 606 of 608 pass (2026-12-20); the other two (the access picture's "changes not saved" at 1440 and 390) ran out of time under load, and its 30 stories pass alone with no violation                                                                                                                                     |
| 2   | Integration and browser suites on a freshly installed OMV 8 VM, at the lowest and highest supported version | `make package-test NAS=<vm>`, then `pnpm test:browser:vm`                                                          | Not run for 8.0.0 yet (owner)                                                                                                                                                                                                                                                                                          |
| 3   | `tools/contract-drift` clean against both versions                                                          | `OMV_SOURCE_DIR=<tree> OMV_ZFS_SOURCE_DIR=<zfs tree> make drift`, once per version; CI runs it at `OMV_REF`        | Clean against OMV 8.6.2 (the pinned `OMV_REF`; 207 agree, 58 accepted) and 8.9.4 (207 agree, 56 accepted), each with openmediavault-zfs (2026-12-20). An accepted divergence may name the versions it holds for (`from`, `before`); 8.8.4 changed the SSH key types                                                    |
| 4   | `pnpm audit` clean, or each finding triaged in writing                                                      | `cd web && pnpm audit`                                                                                             | Clean (2026-12-20)                                                                                                                                                                                                                                                                                                     |
| 5   | `node tools/colour-audit.mjs` exits 0                                                                       | `node tools/colour-audit.mjs contrast --quiet`                                                                     | 0 failed of 694 pairs (2026-12-19)                                                                                                                                                                                                                                                                                     |
| 6   | Install, upgrade, remove and purge; the stock interface is unaffected                                       | `make package-test NAS=<vm>` at each supported version                                                             | Not run for 8.0.0 yet (owner)                                                                                                                                                                                                                                                                                          |
| 7   | Review items signed by the owner                                                                            | See below                                                                                                          | Not signed yet                                                                                                                                                                                                                                                                                                         |
| 8   | No journal entry is marked blocking                                                                         | `grep -in blocking docs/journal.md`                                                                                | None (2026-12-19)                                                                                                                                                                                                                                                                                                      |
| 9   | Other plugins' pages open in Atrium UI (D14, [plugin contracts](design/plugin-contracts.md))                | `omv-atrium-ui-plugins status` on the VM with the owner's plugins and FTP installed; the plugin suites             | Built (2026-12-21): the tool, the renderer, Page setup and the packaging, with its trigger; `make docker-deb` passes its container package test. On the owner's server, with the release candidate (2026-12-23, owner's exception to ground rule 2): 7 of 14 plugins and 54 of 88 pages open, before slice 8 (compose) |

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

      Evidence (2026-12-21): 51 operations are marked, 18 of them `data`, and every `data` one asks
      for the typed name. Every delete, wipe, erase, rollback, power action, unmount, apply and
      upgrade asks first, names the object and says what is lost. Changed for this review, on the
      owner's delegation (journal, 2026-12-21):

      - A run of a copy job asks for the destination's name, and a run of a scheduled task asks
        for the task's name (`Rsync.execute`, `Cron.execute`). A trial run changes nothing and
        asks plainly.
      - Home folders (`UserMgmt.setSettings`) are marked `access`: turning them off erases nothing,
        and turning them on moves files without losing any.
      - A staged change saved from a save bar is confirmed there: the bar names each change and
        says in the warning shape what it takes away (who loses access, who can no longer change
        files, which NFS client can no longer mount the folder, which member loses the group's
        access, which firewall rules are deleted). Save is the confirmation, and nothing takes
        effect before Apply, which asks again. **For your signature:** this reading of UI-8 for
        staged changes.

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

How a tag becomes a GitHub release and reaches the signed apt repository is in
[releasing.md](releasing.md).

A beta comes first: a tag `v8.0.0-betaN` on the head of the release branch, with `debian/changelog`
at `8.0.0~betaN`. It may be cut before the owner signs the review items above. The release `8.0.0`
still needs every row and every signature:

1. Pass every row above.
2. Set the version in `debian/changelog` to the release version (`8.0.0`), with the summary from
   [the release notes](release-notes.md).
3. Mark the release in the release notes with its date.
4. Merge the release pull request, then tag the merge commit `v8.0.0`.
