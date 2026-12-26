# 08 — Test and verification

## Layers

| Layer | Runs against | Purpose |
|-------|--------------|---------|
| Static | Source and the production bundle | Lint, types, the forbidden-API rules (`UI-*` marked `L`), contract lint, bundle checks |
| Unit | Pure code: transport, normaliser, task helper, form schemas, formatters | Table-driven cases |
| Component | Components and pages with MSW serving contract examples | Behaviour, states, accessibility |
| Contract | The contract, an OMV source tree | Lint, drift |
| Integration | A disposable OMV 8 virtual machine | Every operation against a real backend; development-build response validation |
| Browser | The packaged plugin on the VM | Journeys, headers, CSP violations, both roles, both themes |
| Colour | `design/tokens.css` | `node tools/colour-audit.mjs` |
| Manual | Release checklist | The `R` items and what automation cannot see |

## Security tests

Each row is a family the implementer expands into cases. Rule IDs are from [05](05-security.md).

| Rule | Test | Expected |
|------|------|----------|
| UI-1 | Response headers for `/ui/`, `/ui/index.html`, an asset, a deep link, a missing file | Exactly the headers of UI-1 |
| UI-1 | Browser journey with CSP violation reporting captured | Zero violations |
| UI-1 | Scan `index.html` and the bundle | No inline `<script>` content, no `<style>` element, no `style=` attribute in static markup |
| UI-1 | Embed `/ui/` in a frame from another origin | Blocked |
| UI-2 | Lint over the workspace | No forbidden sink; rule cannot be disabled inline without a recorded owner approval |
| UI-2 | Seed, through mocks, strings containing markup, script, template syntax, `javascript:` addresses and bidirectional control characters into every text field of every example; render every page | All shown as inert text; no element or attribute created from data |
| UI-3 | Lint: no `window.location` assignment, `window.open`, `<a href>` or `navigate` with a non-literal external target; no `returnUrl` | Clean |
| UI-3 | Mock a login reply with a hostile `redirecturl` | Ignored |
| UI-3 | Ask for a page while signed out, sign in; ask for another site, a scheme, `//host`, an unknown path or sign-in itself | The page asked for opens; every other address opens the start page (`ownPage.test.ts`, `sign-in.spec.ts`) |
| UI-4 | Open deep links with crafted paths, query strings and fragments, signed in and signed out | No backend call other than the page's own fixed queries; no mutation on load |
| UI-4 | Unit: call the transport with a `url` not in the operation table | Throws; no request |
| UI-4 | Unit: the download path with an operation not marked `x-omv-download` | Throws; no request |
| UI-5, UI-6, UI-13 | After a full journey, dump `localStorage`, `sessionStorage`, cookies visible to script, the URL history of the tab and the console log | Only preferences; no password, code, session identifier, task handle, user name or server data |
| UI-6 | Mock a settings reply that includes a value for a secret field | Field renders empty and masked |
| UI-7 | Network log of a full journey | Requests only to the page's own origin |
| UI-8 | For every operation marked `x-omv-destructive: data` (generated test) | The page's action opens the typed-name confirmation; the mutation is not sent until it matches |
| UI-9 | Mock an error reply with a `trace` | Trace absent from the DOM, the error object exposed to pages, and the console in a production build |
| UI-10 | Lint: `fetch`, `XMLHttpRequest`, `EventSource`, `WebSocket`, `sendBeacon` outside the transport | Clean |
| UI-10 | Unit: every request the transport makes | `POST`, JSON content type, same-origin credentials, fixed endpoint |
| UI-11 | Bundle scan | No MSW, no test utilities, no example data, no source maps with sources in the package |
| UI-12 | Load over HTTP on the VM | Notice shown; over HTTPS, absent |
| UI-14 | Background polling during an idle period on the VM | Session still expires at OMV's timeout |
| UI-14 | Failing login and failing mutation in mocks | Exactly one request each |

## Functional tests that matter most

- **Transport normalisation:** `[]` for an empty object; large integers preserved; coercion only where marked; open response objects pass unknown fields.
- **Session:** 401 on any call returns the user to login exactly once, cancels in-flight queries and clears cached server data; after signing in again as a different user no data of the previous user is shown.
- **Tasks:** output accumulates in order; back-off; a failed task surfaces its message; stop works; moving to another page keeps following the task (it stays reachable from the top bar); polling stops when the task ends or the session ends.
- **Pending changes:** the banner appears after a dirtying mutation, clears after apply, and a "configuration is dirty" read error is shown as guidance, not as a failure.
- **Tables:** paging, sorting and search map to backend parameters; empty and error states.
- **Roles:** a user-role session never requests an administrator-only operation (asserted from the contract's `x-omv-role` against the requests seen in a user journey).
- **Forms:** validation generated from the contract matches the backend's (the rejected examples of each OMV format are rejected in the form).

## The VM browser suite

`pnpm test:browser:vm` (in `web/`) drives the packaged plugin on a disposable OMV 8 VM through its
own nginx and `rpc.php`. It reads the VM and its accounts from the env file (`$ATRIUM_UI_ENV`) and
skips everything without one. The suite needs the VM in a known state, which `tools/vm-provision`
makes from a freshly installed OMV 8 with omv-extras and five blank data disks (`sda` to `sde`):

- the RAID and ZFS plugins (openmediavault-md, openmediavault-zfs), from the VM's own repositories.
  ZFS's module is built against the kernel's headers; when Debian no longer offers the running
  kernel's headers, the newest kernel is installed with its headers and the VM boots into it, before
  any disk is used (the data disks' names can change at boot);
- an EXT4 file system on `sda`, mounted through OMV, with the shared folder `media` on it;
- SMB on, as on a NAS in use. The shares journey then has no need to turn it on. On this VM, the
  first start of Samba after it was turned on once raced with its own restart and stopped, which the
  interface reported correctly ("the SMB service is not running") and the journey failed on;
- two extra Ethernet ports, `enp7s0` and `enp8s0`, on a network of their own (198.51.100.0/24, a
  documentation range) with a DHCP server that offers no gateway, so the VM's own route is
  unchanged; they are veth pairs, so they cannot blink an LED, and the network spec accepts OMV's
  "not supported" there;
- the apt timers off, so no unattended upgrade changes the VM or holds dpkg's lock during a run;
- nothing pending. Each apply waits for monit first: for 30 seconds after a boot monit does not
  answer, every reload in that time starts the wait again, and an apply in that time fails.

The test VM keeps two snapshots to start from, both stopped and without the plugin or any of the
above: `fresh`, a fresh install at OMV 8.9.1 with omv-extras and the TOTP plugin, the lowest
supported version; and `fresh-8.9.4`, the same with only openmediavault upgraded to 8.9.4, the
newest 8.x in OMV's repository on 2026-12-24. Restore one with the VM stopped, and leave `fresh`
restored after a run.

Provisioning refuses to run unless `VM_PROVISION_DISPOSABLE=yes` is set, as `tools/package-test`
does with `PACKAGE_TEST_DISPOSABLE`. Each step looks first and changes only what is missing, so it
can run again, for example after an OMV upgrade. It prints the scratch disks for the suite as
`export` lines (`ATRIUM_UI_VM_SCRATCH_DISK`, `_WIPE_DISK`, `_RAID_DISKS`, `_ZFS_DISKS`): the four
disks after `sda`, which the journeys erase and leave empty.

The specs read the VM's own facts: this page's port is the Ethernet port holding the address the
page was opened at, and the extra ports are the other Ethernet ports with no settings. The specs act
as a person at the screen: OMV ends a session some minutes after the last call it counted, and a
RAID's synchronisation or rebuild is watched with background calls only (UI-14), so the idle warning
opens during a long wait. The fixtures press "Stay signed in" when it does, except in the idle
warning's own test.

Two tests cannot share a run with the rest, so they run in a second pass. The read-only checks of a
ZFS pool made by hand need a pool that stays through the run, on two disks the journeys would erase.
The idle warning needs a session timeout of one or two minutes, which would end the long journeys'
sessions while they wait for a RAID to synchronise. `second-pass` makes the pool `tank` (a mirror
of the last two scratch disks, `sdd` and `sde` on this VM, with `tank/media`) and sets the timeout
to two minutes; `second-pass-end` destroys the pool, wipes its disks and puts the timeout back.

One journey signs in an administrator with a second factor. Provisioning makes that account when
the shell it runs in has `OMV_2FA_ADMIN_USER`, `OMV_2FA_ADMIN_PASSWORD` and
`OMV_2FA_ADMIN_TOTP_SECRET`. Make them up for the run in the shell that then runs the suite, as
below, and keep them in no file: run.sh gives them to the VM on standard input, nothing prints
them, and the suite reads them from the same environment. A later run sets the same account to the
new values. Without them, provisioning says so and the suite skips that journey.

```
export PATH="$HOME/.orbstack/bin:$PATH"    # Docker, for make docker-deb
make install && make build && make docker-deb
export OMV_2FA_ADMIN_USER=atrium-tfa-admin
export OMV_2FA_ADMIN_PASSWORD="$(openssl rand -base64 24)"
export OMV_2FA_ADMIN_TOTP_SECRET="$(python3 -c 'import base64, os; print(base64.b32encode(os.urandom(20)).decode())')"
VM_PROVISION_DISPOSABLE=yes make vm-provision NAS=<vm> | tee provision.log
PACKAGE_TEST_DISPOSABLE=yes make package-test NAS=<vm>     # ends with the package installed
eval "$(grep '^export ' provision.log)"
cd web && pnpm test:browser:vm

VM_PROVISION_DISPOSABLE=yes make vm-provision NAS=<vm> MODE=second-pass | tee second.log
eval "$(grep '^export ' second.log)"
cd web && pnpm test:browser:vm -g "a ZFS pool on the VM|the idle warning"
VM_PROVISION_DISPOSABLE=yes make vm-provision NAS=<vm> MODE=second-pass-end
```

Keep the host awake for the whole run (on macOS, `caffeinate -i` before the commands): a host that
sleeps suspends the browser's calls, and the test that was running fails on them. Use the VM for
one run at a time; another client that applies changes on it restarts OMV's engine under the run.

Provision before the package test: just after boot, the apt timers can hold dpkg's lock and make the
package's install fail. For the highest supported version, upgrade OMV with the package installed
(`PACKAGE_TEST_DISPOSABLE=yes tools/package-test/run.sh <vm> omv-upgrade`), provision again, and run
both passes again. What still skips, and why: the move of this page's own port (by hand, design
18.2 #5), and in the first pass the tests of the second pass, each with the reason it needs that
pass.

## Accessibility

WCAG 2.2 AA, per the style guide: automated checks (axe) on every page in both themes; keyboard-only journeys for login, a settings form, a table and a destructive confirmation; visible focus; reduced-motion honoured; no information by colour alone (greyscale screenshots of the status components still tell states apart).

## Release gate

A release is cut only when:

1. Static, unit, component and contract checks are green.
2. Integration and browser suites are green against a freshly installed OMV 8 virtual machine at the lowest and highest supported OMV versions.
3. `tools/contract-drift` is clean against both versions.
4. `pnpm audit` is clean or each finding is triaged in writing.
5. `node tools/colour-audit.mjs` exits 0.
6. Install, upgrade, remove and purge tests pass; the stock interface is unaffected (`tools/package-test`, on the VM at each supported OMV version).
7. Review items signed by the owner:
   - Routes reviewed for UI-3 and UI-4.
   - Destructive flows reviewed for UI-8.
   - Runtime dependency list reviewed (UI-11).
   - `web/packages/spec-api-omv/EXCLUDED.md` reviewed.
   - The "what this does not change about security" statement in the user documentation is present and current.
8. No journal entry is marked blocking.

## What this does not prove

That OMV's backend or web layer is safe. The tests show the interface behaves as specified and adds no weakness of its own; the properties listed under "Inherited and not fixable here" in [05](05-security.md#inherited-and-not-fixable-here) are untouched by anything here.
