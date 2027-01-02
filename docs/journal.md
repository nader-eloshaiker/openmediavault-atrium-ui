# Journal

Dated entries: each verified assumption (Phase 0 `A1`–`A11`), each owner decision, each surprise. Newest last. Observations only: no host names, addresses, user names, credentials, or request sequences that reproduce a weakness of OMV (those go to the owner privately).

Status values for assumptions: **confirmed**, **false** (needs an owner decision), **partly** (what holds and what does not is stated), **preliminary** (observed outside the test VM; to be repeated on it).

## 2026-11-19 — Owner decisions before Phase 0

- The design documents were committed to `main` as handed over; Phase 0 runs on branch `phase-0`.
- `apps/wheelhub-web-app` is the template for technology selection. Differences recorded under D7 in [01](01-decisions.md#d7-the-stack-mirrors-the-reference-application): the transport is written on `fetch` (no axios); a seventh package `ts-app-tooling`; the contract lives inside `spec-api-omv`; the package scope is `@atrium-ui/`.
- Agent instructions follow the reference's provider-neutral layout (`.agents/` with symlinks from `.claude/`): D13.
- Throwaway scripts live in the git-ignored `scratch/`.

Design clarifications made with these, open to the owner's correction:

- Tasks are followed by one registry for the whole application, so a task survives moving between pages; polling stops when the task or the session ends ([02](02-architecture.md#cross-cutting-behaviour), [08](08-test-and-verification.md)).
- No correlation identifier is shown with errors; `rpc.php` has none (style guide 7).
- `A4` no longer asks for a large virtual disk: a disk cannot reach 2^53 bytes. It asks instead which fields arrive as strings or `0`/`1` and whether any 64-bit counter is served.
- Form validation schemas (valibot) are written by a script of our own from the contract; orval emits zod only ([04](04-api-contract.md#the-pipeline)).
- The theme follows `prefers-color-scheme` with no script; a class on `<html>` records only an explicit choice ([02](02-architecture.md#cross-cutting-behaviour)).
- Squircle corners (`corner-shape: squircle`) as a progressive enhancement on controls, cards and dialogs; pills, dots and meters stay round (style guide 4.3).

## 2026-11-19 — A9 (preliminary): the UI-1 policy against the reference stack

**Status: partly; preliminary** (local static server with exactly the UI-1 headers, Chromium; repeat through the A1 snippet on the test VM).

Set-up: a throwaway production build (`scratch/phase0/a9-csp/`, Vite 8, React 19.3, TanStack Router 1.170 and Query 5.104, Tailwind 4.3, radix-ui 1.6.7, Base UI 1.8.0, sonner 2.0.8, recharts 3.10.1, versions from the reference catalog) served at `/ui/` with the UI-1 policy enforced and `require-trusted-types-for 'script'` in report-only. Each component was opened in a fresh page load and violations were collected from `securitypolicyviolation` events and the policy's report endpoint.

| Part of the stack                                                                                | Enforced UI-1 policy                                                                            | Trusted Types (report-only)                                   | Effect                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Vite build output (`index.html`)                                                                 | Clean: one external script, one external stylesheet, nothing inline                             | —                                                             | —                                                                                                                                                      |
| React 19 `style` props, Tailwind stylesheet, TanStack Router (incl. a deep link), TanStack Query | Clean                                                                                           | Clean                                                         | —                                                                                                                                                      |
| recharts                                                                                         | Clean (sizes set through `element.style`, which CSP allows)                                     | Clean                                                         | —                                                                                                                                                      |
| sonner                                                                                           | 2 violations at module load: it inserts its stylesheet as a `<style>` element                   | Clean                                                         | Toasts lose their styling; the violation fires on every page load, even with no toast shown                                                            |
| Radix Dialog, Popover, DropdownMenu, Select                                                      | 1 violation each on open: the scroll lock (`react-style-singleton`) inserts a `<style>` element | Clean                                                         | Page scrolling is not locked behind the dialog or menu                                                                                                 |
| Radix Select and ScrollArea                                                                      | 1 violation each: they render a `<style>` element to hide the native scrollbar                  | 1 report each (`innerHTML` through `dangerouslySetInnerHTML`) | The native scrollbar shows; under enforced Trusted Types the component would throw                                                                     |
| Base UI (Dialog, Select, Popover, Menu, Tooltip, Toast, ScrollArea), default                     | 1 violation: one shared `.base-ui-disable-scrollbar` `<style>`                                  | Clean                                                         | Native scrollbar shows in its scroll areas                                                                                                             |
| Base UI inside `CSPProvider disableStyleElements`                                                | **Clean**                                                                                       | **Clean**                                                     | Scroll lock works (set through `element.style`); every component opened. The one rule Base UI would have inserted goes into our own stylesheet instead |

Reading: UI-1 can be met with no change to the policy, but not with the reference's component mix. Radix (for Dialog, Popover, Menu, Select, ScrollArea) and sonner add violations and lose behaviour. Base UI with `disableStyleElements`, plus a Base UI toast, passes, and Trusted Types look enforceable on that stack. This needs an owner decision (primitive library and toast), recorded below when made.

## 2026-11-19 — Owner decision on A9: Base UI only

The component library uses Base UI only, inside `CSPProvider disableStyleElements`, and Base UI's toast; no Radix and no sonner. UI-1 stays as written. Recorded under D7 in [01](01-decisions.md#d7-the-stack-mirrors-the-reference-application). `require-trusted-types-for 'script'` is to be tried enforced once the Phase 2 shell exists; A9 is repeated through the A1 snippet on the test system.

## 2026-11-19 — Owner decision: test credentials

The rule "agents never type passwords" is softened. Test credentials live in an env file outside the repository (`$ATRIUM_UI_ENV`, by default `~/.config/atrium-ui/test.env`, readable only by the owner). Scripts and tests read it. Before an agent types a password or one-time code into a page, it checks the credential is in that file, names the account and target, and asks the owner; a yes covers that session only. Recorded in [07](07-implementation-plan.md) ground rule 2, `AGENTS.md` rule 8 and the agent rules.

A disposable OMV 8 virtual machine exists for Phase 0: VMware Fusion on Apple silicon, Debian 13 arm64, OMV 8.6.1, four empty data disks, snapshots before and after the test accounts were created. Its address is `NAS_HOST` in the env file.

## 2026-11-19 — Owner decision: the owner's own server

The owner's own OMV server may be used for testing under ground rule 2 of [07](07-implementation-plan.md): read-only by default, any change shown to the owner first, no destructive, two-factor, failed-login (`M9`) or package-install test, raw captures kept in `scratch/` and scrubbed before commit, and its name never in the repository. "Never test against a production NAS" is reworded to match in ground rule 2, `AGENTS.md` rule 8 and the agent rules.

For web sign-in the owner creates two accounts for the agent there: a normal account, and an admin account in `openmediavault-admin` that is enabled only for capture runs. Their credentials go in `$ATRIUM_UI_OWNER_ENV` (by default `~/.config/atrium-ui/owner.env`). The agent signs in from a separate browser context (Playwright), because OMV refuses a sign-in while another user's session is open in the same browser.

## 2026-11-19 — Owner decision: a UX audit before Phase 2

Before Phase 2, the stock workbench is audited for friction in common jobs (from the OMV source, and read-only on the owner's server), and job-based flows are proposed: one apply at the end, and a plan for a failure partway through. The owner agrees the flows before Phase 2 starts. It runs alongside the Phase 0 checks.

## 2026-11-19 — A1: the nginx snippet (observed on the test VM, OMV 8.6.1, nginx 1.26.3)

Set-up: `scratch/phase0/a1-nginx/` — a placeholder page and two hashed assets in `/var/www/openmediavault-atrium-ui/`, the snippet in `/etc/nginx/openmediavault-webgui.d/openmediavault-atrium-ui.conf`, and `verify.sh`, which asserts every case below over HTTP and HTTPS.

| Point                           | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The snippet is included         | OMV's site includes `openmediavault-webgui.d/*.conf` at the end of its server block. OMV's own `headers.conf` is in the same directory, so it is applied at server level too                                                                                                                                                                                                                                                                          |
| `^~ /ui/` wins                  | **Yes.** `/ui/index.html` gets our headers, not the stock `index.html` regex location; `/ui/x.php` and `/ui/rpc.php` are served the app page and never reach PHP                                                                                                                                                                                                                                                                                      |
| Own headers                     | **Yes.** Exactly one CSP, the UI-1 set, no inherited `X-XSS-Protection` or stock CSP. `index.html` and deep links `no-cache`; assets `public, max-age=31536000, immutable`                                                                                                                                                                                                                                                                            |
| Deep links                      | **Yes**, `try_files $uri /ui/index.html`. `$uri/` was dropped: with it, a directory without an index gave 403                                                                                                                                                                                                                                                                                                                                         |
| Stock `error_page 404`          | **Interferes for assets.** A missing asset was redirected (302) to the stock `/#/404` and carried the immutable cache header. Fixed with a named location that returns a plain, uncached 404                                                                                                                                                                                                                                                          |
| `alias` pitfalls                | None with a nested **prefix** location (`^~ /ui/assets/`) instead of the regex one in [06](06-plugin-packaging.md). `..` is normalised before matching                                                                                                                                                                                                                                                                                                |
| `/ui`                           | 301 to `/ui/`; `absolute_redirect off` makes it relative                                                                                                                                                                                                                                                                                                                                                                                              |
| Survives OMV re-deploying nginx | **Yes.** The Salt state manages only its own files (no `clean`). Checked after five applies, including one that rewrote the site file (enabling HTTPS)                                                                                                                                                                                                                                                                                                |
| HSTS                            | OMV sends it only when HTTPS is enabled _and_ forced, from `headers.conf`. `/ui/` responses do not carry it. A static snippet cannot copy that condition, and sending it always would pin hosts whose owner has not forced HTTPS. Proposed: leave it out. With HTTPS forced, the server-level redirect runs before `/ui/`, and every `rpc.php` reply carries HSTS, so the browser receives the policy on the interface's first call. Owner to confirm |
| A broken snippet                | OMV's nginx state runs `nginx -t` before restarting, so nginx stays up on the old configuration. But every apply that touches nginx then fails, with our file named in the error, until the snippet is fixed. The `postinst` guard in [06](06-plugin-packaging.md) is essential                                                                                                                                                                       |

Still open: load the placeholder in a browser (both schemes) for console CSP violations, which is part of repeating A9 through this snippet.

## 2026-11-19 — A2: no parameters, and paging (observed)

- Through `rpc.php`, `params` omitted, `null`, `{}`, `[]` and `""` all behave the same. The proxy turns an empty value into an empty PHP array, and OMV's schema check accepts that as an object. Tried on `System.getInformation`, `WebGui.getSettings` and `Config.isDirty` (whose schema is an object). The transport sends `{}`. (`omv-rpc` on the command line differs: null fails "is not an object".)
- Paging (`UserMgmt.getUserList`): `start` and `limit` are both required. `limit: null` and `limit: -1` return all rows, `limit: 0` none. `total` is always the full count. `sortfield`/`sortdir` work.

## 2026-11-19 — A3: session (observed)

- Cookie `OPENMEDIAVAULT-SESSIONID`: `path=/; HttpOnly; SameSite=Strict`, session-scoped. `Secure` is added **only when HTTPS is forced**, not merely enabled. Logout expires it.
- A second cookie, `OPENMEDIAVAULT-LOGIN-<hash>`, is set on sign-in (60 days, HttpOnly, SameSite=Strict). It only marks that this browser has signed in before, for OMV's "new browser" notification.
- `Session.login` returns `{username, status: "authenticated", permissions: {role}, sessionid}`. The transport must discard `sessionid` (UI-6).
- No session: HTTP 401, "Session not authenticated."
- Idle timeout, with the timeout set to 1 minute: a session polled only with `options.updatelastaccess: false` expired at about 60 s. A session making normal calls stayed alive. The first call after expiry gets 401 "Session expired." and the cookie is cleared; later calls get 401 "Session not authenticated." So `updatelastaccess: false` works as UI-14 needs.

## 2026-11-19 — A6: configuration changes and background tasks (observed)

- `Config.isDirty` takes optional `modules`; with it, the answer is about those modules only.
- The "apply first" error is **HTTP 500, `code` 0, message "Please apply the configuration changes first."** (`ConfigDirtyException`). Only the message text identifies it. Seen on `Cron.execute` with the cron module dirty.
- `applyChangesBg` and `revertChangesBg` (`{filename: ""}`, as the stock interface sends) return a task handle (a server path). `Exec.getOutput {filename, pos[, length ≥ 1024]}` returns `{filename, pos, output, pendingOutput, running}`. `output` is the text since `pos`. The poll that reports `running: false` with nothing pending is the last one: OMV then deletes the status file, and any further `getOutput` or `isRunning` on that handle is HTTP 500 "Failed to open file". The task helper must take the result from that poll and never poll again.
- A task's return value is its output: for an apply, a JSON list of the modules deployed (`["cron"]`). The stock interface parses it the same way. Revert returns no output.
- A failed task (a command exiting non-zero, or a failed apply) makes `getOutput` itself return HTTP 500. The message holds the whole command output: for a failed apply, the complete Salt log. The interface needs a short summary with the full text behind a "details" control.
- After a failed apply, every module stays dirty, though some were deployed.
- `Exec.stop` returns null, and the handle is gone afterwards. `Exec.enumerate` lists running tasks (empty when idle).

## 2026-11-19 — A8: error replies (observed)

Every error is `{"response": null, "error": {"code": 0, "message": …, "trace": …}}`. `code` is 0 throughout, so the HTTP status and the message are the only signals. Every error carries a stack trace (Low), which the transport drops (UI-9).

| Case                               | HTTP | Message                                                                                                                                                                  |
| ---------------------------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Wrong password                     | 400  | Incorrect username or password.                                                                                                                                          |
| Validation failure                 | 400  | `<field path>: <reason>`, e.g. `port: The value '99999' is bigger than 65535.`; a missing required field gives an empty path (`: Missing 'required' attribute 'limit'.`) |
| Forbidden for role                 | 403  | Invalid context role.                                                                                                                                                    |
| No session / expired               | 401  | Session not authenticated. / Session expired.                                                                                                                            |
| Unknown method or service          | 404  | The method '…' does not exist for the RPC service '…'. / RPC service '…' not found.                                                                                      |
| Backend exception (missing object) | 500  | e.g. The user '…' does not exist.; for a missing UUID, the raw XPath query text                                                                                          |
| Body not JSON, or `method` missing | 500  | Failed to get the RPC parameters. / `: Missing 'required' attribute 'method'.`                                                                                           |

A normal user calling `System.getInformation` gets a reduced object (`ts`, `time`, `hostname`). Behaviour relevant to H1 was seen as the review describes; no detail here.

## 2026-11-19 — A4: number shapes in the first operations (observed)

Surveyed by `scratch/phase0/rpc/a4_survey.py` on the VM, with one ext4 file system on a data disk and one shared folder.

- **Numeric strings:** `System.getInformation` `memTotal`, `memFree`, `memUsed`, `memAvailable` (bytes) and `memUtilization` (a fraction, `"0.08314"`). `FileSystemMgmt.getList` `size`, `available`, `blocks`. `DiskMgmt`/`Smart.getList` `size`. `Network.enumerateDevices` `mtu` and every `stats.*` counter (`rx_bytes`, `tx_packets`, …).
- **Formatted text, not a number:** `FileSystemMgmt.getList` `used` (`"2.03 MiB"`), beside `available` and `size` in bytes.
- **String or numeric string:** `temperature` (`""` when unknown, `"30"` otherwise).
- **Number, int or float by value:** `cpuUtilization` (`0`) and `getCpuStats.utilization` (`0.5`); `uptime` and `loadAverage.*` are floats. The contract says `number`.
- **Never numbers:** `serialnumber`. On the VM's virtual SATA disks it is 20 digits, beyond 2^53, so parsing it would corrupt it. It is also personal data on a real system, so it is scrubbed in every capture.
- **Booleans** arrive as JSON booleans in all of these; no `0`/`1` flags were seen.
- **Beyond 2^53:** no counter came close on the VM. The candidates are `stats.rx_bytes`/`tx_bytes` (64-bit kernel counters), and those arrive as strings, so nothing is lost on the wire. Proposed: the DTO keeps counters and byte sizes as strings, matching the wire. The normaliser turns sizes into `number` (exact below 2^53, about 9 PB) and computes rates from counters in `bigint` or by difference, so precision is lost only for display.
- `cpuModelName`, `cpuCores` and `cpuMhz` are `null` on this arm64 VM, so the contract allows null.

## 2026-11-19 — A7: numeric data for charts (observed and read from source)

- **No history is available as numbers.** `Rrd` has only `generate` (a task running `omv-mkrrdgraph`) and `getGraph` (a PNG path); `PerfStats` is just the collectd on/off setting. The numbers behind the graphs (collectd RRD files) cannot be read through any RPC method.
- **Current values are available:** CPU utilisation (`System.getCpuStats`, `getInformation`), memory, load average, uptime, and per-interface cumulative byte, packet, error and drop counters (`Network.enumerateDevices` `stats`, which changed between two reads 5 s apart). There is also file system size and free space (`FileSystemMgmt.getList`) and disk temperature (`DiskMgmt`/`Smart.getList`). There are no disk I/O counters.
- So a chart over time can only show what the page sampled while open, polling with `updatelastaccess: false`. Longer history would need either the PNG graphs (pre-rendered images, which the design avoids) or a backend addition (ruled out). **Needs an owner decision** on what the dashboard shows.

## 2026-11-19 — A5: a link from the stock interface (read from source; not yet tried)

Navigation entries (`navigation.d/*.yaml`, `type: navigation-item`, fields `path`, `text`, `icon`, `url`, `position`, `permissions`, `hidden`) are followed with the Angular router (`router.navigate([item.url])`), so their `url` can only be a route of the stock application; `/ui/` would land on its 404 page. The stock application has an `externalRedirect/:url` route whose resolver opens the decoded URL in a new tab (`window.open(url, '_blank', 'noopener')`). A navigation entry with `url: "/externalRedirect/%2Fui%2F"` is the candidate. Still to check in a browser on the VM: whether the router double-encodes the parameter, and how a new tab rather than the same tab feels.

## 2026-11-19 — A11 (part): files survive OMV's own tooling (observed)

With the snippet and placeholder in place: `omv-mkworkbench all` and `apt-get install --reinstall openmediavault` (8.6.1-1; no newer OMV release was available) left the snippet byte-identical and the files under `/var/www/openmediavault-atrium-ui/` intact, and `verify.sh` passed on HTTP and HTTPS afterwards. Still to do: a real OMV upgrade when one is published, and removal, once there is a package (Phase 4).

## 2026-11-19 — Owner decisions after the first results

- **Typing test passwords:** for this repository an agent may always type a password or one-time code from the env files into a sign-in page of a test target, without asking each session. They are still never printed or committed. Ground rule 2, `AGENTS.md` rule 8 and the agent rules updated.
- **The mock first:** the owner wants to rely more on MSW than on the VM. Screens and their states are verified on the mock; the VM is used for what only a real backend shows (headers, CSP, sessions, tasks, writes read back) and for the captures that examples are drafted from. Ground rule 2 and the verification rule updated.
- **The owner's server has only the owner's administrator account.** There is no separate account for the agent. Ground rule 2 now says the agent signs in with the account in `$ATRIUM_UI_OWNER_ENV` from a fresh browser context, read-only.
- **A10:** the agent chooses the two-factor plugin. It installs omv-extras on the VM if needed, captures the login and verify shapes once, and the two-factor screens are then verified against MSW examples built from those captures.
- **HSTS** is not repeated in the snippet, as proposed under A1.
- **Charts** show only what the open page has sampled (A7). There is no history.

## 2026-11-19 — A9 repeated through the A1 snippet (observed)

The A9 spike build was served from `/var/www/openmediavault-atrium-ui/` through the A1 snippet on the VM, over HTTP and HTTPS, and driven by Playwright (`scratch/phase0/browser/a9_vm.mjs`, a fresh browser context per route). For this run only, the snippet also sent `Content-Security-Policy-Report-Only: require-trusted-types-for 'script'`. The results match the local run exactly. Every page shows sonner's two module-load violations, because the spike bundles it. The Base UI page with `disableStyleElements` adds nothing above that. Base UI without it adds one. Radix adds five, plus four Trusted Types reports (`innerHTML` and its `[data-radix-]` style elements). Nothing else produced a Trusted Types report. Deep links load, scripts run, and there are no page errors. This also completes A1's browser check. Still open: enforcing Trusted Types once the Phase 2 shell exists.

## 2026-11-19 — A5: a link from the stock interface (observed)

A navigation entry in `/usr/share/openmediavault/workbench/navigation.d/`, followed by `omv-mkworkbench all`, appears in the stock menu (shown at the bottom with `position: 95` and an external-link icon):

```yaml
version: "1.0"
type: navigation-item
data:
  path: "webui"
  position: 95
  text: "New web interface"
  icon: "mdi:open-in-new"
  url: "/externalRedirect/%2Fui%2F"
```

Clicking it as an administrator opened `/ui/` in a **new tab**, and the stock tab stayed on its page. The router does not double-encode the parameter. This is the entry Phase 4 ships, with "Open the classic interface" as the matching link back. Without `permissions`, every signed-in user sees it, which suits the new interface.

## 2026-11-19 — A10: sign-in with a second factor (observed with openmediavault-2fa-totp)

Set-up: omv-extras installed on the VM (its install script read first), then `openmediavault-2fa-totp`; the other two-factor plugin offered is `openmediavault-2fa-emailotp`, not tried (it needs mail). The second-factor test account (`OMV_2FA_USER` in the env file) was enrolled with `TfaTotp.preEnableByContext` / `enableByContext`; its secret is in the env file as `OMV_2FA_TOTP_SECRET`, so scripts can make codes (RFC 6238: SHA-1, 6 digits, 30 s, one window of drift each side).

- No second factor: `Session.login` → `{username, status: "authenticated", permissions: {role}, sessionid}` (as in A3).
- With TOTP: `Session.login` → HTTP 200 `{username, status: "challengeRequired", challenge: {kind: "totp", redirecturl: "/tfatotp/<user>"}}`, a session cookie, no `sessionid`. `redirecturl` is a route of the stock interface; the new interface must not follow it (UI-3). It shows its own code form for each `kind` it knows and, for an unknown `kind`, says to use the classic interface.
- `Session.verify` with `{code}` (what the stock page sends, plus the user name) → `{status: "authenticated", username, permissions, sessionid}`, and the "new browser" cookie is set then.
- **Any other call while the challenge is pending discards it**: it gets 401 "Session not authenticated.", and a following `verify`, even with the right code, gets 401 "No pending login or the login has expired." The interface must make no backend call between sign-in and verify: no polling, no prefetching.
- Wrong code: 400 "Challenge verification failed." From the third failure on: **429** "Too many failed verification attempts. Please try again later.", for `verify` and for a new `Session.login` of that user, with no `Retry-After` and no remaining time in the reply (only in the server log). The delay doubles from 5 s to at most 300 s and resets after 15 minutes (read from source). The pending login lives 5 minutes.
- `verify` with no pending login: 401 "No pending login or the login has expired."
- The MSW examples for the two-factor screens are drafted from these replies; the screens are then verified on the mock.

## 2026-11-19 — Phase 0 closed (owner decision)

Every row from A1 to A10 has an observed, dated result above. The owner accepted the two open remainders as deferred, and Phase 0 is closed:

- **A11, partly:** the files survive `omv-mkworkbench` and an OMV reinstall (observed). The check across a real OMV package upgrade waits for an OMV release, and the removal check waits for the package. Both move to Phase 4 and are added to its acceptance in [07](07-implementation-plan.md#phase-4--packaging).
- **A9, Trusted Types:** UI-1 holds on the chosen stack, and Trusted Types reported nothing beyond what the rejected libraries caused. Enforcing `require-trusted-types-for 'script'` is tried on the real shell in Phase 2 and is added to its acceptance in [07](07-implementation-plan.md#phase-2--design-system-and-application-shell). If it passes, the header joins UI-1; if not, the cause is raised with the owner.

Tested on: the test VM, OMV 8.6.1.

## 2026-11-19 — Phase 1: workspace, contract pipeline, transport

Built on branch `phase-1`. What the design left open, and what was found:

- **Workspace.** `web/` with the seven packages, versions from the reference's catalog. `happy-dom` is `^21.0.4`, not the reference's `^20.14.5`: older versions carry two high advisories (`pnpm audit`). `.npmrc` sets `ignore-scripts` and `pnpm-workspace.yaml` allows no builds (UI-11). The app, `css-ui-style` and `react-ui-components` are stubs until Phase 2, so `pnpm dev` and `dev:mock` do not exist yet. Pre-commit hooks (husky, lint-staged) are not set up.
- **Lint rules for UI-2, UI-3, UI-5, UI-6, UI-10, UI-13** (`ts-app-tooling/eslint.security.js`), with a test per forbidden pattern. Inline `eslint-disable` comments are switched off for the whole workspace (`noInlineConfig`), so an exemption is a reviewed block in the preset (docs/08, UI-2).
- **Examples are raw replies.** They are what rpc.php sent, scrubbed, and the mocks serve them as they are, so the transport's normalisation is exercised by every test. Lint validates them through a lint-only preprocessor that lets every object schema accept `[]`, PHP's empty map; the bundle skips it.
- **Validation without a schema library.** The transport's normaliser and development-build validator walk the slimmed schemas in the generated operation table. A JSON-schema library would add a runtime dependency, and the usual one compiles validators with `new Function`, which UI-1's `script-src 'self'` blocks.
- **Session replies are pruned to the contract.** `sessionid` and `challenge.redirecturl` never leave the transport, so no page can read them (UI-3, UI-6).
- **Task handles are enforced in the transport** (UI-5): an `Exec` call with a handle no task-starting call returned is refused without a request. The task registry's snapshots carry its own id, never the handle.
- **The "configuration is dirty" refusal** is recognised by its English message (A6). A server set to another language would translate it, and the refusal would read as an ordinary failure. Noted in `RpcError.ts`.
- **Observed while capturing** (OMV 8.6.1): a shared folder with no privileges reports `privileges` as `""`, not `[]` or `{}`; `SSH.set` marks `ssh` and `avahi` dirty (not `zeroconf`, as the source suggested); `applyChangesBg`'s result is the JSON list of modules deployed. The `Exec.isRunning` example is written by hand, because capturing it can delete the task.
- **`Session.verify`** accepts only `{code}`, six digits: OMV's core declares `challengeresponse` of type any and hands everything to the two-factor plugin. `tools/contract-drift/accepted.json` records this as the one accepted divergence.
- **Drift in CI** runs against openmediavault `babf50d` (upstream `master`, changelog 8.6.2-1), the tree the request schemas were read from. The VM runs 8.6.1. Both versions agree for these operations.
- **`EXCLUDED.md`** lists the methods left out for design reasons. The methods behind `M2` and `M3` are not named there, since a name beside its review ID points at an unfixed weakness (rule 3); the list stays private, and none of them is in the contract. This departs from docs/05's wording for `M3` ("the affected operations are in `EXCLUDED.md`"); owner to confirm.
- **Acceptance:** each first operation succeeds against the VM through the generated client, with development-build validation reporting no mismatch (`pnpm test:vm`, 8 tests: administrator, user, second factor, signed out); the same transport, task and query tests pass against the mock (116 tests); contract lint and drift are clean; a `url` not in the operation table throws before any request.

Tested on: the test VM, OMV 8.6.1, and the mock.

## 2026-11-20 — Owner decisions: excluded methods, the UX audit, the RAID and ZFS plugins

- **`EXCLUDED.md` and `M2`/`M3`: confirmed.** The methods behind review IDs are not named in `EXCLUDED.md`; the owner holds the list. docs/05 (the `M3` row) and docs/04 ("Excluded methods") are reworded to say so.
- **The UX audit moves into the repository** as [design/ux-audit.md](design/ux-audit.md). Before the move, two source citations were made less specific and the audit's list of possible OMV issues was removed (rule 3); those are held privately by the owner. The flows are the starting design for Phase 5.
- **The audit's open questions**, answered:
  - Q1: Flow A ("Add storage and share it") stays one flow, with a visible "Mount the new file system" checkpoint.
  - Q2: a flow refuses to start while other changes are pending, and offers to apply or undo them first (R1).
  - Q3: EXT4 is the default for one disk; multi-disk BTRFS is its own flow, with RAID1 as the default.
  - Q4: new shared folders get mode 770, so only the people given access can reach them. This differs from the classic interface (775), and Flow A's summary says so.
  - Q5: new accounts get no login shell unless "SSH access" is ticked.
  - Q6: "Anyone on the network, without a password" is offered in Flow A, as a separate, explained choice.
  - Q7: after turning on HTTPS, the page may show a link to the new address, built from the current host name and the chosen port. The owner reads this as allowed under UI-3, because nothing in it comes from a reply or a URL. The page says it cannot confirm the result from the old address.
  - Q8: version 1 supports both the RAID plugin (`openmediavault-md`) and the ZFS plugin (`openmediavault-zfs`), shown only when installed. This is an exception to docs/01's open question 1, which is updated. The ZFS plugin's methods are read from its own source before its contract entries are written.
  - Q9: the effective access to a folder (`ShareMgmt.getFileACL`, which reads the disk) is shown only on that folder's own page.
  - Q10: "Waiting" joins the task states (style guide 5.7), with the Unknown treatment.
  - Q11: the first sign-in shows a short set-up checklist built from server state, in place of the stock welcome panel.

## 2026-11-20 — Owner decisions before Phase 2

- **Navigation before the pages exist:** the side navigation shows OMV's full menu from the start (System, Network, Storage, Services, Users, Diagnostics), filtered by role. An item whose page is not built yet opens a short "Not in the new interface yet" page with a fixed link to the same page in the classic interface. Each item switches over as its page is built.
- **The job runner and Pattern G in Phase 2** (UX audit section 5, item 4): both are built as presentational components in `react-ui-components`, with a story for every state: the step list (Waiting, Running, Succeeded, Failed, Cancelled), the pre-flight notice (R1), the failure and retry states (R6, R7) and the "Used by" panel. Nothing is connected to a real flow until Phase 5.
- **The set-up checklist (Q11)** is built in Phase 3, with the dashboard. Phase 2 leaves a place for it on the landing page.
- **Commits on `phase-2`:** one signed-off commit per finished part, each after the test battery passes. The pull request is opened when the acceptance criteria are met.

Defaults taken without a question, open to change:

- The idle warning reads OMV's timeout through `WebGui.getAutoLogoutSettings`, which every signed-in user may call (read from source; to be captured on the VM before its contract entry is final).
- Second factor: only the `totp` kind gets a code form (A10). Any other kind, including the e-mail code plugin, gets the "use the classic interface" fallback.
- The top bar's notifications are the task registry's tasks (running and recently ended). OMV has no server-side notification feed to show.
- The squircle radii are proposed in `design/preview.html` and shown to the owner as a Chromium screenshot before they enter `tokens.css`.
- Runtime dependencies added in Phase 2, all from D7 or the shadcn pattern it names: TanStack Router, Base UI, lucide, class-variance-authority, clsx, tailwind-merge, i18next with react-i18next, zustand, react-hook-form, and the Fontsource packages for Inter and Roboto Mono. Each is justified in the pull request (UI-11).

## 2026-11-20 — Owner decision: squircle radii

The owner approved the proposed squircle radii after seeing the comparison in `design/preview.html` (light and dark, Chromium): 10px for controls and 14px for cards, dialogs, menus and toasts, in place of the round 6px and 8px where `corner-shape: squircle` is supported. Elsewhere the round radii stay.

## 2026-11-20 — Owner decisions after the component review

A UX review of `react-ui-components` (commit `d202d21`) raised three questions:

- **Steps that never ran** after a failed step keep the word Waiting, because a retry would run them, and the failure notice says how many did not run ("3 steps did not run"). No new task word.
- **One verb for discarding pending changes: "Undo".** The pending-changes banner reads "Apply 3 changes" and "Undo 3 changes", and the job runner uses the same verb. Style guide 5.8 changes from "Revert" to "Undo"; the backend method is still `Config.revertChangesBg`.
- **Undo asks first.** A plain confirmation names what is lost ("The saved changes to SMB, SSH and Network are discarded"), with focus on Cancel. No typed confirmation, since no data on disk is lost.

## 2026-11-20 — Phase 2: app scaffold and sign-in

Built on branch `phase-2`, verified on the mock; the VM run follows with the shell.

- **Learning whether a session exists on load:** two reads in parallel, `System.getInformation` and `UserMgmt.getUserByContext`. A 401 (or no answer) from the first shows sign-in. OMV has no read that returns the role, so the role comes from the shape of `System.getInformation`: only an administrator gets the full answer (the schema says so). The role only changes what is shown; the backend enforces. The user name comes from the second read; if it fails, the session still stands. The session (name, role) lives in memory only.
- **Reloading during the second-factor step** cancels the pending login, because the load-time reads count as "any other call" (A10). The person signs in again.
- **The idle clock** follows the server's notion of activity: the transport now emits an event after each foreground call the server answered (anything but a 401). Background calls, failures and downloads do not count, which matches OMV's last-access handling read from source. The warning opens 60 s before the end (or halfway, for a timeout under 2 minutes). "Stay signed in" is one foreground read. When time runs out, the app checks with background reads, which cannot extend the session. It never calls `Session.logout` on its own, so it does not end the user's other tabs.
- **New contract examples:** the 429 and 401 replies of `Session.login`, `Session.verify` and `System.getInformation`, from the messages observed in A3, A8 and A10. A normal user's sign-in reply is written by hand from the administrator capture and says so.
- **Locked accounts (M9):** after a second wrong password the page explains, by class only, that the server can lock an account, that waiting does not unlock it, and who can. Wording approved by the owner, with the title "Check the password before trying again".
- **Mock scenarios** (administrator, user, second factor, wrong password, too many attempts, session expired, pending changes) are picked in `pnpm dev:mock` only. The production build was checked: one external module script, no inline script or style, fonts bundled, no mock code.
- Router scroll restoration is off: it wrote visited paths to `sessionStorage`.

## 2026-11-20 — Phase 2: the shell

Built on branch `phase-2`, verified on the mock and in the browser test; the VM run follows.

- **Navigation** is read from the stock `navigation.d/*.yaml` (OMV source) into one fixed table. An administrator sees System, Network, Storage, Services, Users, Diagnostics and Account in the stock order, plus one "Add-ons" entry that points to the classic interface. A normal user sees the Dashboard and Account, as in the stock interface. Every item opens `/$group/$item`, whose two segments can only select an entry of that table (anything else is "not found"); the classic link is the entry's literal path (UI-3, UI-4). A normal user who types an administrator's address gets a plain "only administrators" page; the backend enforces.
- **Pending changes** are read from `System.getInformation` (`dirtyModules`) as a background poll every 20 s for administrators, so the poll cannot keep a session alive (UI-14). Module ids are shown as plain names (41 ids, from the engine modules and the Salt deploy states); an unknown id is shown as itself. The apply confirmation warns that the connection may drop when `systemd-networkd`, `nginx`, `phpfpm`, `certificates` or `iptables` is pending. Apply and Undo run as tasks; Undo asks first. A failed apply keeps the band in its failed state with "Try applying again" and the full output behind "Show what happened" (A6, R7). The failed-apply example is written by hand from the A6 observation and says so.
- **The HTTP notice** (UI-12) links an administrator to the classic interface's web-interface settings; a normal user is told to ask an administrator.
- **Tasks** carry start and end times, and an ended task stays in the top bar's tasks menu until dismissed (style guide 5.7).
- **The About dialog** says the interface is an unofficial community plugin and links to upstream openmediavault. That link is allowed by name in the build check: it is a fixed link the reader follows, never a request.
- Found while testing: moving focus to the page title failed under React's StrictMode; the test harness now renders in StrictMode so tests catch it.

## 2026-11-20 — Phase 2 on the test VM (observed)

The production build of `0a47e7a` was deployed to the test VM (OMV 8.6.1, nginx 1.26.3) in `/var/www/openmediavault-atrium-ui/` (root-owned, not writable by `www-data`), behind the committed snippet (`nginx -t` passed). The new VM browser test (`web/apps/omv-web-app/e2e/vm`, `pnpm test:browser:vm`; never in CI or `make test`, skipped without the env file) drives it over HTTP against the real `rpc.php`, twice: with the VM's own headers, and with `require-trusted-types-for 'script'` added to every document and asset reply by route interception. It shares the mock browser test's violation observer.

- **Journeys, both header sets, all passed:** an administrator signs in and out with the keyboard only (the skip link is the first stop, then the top bar, the HTTP notice and the navigation, and Tab leaves the page and comes round, so no trap; Enter follows links and opens menus, Escape closes them and returns focus) and again with the pointer; host name in the top bar; the full menu; a classic-only page with no call but the background poll; the tasks and user menus. A normal user sees the reduced menu and, typing an administrator's address, the "only administrators" page. The env file's second-factor account (a normal user) signs in with a code made in the test; nothing is called between `Session.login` and `Session.verify`. The headers on `/ui/`, `index.html`, a deep link, an asset and a missing asset match the snippet, with one policy each.
- **An administrator with a second factor:** a temporary administrator, with a password made in memory, was enrolled in TOTP through `TfaTotp.preEnableByContext` / `enableByContext` for the run only, passed the same journey, and was deleted afterwards with its TOTP entry. The test takes such an account from `OMV_2FA_ADMIN_*` and skips the journey without one.
- **The user name** from `UserMgmt.getUserByContext` shows in the user menu, for every account.
- **Trusted Types enforced on the real backend:** no report, no page error, every journey passes. The canary (an inline script added after load) is reported as `require-trusted-types-for`, so the enforcement was in force. The header can join UI-1 (owner to decide).
- **The idle warning,** with the timeout set to 2 minutes for the run: it opened about a minute before the end, with the background poll running, and "Stay signed in" kept the session past the original end. The timeout was put back and applied.
- **Allowed console errors on the real backend, each listed in the test:** the 401 of the signed-out probe (as on the mock), and, over plain HTTP only, Chromium's "Cross-Origin-Opener-Policy header has been ignored" for each document, because COOP applies only on a potentially trustworthy origin. The header stays: it applies as soon as the page is served over HTTPS.
- **A harness detail:** a document fulfilled by route interception has no network address, so Chromium's Local Network Access check blocked its calls to the VM's private address. Only the interception project switches that check off; the real-headers project shows the page as served.

## 2026-11-20 — Trusted Types joins UI-1

Per the owner's decision when Phase 0 closed ("If it passes, the header joins UI-1"), `require-trusted-types-for 'script'` is now part of the UI-1 policy in [05](05-security.md) and in every `Content-Security-Policy` of the snippet. [06](06-plugin-packaging.md) now points at the committed snippet instead of embedding a copy that had drifted. The browser tests no longer add the header themselves: each runs one project with the snippet's own headers, and the shared canary must see both a Trusted Types violation and an inline-style violation, so enforcement is proven in force.

The build and the new snippet were deployed to the test VM (`nginx -t` passed) and `pnpm test:browser:vm` was run with a temporary administrator with a second factor, deleted afterwards:

- **HTTP:** 7 passed, 1 skipped (the idle test, which needs a short timeout; it passed earlier today).
- **HTTPS** (`ATRIUM_UI_VM_SCHEME=https`, the VM's self-signed certificate): 7 passed, 1 skipped. Chromium's "Cross-Origin-Opener-Policy header has been ignored" error does not appear over HTTPS; the test allows it for an `http:` origin only, so its absence is checked.

## 2026-11-20 — Owner decisions before Phase 3

PR #6 (Phase 2) was approved and merged to `main` with a rebase. Phase 3 is built on `phase-3`. The backend facts behind these questions were read from OMV's source (8.6.x) and are captured on the VM before their contract entries are final.

- **The set-up checklist (Q11)** is shown to administrators while OMV's own welcome flag is set (`displayWelcomeMessage` in `System.getInformation`). "Hide the checklist" calls `WebGui.dismissWelcomeMessage` after the click. That hides it for every administrator and every browser, and hides the stock welcome panel too, which matches "in place of the stock welcome panel".
- **The factory password:** OMV has no way to report whether the `admin` password is still the factory one. The checklist shows "Change the factory password" as advice, with a link to the password form, and says in words that the interface cannot check it. It has no done state.
- **E-mail alerts:** `EmailNotification.get` is the only read that tells whether alerts are set up, and it returns the mail password in plain text. The checklist reads it. The password is left out of the contract's response schema, and the transport removes it from the reply before anything is cached or rendered. The item is done when the server's own test passes: alerts enabled, and server, port, sender and primary address set.
- **Host name and time zone:** the installer sets both, so "not done yet" cannot be detected. The checklist shows the current values ("Your NAS is called …", "Time zone: …") with a Change link, and no done state.
- **The account page** shows name, description, e-mail and SSH keys. E-mail and description can be edited when the account allows it: not `_readonly`, and not a system account such as `admin`, for which OMV refuses the change. The password change (typed twice) is offered to every account and hidden when `_readonly` is set. The backend does not check that flag for a password change; the interface honours it anyway.
- **The shared-folders table** is read-only in Phase 3. Creating a folder is Flow A in Phase 5. Until then, the empty state's action and the toolbar's Add are fixed links to the classic interface's shared-folder page, marked as opening the classic interface.
- **SSH "extra options"** sits under a collapsed "Advanced" section. Its help text says the lines are written into the SSH server's configuration and that a mistake can stop SSH from starting. The section opens by itself when the field already holds text.

Defaults taken without a question, open to change:

- **Table state** (page, sort, search) lives in memory, not in the address. UI-4 does not let a query string carry free-form parameters to a call.
- **The updates item** uses `availablePkgUpdates` from `System.getInformation` and links to the classic interface's updates page. Phase 3 does not add `Apt.update` (a task). A count of 0 can also mean the package list was never fetched, so the item does not claim "up to date" with certainty.
- **HTTPS** is read from `WebGui.getSettings` (`enablessl`). No certificate method is added in Phase 3.
- **The checklist's links** go to a page of the new interface where one exists (the account page for the password), and otherwise to the classic interface by a fixed link.
- **Route-level code splitting** comes with the Phase 3 pages, for the main-chunk size warning.

## 2026-11-20 — Phase 3: the contract additions and the page design

**Contract.** Seven operations were added, each read from source and captured on the test VM where a capture was possible: `Network.getGeneralSettings`, `System.getTimeSettings`, `EmailNotification.get`, `WebGui.getSettings`, `WebGui.dismissWelcomeMessage`, `UserMgmt.setUserByContext` and `UserMgmt.setPasswordByContext`.

- **`x-omv-omit`**, a new operation extension, lists reply fields the transport deletes as soon as the reply is accepted. The deletion comes before normalisation, the development-build validation and its warnings, the query cache and the caller. `EmailNotification.get` uses it for the mail password, and `UserMgmt.setUserByContext` for the `password` it echoes. A lint rule refuses an omitted field that the reply schema declares. The raw examples keep the field with the placeholder `EXAMPLE-PASSWORD`, so every test on the mock proves the field is removed. Documented in [03](03-rpc-transport.md) and [04](04-api-contract.md).
- **`UserMgmt.setUserByContext`'s request** carries `email` and `comment` only, with no `password`, and nothing else is accepted. The interface sends passwords through `setPasswordByContext` alone.

**Observed on the VM** (OMV 8.6.1):

- `UserMgmt.setPasswordByContext` changes the password at once, but it also leaves `postfix` pending for any account OMV keeps in its database. So the operation carries `x-omv-dirty`.
- `UserMgmt.setUserByContext` refuses a system account (`admin`) and an account marked read-only with HTTP 500, code 0.
- `WebGui.dismissWelcomeMessage` returns `null`, and a second call returns `null` again.
- The VM was put back as it was: the captures' changes were undone without applying them, the welcome marker file was restored exactly, and the temporary account was deleted. The test user's password hash was rewritten to the same password with a new salt.

**Tooling.** The contract bootstrap tool used to drop OMV's "e-mail or empty" `oneOf` silently. It now keeps the alternatives, and the drift check compares each one. The source reader read only the first service class in a file and now reads each class. The scrubber replaces e-mail addresses and any `password` value. The capture tool can make a change, capture, and then discard what it changed.

**Page design:** [design/phase-3-pages.md](design/phase-3-pages.md). Owner decisions on its questions:

- The checklist's HTTPS item has **no link**. It says to use an `https://` address and gives the port as text. A link built from a reply's port would break UI-3.
- The shared-folders page **may read every folder** a second time, to show how many cannot be reached. If that read fails, the count is left out.
- Pending changes caused by an account change (`postfix`, and `ssh` for an account with keys) are **accepted and recorded here**. When an administrator's own account change causes them, the success message says changes wait to be applied. The pending band is unchanged.
- Accepted as designed:
  - hiding the checklist asks first;
  - "Restart needed" is a Warning pill;
  - a dashboard row appears when the NAS clock and the browser's clock differ by more than 5 minutes;
  - one "Your account" menu item replaces the stock "Settings" and "Password" items.

**A Phase 2 defect, found by the design review:** the classic interface routes with a hash (`useHash: true`), but the navigation table's classic links had no `/#`. On the VM, `/system/date-time` redirects to the classic interface's 404 page. Every classic link moves to the `/#/…` form in Phase 3.

## 2026-11-20 — Phase 3: the pages, on the mock and the test VM

Built on `phase-3` to [design/phase-3-pages.md](design/phase-3-pages.md), with the owner's decisions above. The owner was away for the last part and asked for the recommended answer to each open point. Those answers are marked _(recommended)_.

- **Pages.** The Dashboard with the set-up checklist and the attention list, Services > SSH, Storage > Shared Folders (read-only) and "Your account". Their navigation items open the new routes. The shell now mounts the library's toaster; nothing had mounted it before.
- **Shared-folder table state** (page, sort, page size, search) is kept in a small in-memory store, cleared when the session ends. It is not in Zustand, which holds preferences only, and not in the address (UI-4). The search is sent 300 ms after typing stops. When the list shrinks, the table moves back to the last page that exists.
- **The checklist's HTTPS item** gives the port as text ("The secure connection uses port …"). This puts the bare string `https://` in the bundle, so the build check's allow list names it, with the reason: it is display text that nothing fetches or opens.
- **The main chunk** was 503 kB. Route splitting was already on; the cause was the component library's barrel, which did not declare itself free of side effects. `"sideEffects": false` in `react-ui-components/package.json` _(recommended)_ brings the entry chunk to 281 kB, with each page in its own chunk.
- **`SecretField`** now passes a caller's `ref` on to its input _(recommended)_. Before, the ref was dropped silently.
- **`ShareMgmt.getList`'s `status`** is open to any string _(recommended)_. A code a later OMV adds is shown as Unknown instead of failing the development build's check.
- **`Network.getGeneralSettings`** stays in the contract, though no page uses it yet _(recommended)_. The checklist reads the host name from `System.getInformation`, and the Phase 5 network page will use this operation.
- **Fixed in the browser test's mock:** `SSH.get` was keyed under the wrong operation id, a Phase 2 slip that no test had reached.

**On the test VM** (OMV 8.6.1), the final build was deployed behind the committed snippet (`nginx -t` passed), and `pnpm test:browser:vm` ran:

- **HTTP:** 9 passed, 2 skipped.
- **HTTPS:** 9 passed, 2 skipped.
- **The skips** are the same as before: the administrator with a second factor (it needs a temporary account) and the idle warning (it needs a short timeout).
- **The Phase 3 acceptance journey** passed: sign in, change an SSH setting ("Compress data"), save, apply, watch the task finish, reload, and see the new value, also in `SSH.get`'s reply. The test then puts the old value back and applies again. It skips itself when changes are already pending, because applying is global.
- **The table:** the backend is asked for exactly the page, sort, page size and search shown, and the range shown matches its reply.
- **A normal user** sees their account page, and is refused the SSH and shared-folder pages with no `SSH.get` or `ShareMgmt.getList` call.
- **Afterwards** nothing was pending, compression was off as before, and the welcome flag was still set.

**A browser pass on the mock** covered every Phase 3 page, both themes, 1280 and 375 px, the keyboard and the console. It found one defect, now fixed. With no shared folders, at 375 px, the page scrolled sideways and the empty state's text was clipped. There were two causes:

- **The page scroll:** the visually hidden "(opens in a new tab)" text escaped the table's scrolling frame, because the frame was not positioned.
- **The clipped text:** a state row was centred on the table's full width instead of the frame's visible part.

The table frame is now `relative` and a container, and a state row is as wide as the frame's visible part and stays there while the table scrolls. Left as they are:

- the read-only account shows its "locked" sentence under both Details and Change password, as the design's table says;
- a mismatched password pair clears both fields.

## 2026-11-21 — Owner decisions after Phase 3

- **Phase 5's domain order** in [07](07-implementation-plan.md#phase-5--coverage-by-domain) is confirmed as written.
- **Phase 4 (packaging) comes first.** The owner said "go ahead" without naming a phase. Phase 4 was taken first _(recommended)_: it is small and fully specified, it turns the hand deployment into the package, and it unblocks the real OMV upgrade check (A11), now that a newer OMV is published.

## 2026-11-21 — Phase 4: the package, on the test VM

Built on `phase-4`, following the owner's spindown plugin for `debian/` and the `Makefile` targets.

- **The package.**
  - **Build:** `make build` then `make docker-deb` (or `make deb` on a Debian 13 host). It builds in a Debian 13 container from the bundle already built, and runs lintian, with no errors or warnings. CI does the same on every pull request and keeps the `.deb` as a build artifact.
  - **Contents:** the bundle in `/var/www/openmediavault-atrium-ui/` (root-owned, directories 0755, files 0644), the snippet, the menu entry, and in `/usr/share/doc` the README, the machine-readable copyright (the bundled libraries and fonts by licence, the OFL text in full) and `openapi.json.gz`.
  - **Lintian overrides:** files under `/var/www`, the `Plugin-Section` field, and fonts in a non-font package, each with its reason.
- **The snippet is a symbolic link** in `/etc/nginx/openmediavault-webgui.d/`, pointing at `/usr/share/openmediavault-atrium-ui/nginx/` _(recommended)_. As a regular file under `/etc` it would be a conffile. It would then survive `remove`. And once `postinst` had deleted a broken one, dpkg would never install it again. [06](06-plugin-packaging.md) is updated.
- **`postinst`** puts the link back if an earlier failed configure removed it. It then tests the whole nginx configuration and reloads only if the test passes. On failure it removes the link, reloads if what is left passes, says whether the snippet or something else is at fault, and leaves the package unconfigured.
- **Version** `8.0.0~dev1`: the tilde sorts below `8.0.0`, so the first release replaces it. **Synopsis** "new web interface for openmediavault", without the leading article, as lintian asks _(recommended)_.

**On the test VM** (OMV 8.6.1, nginx 1.26.3), with a snapshot taken first, `tools/package-test` (`make package-test`) passed every check, over HTTP and HTTPS:

- **Clean install, reinstall, and an upgrade from an older build:**
  - `dpkg --verify` is clean, the permissions are right, and `www-data` cannot write to the web root.
  - The menu entry is in the stock interface.
  - `/ui` redirects to `/ui/`, and `/ui/` and a deep link serve `index.html` with the UI-1 headers. An asset is immutable, and a missing asset gets a plain, uncached 404.
  - The upgrade removes the old build's extra asset.
- **Remove and purge:** no file, link or menu entry is left. `nginx -T` has no `/ui/` location. Every stock reply is as it was before the install, `/ui` included.
- **A broken snippet** (a build with an invalid directive):
  - the install fails with `postinst`'s explanation, and the package is left unconfigured (`iF`);
  - the link is removed, `nginx -t` passes, and nginx keeps serving;
  - the stock replies are unchanged;
  - configuring again fails again, the same way.
- **"The stock replies"** here means 20 requests, recorded before the install and compared after each step: status, headers (less the ones that change on every request) and a hash of the body.

**A11, the OMV upgrade (observed):** OMV 8.7.0 is now published. With the package installed, openmediavault was upgraded from 8.6.1-1 to 8.7.0-1, and then `omv-salt deploy run nginx` and `omv-mkworkbench all` were run. Every check passed after each: the files are unchanged, the link and the menu entry are in place, and the headers are right. This closes A11. On 8.7.0, `pnpm test:browser:vm` (HTTP) gave 9 passed and 2 skipped, the same skips as before. That is information only. Support for 8.7.0 is not declared until `tools/contract-drift` and the integration suite have been run against it, which is a separate change that also moves CI's pinned tree. The VM was then reverted to its snapshot on 8.6.1. The package was installed there with `make package-test`, which replaces the hand-deployed copy of earlier phases. Nothing is pending.

## 2026-11-21 — Owner decisions for Phase 5's first domain, dashboard and monitoring

- **Merging:** for this repository the owner gave a standing approval: once CI is green, rebase-merge the pull request and carry on with the next piece of work without asking.
- **The private review list:** none of these methods is on it, so all may enter the contract: `FileSystemMgmt.enumerateMountedFilesystems`, `Smart.getListBg`, `Services.getStatus`, `Network.enumerateDevicesList`, `LogFile.getList`, `System.getTopInfo`, `SMB.getStats`, `NFS.getStats`, `SSH.getStats`.
- **Scope:**
  - **The dashboard** gains Storage, Disk health, Services and Network cards, and new attention rows: a file system nearly full or missing, a failing disk, and a service that is enabled but not running.
  - **Diagnostics** gains a System logs viewer, Processes and the service details.
  - **Left in the classic interface:** clearing a log (destructive) and the diagnostic report (a download).
- **Charts** are a small SVG line chart of our own in the component library, drawn with SVG attributes: no new runtime dependency. They show only what the open page has sampled (A7).
- **Disk health is read only when asked** (owner). `Smart.getListBg` runs `smartctl` on every disk without `--nocheck`, so it can wake sleeping disks; the stock dashboard does it every 60 s. The Disk health card has a "Check disk health" button that says so. The result is kept for the session, feeds the attention list, and nothing reads S.M.A.R.T. on its own.
- **The log viewer reads a log once and pages it in the browser** _(recommended)_. `LogFile.getList` re-reads and re-parses the whole log or journal on every call, whatever page is asked for (read from source), so paging, sorting and searching on the server would repeat that work on each keystroke.
- **The Wi-Fi pre-shared key** (`wpapsk`) is part of `Network.enumerateDevicesList`'s reply for a configured Wi-Fi interface. The contract omits it (`x-omv-omit`, UI-6), as it does the mail password.
- **Missing file systems** (owner): `FileSystemMgmt.getList` is not on the private review list and may enter the contract. Only it reports a file system that is configured but missing; `enumerateMountedFilesystems` drops it silently. The dashboard reads it once per visit and on "Try again", never polled, and uses it only for missing rows. Whether it can wake a sleeping disk cannot be observed on the VM, whose virtual disks do not sleep; reading it once per visit keeps that risk to the visit itself.
- **The monitoring design's judgement calls** D1–D16 ([design/phase-5-monitoring.md](design/phase-5-monitoring.md), section 12) are taken as recommended. D3 is now settled by the owner's answer above.
- **Examples keep an omitted field** with a documentation value, as [04](04-api-contract.md) says, so the transport tests can prove it is removed. The Wi-Fi example therefore carries a placeholder `wpapsk`. The design's section 9 is corrected to match.

## 2026-11-21 — Phase 5, dashboard and monitoring: built, on the mock and the test VM

Built on `phase-5-monitoring` to [design/phase-5-monitoring.md](design/phase-5-monitoring.md), with the owner's decisions above.

- **The contract** gains the ten operations cleared by the owner, nine reads and the disk-health task, with examples captured from the VM and hand-written ones for the states it cannot show (each says so).
  - **Rows:** `x-omv-omit` can now name a field of each row (`data[].wpapsk`). Its lint rule follows `$ref`s into row schemas, and the transport strips the field from every row.
  - **Captures:** the capture tool now scrubs disk serials and WWNs (including the by-id links built from them), Wi-Fi fields, and a background task's JSON output field by field.
  - **Observed on the VM, against the source:**
    - `temperature` and `mtu` arrive as numeric strings;
    - the virtual SATA disks report `BAD_STATUS`;
    - a whole-list read sends `limit: null`, which the contract's paging schema accepts and OMV answers with every row.
- **The pages.**
  - **Dashboard:** Storage, Disk health (read only on "Check disk health"), Services and Network cards, the CPU and memory chart, and the new attention rows.
  - **Diagnostics:** System logs, Processes, and the SMB, NFS and SSH service details, with their menu items now pointing at the new routes.
  - **Component library:** `LineChart`, `PageTabs` and `HealthList`, groups in `Select`, and new `TaskLog` options.
  - **Session state:** chart samples, the disk-health result and each page's view state live in memory and are emptied at sign-out.
- **An independent pass on the mock** covered both themes, 1280 and 320 px, and the keyboard. It found six defects, all fixed:
  1. the log message column at 320 px;
  2. direction-control characters in log lines, now removed as in the service output;
  3. a log count line that used the reply's `total` instead of the rows received;
  4. a settings link shown twice;
  5. a table header shown above the empty and error states;
  6. an inconsistent mock scenario.
- **On the test VM** (OMV 8.6.1), the build was installed as a package with `make package-test`, every check passed, and `pnpm test:browser:vm` gave 14 passed and 2 skipped over both HTTP and HTTPS (the same skips as before). A Phase 3 check that a page sends only reads now counts the `enumerate…` methods as reads.
- **Left open:**
  - **Re-read after a disk check.** Every finished task makes the app re-read all its queries, so a disk check is followed by one extra read of the dashboard's data. The contract's `x-omv-readonly` cannot tell a read-only task apart, because a task needs a mutation hook. A marker on `x-omv-task` would.
  - **Plugin service names.** It is not yet checked that a plugin's service `name` matches its module in `dirtyModules`.
  - **Log sizes.** A full syslog's size and read time on a busy NAS are not yet known.

## 2026-11-21 — Owner decisions for Phase 5's storage domain

- **The private review list:** none of the storage methods is on it. That covers `DiskMgmt.*`, `Smart.*`, `FileSystemMgmt.*`, `FsTab.getByFsName`/`set`/`delete` and `MdMgmt.*`, as listed to the owner. Where reading the source called for it, the contract's request schemas are stricter than OMV's datamodels, which the contract rules allow.
- **Storage is built in slices**, each with its own design agreed with the owner before building, because it has destructive actions:
  1. disks and disk health (S.M.A.R.T.), which is UX-audit Flow D;
  2. file systems, which is Flow A;
  3. RAID (`openmediavault-md`);
  4. ZFS (`openmediavault-zfs`), whose source is not in the OMV tree and is read separately.
- **The interface enforces its own safeguards for destructive actions** (UI-8). It refuses to wipe a disk that holds a mounted file system or a RAID member, and to unmount a file system that shared folders use. It does not rely on the server to refuse them.

## 2026-11-21 — The disks and disk-health design, agreed by the owner

The owner agreed every destructive-action point of [design/phase-5-disks.md](design/phase-5-disks.md), section 17, and took D1–D23 as recommended:

- **P1, what a wipe refuses:**
  - the system disk and a read-only disk;
  - a disk whose file system is mounted, used, set up (even if not yet applied) or being created;
  - a RAID member, and a disk already being wiped;
  - every disk, when the safety check could not run.
- **P2, the confirmation:** one destructive dialog naming device, model, serial number, size and what is on the disk. Quick (the default) or Secure. The reader types the device name. The disk is checked again, serial number included, when the dialog opens and on "Wipe disk".
- **P3:** a refused wipe offers no classic-interface link around the refusal.
- **P4:** storage the interface cannot trace to its disks (encryption, LVM, ZFS, RAID made without the plugin) is warned about in the dialog, not refused.
- **P5:** a disk holding swap space is refused.
- **P6:** the write cache starts on when power settings are first saved (OMV's form defaults to off).
- **P7:** a secure wipe keeps running on the NAS after a reload, which the page can no longer show. The dialog says so before it starts.
- **P8:** a secure wipe can be stopped after a plain confirmation. A quick wipe cannot.
- **P9:** after a wipe, the disk shows "Empty (wiped at …)" for the session, with a link to create a file system in the classic interface until the file-systems slice exists.

## 2026-11-21 — Phase 5, disks and disk health: built, on the mock and the test VM

Built on `phase-5-disks` to [design/phase-5-disks.md](design/phase-5-disks.md), as agreed by the owner.

- **The contract** gains 24 operations:
  - the 21 disk and S.M.A.R.T. operations;
  - `MdMgmt.enumerateDevices`, whose "plugin not installed" reply is HTTP 404 "RPC service 'MdMgmt' not found." (observed);
  - `FileSystemMgmt.enumerateFilesystems`, _(recommended)_ because only it shows swap (P5), and `FileSystemMgmt.getList` calls it itself.

  The S.M.A.R.T. schedule fields use anchored patterns, accepting exactly the values the stock form offers. The capture scrubber now also replaces smartctl's spaced WWN form and FAT volume IDs. Both were caught in drafts that were never committed.

- **The pages:**
  - Storage > Disks and a disk's page, with health details read only on request and power settings;
  - Disk health (Overview, Self-tests, Settings), the Flow D set-up page and scheduled self-tests;
  - the wipe, with the interface's own safeguards.
- **The S.M.A.R.T. reads that can wake a disk** are query hooks kept disabled until the reader presses their button. They are never refetched on mount, focus, reconnect or when a task ends. A source test fails if `refetchQueries` or `resetQueries`, which would restart them, appears in the app.
- **An independent pass on the mock** found no blocker. Every agreed refusal and the confirmation behaved as designed. Its findings are fixed:
  - server text inside sentences is now isolated, so a right-to-left model name no longer reorders the line;
  - the tables' sideways scroll regions are named and focusable;
  - two copy slips are corrected, and two duplicated readings are shown once;
  - the power form keeps its saved state after Save;
  - two missing scenarios are added.
- **On the test VM** (OMV 8.6.1; no RAID plugin), the build was installed as a package. The first run showed no disk as free to wipe. The cause was the wipe section showing its fail-closed "could not check" state while its reads were still loading. It now says it is checking. `pnpm test:browser:vm` with `ATRIUM_UI_VM_WIPE_DISK=sdd` then gave 19 passed and 2 skipped over both HTTP and HTTPS. Those runs included the refusals of the system disk and of the disk with the mounted file system, and a real quick wipe of the empty scratch disk `sdd`. Nothing was left pending.
- **On the VM, `Smart.getDeviceSettings` answers HTTP 500** for a disk with no saved monitoring settings. Only the waking health check could tell the page in advance, so the page makes the call and treats that reply as "not set". The VM test allows exactly that failure.
- **Still to check:**
  - shred's progress lines on a secure wipe;
  - the start lines of a self-test on a disk that supports one (the VM's NVMe disk does not);
  - whether a rescan or a settings save wakes a disk.

## 2026-11-21 — The file-systems design, agreed by the owner

The owner agreed the destructive and irreversible points of [design/phase-5-filesystems.md](design/phase-5-filesystems.md), section 18:

- **P1:** what creating a file system erases, and what it refuses. The stricter of OMV's candidate list and the disks slice's disk-use model wins.
- **P2:** the typed confirmation, with a re-check of the disk (serial included) as the first step. Accepted as a stated risk: two sessions creating on the same disk within about a second, and multi-disk BTRFS, which writes no "being created" marker.
- **P3:** multi-disk BTRFS defaults to RAID1 (RAID10, RAID0 and single also offered).
- **P4:** Flow A stops at the mount and hands sharing to the classic interface, saying what to choose there (770, per Q4). The in-app sharing stage (section 8) waits for the shares domain. Its methods are not yet cleared against the private review list: `ShareMgmt.set`/`setPrivileges`/`delete`, `UserMgmt.getUserList`/`getGroupList`, and `SMB.getSettings`/`setSettings`/`getShareList`/`setShare`. That question is asked then.
- **P5:** grow is irreversible, confirmed without typing.
- **P6:** unmount cuts access, is refused while anything uses the file system, and is confirmed without typing.
- **P7:** unmount and remove refuse to start while other changes are pending, then apply what they leave pending without asking again.
- **P8:** removing a missing file system has a plain confirmation.
- **P9:** a refusal offers no classic-interface link around it.

The design's other judgement calls are taken as recommended, as for the earlier slices.

## 2026-11-21 — Phase 5, file systems: built, on the mock and the test VM

Built on `phase-5-filesystems` to [design/phase-5-filesystems.md](design/phase-5-filesystems.md), as agreed by the owner (P1 to P9).

- **The pages:**
  - Storage > File systems, with the system drive first, "Found on the disks, not mounted" and its mount dialog, and the unfinished-work notices;
  - a file system's page, addressed by its UUID: summary, what uses it, warning level and tags (re-read before each save), technical details on request (first 500 lines), grow, unmount, and removing a missing one;
  - Flow A at `/storage/filesystems/add` and Combine disks (BTRFS) at `/storage/filesystems/add-multi`, with the pre-flight, the typed confirmation, the step list, every failure plan and the sharing handover.
- **The library** gains headed sections for radio groups, a sectioned checkbox list, `typedMatches` for several names, a compact capacity meter and a partial task log.
- **Flow A's run, grow and unmount live in memory for the session**, not in their page: leaving a page does not stop them, and coming back shows them.
- **The mock remembers** what Flow A does (create, set up, apply, undo, unmount, wipe), written by hand from the captured shapes, so the whole journey can be walked on `pnpm dev:mock` and in the browser test. Each task gets its own handle, as the server's do.
- **R7's forced re-apply after "Undo the mount"** deploys all four of the mount's modules (`collectd`, `fstab`, `monit`, `quota`), because which of them the failed apply had deployed is not known.
- **On the test VM** (OMV 8.6.1), the build was installed as a package. `pnpm test:browser:vm` with `ATRIUM_UI_VM_SCRATCH_DISK=sdd` gave 22 passed and 3 skipped, over both HTTP and HTTPS. Each run included the real journey on the scratch disk `sdd`: create EXT4, mount through the checkpoint, unmount, wipe again. Afterwards `wipefs -n /dev/sdd` was empty and nothing was pending.
- **Still to check:**
  - the classic shared-folder picker's text for a tagged file system;
  - grow on several BTRFS disks;
  - a busy unmount and a missing file system on the VM.

## 2026-11-21 — Phase 5, RAID: the owner's agreement to the design

The owner answered the "For the owner to agree" points of [design/phase-5-raid.md](design/phase-5-raid.md).

- **Agreed as written:** P1 (what creating an array or adding a disk may erase, the stricter of the plugin's list and the disk-use model), P2 (one summary, every device name typed), P4 (an array goes on to a file system and mount, "Use it for files" can be unticked), P5 (bigger only for RAID5 and RAID6), P6 (taking out a disk), P7 (deleting an array), P8 (Check and Stop checking; no Repair), P9 (a 30-second poll only while an array is busy), P10 (no classic link round a refusal), P11 (what is applied and what is left pending).
- **Changed, P3:** Stripe (RAID0) is offered as well as Mirror, RAID5, RAID6 and RAID10, with a strong warning that losing one disk loses everything on all of them. Mirror stays the default and Stripe is never preselected. Still no custom array name.
- **Test VM:** a fourth 8 GiB scratch disk is added, so RAID6, RAID10 and growing a RAID5 can be seen on the VM, and the RAID plugin is installed there after a snapshot.

## 2026-11-22 — Phase 5, RAID: which reads touch a member disk, and where the arrays are read

The RAID captures on the test VM (OMV 8.6.1, openmediavault-md 8.1.6) showed that `MdMgmt.enumerateDevices`, `MdMgmt.getDetail` and `MdMgmt.getSlaves` each read a member disk's superblock on every call. On a real NAS that can wake a disk that has spun down. `MdMgmt.getCandidates` reads no array member. The design had assumed the first three read only the kernel's state (its 0.5). Decided, under the owner's rule that a background read must not wake a disk:

- **Whether the RAID plugin is installed**, for the menu item, is decided by one `MdMgmt.getCandidates` read after an administrator signs in, kept for the session and not repeated when a task ends. Its 404 "RPC service 'MdMgmt' not found." means not installed. The contract gains that reply for `getCandidates`.
- **The arrays are read only on pages the reader opened that are about arrays or disks:** the RAID pages, Disks and a disk's page, and Flow A. They are never read from the dashboard, the File systems pages or in the background. The dashboard therefore has no RAID rows (design 9.1, D21 superseded); a failed disk is reported by email and on the RAID pages.
- **The one exception is P9's poll:** every 30 seconds, in the background, only while an array shown is synchronising, rebuilding, reshaping or being checked. That array's disks are busy anyway then.
- **Each array's report is read for the RAID list too.** `devices` lists failed members and spares, so the list's counts come only from the reports. The list is a page about arrays.

Whether any of these wakes a spun-down disk is still to be seen on real hardware (design 15.3); the VM's virtual disks do not sleep.

## 2026-11-22 — Phase 5, RAID: built, on the mock and the test VM

Built on `phase-5-raid` to [design/phase-5-raid.md](design/phase-5-raid.md), as agreed by the owner (P1 to P11, P3 changed to offer Stripe). Where the VM contradicted the design, the build follows the VM, and the design's section 19 lists each change.

- **The pages:**
  - Storage > RAID, shown in the menu only once `MdMgmt.getCandidates` says the plugin is installed;
  - an array's page at `/storage/md/$array`: state, members with their roles from mdadm's report, what to do now, what uses it, adding a disk, taking one out, check and stop checking, technical details without the host part, delete;
  - creating an array at `/storage/md/create`, in five levels with Stripe last and never preselected, going on by default into a file system and its mount under one typed confirmation and one checkpoint;
  - adding a disk at `/storage/md/$array/add`: a replacement (which then takes the failed disk out), a spare, or, for RAID5 and RAID6, more space.
- **Elsewhere:** Flow A no longer offers an array that is short of a disk, not running or Unknown, and names levels in words. The Disks pages, the wipe refusal and the File systems "On" column link to the array's page. The File systems pages no longer read the arrays.
- **The library** gains `ProgressBar` (from `JobProgress`), a `notice` slot in `JobSummary` for the Stripe warning before the typed field, and a warning-shaped neutral `InlineAlert`.
- **The contract** gains `getCandidates`' 404 reply.
- **The mock remembers** creates, adds, removals, checks and deletes over the file-system mock, with the kernel's work moving on at each read, and 22 RAID scenarios.
- **Found on the VM while building:**
  - an available "Check now…" button carries no `aria-disabled`, only the unavailable one does (the VM spec's wait, not the page);
  - a new mirror on two disks that earlier held a mirror with a file system shows that file system again, because deleting an array erases only its marks, and OMV then does not offer it for a new file system. The create flow now quick-wipes the array it has just made in that case. That erases nothing beyond the disks the summary named, but it is not in the agreed design, so it is for the owner to confirm (design section 19);
  - a new array was once not yet a file-system candidate a moment after it was made, so that read is now looked at up to five times.
- **On the test VM** (OMV 8.6.1, openmediavault-md 8.1.6), the build was installed as a package with the lifecycle test. `pnpm test:browser:vm` with `ATRIUM_UI_VM_SCRATCH_DISK=sdd` and `ATRIUM_UI_VM_RAID_DISKS=sdb,sdc,sdd,sde` gave 26 passed and 3 skipped, over HTTP and over HTTPS. The skips are the second-factor, idle-warning and `ATRIUM_UI_VM_WIPE_DISK` tests, which need env this run did not set. The RAID spec's four tests ran each time:
  - the menu item and no array read on the dashboard;
  - a mirror with EXT4 that synchronises, refuses a delete while mounted, takes a spare and gives it back, loses a working disk and rebuilds onto it after its wipe, is checked and stopped, then is unmounted and deleted;
  - a stripe's refusals, and a RAID10 and a RAID6 deleted while they synchronise;
  - a RAID5 made bigger with the fourth disk, whose size grew when the reshape ended.

  Afterwards no array was in `/proc/mdstat`, `mdadm.conf` had no ARRAY line, only sda1 was mounted under `/srv`, `wipefs -n` was empty on sdb to sde, and nothing was pending.

- **Still to check:**
  - on real hardware, whether these reads wake a spun-down disk (design 15.3);
  - a real disk failure, and the email it sends;
  - what a restart without applying does to an array's name (0.6, 0.8);
  - the log line a finished check writes.

## 2026-11-22 — Phase 5, RAID: the owner's decision on a leftover file system

On the VM, a new mirror made on two disks that had earlier held a mirror with a file system showed that file system again. Deleting an array erases only its marks, so the new array sits on the same disks at the same place. OMV then does not offer the array for a new file system. The build cleared the new array with a quick wipe before the file-system stage. The owner decided:

- **Keep clearing the new array, and say so.** The create summary's erase line, before the typed confirmation, now says that everything on the disks is lost, "including anything left on them from an earlier array". This is the existing what-is-lost wording, not a new warning box.
- **"Clear the new array" is a step of its own** in the step list, shown only when it runs. If it fails, the flow stops with the server's words and "Stop here" only; nothing else is erased, and the array stays.

The design's 3.3, 3.4, 3.7, section 19 and copy tables say so.

After this change, with the round's other fixes (Stripe is not brought back by "Change choices", which now moves focus to the level; the roll-up's plural; the phone layout), the build was installed on the test VM. The RAID and file-systems VM specs, with `ATRIUM_UI_VM_RAID_DISKS=sdb,sdc,sdd,sde` and `ATRIUM_UI_VM_SCRATCH_DISK=sdd`, gave 8 passed over HTTP and 8 passed over HTTPS. Afterwards no array, no ARRAY line, only sda1 mounted, `wipefs -n` empty on sdb to sde, nothing pending.

## 2026-11-22 — ZFS file systems have no UUID, and the storage pages fell over on them

**Found on the test VM** (OMV 8.6.1, openmediavault-zfs 8.1.4, OpenZFS 2.4.4, a mirror `tank` on sdb and sdc with the file system `tank/media`). OMV's file-system lists report a pool's own folder and each of its file systems as type `zfs` with `uuid` `null`. Their `devicename`, `devicefile`, `predictabledevicefile`, `canonicaldevicefile` and `label` are all the full name, such as `tank/media`. The other fields:

- `devicefiles` lists the pool's disks, and `parentdevicefile` is the first of them. `devlinks` is empty.
- `mountopts` is `""`; `propfstab`, `propresize` and `propquota` are false; `hasmultipledevices` is true; `_used` is false.
- `getMountCandidates` never lists them, and `FsTab.getByFsName` answers 400 for such a name.

A pool made by hand is only in `enumerateFilesystems`. Once the plugin's Discover has added its mount entries, `getList` and `enumerateMountedFilesystems` list it too. The contract was made to accept `uuid: null` in the commit before this one. The app still read `uuid` as a string: the dashboard, the File systems pages, the grow, unmount, Flow A and RAID runs threw on a ZFS row. The disk-use model also took two rows without a UUID for the same file system.

**Fixed:**

- **A missing UUID is no UUID everywhere.** `ownUuid` and `sameUuid` in `fsModel.ts` are used wherever a UUID is read or compared. `null` never matches anything, not even another `null`, and never forms an address. `findFsRow` finds a row past ZFS rows listed before it.
- **No page for a ZFS file system.** `fsAddress` gives none to a `zfs` row, even one with a UUID. On the File systems list, a ZFS row has its name, the word "ZFS" (`fsType.zfs`) and its usage. It says it is part of its pool and managed with the pool in the classic interface. It has no link and no action, and it never appears under "Found on the disks, not mounted". The dashboard's Storage card shows each one with its figures and no link.
- **A disk in a ZFS pool is in use.** The disk-use model has a new use and wipe blocker, "Part of ZFS pool {{pool}}", taken from `devicefiles` and `parentdevicefile` of the ZFS rows in either list, whatever is mounted. Its pool's file systems are not shown as file systems on the disk. The wipe, Flow A, Combine disks and the RAID choices refuse such a disk. It fails closed: a ZFS row that names no disk makes every disk "Not known".
- **The mock** has the scenario `fsZfs` from the captured rows.

**Left for the ZFS slice** (`docs/design/phase-5-zfs.md` on branch `phase-5-zfs`, section 10): one Storage item per pool (D22); links to the pool's pages; the line on File systems for ZFS file systems OMV does not know yet; and reading the pools themselves (`getPoolStatus`, `getPoolDevices`) in the disk-use model.

**On the test VM**, the build was installed as a package with the lifecycle test. With `ATRIUM_UI_VM_ZFS_POOL=tank`, the new VM spec `zfs.vm.spec.ts` passed against the pool made by hand, before Discover. After Discover and Apply, the whole VM suite ran over HTTP and over HTTPS, with the disk-using tests' variables unset. Both runs gave 23 passed, 7 skipped and 1 failed. Both ZFS tests passed: the dashboard, File systems and Disks pages showed the pool with no page error, and a member disk's wipe was refused, naming the pool.

The one failure, both times, is the System logs test. On this VM `LogFile.getList` for the system log answers 500: PHP ran out of its 128 MB memory limit reading a journal of about 100,000 entries. That is not related to ZFS; how large a log the page can read is still to be decided.

The pool was then destroyed and its mount entries removed (Discover with `deleteStale`, then Apply). The disks were wiped, and the file-systems and RAID specs were run with `ATRIUM_UI_VM_SCRATCH_DISK=sdd` and `ATRIUM_UI_VM_RAID_DISKS=sdb,sdc,sdd,sde`: 8 passed over HTTP and 8 passed over HTTPS. Afterwards there was no pool, `wipefs -n` was empty on sdb to sde, only sda1 had a mount entry, and nothing was pending.

## 2026-11-22 — Phase 5, monitoring: a log too long for the NAS to send

**Observed on the test VM** (entry above): with a journal of about 106,000 lines, System logs fails for the system log. `LogFile.getList` reads up to `OMV_MAX_LOGFILE_LINES` (100,000) lines and the page asks for every row; `rpc.php` runs past PHP's 128 MB limit with that reply and answers HTTP 500, and the web server's error log has PHP's "Allowed memory size … exhausted". The classic interface makes the same call and fails the same way. It is OMV's limit, and OMV is not modified (`AGENTS.md` rule 4).

**What the browser receives** (read from OMV's source, then seen on the test VM): `rpc.php` turns exceptions into its JSON error reply, but a PHP fatal error such as running out of memory is not an exception, and `rpc.php` has no shutdown handler. With the stock `display_errors = Off`, PHP stops the script and answers 500 with an empty body. The transport could not tell that from any other unreadable reply: it threw an `RpcError` with status 500, code `null` and its own "The server sent a reply that could not be read.".

**Where the memory runs out** (from source, confirmed by the measurement below): `LogFile.getList` runs in `omv-engined`, whose PHP settings (`/etc/openmediavault/php.ini`) set no memory limit, so building the rows does not fail there. The 128 MB limit is the web server's PHP, where `rpc.php` receives the engine's reply and sends it on, and that reply holds only the rows asked for.

**Measured on the test VM** (read-only, through `rpc.php`, a system log of 99,986 entries):

| Request                                          | Reply                | Size         | Time  |
| ------------------------------------------------ | -------------------- | ------------ | ----- |
| `limit: null` (every row)                        | HTTP 500, empty body | —            | 1.8 s |
| `start: 0, limit: 5000`, by `rownum`, descending | 200, `total` 99,986  | about 1.0 MB | 0.7 s |
| `limit: 20000`                                   | 200                  | about 3.9 MB | 0.8 s |

**Decided:**

- **The transport marks a reply whose body is not JSON** with `RpcError.unreadable` (docs/03). The message is unchanged; no page shows more of the reply than before (UI-9).
- **Every log is read as its newest 5,000 entries**: `{ start: 0, limit: 5000, sortfield: "rownum", sortdir: "desc" }`, design 2.1's own fallback. The page sorts, searches and pages those rows in the browser as before; its sort never relied on the server's order. When the reply's `total` is more than the rows received, a line under the count says "Showing the newest 5,000 of 99,986 entries. Download the log in the classic interface for all of it." This replaces the old 100,000-line wording. `total` counts only what the server read, its last 100,000 lines at most, so for a longer log it is the count of those.
- **System logs keeps its own state as a fallback** for a read that still fails this way. A read of a log that answers 500 and is `unreadable`, or a 500 whose message says the memory size was exhausted, shows "This log is too long for the NAS to send" and "The NAS could not read this log, probably because it has grown very long. The classic interface has the same limit." with "Try again". No server message is shown: the reply holds nothing the reader can use. Every other failure keeps "Could not read this log." with the server's message. The page does not suggest changing anything on the NAS (rule 11). Design 2.1, 2.6 and 2.8 say so.
- **The mock**: `logsLarge` is now a syslog of 12,000 entries paged as OMV pages it, and `logsTooLong` answers the system log with 500 and an empty body (the others as usual). The VM spec's log test expects the rows from exactly one read with `limit: 5000`. It still accepts the "too long" state, recorded as an annotation, as the documented fallback.

## 2026-11-22 — Phase 5, ZFS: the owner's agreement to the design

The owner answered the "For the owner to agree" points of [design/phase-5-zfs.md](design/phase-5-zfs.md).

- **P1, the methods:** none of the 19 `Zfs.*` methods in section 12.1 is on the private review list; all are cleared. The methods in 12.3 stay unused.
- **P2, the scope:** agreed as written. Pools, creating a pool with one group of disks, top-level ZFS file systems (size limit, compression), snapshots (take, roll back to the newest, delete), checks, replacing a disk, offline and online, clearing error counts, and deleting a pool are built. Import and export, disk-group changes, spares, cache and log, expansion, attach and detach, nested file systems, rename, clone, volumes, encryption, scheduled jobs, TRIM and upgrade stay in the classic interface.
- **P3 to P15:** agreed as written, including No protection (stripe) offered last, never preselected and warned twice, as for RAID; and a dashboard row for pool health only if the VM shows that read touches no disk.
- **Source:** the plugin's public repository, read at its 8.1.4 head (`58525e8`). The test VM has `openmediavault-zfs` 8.1.4 with `zfs-dkms` 2.4.4; snapshots `before-zfs` and `zfs-plugin`.

## 2026-11-22 — Phase 5, ZFS: the contract, and what the test VM showed

The 19 `Zfs.*` methods of [design/phase-5-zfs.md](design/phase-5-zfs.md) section 12.1 are in the contract, with examples captured on the test VM (OMV 8.6.1, openmediavault-zfs 8.1.4, OpenZFS 2.4.4) by `tools/contract-capture/zfs.mjs`: a mirror of two with a file system, checked, with a disk offline and a disk replaced, then a RAID-Z1, a RAID-Z2, a stripe and a single disk. The drift check reads the plugin's own repository at `58525e8` beside OMV's tree.

- **Which reads touch a member disk** (design 0.6, P14). On an idle mirror holding 5 GiB, `/proc/diskstats` of the member disks did not move across any of `listCompressionTypes`, `getPoolStatus`, `getPoolDevices`, `getObjectDetails` (pool and file system), `listPools`, `getAllSnapshots` and `getEmptyCandidates`, three calls each, nor across `FileSystemMgmt.getList`, `enumerateFilesystems` and `enumerateMountedFilesystems`; nor across the first call of each after the pool was exported and imported again. Only the system disk was read now and then. So, under P14 as agreed, the dashboard may read `getPoolStatus` once per visit. Whether any of them wakes a spun-down disk is still for real hardware (design 15.3).
- **ZFS file systems in OMV's file-system lists.** `FileSystemMgmt.getList`, `enumerateFilesystems` and `enumerateMountedFilesystems` list each ZFS file system (the pool's own folder included) with `uuid` null and `blocks`, `size` and `available` as JSON numbers. The contract now allows both; the transport turns the numbers into decimal strings. `FsTab.getByFsName` refuses a ZFS name (HTTP 400: OMV's datamodel takes only a UUID or a device file), so a ZFS file system's mount entry is found by its folder, not by that method.
- **Other facts the design relies on:** creating a pool or a file system and deleting a snapshot, a file system or a pool each mark fstab, collectd, monit and quota pending; a size limit or compression marks collectd, monit and quota; a snapshot, a roll-back, a check, a replace, offline, online and clearing mark nothing. `addObject` with a name that is taken answers as if it had created it. A refused `addPool` (a reserved name) still left a partition table on its disk. The disks of a deleted pool keep ZFS's partition table and are not offered again until wiped. The compression and deduplication ratios read "1.00", without an "x".

## 2026-11-22 — Phase 5, ZFS: built, on the mock and the test VM

Built on `phase-5-zfs` to [design/phase-5-zfs.md](design/phase-5-zfs.md), as agreed by the owner (P1 to P15). Where the test VM contradicted the design, the build follows the VM, and the design's section 20 lists each change.

- **The pages:**
  - Storage > ZFS, shown in the menu only once `Zfs.listCompressionTypes` answers (its 404 means the plugin is not installed): the pools worst first, with layout, space for files from each pool's own folder, the last check, and the file systems;
  - a pool's page at `/storage/zfs/pools/$pool`: its state from ZFS's report, what to do now (Flow F), its disks grouped as ZFS arranges them with each disk's role and health, its file systems, the check (start, stop, continue), offline and bring back, clearing error counts, the technical details, and deleting the pool;
  - creating a pool at `/storage/zfs/create`, with Mirror the default and No protection (stripe) last, never preselected and warned twice, going on into a first file system `data` under one typed confirmation of every device and one checkpoint;
  - adding a file system at `/storage/zfs/pools/$pool/add`, a file system's page at `/storage/zfs/fs/$` (space, what uses it, snapshots, size limit and compression, details on request, delete), and replacing a disk at `/storage/zfs/pools/$pool/replace`.
- **Elsewhere:** the dashboard shows one Storage item per pool and reads `getPoolStatus` once per visit for a row per pool that is short of a disk, unusable or holds damaged files (P14); File systems links ZFS rows to their pages and names the pools OMV does not know yet; the Disks pages and the wipe refusal link the pool; the disk-use model reads each pool's disks (`getPoolStatus`, `getPoolDevices`) wherever it is read.
- **The library** gains `TableGroupRow` and `SizeField`.
- **The mock remembers** creates, file systems, snapshots, checks, replacements, offline and online, and deletes, with 38 ZFS scenarios.
- **Found while building:** the VM's facts in the contract entry above (FsTab refuses a ZFS name; `addObject` with a taken name changes nothing; a refused `addPool` can leave a partition table; deleted and replaced-out disks keep ZFS's GPT; ratios without "x"; `replacing-1` for both disks; the space shares; `lastscrub`'s time zone; by-id paths only). A pool whose disks ZFS names otherwise has no disk changes here. A pool being deleted is no longer read once its task ends, so its report is never asked for after it is gone.

## 2026-11-22 — Phase 5, shares: the methods cleared for the contract

The owner cleared all nine backend methods the shares domain needs: `ShareMgmt.set`, `ShareMgmt.setPrivileges`, `ShareMgmt.delete`, `UserMgmt.getUserList`, `UserMgmt.getGroupList`, `SMB.getSettings`, `SMB.setSettings`, `SMB.getShareList` and `SMB.setShare`. None is on the private review list. The design's points still need the owner's agreement before anything destructive is built.

## 2026-11-22 — Phase 5, shares: the owner's agreement to the design

The owner agreed [design/phase-5-shares.md](design/phase-5-shares.md) as written.

- **P1, two more methods:** `SMB.deleteShare` and `ShareMgmt.getCandidates` are cleared; neither is on the private review list. `ShareMgmt.getFileACL` is not asked for now (P16).
- **P2, the scope:** create, edit, access per person and group, delete, and sharing over SMB are built. File permissions (ACLs), NFS, the advanced SMB settings and share options, copying access, renaming, moving a working folder and BTRFS snapshots stay in the classic interface.
- **P3 to P16:** agreed as written. That includes new folders at mode 770 with no choice, names fixed once made, guest access its own unticked checkbox warned twice, no SMB share with guests off until someone has access, Stop sharing removing the share, and two deletes, the one with files red, typed and refused in the cases section 8 lists.

## 2026-11-22 — Phase 5, shares: the contract, and what the test VM showed

The 11 methods of [design/phase-5-shares.md](design/phase-5-shares.md) section 11 are in the contract: `ShareMgmt.getCandidates`, `set`, `setPrivileges` and `delete`; `UserMgmt.getUserList` and `getGroupList`; `SMB.getSettings`, `setSettings`, `getShareList`, `setShare` and `deleteShare`. The examples were captured on the test VM (OMV 8.6.1) by `tools/contract-capture/shares.mjs`, on a scratch EXT4 file system, a BTRFS one and a single-disk ZFS pool, with three documentation people and a group; each access choice was also opened from a client as those people. The VM was left as it was. The request schemas are stricter than OMV's datamodels where the design asks (names, paths, a mode of 770 only, a required access list); the drift check's accepted list says why the SMB requests name the stored fields OMV's datamodels leave out.

- **Pending modules:** making or changing a shared folder, and saving its access, mark sharedfolders and systemd, plus samba and avahi when the folder has an SMB share. The SMB writes mark samba and avahi. Deleting a shared folder, either way, marks sharedfolders, systemd and task.
- **Access** behaves as the design's 0.4 reads, for every combination tried. A guest cannot open a folder made by this interface (770).
- **Lists:** the web administrator account and the group `users` are not listed; a stock NAS lists no group. An empty access list reads as the empty string.
- **Names:** OMV counts a name's 80 characters as bytes; it accepts names that differ only in case, and `homes` and `global`. A shared folder named `homes` becomes Samba's home-folders section once shared. The interface's own rules stay.
- **Writes back:** an SMB share read from the list and sent back without `sharedfoldername` keeps every field; with it, OMV refuses. The SMB settings sent back whole keep every field.
- **Deleting:** refused while an SMB share refers to the folder, even one turned off. With its files, 2 GiB in 20,000 files took 0.6 s. A BTRFS shared folder is a subvolume; its snapshot stays.
- **Reads that fail:** the list of SMB shares fails when a share names a shared folder whose record is gone. Turning SMB on with a NAS name of 16 characters is refused with OMV's words.

Design section 19 lists each fact and what it changed.

## 2026-11-22 — Phase 5, shares: built, on the mock and the test VM

Built on `phase-5-shares` to [design/phase-5-shares.md](design/phase-5-shares.md), as agreed by the owner (P1 to P16). Where the test VM contradicted the design, the build follows the VM, and the design's section 19 lists each change and each decision taken while building.

- **The pages:**
  - Storage > Shared folders: a Sharing column, each folder a link to its page, the line when Windows and Mac sharing is off, the unfinished work of this session's add flow, and "Add a shared folder";
  - a shared folder's page at `/storage/shared-folders/$folder` (its UUID): its state with its file system's, what to do now, the summary with the network addresses, the description edited in place, who can use it (the access grid), its SMB share (share, change, stop, turn on), Used by, pointing a broken folder somewhere else, and the two deletes (keeping the files; with every file, typed);
  - adding a shared folder at `/storage/shared-folders/add`, from the list and from Flow A's new handover card, with access and SMB sharing in one form, one summary and one checkpoint;
  - Windows and Mac sharing at `/services/smb` (the menu's SMB/CIFS item): on and off, and the folders it shares.
- **Elsewhere:** a file system's Used by panel and the unmount and ZFS refusals link each shared folder to its page; the dashboard's SMB row and the SMB service details link the new page.
- **The library** gains `SegmentedChoice` and `AccessGrid`; `JobSummary` can mark an item with the warning shape and draw its title as a heading.
- **The mock remembers** folders, access, shares, settings, deletes, apply and undo, with 23 shares scenarios (the design's 14 and one per failing step of the add flow).
- **Names that carry direction controls** are shown with each control replaced by a visible mark, so a name cannot read backwards; what is sent to the NAS is unchanged.
- **Checks:** `make test` passed (react-api-omv 1,091 tests, react-ui-components 234, omv-web-app 2,356; contract drift: 104 operations agree, 34 accepted divergences; colour audit 164 pairs, 0 failed) and `pnpm test:browser` passed 42. On the test VM the package passed the lifecycle test, and the whole VM suite, with `ATRIUM_UI_VM_SCRATCH_DISK=sdd` and the RAID and ZFS disks `sdb,sdc,sdd,sde`, gave 32 passed and 5 skipped over HTTP and over HTTPS (the skips need a second-factor administrator, the idle timeout, a wipe disk or a ready-made pool). The new `shares.vm.spec.ts` makes a file system through Flow A, adds and shares a folder through its handover, changes and stops the share, turns SMB off again, deletes both ways and wipes the disk. One HTTPS run first timed out in the ZFS journey, pressing "Stop checking…" just as the check ended; the step now carries on when the check has ended. Afterwards the VM had no pool or array, only sda1's mount entry and the original shared folder, empty scratch disks, SMB's settings as before and nothing pending.

## 2026-11-22 — Phase 5, users and groups: the methods cleared for the contract

The owner cleared the UserMgmt methods the users-and-groups domain needs, beyond the five already in the contract: `getUser`, `setUser`, `deleteUser`, `getGroup`, `setGroup`, `deleteGroup`, `getSettings`, `setSettings`, `enumerateUsers` and `enumerateGroups`. None is on the private review list. `importUsers` and `importGroups` (bulk import) stay in the classic interface. The design's points still need the owner's agreement before anything destructive is built.

## 2026-11-22 — Phase 5, users and groups: the owner's agreement to the design

The owner agreed [design/phase-5-users.md](design/phase-5-users.md) P1 to P17 as written.

- **P1, P2:** no new methods (`enumerateUsers` and `enumerateGroups` stay out of the contract); Users and Groups lists and pages, add, edit, delete, passwords and home folders on and off are built; bulk import, quotas, SSH keys, other system groups, account numbers and shell, renaming, moving home folders, SMB home shares and "disallow account modification" stay in the classic interface.
- **P3 to P5:** administrator and SSH sign-in are explicit checkboxes, off by default, warned; nobody removes their own administrator rights; other system groups are never offered, are shown with what they mean, and are kept on every save.
- **P6 to P17:** as written, including the name checked free immediately before an add, a typed delete for a person (never oneself) that removes their access entries by default, a group emptied before its delete, and the built-in admin never listed or changed. Whether a shared folder covering a whole file system may hold home folders is settled by the VM check, keeping the safer choice.

## 2026-11-22 — Phase 5, users and groups: the contract, and what the test VM showed

The eight UserMgmt methods of [design/phase-5-users.md](design/phase-5-users.md) P1 are in the contract: `getUser`, `setUser`, `deleteUser`, `getGroup`, `setGroup`, `deleteGroup`, `getSettings` and `setSettings` (`enumerateUsers` and `enumerateGroups` stay out). The examples were captured on the test VM (OMV 8.6.1) by `tools/contract-capture/users.mjs`, with three documentation people and two groups, signing in as them here, over SSH and SFTP and to SMB, home folders on a scratch EXT4 file system, and 300 people made and removed. The VM was left as it was. The request schemas are stricter than OMV's datamodels (no `uid` or `gid`, a groups list never empty, a shell as an absolute path, SSH keys only as OMV returns them, home folders turned on only with a shared folder); setUser's reply field `password` is removed by the transport, as setUserByContext's is. Contract drift: 112 operations agree.

- **Pending modules:** a new person marks Email only; every change to a person, and deleting one, marks Email and SSH, keys or not. A new group marks nothing; any change to a group marks Windows and Mac sharing; deleting a group marks nothing. The home folders setting marks Windows and Mac sharing.
- **At once:** accounts, groups, passwords (here and over SMB), administrator rights from the next sign-in, SSH sign-in; a key needs Apply. Deleting a person refuses them at once everywhere and keeps their files and the folders' access entries.
- **Names and descriptions:** OMV's own rules are wider than the interface's (capitals, a leading digit, a trailing `$`, 100 characters, `add`); the interface keeps its own. A person's description cannot hold a colon; OMV takes 200 characters.
- **Home folders:** about 1.6 s for 306 people; off keeps every file. P12 is settled by the VM, keeping the safer choice: a shared folder that is a whole file system is not offered for home folders.

Design section 23 lists each fact and what it changed.

## 2026-11-22 — Phase 5, users and groups: built, on the mock and the test VM

Built on `phase-5-users` to [design/phase-5-users.md](design/phase-5-users.md), as agreed by the owner (P1 to P17), with the changes the test VM made and the owner's decisions during the build in its section 23.

- **The pages:** Users > Users (who can control the NAS first, the people with their powers, unfinished work), a person's page at `/usermgmt/users/$name` (details, what they can do, groups, shared folders, a new password, delete), "Add a person" (Flow B); Users > Groups, a group's page at `/usermgmt/groups/$group` (description, members, shared folders, delete), "Add a group"; Users > Settings as "Home folders" (on in a shared folder, off).
- **Elsewhere:** the shared folders' access grid links each person and group to their page, its empty state offers "Add a person", a folder holding home folders says so in Used by and in its delete refusal, and the SSH page names the people who may sign in over SSH.
- **The library** gains `MemberPicker` and `NewPasswordFields`; `AccessGrid` rows can link and show a refusal after a save; the confirmation dialogs take titled lists and a checkbox; `CheckboxField` takes a warning and can stay focusable while unavailable.
- **The mock remembers** people, groups, access, home folders, SSH and pending changes, with a users scenario for each state of the design's section 17 and one per failing step and read.
- **The ZFS replace's last step** now reads the pool up to five times, two seconds apart, before saying the new disk is not there: on the test VM the pool's status lagged the replace.
- **Checks:** `make test` passed (react-api-omv 1,107 tests, react-ui-components 273, omv-web-app 2,962; contract drift: 112 operations agree, 34 accepted divergences; colour audit 164 pairs, 0 failed) and `pnpm test:browser` passed 48. On the test VM the package passed the lifecycle test, and the whole VM suite, with `ATRIUM_UI_VM_SCRATCH_DISK=sdd` and the RAID and ZFS disks `sdb,sdc,sdd,sde`, gave 35 passed and 5 skipped over HTTP and over HTTPS (the skips need a second-factor administrator, the idle timeout, a wipe disk or a ready-made pool). The new `users.vm.spec.ts` adds a group and a person through their flows, changes the person's details, password, SSH and groups, applies, and deletes both; home folders are only read there, because turning them on or off sets every person's home folder path. Two earlier HTTPS runs failed in the shares journey, which ran several times slower than usual after the RAID tests until the session's idle timeout ended it; it passed alone and in the final run. Afterwards the VM matched its state before the slice: no pool or array, only sda1's mount entry and the original shared folder, no extra account or group, empty scratch disks, the home folders, SSH and SMB settings as before, and nothing pending.

## 2026-11-22 — Phase 5, users and groups: the owner's decisions during the build

`add` is reserved for new people and groups; administrator rights are said to apply from the next sign-in; deleting a person says a new person of the same name gets the home folder but may not open its files; the build's four departures are accepted (design section 23).

## 2026-11-23 — Phase 5, services: the methods cleared for the contract

The owner cleared the methods the services domain needs: NFS `getSettings`, `setSettings`, `getShareList`, `getShare`, `setShare` and `deleteShare`; Rsyncd `getSettings`, `setSettings`, `getModuleList`, `getModule`, `setModule` and `deleteModule`; Rsync `getList`, `get`, `set`, `delete` and `execute`; SMB `getShare` and `emptyRecycleBin`. None is on the private review list. SSH and the basic SMB methods are already in the contract. The design's points still need the owner's agreement before anything destructive is built.

## 2026-11-23 — Phase 5, services: the owner's agreement to the design

The owner agreed [design/phase-5-services.md](design/phase-5-services.md) P1 to P19 as written.

- **P1:** `CertificateMgmt.getSshList` is cleared (a read; OMV removes the private key). Making and copying keys stays in the classic interface.
- **P2, P3:** NFS, the rsync server and its folders, copy jobs (list, add with a trial run, edit, Run now, delete), and SMB's workgroup and recycle bins are built; the extra-options boxes, NFSv4 tuning, advanced rsync flags and the other SMB settings stay in the classic interface. They are called copy jobs, not backups.
- **P4 to P19:** as written, including rsync passwords removed from every reply, deletion at the destination off by default with trials before a deleting job is scheduled, NFS read-only by default with "any computer" never preselected, rsync server folders needing a sign-in by default, and every user of a folder named under Used by.

## 2026-11-23 — Phase 5, services: the contract, and what the test VM showed

The 19 methods of [design/phase-5-services.md](design/phase-5-services.md) section 14 are in the contract: NFS `getSettings`, `setSettings`, `getShareList`, `getShare`, `setShare` and `deleteShare`; Rsyncd `getSettings`, `setSettings`, `getModuleList`, `getModule`, `setModule` and `deleteModule`; Rsync `getList`, `get`, `set`, `delete` and `execute`; SMB `getShare` and `emptyRecycleBin`; and `CertificateMgmt.getSshList`. The examples were captured on the test VM (OMV 8.6.1) by `tools/contract-capture/services.mjs`, on a scratch EXT4 file system with documentation folders and people, the VM acting as its own NFS, rsync and SSH client and an SMB client from a container. The VM was left as it was. The request schemas are stricter than OMV's datamodels: who may connect only as one computer, one network or any computer; a copy job in one of three shapes by direction, its remote address in the two forms the interface writes, its schedule items anchored; an rsync server folder with at most one sign-in. A new extension, `x-omv-presence`, has the transport replace a stored password in a reply by whether one is set, and `x-omv-omit` now reaches into lists inside rows. Contract drift: 132 operations agree.

- **Pending modules:** NFS marks `nfs` and `avahi`, and a folder's first entry and the removal of its last also `fstab`, `collectd`, `monit` and `quota`; the rsync server `rsyncd` (and `avahi` for on and off); copy jobs `rsync`; the workgroup and a share's recycle bin `samba` and `avahi`.
- **NFS:** NFSv3 mounts `/export/{folder}`, NFSv4 `/{folder}`; who may connect, read only and the squashed administrator behave as the design reads; a folder whose name has a space cannot be exported properly, so the interface's refusal stands.
- **Copy jobs:** contents into contents; a trial lists every file and folder it would delete and changes nothing; a job not on a schedule still runs when started; a second start ends at once without a message; stopping removes the job's lock.
- **The rsync server:** files copied in belong to `nobody:users` and stay readable by the people in `users`; the shared folder's access list does not apply to it.
- **The recycle bin:** emptying an empty bin prints only the script's first line; with the bin or SMB off it cannot run.

Design section 22 lists each fact and what it changed.

## 2026-11-23 — Phase 5, services: the owner's decision during the build

The stricter request schemas stay (design section 22): a value set in the classic interface for who may connect, NFS options, an rsync server folder or a copy job's remote address is never sent back or rewritten silently. Changing such an NFS entry means choosing one of the plain choices; an rsync server folder with such values opens read-only; a copy job's classic remote address is written again before the job is saved.

## 2026-11-23 — Phase 5, services: built, on the mock and the test VM

Built on `phase-5-services` to [design/phase-5-services.md](design/phase-5-services.md), as agreed by the owner (P1 to P19), with the changes the test VM made and the owner's decision during the build in its section 22.

- **The pages:** Services > NFS as "Linux and Unix sharing" at `/services/nfs` (on and off, the folders shared, sharing a folder); a shared folder's Linux and Unix section (let in one computer, a network or any computer, read only by default, change, stop); Services > Rsync at `/services/rsync` with two tabs, Copy jobs (the list, a job's page, adding a job with its trial run and the typed turn-on when it deletes, changing, Run now with its output and Stop, deleting) and Rsync server (on and off, offering a folder with a name and password by default, stopping); on the SMB page the workgroup; on a share the recycle bin, and emptying it behind the folder's typed name.
- **Elsewhere:** Used by and the delete refusals of a shared folder name its NFS entries, rsync server folders and copy jobs with links; the Shared folders list says which folders are shared over NFS; "Keep a copy of this folder…" opens the add flow; the dashboard and the NFS service details link the new pages; the disks slice's self-test schedule uses the library's schedule field.
- **The library** gains `ClientField`, `ScheduleField` and `DirectionSummary`; `TaskLog` keeps the newest lines on screen with every line in the download and can stop a task; `UsedByPanel` names entries in plain text.
- **The mock remembers** folders, NFS entries, rsync server folders, jobs, keys, SMB shares, pending changes and tasks, with the design's 15 services scenarios and one per failing step of the add flow.
- **Checks:** `make test` passed (react-api-omv 1,208 tests, react-ui-components 312, omv-web-app 3,663, tools 137; contract drift: 132 operations agree, 34 accepted divergences; colour audit 164 pairs, 0 failed) and `pnpm test:browser` passed 57. The package built and passed the lifecycle test on the test VM (109 checks). The whole VM suite, with `ATRIUM_UI_VM_SCRATCH_DISK=sdd` and the RAID and ZFS disks `sdb,sdc,sdd,sde`, gave 39 passed and 5 skipped over HTTP and 38 passed and 5 skipped over HTTPS (the skips need a second-factor administrator, the idle timeout, a wipe disk or a ready-made pool); the one failure of each run was in a test, not a page, fixed and passed again alone: the new services journey's last check over HTTP, and over HTTPS the ZFS journey pressing "Stop checking" just as the check ended, which the page refused correctly. The new `services.vm.spec.ts` lets a network in over NFS and stops it, offers a folder to the rsync server with a sign-in and stops it, adds a local copy job that deletes through its trial and typed turn-on, runs it and deletes it, all on a scratch file system made through Flow A and removed with the disk wiped. Afterwards the VM matched its state before the slice: no pool or array, only sda1's mount entry and the original shared folder, no extra account, NFS entry, rsync server folder, job or SSH key, empty scratch disks, NFS, the rsync server, SMB and SSH as before, and nothing pending.

## 2026-11-23 — Phase 5, network: the methods cleared for the contract

The owner cleared the methods the network domain needs: Network `setGeneralSettings`, `enumerateDevices`, `enumerateConfiguredDevices`, `identify`, `getInformation`, `getInterfaceList`, `getInterface`, `deleteInterface`, `getEthernetCandidates`, `getEthernetIface`, `setEthernetIface`, `enumerateBondSlaves`, `getBondIface`, `setBondIface`, `getVlanCandidates`, `getVlanIface`, `setVlanIface`, `getWirelessCandidates`, `getWirelessIface`, `setWirelessIface`, `enumerateBridgeSlaves`, `getBridgeIface`, `setBridgeIface`, `getProxy` and `setProxy`; Iptables `getRules`, `setRules`, `getRule`, `setRule` and `deleteRule`. None is on the private review list. `getGeneralSettings` and `enumerateDevicesList` are already in the contract. Stored network secrets are removed from replies, as `enumerateDevicesList`'s already are. A change that can cut the NAS off its network needs a keep-or-roll-back safeguard, and the design's points need the owner's agreement before it is built.

## 2026-11-23 — Phase 5, network: the owner's agreement to the design

The owner agreed `docs/design/phase-5-network.md` P1–P19 as recommended. P1, the safeguard, is A, B and E: the page works out which interface it is using, refuses changes that would certainly cut it off, sends risky changes through their own flow with the current settings to copy, the recovery steps and a typed confirmation, watches until the NAS answers, offers "Put back how it was" only while the NAS can still be reached, and a trial apply is suggested upstream. Nothing claims an automatic roll-back. P2: the owner cleared `Iptables.getRules6` and `setRules6`, which are not on the private review list, so IPv6 firewall rules are handled and checked like IPv4.

## 2026-11-23 — Phase 5, network: the contract, and what the test VM showed

The 25 methods of [design/phase-5-network.md](design/phase-5-network.md) section 15 are in the contract: Network `setGeneralSettings`, `identify`, `getInformation`, `getInterfaceList`, `getInterface`, `deleteInterface`, `getEthernetCandidates`, `setEthernetIface`, `enumerateBondSlaves`, `setBondIface`, `getVlanCandidates`, `setVlanIface`, `getWirelessCandidates`, `setWirelessIface`, `enumerateBridgeSlaves`, `setBridgeIface`, `getProxy` and `setProxy`; Iptables `getRules`, `getRule`, `setRule`, `setRules`, `deleteRule`, `getRules6` and `setRules6`. `enumerateDevices`, `enumerateConfiguredDevices` and the five type-named getters are cleared but not used, and recorded in `EXCLUDED.md`. The examples were captured on the test VM (OMV 8.6.1) by `tools/contract-capture/network.mjs`, on two spare network ports only, never the one the browser and SSH use; the Wi-Fi shapes were stored for a device the VM does not have and never applied. The Wi-Fi password and the three proxy passwords are removed from every reply that carries them (`x-omv-presence` on the reads, `x-omv-omit` on the writes and the removal). The request schemas are stricter than OMV's datamodels: a lower-case name and a domain that is not one of the four reserved names; a kernel interface name; addresses, masks, name servers and search domains in the forms the interface writes; packet sizes 0 or 576 to 9216; a unicast hardware address; VLAN IDs 1 to 4094; a bond that always names its transmit hash policy; Wi-Fi passwords of 8 to 63 characters or 64 hexadecimal digits; firewall rules of one family, one kind of traffic, one port or range and one address, network or range, each optionally excepted. Contract drift: 157 operations agree, 52 accepted divergences (18 new).

- **Pending modules:** exactly the design's 0.7, `task` after a removal and `collectd` for a new interface included.
- **Separators:** name servers and search domains come back with spaces from the writes and the list, with commas from `getInterface`; the interface writes commas.
- **The name:** OMV stores capitals as sent and the system uses them in lower case; the four reserved domains are refused with HTTP 500 and a bad host name with HTTP 400.
- **Another port** set up, changed, or given a VLAN and the VLAN removed did not interrupt this page at all; a port set up outside OMV keeps its address through OMV's apply.
- **Bonds:** without a transmit hash policy OMV refuses the bond; a bond takes its first port's hardware address; a link check every 100 ms notices a failed port within seconds, none at all never does.
- **A VLAN's parent removed** with the VLAN still there makes the next network apply fail.
- **The firewall:** traffic no rule fits is let through; the two rules "Block everything else" adds work as written and keep updates, name lookups and the clock working; a rule iptables refuses makes the apply fail with the earlier rules in place, and the service is then left failed, so `systemctl stop` removes nothing and OMV's own script must be stopped instead.
- **Undo after a removal** leaves the queued switch-off job, which a later apply runs.

Design section 23 lists each fact and what it changed.

## 2026-11-23 — Phase 5, network: built, on the mock and the test VM

Built on `phase-5-network` to [design/phase-5-network.md](design/phase-5-network.md), as agreed by the owner (P1 to P19, P1 as A, B and E, P2 cleared), with the changes the test VM made in its section 23.

- **The pages:** Network > General at `/network/general` (the name and domain, what a new name changes for other computers); Network > Interfaces at `/network/interfaces` (which interface this page uses, the interfaces with their members, attention lines, setting up a port, Wi-Fi, a bond, a VLAN or a bridge); an interface's page at `/network/interfaces/{name}` (what it does now, its settings, changing them in place, blinking its light, removing its settings); Network > Firewall at `/network/firewall` (IPv4 and IPv6 rules in plain words, adding, changing, moving, deleting, Block everything else, the check of what the rules do to this page and to SSH); Network > Proxy at `/network/proxy` (stored passwords typed again or removed).
- **The safeguard:** every change is classed by what it does to this page; changes that move or may cut it go through their own flow with the current settings to copy, the recovery steps, a typed confirmation, the wait for the NAS and the recovery card; "Put back how it was" while the NAS still answers; nothing claims an automatic roll-back. The band runs the same check before applying, waits for the NAS, and after an Undo that brings back a removed interface applies the queued jobs with the network.
- **Elsewhere:** the dashboard's network card and the set-up checklist link the new pages; the SSH page says when the firewall blocks SSH for every computer.
- **The library** gains `ConnectionLine`, `ImpactLine`, `AddressFields`, `NowAfterTable`, `ReconnectWatch`, `RecoveryCard`, `FirewallRuleList` and `PortField`; `ClientField` gains a range of addresses and family modes, `SecretField` the keep-or-remove choice.
- **The mock remembers** interfaces, the name, both firewall lists, the proxy, pending changes, applies, undo and the queued job, with the design's network scenarios (30 stories), including the connection lost and found again; the page's apparent address is a development-only setting, absent from the production bundle by build check.
- **Checks:** `make test` passed (react-api-omv 1,859 tests, react-ui-components 360, omv-web-app 5,071, tools 145; contract drift: 157 operations agree, 52 accepted divergences; colour audit 164 pairs, 0 failed; the build check also proves the recovery card's words load first) and `pnpm test:browser` passed 76. The package built and passed the lifecycle test on the test VM (109 checks). The whole VM suite, with `ATRIUM_UI_VM_SCRATCH_DISK=sdd` and the RAID and ZFS disks `sdb,sdc,sdd,sde`, gave 47 passed and 6 skipped over HTTP and the same over HTTPS (the skips are the earlier five and the by-hand move of this page's own port). The new `network.vm.spec.ts` sets up a spare port, changes its packet size, adds and removes a VLAN, blinks it and removes it; makes and removes a bond; undoes a removal with the queued-job apply; applies an allow-list with Block everything else and removes it; sets and clears a proxy with a password; and changes the name and back. A first run found a fault in the band's check (a page's older reading of the pending changes cleared what this session had saved, so a plain apply asked for the typed confirmation), fixed and run again. The checks that move this page's own address ran last and ended by reverting the VM to its snapshot; the package was installed again afterwards. The VM ended as before the slice: nothing pending, only the first port set up, no firewall rule, the proxy off, the same name.

## 2026-11-23 — The interface's look is re-founded (owner)

The owner rejected the look built so far: it reads like a document, gives no reason to use it, has no considered layout, no visual appeal and no animation. The cause is the style guide's founding brief (section 1: calm, appliance-like, about 90% neutral, no gradients, flat surfaces, motion that never entertains), which every slice followed. The owner decided:

- **Re-found the look, do not polish it.** The contract, transport, hooks, safety flows, tests and the `UI-*` rules stay; the brief, the visual language, the component skins and the composition of every page are replaced.
- **Modern, not tacky, and imitating nothing.** Not a copy of any existing NAS interface, and not the effect showcases of CSS social posts: modern design practice, with clever, subtle animation that makes the interface pleasant to use and improves its usability.
- **Dark first**, with light as the second theme.
- **Prototype before building.** Three visual directions of the same screens, live on the mock, for the owner to choose from before the design system is rewritten and the built pages are re-composed.
- **Scope:** every classic-only menu item that comes with OMV is migrated in later domains, not just the planned ones: Workbench and Monitoring join the system domain; System information, Performance statistics and Report form a diagnostics domain; Scheduled tasks follows. Scheduled tasks (commands run as root) and Report (the download endpoint's fixed list in UI-4) need owner decisions first; Performance statistics depends on A7. Only menu items added by other plugins stay classic.
- New domains wait until the new look exists; the network slice in progress is finished and merged first.

## 2026-11-24 — The new look: the owner's four choices

After trying the lab's three directions, the owner chose:

1. **Direction:** the mix. Sky is the base (a plain-words health headline, problem cards with a next step, capacity rings, the drive-bay picture, the sidebar with collapsible groups). Atlas's connection map is the diagram language everywhere. Instrument's dense tables and monospaced readouts are the compact mode. Atlas's top tabs are not used; the sidebar scales to every page and to plugin items.
2. **The sky-blue top bar goes.** The sky blue stays as the brand accent: the logo, the primary and selected colour in dark, the focus ring and the health ring.
3. **Live samples are kept for the session, in memory only.** They are kept in this tab, never in browser storage, and are cleared by signing out or closing the tab. At most the last 10 minutes are kept. One combined read (CPU, memory, load, network counters) runs every 2 s while a chart is on screen, every 10 s on other pages, and not at all while the tab is hidden. These reads must not keep the session alive, so the idle sign-out still works. Charts state the real span they show.
4. **Pending changes stay in a band under the top bar**, not a floating bar at the foot of the window. The band is slim and keeps OMV's pending yellow. On save, a mark flies into the top bar's "pending" pill, and the band can shrink to that pill while scrolling.

Rendered charts are being assessed separately (Recharts against UI-1 with Trusted Types, and UI-11).

## 2026-11-24 — Charts are drawn with Recharts (owner)

Recharts 3.11.0 passed every check: no style elements, no HTML sinks, text measured with `textContent` through the CSSOM, no `eval`, no foreign requests at run time, and 28 MIT, ISC or BSD-3-Clause packages with no install scripts. Under the plugin's exact headers with Trusted Types enforced, the lab's test build showed zero violations. The components used cost about 125 KB gzip, mostly its shared state layer and seven d3 modules. The owner chose to keep it. It loads only in the route chunks that draw charts, never in the entry chunk. The PR that first ships a chart adds its four inert URL strings to `ALLOWED_URLS` in `tools/build-check/check.mjs`, and the chart components move into `react-ui-components` with stories, taking their series colours from `css-ui-style`.

## 2026-11-24 — Test runs are capped (owner)

Test runs pinned the owner's computer: `pnpm test` ran up to four packages at once, and each Vitest run started a worker for nearly every core. The owner asked for a practical limit on the computer and on CI. Each Vitest run now uses at most four workers on a developer's computer and two on CI (`maxWorkers` in the three test configs; `VITEST_MAX_WORKERS` overrides it for one run), and `pnpm test` runs the packages one after another. `.agents/rules/verification.md` says so.

## 2026-11-24 — Colours follow one scheme (owner)

The owner rejected the pending pair kept from stock OMV, lemon `#f8d400` with coffee-brown ink `#4d2e25` ("lacks taste and doesn't really match"), and asked that every colour combination follow colour theory and harmonise with Sky, not only pending. Measured in OKLCH, most of the palette already belonged to one scheme on Sky's blue (hue 240): warning's orange sits on its complement and critical's red on a split complement. What did not belong was the coffee ink (a low-chroma hue 37, neither side), the lemon (the brightest and most saturated fill, out of step with its siblings), the olive pending label, the dark destructive button's red-black ink, the chart series' uneven weights, and the terminal's green tint, which borrowed OK's hue.

Three pending treatments were compared in Storybook in both themes: gold and navy in a solid band, a slate night band with gold accents, and the lemon kept with navy ink. The owner chose **gold `#ffcd47` with Sky's navy `#021d30`** and **all of the palette-wide changes**: navy as the one ink on every light fill, the status labels at one weight, the series re-spaced into the gaps between the scheme's hues at one chroma, and the terminal's words in slate. The pending pill takes its edge in `pending-stroke` so it clears 3:1 on the light page, and the band's buttons, unavailable while applying, become dashed outlines rather than fading into an unaudited khaki.

The scheme is now the rule for any colour added later ([visual foundation 3.6](design/visual-foundation.md)). The colour audit simulates tritanopia as well as deuteranopia and protanopia, and checks 436 pairs with no failure.

## 2026-11-25 — The reskin was not enough: accent, patterns and the NAS map (owner)

The owner reviewed the dashboard re-composed in the new system and rejected the direction of the whole interface: it reads as one colour, with nothing that draws the eye to what needs attention or to the main thing to click. The forms and tables are the old interactions under new CSS ("a pig with lipstick"): no thought about how someone fills a form, or reads and digests a table. The interface needs many more custom icons and diagrams that show the action, its intention and its purpose. New users must feel welcomed and find it obvious how to use, without anything getting in a pro's way. Animations should be clever and fun, but subtle and never annoying. The dashboard had empty spaces in awkward places and must not look as if an AI laid it out. Input fields must not be far longer than the short text they hold.

The owner chose:

1. **An accent: Cobalt** (hue 258, `#0065da`), from three candidates (Iris, Cobalt, Glacier) compared in Storybook. It means one thing, _do this_: the one primary button in a view, the next step of the worst problem, the current step of a flow, first-steps progress, and the create button of an empty page. At most one filled accent per region. Sky blue keeps links, selection, checked controls and the focus ring. Status, pending, destructive buttons and charts never take the accent.
2. **The dashboard becomes a map of the NAS**: the answer in words with area chips; a short list of what needs you; the map in lanes (disks, storage, shared folders, ways in, network) with status in place and each lane ending in its action; a live strip; first steps beside the NAS's facts. Every region spans the full width or a fixed split, so none can leave a hole.
3. **Two preferences**: "Show tips" (newcomer tips, which also fade by themselves) and "Animations: Full / Reduced" (on top of the system's reduced-motion setting).
4. **Create flows say what they do.** "Add a shared folder" and "Add a person" already create and apply in one go; the button names the outcome ("Create Photos") and the summary says it takes effect at once.
5. **Fields are sized to their content.** A short value gets a short field; only free text, paths and lists take the full width.
6. **The dashboard surfaces content from plugins too, natively.** OMV's classic dashboard builds plugin widgets from YAML that OMV compiles into one static file (`omv-mkworkbench dashboard`); each widget names any RPC method and renders template text with HTML. Rendering them that way would break UI-2, UI-4 and UI-10, so the owner chose: plugins this interface knows (ZFS and RAID now, others such as NUT when they join the contract) get native tiles and appear in their lane of the NAS map; any other installed plugin gets a tile with its name and "Open in the classic interface". The security rules are unchanged.

New form and table patterns, an icon set and a motion catalogue are prototyped in the dev-only lab, and the owner sees screenshots before they move into the library and the pages.

## 2026-11-25 — The NAS map reads by rows, and the welcome can be replayed (owner)

The owner saw the first NAS map prototype: five columns (disks, storage, shared folders, ways in, network) joined by curved lines. They found the direction interesting but the connecting lines very hard to follow. The lines fanned out of shared trunks, crossed and ran close together, and the short right-hand columns left the map half empty. The map is redrawn so that position does the connecting: one row per storage, with its disks on the left and its shared folders on the right, each folder showing the ways it is reached by. Lines join only neighbours on the same row, so none can cross. A problem colours its own row. The ways in and the network become one small band under the rows. Pointing at a folder, a disk or a way in highlights what belongs to it, instead of asking the eye to follow a line.

The owner also decided:

1. **The welcome is remembered per browser** (a preference in browser storage, allowed by UI-13), so the NAS assembles once and later visits simply fade in. It can be seen again: "Show me around" replays it with the newcomer captions.
2. **Compact density hides the explanations under each first step**, leaving the title and its button.

## 2026-11-25 — Twenty habits of generated design are out (owner)

The owner found the map by rows much improved but still marked as machine-made, and named twenty habits of generated design: arrows on every button, little dots between words, overused eyebrow labels, cream backgrounds, one italic word in the headline, sparkle icons, everything in a card, the word "quiet", numbered sections, pulsing green dots, blurry glows behind the headline, a display serif, coloured left borders, three icon cards in a row, pills around the headline, the word "real", made-up figures, two-word sentences, sections fading in on scroll, and dithering. Several were in the new designs and in the design system: separator dots, uppercase labels, tone bars on the left of rows and cards, the area pills under the dashboard's answer, the ambient glow behind the page header, the pulsing live dot, and numbered first steps.

None of the twenty is used anywhere. The style guide lists each one with what replaces it. Regions sit on the page ground instead of in cards. A status is its icon and a coloured word. Labels are in sentence case. Values are written with commas or given their own labels. Copy is either a label or a whole sentence. Every figure comes from a backend read. The NAS assembling on the first visit stays, because it answers the person's first visit and "Show me around", not a scroll.

The owner then left three questions to the recommendation:

1. **Breadcrumbs** show only the parent page, as one link above the title ("Shared folders"). That needs no separator, so there is no chevron and no slash.
2. **Table filters** are text tabs with their counts, the chosen one underlined, instead of pill-shaped buttons.
3. **The jump highlight** (the ring round the thing a link or search jumped to) appears once, holds still briefly and fades, instead of flashing twice.

## 2026-11-26 — Motion and guidance are right; the charts are not (owner)

The owner saw the motion reel and the guidance prototype in the lab. Both look right and can move into the library and the pages.

The charts look boring and generic. The owner saw two kinds:

- the thin, flat blue usage bars in the NAS map, in the empty shared-folders example and in the tables;
- the live readouts, which were figures with nothing drawn.

A charts prototype in the lab (`?screen=charts`) puts several candidates side by side for each kind, and the owner chooses before the dashboard is re-composed. The rules do not change:

- every figure comes from a contract read;
- a live history shows only the readings the page itself took;
- sequential colour is one hue by lightness;
- series are labelled directly;
- nothing pulses.

## 2026-11-26 — Sort arrows stay in table headers (owner)

Rule 1 of the generated look ("arrows on every button") is about call-to-action buttons. A sortable table header keeps its arrow: one arrow on the sorted column shows its direction, and a faint up-and-down pair marks the other sortable columns. This is the usual way to show sort order. The arrow turns when the direction changes, as in the motion reel.

## 2026-11-26 — The waffle and the paired live charts (owner)

The owner chose from the chart prototype (`/ui/lab?screen=charts`):

1. **Space used is a waffle.** Each square is a fixed share of the drive, and the warning mark is a gap with a rule between columns. Empty squares are solid in a new slate:
   - light: about `#b9c6d2`, 3.00:1 from the used blue;
   - dark: about `#3b495b`, 3.68:1 from the used blue.

   Both existing candidates failed in light. The divider colour faded into the page, and the track's outline colour was 1.16:1 from the used squares. The slate goes through the colour audit before it becomes a token.

2. **Live readouts are two charts with four series.** Processor and memory share one percent scale. The network is mirrored, in above the line and out below, and each half has its own scale with a minimum of 1 MiB/s, so a small out stays visible. The two hues are teal (solid) and violet (dashed), the series on either side of the Sky base, replacing magenta and moss, which the owner found did not harmonise. Each line is named at its end.
3. **Temperatures** have two candidates, both built for ties and a 24-disk bay:
   - stacked along one scale, where disks at the same degree form a column;
   - in bay order, as drive caddies.

   The recommendation is stacked on the dashboard and bay order on the Disks page. That waits for the owner.

## 2026-11-26 — Progress is filled, never outlined (owner)

The owner approved the slate for the waffle's empty squares and asked that the bars follow the waffle: all filled, with no outline, and the same for every picture of progress. The used part is the usage blue and the rest is a new slate, `usage-empty`, with no edge round the track, the ring or the cells. This covers capacity meters, waffles, progress bars, task and job progress, the first-steps progress, a password-strength line and levels such as temperature. The light slate was made a little lighter than the one shown in the lab, `#c2cfdb`, so the used blue stands 3.29:1 from it instead of exactly 3:1; dark stays `#3b495b` at 3.68:1. Past a threshold the used part takes the status stroke colour, always with its word, because the warning fill does not stand out from the slate in light and the critical fill does not in dark.

## 2026-11-26 — The charts are settled (owner)

The owner settled the chart prototype:

- Space used is the waffle on the slate.
- The live readouts are two charts with four series: processor and memory together, and the network mirrored with in above and out below.
- Disk temperatures are "by kind":
  - Each RAID array and ZFS pool is a group of its own; the disks in neither are grouped as hard disks, SSDs and NVMe SSDs on the mainboard.
  - Each disk is drawn as a picture of its kind, with a filled level on one shared scale.
  - The alert limit is the same dashed line on every kind.
  - The dashboard shows every disk up to eight. Past that it shows the groups with a disk over the limit and sums up the rest in a sentence with a way to open them; a disk over the limit is never hidden.

These move into the component library, and the dashboard is rebuilt from them.

## 2026-11-27 — What the dashboard may read for the map and the temperatures (owner)

The rebuilt dashboard draws the NAS map and the disk temperatures by kind, grouped by RAID array and ZFS pool. Three of the reads that needs met the rule that a background read must not wake a disk. The owner decided:

1. **A disk's kind** comes from `Smart.getInformation`, which can wake a sleeping disk. The dashboard reads it once per visit, and only for the disks that `DiskMgmt.getList` reports awake. A sleeping disk has no temperature to show, so it is drawn as asleep with no kind. NVMe disks are known by their name. A disk can fall asleep between the two reads; that small risk is accepted.
2. **RAID arrays stay off the dashboard.** The 2026-11-22 decision stands: `MdMgmt.enumerateDevices` reads a member disk's superblock and is never read from the dashboard. An array's file system is still a storage row, from `FileSystemMgmt.getList`, but its member disks are not attached to it. A disk that `DiskMgmt.getList` marks as a RAID member is never called unused. In the temperatures, the member disks are grouped by kind. The Disks page reads the arrays and groups them by array.
3. **ZFS pools' disks** may be read on the dashboard: `Zfs.getPoolDevices`, once per pool per visit, never polled, and only when the ZFS plugin is installed, on the same terms as `getPoolStatus` (zfs design 10.1). On the test VM neither call touched a member disk; real hardware is still open (zfs design 15.3).

## 2026-11-27 — The accessibility check uses axe in Playwright (owner)

The accessibility pass on the dashboard's library pieces runs axe with the WCAG 2.2 AA rules over their Storybook stories. The owner agreed to add `@axe-core/playwright` as a development dependency of the app, beside `@playwright/test`. It has no install script. It is pinned to 4.14.0, which had been public for more than a week, as the catalog does for Recharts.

## 2026-11-27 — Follow-ups to the accessibility pass (owner)

The owner took the recommendations after the accessibility pass on the dashboard's library pieces:

1. **axe stays as a test**, opt-in like the lab's browser test and outside `pnpm test`, over the dashboard's stories in Storybook. It is added in a pull request of its own.
2. **The band reads each heading just before its own list.** The network's heading moves after the ways in in the markup; nothing moves on screen.
3. **A way in's name is "Windows and Mac, SMB: running, over enp2s0".** A control's name starts with the words it shows (WCAG 2.5.3), and brackets that are not on screen fail that check. "Computers connected" leaves the spec: no read the dashboard makes gives that count (style guide 10, rule 17).
4. **Every picture of progress in the lab takes `usage-empty`** for the rest, as style guide 5.6 says. `usage-track` stays the health ring's ground.
5. **`usage-track-edge` is removed** from the tokens and the colour audit, now that nothing reads it.
6. **The design documents keep their record of the first lab screens**, with a note that the files were removed.
7. **The disk temperatures' groups are labelled groups, not landmarks**, so a dashboard with many arrays and kinds does not crowd a screen reader's landmark list.

## 2026-11-27 — The first visit must welcome, and read as professionally made (owner)

The owner saw the rebuilt dashboard and approved its parts: the partly filled live charts, the network scale following a burst, the temperatures on the map and the new NAS's map rows stay as they are.

The welcome did not pass. The one-line welcome of rethink P.2 ("Welcome to the new interface…" with "Got it") is boring and hardly excites a person using the interface for the first time. The owner: this interface is a big change from an amateurish one and is professionally built, so it must read and look that way.

The top of the dashboard on a first visit is therefore designed again, with candidates side by side in the lab before the page changes, as the charts were. The candidates cover both kinds of first visit (P.2: a new NAS, and the new interface on an existing NAS) and the everyday answer under them, including "No problems found so far" before disk health is checked. The rules still hold: style guide 10, no modal tour or anything that stands between a pro and a control (P.1 R1), every figure from a read, and "Show tips" turns the welcome off.

## 2026-11-27 — Today's decisions, with the life of the first direction; dark by default (owner)

The owner compared the rebuilt dashboard with the oldest lab screen, the "Instrument" direction of 2026-11-23 (`/ui/lab?dir=instrument&screen=dashboard`). The rebuilt page is boring and Instrument is exciting. The owner keeps the design decisions of the rebuilt page and wants the view to have Instrument's life, worked out with good UI and UX practice, exciting and usable. Style guide 10 still holds.

What Instrument does that the rebuilt page lost:

- a visible structure of grounds: regions on their own surfaces against a darker page;
- large monospaced live figures over filled charts;
- a composed grid that puts the answer, what needs you and live activity above the fold;
- a scan line of every area's status under the headline;
- colour that carries meaning throughout.

These come back within the rules. A surface must group what the person reads as one, never be a card by habit. The scan line is status icons and words, not pills. No uppercase labels, separators or arrows.

**The interface opens dark by default.** A first visit with no stored choice is dark whatever the system setting is, as "dark first" (2026-11-23) said. Light stays one choice away in the account menu.

## 2026-11-27 — Space used is one row of segments; the NVMe stands upright; "Right now" takes the full row (owner)

The owner reviewed the dashboard design in the lab (`/ui/lab?screen=welcome`):

1. **Space used is a single row of segments, not a waffle.** It is not plainly obvious what a waffle stands for, beside a single row of segments. The row size had five rows and the cell two, and a mark inside a column stepped round it, so the warning mark sat in a different place from one waffle to the next. The bar has 20 segments of 5 % at every size, so OMV's default warning mark of 85 % falls between two segments. At each size the bar has one fixed width, so the same value sits at the same place on every row of a list or table. The warning mark is a straight rule at its exact value in a wider gap; a mark inside a segment splits that segment. The rest of the 2026-11-26 decision stands: filled, never outlined (style guide 5.6), the last used segment filled in part, the figures always written, and the status colour only past a crossed mark.
2. **The NVMe stands upright in the disk temperatures**, like the other drives, at their height, on their baseline, with its level bar beside it as theirs are. Lying flat it was the odd one out and was not aligned to the bottom of the row.
3. **"Right now" spans the whole row.** It no longer shares a row with what needs you, the first steps, the shortcuts or This NAS.

## 2026-11-27 — Drives at one height in the temperatures, to scale in the NAS; the temperature gauge in segments (owner)

The owner found the drive sizes inconsistent: in the temperatures the hard disks, the SSD and the NVMe stick were each a different height. Either all are the same height or all are to scale against the hard disk; the owner leaned to one height.

1. **In the disk temperatures every drive is the same height**, and as wide as its own device's proportions, so the levels beside them share one scale and one baseline. A 3.5" hard disk (101.6 by 147 mm) and a 2.5" SSD (69.85 by 100 mm) have the same proportion, so they share one box; an M.2 2280 stick (22 by 80 mm) stands as tall and about a quarter as wide. The same holds at every size of `DrivePicture`.
2. **In the drawing of the NAS the drives are to scale against the hard disk**, because that is a picture of the box (owner: "the disks in the NAS should be drawn to correct scale relative to HDD"). The SSD is 0.68 of the hard disk and sits in its caddy as a 2.5" drive sits in a 3.5" tray; the stick on the mainboard is 0.54 of the hard disk's height long.
3. **The temperature gauge is segmented like space used** (owner asked whether it should be; it should, so that every level against a limit reads the same way). One segment per 5 °C step of the shared scale, filled from the foot, the last in part. The alert limit stays one dashed line through the row of drives, drawn through the gap the limit opens; a limit inside a step splits that segment. Past the limit, and only on a disk at or over it, the level takes the warning stroke, with its words.

## 2026-11-27 — The drawing of the NAS drops true scale: one height for every drive (owner)

Drawn to scale against the hard disk, the NVMe stick on the mainboard did not look in proportion, though it measured true (0.56 of the hard disk's height against 0.54). The owner dropped scale: in the drawing of the NAS too, every drive is as tall as the hard disk and as wide as its own device's proportion, the same rule as the disk temperatures. The SSD fills its caddy like the hard disks; the stick stands upright on the board, as tall as they are and about a quarter as wide. This replaces item 2 of the entry before.

## 2026-11-27 — The NVMe stick gets a mount, drawn as the bays are (owner)

Standing on the board by itself, the stick was not noticed. The owner asked for a mount the way the disks have caddies, so it reads as familiar and in place. The board row now keeps the bays' columns. The stick sits in an M.2 slot exactly a bay wide and tall, on a stretch of mainboard drawn as a caddy is. The M.2 socket at its foot takes the stick's contacts, and the standoff screw at its head holds the notched end, as on a real board. On the first visit the stick goes down into its socket rather than sliding in from the side. The small drawing beside a later answer has the same mount at its size.

## 2026-11-28 — The dashboard is built from the lab design (owner)

The owner approved the design in the lab, and the real dashboard (`/ui/`) is now made from it. The pieces are in the library:

- NasFront: the drawing of the NAS, with the M.2 slot.
- ScanLine: one status per area under the answer.
- Panel: the raised and plate grounds.
- LivePair's large size: mono figures over filled charts.
- NasAnswer's hero size, with its action, after and aside slots.
- FirstSteps across the row.
- The `--text-hero` type step.

What changes on the page beside the look:

1. **The welcome is the NAS greeted by name**, drawn large beside the greeting, on a new NAS and on an existing one alike. It replaces the one-line WelcomeLine. Only "Hide the welcome" ends it: using the page no longer does, which changes rethink P.2 as the lab's notes said. "Show tips" off keeps it away, and "Show me around" brings it back whatever "Show tips" says. While it is on screen the greeting is the page's h1 and the answer is an h2.
2. **"Check disk health" sits in the answer** on an existing NAS, after the sentence that says why the check waits for the person. It takes the filled accent only when nothing else is the next step. On a new NAS it stays in the map's footer. The reasons are now the lab's: "Disks report their health only when asked, and asking wakes any that are asleep, so the check waits for you."
3. **The small drawing beside the answer** shows the disks' outlines dashed until health is read. When the check's result arrives on the page, the dashed line wipes away off the solid one, disk by disk. With no motion at all, the line lands solid at once.
4. **The scan line** reads from the map's own input, so the two never disagree. An area whose read failed or has not arrived says "Not read" or "Reading…", never OK.
5. **What still holds** ("You could also put sde to use, or let computers open a4share.") stands under the answer on a later visit while tips are on. Each phrase is a link to its page.
6. **Every region takes the whole row**, on its own ground. The order is: the welcome, the answer and the scan line, then what needs you or a new NAS's first steps, "Right now", the map, the temperatures, then the Shortcuts and This NAS. This NAS takes the whole row when the first steps are at the top.

## 2026-11-28 — File systems show space used as one row of segments

The file systems table and a file system's own page draw space used as the segment bar, as the dashboard's map does (2026-11-27).

- **In the table**, the bar is the cell size, so every row's bar is one width and the warning marks line up down the column. The figures sit beside it ("92%, 294.9 GiB free"). A cell has no room for the status word, so a row past its mark says "Warning" under the bar, beside the reason.
- **On the file system's page**, the bar is the page size, under the headline "92% used" with "294.9 GiB free of 3.6 TiB", and the mark is written "Warning at 85%".
- **A warning level of 0** (OMV's "never warn") draws no mark.

## 2026-11-28 — The Disks page shows the temperatures by kind, on the dashboard's terms (owner)

The Disks page shows every disk's temperature by kind (`DiskTemperatures` in `mode="all"`). Each RAID array and ZFS pool is a group of its own, and the rest are grouped as hard disks, SSDs and NVMe SSDs.

Drawing a disk as its kind needs `Smart.getInformation`, which can wake a sleeping disk. The owner decided that the Disks page reads it on the dashboard's terms (2026-11-27, item 1):

- once per visit;
- only for the disks `DiskMgmt.getList` reports awake, so a sleeping disk is drawn asleep with no kind;
- never again on Refresh, window focus, reconnecting, a finished task, or coming back.

The alert limit (`Smart.getSettings`) and, with the ZFS plugin, each pool's disks are read once per visit as on the dashboard. The arrays, the pools' status and the configured file systems are the entries the page already reads.

A kind read, once asked, is no longer cancelled when its page unmounts (leaving it, or React's development double mount). The disk is awake by then, so the answer is kept instead of asking the disk a second time.

## 2026-11-28 — Spacing shows the hierarchy, app wide; the connection notice stands out (owner)

After looking at the merged pages the owner said:

- "The notification bar doesn't stand out, it is easy to see it as background noise."
- "The Dashboard is fine."
- "File system looks very crammed together; perhaps line spacing needs to be properly addressed to indicate hierarchy."
- "The disks section looks crammed like the previous, and the table is even worse."
- "Once again, line spacing app wide."

What was wrong: every page stacked its title, intro, status line, toolbar, table, section headings and their text 16px apart, one rhythm for every level. The page title was 24px, under the 28px title step. And 102 table cells in 15 tables set their own 8px vertical padding, so the density's cell padding never applied; the Disks table, with two lines in most cells, was the worst.

The rule, now style guide 4.7: four spacing steps, one per level of the hierarchy, each following the density.

- **Line**, 4px (compact 2px): the lines of one thing.
- **Pair**, 8px (compact 6px): a thing and what belongs to it alone, such as a heading and its lead, or a table and its toolbar.
- **Group**, 16px (compact 12px): the things inside one section.
- **Section**, 56px (compact 36px): the sections of a page, and the header to the first section.

The library carries it: the `--space-*` tokens and their utilities, `Page`, `PageHeader`, `PageSection` and `PairStack`, the page title at `text-title`, and table cells at 14px (compact 8px) whose padding is never overridden. The owner saw it prototyped on File systems, a file system's page and Disks, said "They look great", and it is rolled out to every page. The dashboard keeps its own composition.

**The notification bar** is the unencrypted-connection notice (UI-12); the pending band is already solid gold. It now sits on the raised ground between two rules in the warning stroke, with the lock icon in the warning stroke and its first sentence, "This connection is not encrypted.", in the warning label. It has no wash, since a wash is never a status ground, and no orange fill, which would shout louder than what needs the person on the dashboard.

## 2026-11-28 — A disk's page in the new look, and its kind never wakes the disk (owner)

The owner saw the disk page's screens and said "the disk page design is fine". From top to bottom:

- **The header** holds the title, the model and size, and the health answer in one sentence. Before a check this session it says why the check waits for the person and links to it. After the check, the status sits over a sentence saying what it means and what to do. Under that, a row of links jumps to each section.
- **The disk drawn as its kind** sits beside the header on a plate, with its kind, its temperature as a figure (with its limit when it is over), and whether it is awake.
- **The sections** follow: what it holds (each file system's space as its segment bar), its model and serial number (on the page ground, with no card), health details, monitoring (self-tests as its sub-section), power settings, and wipe.

**The disk's kind**: the owner said "The app shouldn't wake the drive just to read its type constantly. We need to cache this information as much as possible." The disk page reads nothing new. It shows the kind only when the dashboard or the Disks page has already read it this visit, under their once-per-visit rule. Otherwise it draws a plain disk, "Kind not known".

The owner asked whether the kind could be kept in a JSON file, or read through a method that does not wake the disk. What was found in OMV's source:

- No existing backend method returns it without `smartctl`. `DiskMgmt.getList` and `Smart.getList` return no kind. `Smart.getInformation` runs `smartctl --xall` with no standby check, which is what wakes a sleeping disk.
- OMV knows it without touching the disk. `StorageDevice::isRotational()` reads the udev properties `ID_SSD` and `ID_ATA_ROTATION_RATE_RPM`, then sysfs `queue/rotational`. It uses this only when it mounts a file system, and no backend method exposes it.
- Keeping it on the NAS (a JSON file, or a method reading udev) needs PHP shipped by this plugin. `docs/05-security.md` rules that out ("no PHP, ... no new backend methods").
- Keeping it in the browser is ruled out by UI-13, since it is server data keyed by a disk identifier.

The owner's decision is in the entry that follows.

## 2026-11-28 — A disk's kind is kept in OMV's per-user store, and PHP waits for history charts (owner)

Asked about relaxing the rule against PHP, the owner said: "If we have to use PHP to keep the app
functional, then lets do it given that we are not removing the original frontend". The owner then
asked what not using PHP had gained.

- D1 rejected a separate gateway: its own port, login and binaries. Its reasons do not apply to a
  plugin's own backend methods, which run inside OMV's backend behind its session.
- The "no PHP, no new backend methods" line in `docs/05-security.md` was a blanket rule on top of D1.
  It bought:
  - no code of ours running as root;
  - no backend restart on install;
  - no coupling to OMV's internal PHP;
  - one toolchain.
- If it is relaxed, the limits would be read-only, administrator-only methods with fixed inputs, each
  listed in that document. Writes would still need the owner first.

Asked what the options were without PHP, OMV's source turned up a fourth: OMV's own per-user store
(`WebGui.getLocalStorageItems`, `WebGui.setLocalStorageItem`). It is a JSON file per user under
`/var/lib/openmediavault/workbench/localstorage.d/`. The stock interface keeps its own settings there.

The owner chose it ("I like option 4, validate it"). Checked on the test VM:

- A value round-trips exactly.
- Thirty writes at once from five sessions keep every key; OMV holds an exclusive lock while it reads,
  changes and writes the file.
- Two sessions writing the same key leave a readable file; the last write wins.
- A map of 200 entries round-trips.
- Another user sees only their own store.
- The stock interface loads a foreign key cleanly when someone signs in to it.

What follows from it:

- **A key with a dot** is split into a nested path, so the key is `atriumui_drivekinds`.
- **The value is a JSON string, not an object.** The stock interface copies every key of the store
  into its own browser storage at sign-in, as `<user>@<key>`, and an object would be copied as junk.
- **No serial number in clear.** Because of that copy (UI-13), each disk is keyed by a short hash of
  its model and serial number. The model alone is not enough: virtual disks and USB enclosures share
  one. `DiskMgmt.enumerateDevices` gives both without waking a disk.
- **The stock interface's "Reset UI to defaults" clears the store.** The kinds are then learned
  again.
- **When a kind is learned:** when a disk is read anyway (awake on a visit, or during the person's
  health check). It is saved once and read from the store from then on.
- **The PHP question waits** until the history charts, the one gain that still needs it.

## 2026-11-28 — Disk health answers first, and every table stacks on a narrow screen (owner)

**The disk health overview** answers first how the disks are. Before the check it says why the check
waits for the person, with its button. After it, there are two cases:

- every disk is well: one sentence under the OK label;
- otherwise: "1 of 6 disks needs your attention", then each such disk by name under its own state,
  with what it means and what to do.

Monitoring follows as a section of its own, then the disks. The disks table gives each disk's state
without its reason, which the answer has already said.

**Tables on a phone.** Seeing the overview's table on a phone, the owner said: "this is a little
silly ... the text is multiline thing vertical paragraph. That's not usefull to anyone". Then: "make
sure that this change is applied to all tables, not just this one".

Every table in the app now stacks when its own width is under 40rem (style guide 5.2):

- The header goes. A sortable table keeps its sort buttons, as one row.
- The row's name is its title.
- A short status may sit beside the title.
- Every other column is a line that says its word, then its value. Empty lines are left out.

Half the tables had a phone layout of their own that said some facts twice; those are gone.

## 2026-11-29 — Days are buttons, not a date picker (owner)

The owner asked why the schedule field does not use shadcn's date and time picker. It does not fit:

- **A schedule repeats.** "Every week on Sunday at 03:00" is not a date, and a calendar can only
  point at one.
- **shadcn's date picker sits in a Radix popover**, which inserts `<style>` elements that UI-1
  blocks (D7). shadcn has no time picker of its own.
- **Disk self-tests are stored to the hour**, so At offers whole hours only.

The owner agreed to what fixes the real complaint, three lists in a row. The weekday and the day of
the month are now buttons (`DayChoice`, style guide 5.3): seven weekdays in one row, the days of a
month laid out like a month's page. It is used by the schedule field (self-tests, copy jobs) and by
the disk health set-up. A stored day the buttons do not offer stays in a list until it is changed.

## 2026-12-04 — Disk kinds are kept in OMV's per-user store, and UI-4 takes one exception (owner)

Each disk's kind now comes from OMV's per-user store, as decided on 2026-11-28:

- The store is read once per session (`WebGui.getLocalStorageItems`, desktop); it reads no disk.
- A disk whose kind is stored is drawn as its kind, awake or asleep, and is not read for it again.
- Any other awake disk is read once (`Smart.getInformation`), as before. A disk the health check
  read counts as awake for five minutes after it, OMV's shortest spin-down time.
- What a read gives is stored under a hash of the disk's model and serial number
  (`atriumui_drivekinds`, a JSON string). A disk without a serial number is never stored.
- A store that fails to answer is never written, since a write would drop what it holds.
- A disk's own page uses the stored kind too, and still never reads by itself.

**UI-4.** Saving a kind learned on page load is a write on page load, which UI-4 forbade. Asked to
choose between saving only after a press (the health check or "Read health details") and one
exception to the rule, the owner chose the exception: `WebGui.setLocalStorageItem` with the key
`atriumui_drivekinds`, in the signed-in user's own store, holding only kinds just read from awake
disks, keyed by a hash. It is written into UI-4 by name, and the dashboard's test allows that write
and no other.

## 2026-12-04 — Add storage's erase is confirmed in a dialog (owner)

The owner saw the lab prototypes of Add storage and the file systems list
([design/redesign-add-storage.md](design/redesign-add-storage.md)) and agreed the erase confirmation,
the rethink's decision 6, as prototyped:

- The form's panel says what will happen, with the erase first in the warning colour. The button
  names it: "Erase sdd and add storage".
- The button opens a dialog instead of the summary page. It draws each disk with what is lost struck
  through, and names each disk by device, kind, size, model and serial number.
- The person types every device name. Focus starts on Cancel, and Enter in the field does nothing.

What it names and the typed check are unchanged from the file systems design (6.5, 7.2). "Add
storage" and "Combine disks" become one form, and `/storage/filesystems/add-multi` opens it with
several disks chosen. Create a RAID array and ZFS follow the same confirmation when they are
redesigned.

## 2026-12-04 — RAID's prototypes agreed; the card glyphs drawn larger (owner)

The owner saw the RAID prototypes ([design/redesign-raid.md](design/redesign-raid.md): the list, an
array's page, Create a RAID array and Add a disk) and agreed them. One change: the glyphs on the
choice cards were hard to read, so they are drawn one and a half times larger (`GLYPH_SCALE`). Add
storage's way glyphs follow, so the two forms stay alike.

## 2026-12-05 — ZFS's prototypes agreed (owner)

The owner saw the ZFS prototypes ([design/redesign-zfs.md](design/redesign-zfs.md): the pictures,
the list, a pool's page, a file system's page, Create a pool, Replace a disk and Add a file system)
and agreed them as they are, with the spec's three points (9):

- A new pool's name starts as "pool1" (the first free), and the person can change it.
- The ZFS list shows the pools that need the person first.
- The snapshot line places snapshots named by the NAS at their time. A snapshot named otherwise
  stands between its neighbours, by order only.

Deleting a pool still refuses while the pool holds file systems (phase-5-zfs 9.2); the redesign
keeps that refusal.

## 2026-12-06 — Shared folders' prototypes agreed (owner)

The owner saw the shared folders prototypes ([design/redesign-shares.md](design/redesign-shares.md):
the reach picture, a folder's page in its states, the delete dialog) and agreed them as they are,
with the spec's five points (7):

- A folder's page has one save bar. It replaces the four separate saves.
- The list reads who can open each folder (`ShareMgmt.getPrivileges`): 25 folders at most, four at
  a time, cached.
- Sharing never gives anyone access by itself. A share turned on with nobody given access is
  refused at save, and the person chooses who.
- Linux sharing starts with "Computers on my home network". This overrides services P10's "One
  computer".
- Stopping a share is a switch with Undo, not a dialog. The files are not touched. Delete keeps both
  of its dialogs.

## 2026-12-06 — Shared folders built: what the build settled

The build of [design/redesign-shares.md](design/redesign-shares.md) settled these points the spec left open. They are open to
the owner's correction.

- **Who can open each folder (7.2).** `ShareMgmt.getList` already returns each folder's stored access
  entries. The list counts from them, with the user and group lists, by the same rules as a folder's
  page; a test checks that the two agree. So the list makes no read per folder. This keeps 7.2's
  intent with fewer reads.
- **Sharing off for the whole NAS.** When a share is set up but Windows and Mac (or Linux) sharing is
  off for the NAS and nothing else changes, saving would do nothing. The section says so and offers
  "Turn it on for the whole NAS", which counts as one change in the save bar. "Saving turns it on."
  stays for a share or entry that is new.
- **The refusal of 7.3** applies when the save changes access or Windows and Mac sharing. A change to
  the description or to Linux sharing still saves for a folder nobody can open.
- **The save bar's order** (3.7): turning a service on for the NAS runs right after the share that
  needs it, and "Try again" retries from that step.
- **The answer and the picture** show what is stored, not what is changed and not yet saved.
- **The add rail** draws the reach picture at its compact size, as the approved prototype did.
- **Linux sharing** starts at Read only. When the NAS's own network cannot be worked out, "Computers
  on my home network" is unavailable and "One computer" is chosen.
- **The access cards** set people's own rows only. Groups start at No access, and the admin account
  shows only in the table.
- **The name field's focus** (4): a page reached by a link focuses its title, as every page does, so
  the name field is focused only when Add a shared folder is opened directly. The app-wide rule wins.

## 2026-12-06 — Users and groups' prototypes agreed (owner)

The owner saw the users and groups prototypes ([design/redesign-users.md](design/redesign-users.md):
the pictures, the Users list, a person's page in its states and dialogs, Add a person, the Groups
list, a group's page, Add a group and home folders) and agreed them as they are, with the spec's five
points (9) and the prototypes' notes (10):

- A person's page and a group's page have one save bar each. It replaces the separate saves. A change
  of administrator or SSH is still confirmed in its dialog before anything is written.
- Add a person shows a password strength line, as advice only: it never refuses a password OMV
  accepts. This overrides users 0.7's "no strength meter".
- The Users and Groups lists count what each person or group can open from the stored access entries
  and the group lists, with no read per person or group.
- The "Who can control this NAS" card goes: the summary line and the Administrators group in the
  table say it.
- Groups are switches, each saying what it opens, on a person's page and in Add a person.

## 2026-12-06 — Users and groups built: what the build settled

The pages were built to [design/redesign-users.md](design/redesign-users.md). These are the points
the build settled where the spec did not, or departed from it:

- **The access rule** is the shared folders slice's 0.4: a 0 on any route refuses; otherwise the most
  any route gives applies. The spec first said a person's own entry wins; sections 0, 1.1, 3.3 and
  6.3 are corrected. The lab's fixtures still draw the first wording.
- **The row menu's** "Set a new password" and "Delete" open the person's page at that section and
  focus its button. They open no dialog: an address only selects a view (UI-4).
- **One save on a person's page** is one session action. Try again starts from the write that
  failed and does not ask the powers question a second time.
- **The password fields**: "Type it again" always shows; a suggested password has no copy button;
  the strength line reads like "Weak: N characters" and never refuses.
- **Add a person and Add a group**: after the run the form stays on the page, read only, with each
  row saying "As it was sent", and the result in the rail. The password fields are empty. The done
  screen gives no Windows address. Add a group has no Continue step: Add runs it, as Add a shared
  folder does.
- **A group's page**: the description is sent in the same group write as the members. The answer
  counts people past six instead of naming them all. The last-access flag is a critical line with an
  icon, not a coloured edge (style guide 10).
- **Home folders**: the drive's bar is drawn in spans inside the card group's heading, because
  `SegmentBar` is a block and the heading is a paragraph.
- **The old access section** (`AccountAccessSection`) is deleted with the owner's agreement; a
  person's and a group's page each have their own.

## 2026-12-07 — More pictures, area colours, explanations behind an (i)

The owner asked for more visuals so that it is plainly obvious what each page, section and
component is and what to do; gentle motion; complementary colours instead of one blue; pictures in
place of sentences, with the sentence one press away; explanations hidden by default instead of
always taking space; and a NAS drawing that looks like a NAS. Decided:

- **Explanations wait behind an (i)** beside the label or heading, and open in a bubble on hover or
  press. They stay in the page for screen readers. Warnings, consequences, statuses and counts stay
  in view (style guide 5.3).
- **Each menu area has a hue** from the scheme's gaps: storage teal, network violet, users and
  account magenta, services green, system slate; the dashboard and diagnostics the brand. Menu
  groups, page titles and main sections show their icon on a tile in it. Identity only, never a
  state (style guide 2.1, tokens "Areas"; every pair is in the colour audit).
- **Pictures replace "what this page is for"**: `FlowPicture` draws who connects, what passes and the
  NAS, with one short dash travelling along each join when the page opens.
- **The NAS drawing** is drawn from its edges (a thick rounded front, a slim strip along the top with
  the host name, vents, power light and button, a darker foot and feet) and the disks are its hero:
  each bay is a dark opening with guide rails, the disk sits in a sled with a front plate and handle
  and fills it, and the bay keeps a tray's 2:3 proportion so the disk grows with the page. The NVMe
  stick sits straight on the mainboard with its screw and socket, in no bay. The `nas` icon is a
  two-bay box on feet.
- **Pictures stand on the page** with no card round them, and take the column's width; a card is
  kept for controls saved together and for notices (visual foundation 9, style guide 4.3).
- **A state loops; an event plays once.** A service that is on flows along its line for as long as
  it is on, and stands still when off; arrival, hover, press, save and result motions run once
  (visual foundation 7.2, style guide 4.5).

## 2026-12-09 — The test VM moved to UTM (owner)

The disposable OMV 8 test VM now runs in UTM on Apple silicon. The VMware Fusion VM of 2026-11-19 and its snapshots are deleted. Its address is still `NAS_HOST` in the env file, and the test accounts are unchanged.

- **A fresh build**: Debian 13, OMV 8.8.3, omv-extras and the two-factor plugin. The session timeout is 5 minutes.
- **Five blank data disks** (`sda` to `sde`, 8 GB each); the system disk is NVMe.
- **Not installed**: openmediavault-md, openmediavault-zfs and this plugin's package. No file system or shared folder exists. A test installs or creates what it needs.
- **One snapshot, "fresh"**, taken in the state above. Snapshots are taken and restored only while the VM is stopped.

## 2026-12-09 — Renamed to Atrium UI (owner)

The plugin is now **Atrium UI** (D2). The package, the repository and the local folder are `openmediavault-atrium-ui`. Before, the package was `openmediavault-webui` and the repository `omv-webui-plugin`; GitHub redirects the old address. The internal names follow: the workspace scope `@atrium-ui/`, the `ATRIUM_UI_*` environment variables, the env folder `~/.config/atrium-ui/`, the browser storage keys `atrium-ui.*`, the server-side key `atriumui_drivekinds` and the stock-menu file `atrium-ui.yaml`. The URL `/ui/`, the menu text and the test accounts on the VM are unchanged. Settings that a browser or the server stored under the old keys are not carried over.

## 2026-12-10 — Services lab: fewer words, no door (owner)

The owner reviewed the services and copy-job prototypes. The pages were "too full of words and instructions" and read "like I am reading a book rather than interacting with an app". So much text looks uninviting, intimidates new users and is easily ignored. The door picture "is not obvious and feels silly". Decided:

- **A picture or animation first**, where it can say the same as the words.
- **One-time explanations go behind the (i)**, as decided on 2026-12-07, with no exceptions for lab pages. No "What is …?" disclosures, section leads, help lines under settings, jump links or "Read at" lines stay in view.
- **In view stays** the status, a count, a warning, a value, and what a change cuts when it is about to happen.
- **The services draw the cable picture** the live pages use (`FlowPicture`), not a door. The spec ([design/redesign-services.md](design/redesign-services.md)) and the lab follow.

## 2026-12-11 — The reader is a competent NAS owner (owner)

**Question.** Who is the interface copy written for?

**Answer (owner).** The copy was written for someone who struggles with Windows 11. The real reader installed openmediavault: they put Linux on a machine, booted it and know about NAS boxes and RAID. They are not necessarily skilled with Linux, but they can find their way around it and around a NAS. Adjust the copy and the interface for that reader.

**Decision.**

- Style guide 11.0 now defines the reader. It replaces every older audience statement, including the newcomer walk in `redesign-rethink.md` P.1 and P.4.
- AGENTS.md rule 11 and the uiux-design skill now say the same.
- The standard term is the name: SMB, NFS, SSH, Rsync, RAID 1, EXT4. A short gloss follows only where the term alone does not say what a choice does.
- Identity values (device, file system type, mount point, address) show on the first view.
- Explanations cover only what is specific to openmediavault or internal to Linux. Destructive actions still say exactly what is lost.
- `tools/copy-check.mjs` no longer flags "client".
- The catalogue changes area by area, one PR each: services and shares, then storage, network, users, and the dashboard and the rest. This replaces the plain-English copy passes.
- **Sample approved (owner, same day):** "this is the right level. The users will be familiar with NAS's but perhaps need to be guided a little through it. The idea is to make it easy, convenient and obvious to navigate." Style guide 11.0 records this as "guided, not taught".

## 2026-12-12 — Copy passes finished: open questions for the owner

The dashboard and shell (#70), three defects (#71) and the System area (#72) were done overnight without the owner. These questions wait for an answer:

1. **Unused dashboard strings.** About 200 `dashboard.*` strings are used by no code: `hero`, `headline`, `area`, `system`, `live`, `chart`, `bay` and parts of `storage`, `disks`, `services` and `network`. They are from dashboards that were replaced. Some browser specs still read them (pages.spec.ts:95, monitoring.spec.ts:39 and :86), and those specs fail on main because they look for the old dashboard. Proposal: remove the strings and rewrite the three specs for the current dashboard. Is that agreed?
2. **The Rsync server tab still talks of "other computers" and "the rsync server" in lower case.** The services copy waits for the services redesign verdict, so the pass left it.
3. **Account password line.** "The new password works at once here, in the classic interface and for shared folders" was not changed, because it is not verified on the VM that the SMB password follows at once. Should it say "over SMB", and is "at once" right?
4. **SMB/CIFS.** The navigation, the service details tabs and two links still say SMB/CIFS, as the classic interface does. The approved sample says SMB. Should every SMB/CIFS become SMB?

## 2026-12-12 — Open questions settled (owner: go ahead)

The owner told us to finish the open work. The four questions above are settled as follows:

1. **Unused dashboard strings: removed.** 165 `dashboard.*` strings that no code, test or lab reads are gone (`hero`, `headline`, `area`, `system`, `chart`, `bay`, most of `live`, and parts of `storage`, `disks`, `services`, `network` and `attention`). The few titles that `e2e/vm/monitoring.vm.spec.ts` still reads stay until that spec is rewritten. The two dashboard specs now check the current dashboard: pages.spec.ts:95 (its regions, the checklist and the keyboard order) and monitoring.spec.ts:39 (its regions, the map, the live figures and the disk check on request). monitoring.spec.ts:86 is a log spec, not a dashboard spec. It fails only on the 320 px width of the message column, which is a separate defect.
2. **Rsync server tab:** its copy is done inside the services redesign, which the owner told us to build.
3. **Account password line:** it now says "The new password works at once here, in the classic interface and over SMB." OMV's source shows why: the Samba module changes the SMB password in the same call that changes the password.
4. **SMB/CIFS:** every SMB/CIFS in the interface copy is now SMB, as in the approved sample. Routes and keys keep their names.

## 2026-12-13 — Services redesign accepted; loose ends closed (owner)

The owner looked at the services redesign (#74 to #79) and accepted it. The loose ends it left are closed:

1. **Three browser specs that failed on main pass again.** All three were out of date, not defects. shares.spec.ts:196 looked for the "Not applied" mark one level too low; it is beside the "Who can open it" heading. shares.spec.ts:454 still asked for the "Takes effect when you press …" line, which #65 removed from the summary. monitoring.spec.ts:98 expected the log table to scroll sideways at 320 px; since #38 its rows stack, and the message takes its row's whole width.
2. **The VM dashboard test reads the current dashboard.** `e2e/vm/monitoring.vm.spec.ts` now checks the regions, the map, the live figures and the disk check on request, as the mock spec does. The 9 dashboard strings that only the old test read are removed. It is type-checked, not run: the VM waits for the owner.
3. **An NFS entry deleted in another place no longer closes the save bar without a word.** When a fresh read no longer has an entry that the draft removes or changes, the page takes it out of the draft and says "The NFS shares changed in another place. Check them and save again."

## 2026-12-13 — Network redesign agreed (owner)

**Question.** Does the owner agree the seven points of `docs/design/redesign-network.md` section 12, before the build (the network pages hold the destructive changes)?

**Answer (owner).** "yep I agree and continue." Then: "please just deliver this new UI, I don't want to answer any more questions, just use your best judgement."

**Decision.**

- The seven points stand as written: one save bar per network page; a change that can cut this page off says so in the bar and goes through "Review the change…" in a dialog; firewall rules change in a draft and save together, a list that blocks this page for every computer cannot be saved; interface settings in place with "Now"; the four pictures; Interfaces first in the Network menu; the proxy passwords typed again in the save bar.
- The build goes in slices, one pull request each, merged on green CI without a further question: Interfaces, an interface's page, Add an interface, General, Firewall, Proxy. Details the spec leaves open are decided in the build and recorded in the pull request.

## 2026-12-17 — The test VM moved to Lima (owner)

The disposable OMV 8 test VM now runs in Lima (Apple's Virtualization framework), and the repository holds what builds it: `tools/vm/` (see its README). `tools/vm/build.sh` builds it from nothing in about five minutes and saves the snapshot "fresh"; `snapshot.sh` and `restore.sh` take and restore snapshots as APFS clones. The UTM VM of 2026-12-09 had no work that was not saved elsewhere. Its address is still `NAS_HOST` in the env file, and the test accounts are unchanged.

- **A fresh build**: Debian 13, OMV 8.9.1, omv-extras and the two-factor plugin. HTTPS with a self-signed certificate, not forced. The session timeout is 5 minutes. Nothing pending.
- **The disk names changed.** The system disk is `vda`; the five blank data disks (8 GiB each) are `vdb` to `vdf`, with the `/dev/disk/by-id/` names `virtio-omv8-data1` to `virtio-omv8-data5`. `vdg` is Lima's read-only seed disk; never use it. Before, the data disks were `sda` to `sde` and the system disk `nvme0n1`.
- **Not installed**: openmediavault-md, openmediavault-zfs and this plugin's package, as before.
- **Found on the way**: OMV 8.9.1's first database fill fails when a netplan file has `nameservers:` (its `40netplan.sh` sets a property the interface model does not have); the template avoids it. The `openmediavault` package removes cloud-init; the template keeps Lima's boot script running without it. OMV ignores the power button by default, so `limactl stop` ended the VM by force and lost unwritten data; the build sets the power button to shut down (the one change from a stock install), and the scripts fail on a forced stop. Debian 13's `nfsdcld` spins once the NFS server stops; a drop-in stops it with the server.

## 2026-12-17 — Sign-in returns to the page asked for (owner)

**Question.** UI-3 said sign-in never goes to the address the user asked for (no `returnUrl`), so a bookmark or a typed address always opened the dashboard after sign-in. The owner reported it as a fault. May UI-3 allow the page asked for, held in memory only and landed on only if it is one of the interface's own pages?

**Answer (owner).** Yes, as described.

**Decision.**

- While signed out, the guard of the signed-in routes holds the page asked for in the session's memory (the same place that already held the page a session ended on). Never in the URL or browser storage.
- After sign-in, the interface goes there only if the route tree knows it as one of its own pages: an in-app path with no scheme or host, not the unknown-path page, not sign-in, and for a classic-only page an entry of the menu's table (`session/ownPage.ts`). Anything else opens the start page.
- UI-3 in `docs/05-security.md` states the exception; `docs/08-test-and-verification.md` lists its test.

## 2026-12-17 — The next stage: the System area (owner)

**Question.** The owner said "lets move to the next stage". The plan's domain order puts System next. Its new backend methods must first be checked against the owner's private review list (`EXCLUDED.md`). Are any of them on it?

**Answer (owner).** "None: go ahead", for every method listed in `docs/design/redesign-system.md` section 11.

**Decision.**

- The System area is built page by page on the owner's standing go-ahead (2026-12-13), one pull request each: Date and time, Monitoring, Web interface, Power, Notifications, Certificates, Updates, Plugins. The design is `docs/design/redesign-system.md`.
- Left out: package uploads, `Apt.install`, `System.setDate`, `CertificateMgmt.copySshId` and running a power job now. Scheduled tasks stays classic until the owner decides (2026-11-24).
- Secrets in replies (the mail password, private keys) are omitted in the transport, as the network passwords are. The mail password is typed again to save, as the proxy's.

## 2026-12-17 — The test VM moved back to UTM (owner)

**Question.** The Lima VM tied the test VM to scripts in this repository and to Lima's own way of working. Should it stay?

**Answer (owner).** "ok then, lets switch back to utm". UTM is loosely coupled: the VM is a plain Debian install, and nothing from the host tool stays inside it.

**Decision.**

- The test VM runs in UTM again (QEMU backend), built and snapshotted with UTM's own scripting (AppleScript and `utmctl`). Its address is still `NAS_HOST` in the env file, and the test accounts are unchanged.
- `tools/vm/` is removed: the repository no longer holds a VM builder. Any disposable OMV 8 machine will do.
- **The disk names changed again.** The system disk is `vda`; the five blank data disks (8 GiB each) are `sda` to `sde`. The specs and captures never use `vda` or `sda`, so `sdb` to `sde` are the scratch disks. They still accept `vdb` to `vdf`.
- The snapshot "fresh" holds the same state as the Lima build: Debian 13, OMV 8.9.1, omv-extras and the two-factor plugin, HTTPS not forced, a 5-minute session timeout, the power button set to shut down, nothing pending.

## 2026-12-18 — Report, Performance statistics and Scheduled tasks (owner)

**Question.** Three classic-only Diagnostics and System pages needed the owner's decision (2026-11-24). Report: in OMV 8 it shows the output of `omv-sysinfo`, from one admin-only read, `System.getDiagnosticReport`, that answers with plain text and does not use the download endpoint. May it enter the contract? Performance statistics: OMV keeps its history only as RRD images; should the new page show them? Scheduled tasks: an administrator can run any command as any user (root by default), and its Run button runs the job at once; should it be built here?

**Answer (owner).** Report: "Add it". Performance statistics: "Stay classic". Scheduled tasks: "Build it".

**Decision.**

- **Report** is built here at `/diagnostics/report`. `System.getDiagnosticReport` enters the contract (admin, read-only, no parameters, no dirty marks, no task). It is not on the private review list. The call runs `omv-sysinfo` and answers when it ends, so the page never calls it on open: "Make the report" asks for it. Copy and "Save as file" work in the browser; the file is a blob, not the download endpoint. This replaces the 2026-11-21 note that left the report in the classic interface as a download.
- **Performance statistics** stays in the classic interface. The dashboard and Monitoring show live charts. No change to the Content Security Policy for the RRD images.
- **Scheduled tasks** is built here with the `Cron` methods. Run and delete use a confirmation where the administrator types the task's name.

## 2026-12-20 — A design language of its own: Graphite, Lagoon and Volt (owner)

**Question.** Upstream openmediavault 8 moved its stock interface to Angular Material 3 ("Upgrade Angular and migrate to Material 3 (#2359)", then "Make the dark theme neutral palettes bluer"): OMV's sky blue `#5dacdf`, blue-metal greys, an iron-grey primary, steel-blue selection, a yellow and a cobalt, Inter and Roboto Mono, Material icons and a sidebar with expandable groups. This interface used the same blue, slate neutrals, a cobalt accent, Inter and Roboto Mono and a folding sidebar, so the two now look alike. What should change?

**Answer (owner).** "I don't want one to resemble the other." Change the look and feel of the navigation, its icons and the palette; the palette "familiar but noticeably different", the accent "exciting but not violet", with no signature cues of generated design, and practices from well-made, award-winning product design; and skills or agents that hold the new language. The owner left every choice to the agent's best judgement, with no questions.

**Decision.**

- **The language is written down** in `docs/design/design-language.md`. It wins over the visual foundation and the style guide on palette, type, icons and navigation; the `UI-*` rules win over all. Both documents now agree with it, and keep the Sky scheme of 2026-11-24 and the Cobalt accent of 2026-11-25 as history.
- **Palette** (`design/tokens.css`): graphite neutrals (OKLCH hue 210, chroma 0.002 to 0.014, `--color-graphite-*`); Lagoon (hue 205) as the brand and interaction hue (`--color-brand-*`); Volt, a lime at hue 124, as the accent (`--color-volt-*`), only ever a fill with Lagoon's near-black ink on it, and in light never a lime word. Status hues and the pending gold are unchanged. Areas: storage jade 170, services sea 188, the brand's Lagoon 205 (dashboard, diagnostics), network azure 232, users denim 258, system graphite. Chart series: blue 258, sea 178, magenta 345, iris 290 at low chroma. No violet or indigo anywhere.
- **Audit**: `node tools/colour-audit.mjs` gives 696 required pairs and 0 failures. `distinct` marks Volt against OK and against pending "relies on word/icon"; the form rule carries them (Volt is a button with a verb; OK an icon with its word; pending the band or a labelled chip).
- **Type**: IBM Plex Sans (variable) and IBM Plex Mono replace Inter and Roboto Mono, bundled (UI-7).
- **Navigation**: a rail of areas (a dark graphite front panel in both themes, a drawn icon over each name) beside an index of one area's pages, with no folding groups. A filled, inset thumb in the area's fill slides to where the reader is. Under 1024px the same rail and index sit in the drawer.
- **Icons**: new drawings for the rail (square ends, mitred corners, one plane in the area's fill), each the thing its area looks after. lucide stays for small interface glyphs only.
- **Agents**: the `design-language` skill (`.agents/skills/design-language/`) and the read-only `design-language-reviewer` subagent, to run before a UI merge.

## 2026-12-20 — Group selectors: no gap, square fill (owner)

- **Q:** the chosen item in a segmented choice sat inside the border with a 3px gap (2026-12-19). **A:** "I really want there to be no gap", for all group selectors, "and no border radius on the selection, it should just follow the border of the bounding border". The fill now meets the border, is square, and the track clips it to its rounded edge. This reverses the inset of 2026-12-19. The rail and the index have no bounding border, so their inset thumbs stay. Then (same day): the grey edge over the fill looked jarring, so the edge is drawn under the fill and the fill covers it; the dark fill went from Lagoon 300 to a new Lagoon 550 (white words 4.58:1, 3.21:1 beside a hovered neighbour); and the focus ring, lost on the chosen item when it moved inside, is drawn in the fill's ink there. The owner then asked for the focus ring "as you would for a button": it is drawn outside the item, the track no longer clips, and only the item corners that touch the track's corners are rounded.

## 2026-12-20 — Save dock, the index's masthead and arrival, icons with a splash (owner)

- **Q:** the unsaved-changes bar "gets lost with the content of the page as you scroll". **A (decision under the handover):** every save bar is now a `SaveDock`: a dark floating panel on a page-coloured tray with a rule above, so the page's content never shows behind or beside it. The five save bars use it.
- **Q:** the index's appear animation "seems to not have time to fully animate"; add a larger icon at the top of the index; give the icons "a splash of the palette and even a single part of the icon with the accent"; larger menu icons. **Decision:** the index has a masthead (the area's drawing at 56px over its name); its arrival plays inside its own column (draw, fill, LED, rows drop in turn, about half a second); rail drawings are 28px; their planes take a Lagoon tint (`--theme-nav-plane`, audited: the outline clears 3:1 on it); each drawing has one LED part, lit in Volt only on the current area and the masthead. `icons.css` records this as the one exception to "the accent never enters an icon".

## 2026-12-20 — The save dock takes the inverse theme (owner)

- **Q:** the dark save dock "is awesome in light mode but useless in dark mode". **Decision:** the dock wears the theme opposite to the page's: dark on a light page, light on a dark one, also when the OS chooses the theme. The token build derives `[data-theme="inverse"]` from the light and dark blocks, so no colour is added and the audited pairs of each theme apply unchanged.
- **Same day:** on an add page the dock showed before anything was typed, which the owner called "annoying". An add page now has no dock: Cancel and the add button end the form in the page (with the save's steps and problems above them). The dock is only for unsaved changes to something that exists.

## 2026-12-20 — Sign-in return, the sign-in backdrop, the selector glow (owner)

- **Q:** after the session expires and sign-in shows, signing in "doesn't return you back to the same page". **Finding:** on the mock, both paths return to the page: a session that ends on a page (the "Session ends after loading" scenario), and a reload while signed out. The page is held in memory only (UI-3, as amended 2026-12-17), so it is lost when the sign-in page itself is reloaded, for example when the dev server restarts while sign-in is open. That is by design under UI-3; keeping it across a reload would need storage, which UI-3 forbids. No code change; the owner is told how it works.
- **Q:** the sign-in page "looks very barren, it needs some kind of background"; "can the head animate as the user types". **Decision:** the disk's tracks continue past its case across the page, on the platter's own plane (`OpenDiskPicture field`): faint rings widening outwards, every fifth in the brand's line. Each key typed in the card moves the head to another track on the settle curve (`seek`), as a disk seeks when it writes; not under reduced motion. The rain stays as the idle easter egg.
- **Q:** "can we make the selected item perhaps also glow past its border?" **Decision:** the chosen item of every group selector is lit just past the track's edge in its own fill (`--theme-shadow-selected`, stronger in dark). This is the one glow the design language allows. The thumb's layer no longer clips, so the thumb takes the rounded corners of the item it stands on (`placeThumb` copies `data-segment-corners`) and still follows the border.

## 2026-12-20 — Racing blue replaces Lagoon; one chosen-item design in both themes (owner)

- **Q:** "I'm just not feeling" the teal/cyan, "the black is too deep", the brand needs "more exciting colour and shades" and the accent "needs to be complimentary". **Tried:** a magenta brand (Volt's near-complement): rejected, it "looks average in dark mode" when muted and is "jarring against" Volt. **A:** the owner chose the light blue of the McLaren livery up to 2025. **Decision:** Racing blue, hue 230 in its light steps and turning toward true blue (252) as it darkens, so a deep step reads blue and not petrol. The graphite greys lean to the same hue at chroma 0.010, and the dark grounds are lifted (page 0.215, not near-black).
- **Q:** "the dark theme is what I struggle with the most … what does colour theory for web apps say". **Decision (60-30-10):** a chosen item is the blue in two strengths in both themes: a muted fill, its words and its 1px edge at strength. Volt stays the only full-strength fill on a page. The owner asked for the same design in light and dark ("I want a consistent implementation").
- **Same day:** the selector glow is tighter (8px dark, 7px light); the chosen item's edge is drawn inside the fill, so a hovered neighbour never covers it, and reaches over the track's edge where it touches it, so it is 1px on every side; the dark hover step stands clear of the track.

## 2026-12-20 — The sign-in scene: the platter's sheen, Debian's swirl, openmediavault's label (owner)

- **Q:** "some kind of modern gradient render in the background for the login screen but keep it NAS themed and playful". **Decision:** the gradient is the light on a spinning platter: two lobes opposite each other round the spindle. On the platter one lobe is Racing blue and the other a narrow Volt highlight under the head; across the page both lobes are Racing blue, fading outwards under the tracks. The two hues never blend (blue into lime passes through teal), and a faint lime over the dark ground turned olive, so the page carries blue only. Visual foundation 3.4 lists it as the second allowed gradient.
- **Q:** "Are we allowed to use disk brand logos?" **A:** no. Seagate, WD and Toshiba logos are trademarks, and as decoration they would suggest the vendors endorse the plugin. The disk stays generic.
- **Q:** add the OMV and Debian logos "in some way that feels part of the page and plays into the playfulness". **Decision:** the hub turns (the disk spinning is its state, so it loops; still under reduced motion) with Debian's open use swirl on it (LGPL-3+ or CC-BY-SA-3.0; not the bottle, which is for official use). The disk's lid lies under it, on the desk, with a label: openmediavault's mark (GPL-3+, from OMV's own source), a barcode and the name. Both marks are redrawn in the picture's ink and credited in `debian/copyright`. The lid shows from 1024px; on narrower screens the disk stands alone.

## 2026-12-20 — The sign-in card after the WheelHub sign-in; a drive's casing; the language (owner)

- **Q:** "make the login component look more like this" (the WheelHub sign-in), "we should have a language selector in it and the app's header". **Decision:** the card carries the app's header itself, the product's mark and name over the form, so the sign-in page has no top bar (the notice band stays at the top). The fields fill the card; the password has the reveal toggle (`SecretField`, which gains a `width`); the line about the classic interface closes the card. The language choice stands under the card, at its end, and in the user menu beside Appearance. It lists the languages the app carries a catalogue for, each named in itself; today that is English. The choice is stored as one language code (`atrium-ui.language`), which UI-13 names as an allowed preference.
- **Q:** "give the component some Hard Disk Drive design cues"; then "remove the glass border and replace it with HDD design cues … the original design still holds, just add HDD cues without being tacky". **Decision:** no frame round the card. The card itself (`DriveCard`) carries the cues, small and in the picture's line ink: a screw in each corner, the SATA connector (the 7-pin data and 15-pin power plugs, keyed) at its lower edge, and the activity light beside it, which blinks once in the brand blue for each key typed. Still under reduced motion.
- **Q:** the mark's tile "is indistinguishable from the app background in dark mode". **Decision:** the tile is a lifted step with an edge that clears 3:1 (`bg-muted-strong`, `border-border-control`), everywhere the mark shows.
- **Q:** the disk drawings are "washed out due to the amount of white", and black in dark. **Decision:** the drawing is opaque and toned: the case and its parts in brushed metal (`art-metal`), the wall a shade darker (`art-metal-shade`), the platter a mirror of the base blue (`art-platter`). The lid beside it has the same solid outline and screws, and its label is paper (`surface`) with the words and the barcode in `foreground`. The audit checks the outlines, the mechanism and the label on each.

## 2026-12-20 — The sign-in disk in perspective (owner)

- **Q:** "the HDD images look odd, they are basically a 3D CAD rendering, it required a perspective that makes lines in the background look smaller even though they are the same size". **Decision:** the drawing is seen through a camera, not a parallel projection. The plan keeps its turn and its height of view; the camera stands 400 plan units from the case's centre, so the far end of the case is drawn about four fifths as wide as the near end. The large outlines (the case's top, its wall, the platter, the tracks, the rings across the page, the lid) are projected point by point; each small part (a screw, the hub, the arm, the label) is drawn on the plan in a group that carries the camera's slope at its place, true to about a unit, so the hub and the arm still turn on the plan. The lid now lies on the table beside the drive, the drive standing on it; the rings stay on the platter's plane. Rings and light that would fall too near the camera are left out.
- **Q:** the drive's "bottom left edge doesn't feel like it is in perspective view … the top left and bottom left edge line up exactly". **Decision:** the camera stands 70 units to the left of the case's centre. From straight in front, the case's left wall was edge-on, so its top and foot fell on one line; from the left it faces the camera and shows its depth.
- **Q:** "make the background a little more subtle". **Decision:** the rings across the page start fainter and fade faster, and the light on the page is weaker (20% in light, 25% in dark).
- **Q:** "a small circuit board on the foreground HDD … typically there is a small circuit board driving the head". **Decision:** the heads' board (the preamplifier's) sits on the actuator's flex cable beside the pivot, a little proud of the case's floor: blue solder mask (`art-board`), lighter blue traces with vias (`art-trace`), near-black chips (`art-chip`) with metal pins (`art-pin`), passives and two screws. The flex, in the board's blue, runs from the actuator to the board and on to the connector at the case's end. The layout is in `open-disk-board.ts`, an illustration, not a vendor's board.
- **Q:** the lid "is not typically flat". **Decision:** the lid is pressed as a drive's top cover is: a raised top inside a flat rim, a pocket where each screw sinks below it, a shallow ring over the platter and one over the actuator, the spindle's and the pivot's screws on top. The label stays where it was, on the raised top.
- **Q:** "add the language selector in the user profile menu in the header menu". **Decision:** the user menu's language is a selector: one row, "Language" with the language in use at its end and a chevron, opens a submenu with the languages (`MenuSubmenu` in the shared menu). A flat list would grow with every language the app gains.

## 2026-12-20 — OMV 8.8.4 changed the SSH key types; the release evidence

- **Found:** the contract drift check against current upstream (8.9.4) found that 8.8.4 changed
  `CertificateMgmt.createSsh`: the type is now `rsa-3072`, `rsa-4096`, `ecdsa-384` or `ecdsa-521`
  (default `ecdsa-384`), and `ed25519` and `rsa` are refused. ECDSA public keys and EC private keys
  can be imported from 8.8.4. **Decision:** the contract accepts both sets, and the dialog offers the
  set of the server's version, read from `System.getInformation` (an unknown version gets the newer
  set). Import accepts ECDSA and EC keys. The drift tool's accepted divergences may name the
  versions they hold for (`from` inclusive, `before` exclusive, read from the tree's
  `debian/changelog`), so the check is clean against 8.6.2 and 8.9.4. The mock has a scenario,
  "Administrator, OMV 8.9.4", that shows the newer set.
- **Release evidence** for the owner's review items is in the release checklist. UI-3, UI-4, UI-11
  and EXCLUDED.md hold. UI-8 does not hold as worded in three places (a run of an Rsync job or a
  scheduled task, home folders, staged saves without a dialog); they are listed there for the
  owner's decision at sign-off. Nothing was changed in those flows.

## 2026-12-21 — UI-8 at the release review (owner's delegation)

- **Q:** the release review found three places where UI-8 did not hold as worded (the release
  checklist, 2026-12-20). The owner: "power on forward and deliver using your recommendations".
  **Decision:** the code follows the rule; the rule is not changed.
  1. A run of a copy job asks for the destination's name (its shared folder's name, or the remote
     computer); a run of a scheduled task asks for the task's name, for every account (it was the
     word "run", for root only). A trial run changes nothing and asks plainly. This replaces
     phase-5-services 7.2's "no typing".
  2. `UserMgmt.setSettings` is marked `access`, not `data`: turning home folders off erases
     nothing, and turning them on moves files without losing any.
  3. A staged change saved from a save bar is confirmed in the bar: it names each change and says
     in the warning shape what it takes away (the shared folder, group, person and firewall bars
     now do, as the service bars did). Save is the confirmation; nothing takes effect before
     Apply, which asks again. This reading is recorded for the owner's signature on the release
     checklist.

## 2026-12-21 — Other plugins' pages: contract fragments

- **Q:** "Can we add support for plugins? Is it possible?" Drawing a plugin's YAML pages at run
  time would let the plugin choose the backend calls, past the contract and the private review
  list; building each plugin's pages by hand costs a design slice per plugin. The owner: "Seems
  like contract first development is not compatible with the plug-in system", then "Is there a way
  for the plug-in to own contracts? that it allows us to append", then "For now, we can add the
  contract extension into a repo that the plug-in will also download", then "We can package a tool
  the user runs to generate the contracts and can specify where to get their contract in the
  plugin, if it's not indicated, then we we check our repo". **Decision:** D14. Atrium UI ships
  `omv-atrium-ui-plugins`. For each installed plugin it takes the fragment from the plugin's own
  package, from a source the plugin names, or else from the Atrium UI fragments repository (signed
  index), checks it on the NAS (own calls only, no looser than the installed datamodels,
  destructive calls marked) and publishes the fragments that pass for the interface to read.
  Built after v8.0.0. The [design](design/plugin-contracts.md) proposes the wording of the rule
  changes it needs (UI-4, UI-10, AGENTS rules 6 and 7), for the owner to approve, and lists the
  points still to agree.
- **Q:** the owner: "The fragments will need to be signed". **Decision:** every fragment carries a
  detached OpenPGP signature, checked with `gpgv` before the tool parses it. A plugin's own
  fragment, and one from a source it names, are signed by its author with a key that the plugin's
  package ships; the repository's fragments are signed by the Atrium UI release key, held offline
  by the owner, never in CI. Each fragment names its plugin and a serial number, and a lower serial
  is refused, so a fragment cannot be moved to another plugin or rolled back.
- **Q:** the owner: "the plug-in owner can attach the contract inside the plug-in if it doesn't find
  it there, then it looks into our repo. Also, I want to make use of the plug-in's own
  configuration as much as possible, rather than ask them to duplicate into ours". **Decision:** a
  plugin's fragment comes from inside its own package, or else from the fragments repository; the
  source that a plugin names by address is dropped. The tool derives the pages, fields, words,
  menu place, calls and request schemas from the plugin's own workbench YAML and datamodels. The
  fragment keeps only what those cannot say (destructive kinds and what each loses, roles other
  than administrator, reply fields to drop, the service status, replacement words) and which pages
  open here.
- **Q:** the owner: "are we able to generate the contract on install of the plug-in if the user does
  not provide a contract? Sure, it won't have destructive calls, but that's fine if the user
  doesn't provide a contract. will assume no destructive calls." **Decision:** yes. With no
  fragment in the package or the repository, the package trigger generates the plugin's pages from
  its configuration when it installs. No call is marked destructive. The plugin's own confirmations
  (its delete actions and the confirmations it declares) still ask, naming the row, as in the
  classic interface; a generated page says that its actions are not reviewed for Atrium UI. The
  own-services check still applies, so no generated page reaches a call on the private review
  list. A fragment must now cover every delete on the pages it opens, or it is set aside. This
  needs an addition to UI-8, proposed in the design for the owner's approval.
- **Q:** the owner: "Or even better, can we determine what a destructive call is from the
  contract?" **Decision:** yes, from the plugin's own files. A call is destructive when a page runs
  it from a delete action or after a confirmation the plugin declares, when its method name says
  so, or when its PHP method runs something that erases. A delete whose PHP method only removes
  configuration objects is `access`; every other destructive call is `data`, so an unsure reading
  costs a typed name, never a lost file. The PHP role check gives each call's role. This replaces
  "no call destructive": UI-8 holds as written, and no UI-8 change is needed. A fragment overrides
  the reading where it knows better.
- **Q:** the owner: "So the design is if the plug-in owner packages a contract, then we use it;
  otherwise, we set one up during install time. We no longer host fragments". **Decision:** the
  fragments repository, its release key and every network fetch are dropped. A fragment lives
  only in the plugin's own package; without one, the package trigger generates the contract when
  the plugin installs. The tool's commands are `status`, `rebuild`, `disable`, `enable` and
  `check` (for a plugin's owner writing a fragment). With fragments only inside packages, apt's
  signature covers them and the tool checks each file with `dpkg --verify`; a detached signature
  would add nothing, since its key would ship in the same package. That replaces the earlier
  signing design and is listed for the owner to confirm.
- **Q:** the owner: "we will need a page where the user can edit the contract if we make a wrong
  decision, and potentially export it so that it can be packaged with the plug-in or if the user
  wants to format and reinstall can then add the modified contract". **Decision:** Add-ons > a
  plugin > Contract. An administrator changes a call's kind, its "what is lost" sentence, its
  typed field, read-only, which pages open here, and words; never a call, a schema or a role.
  Lowering a kind asks first. Corrections come before the packaged fragment and the tool's
  reading, and Reset removes them. Export saves the full contract in the fragment format, built in
  the browser; Import reads one back and the tool checks it. The browser cannot write on the NAS,
  so this proposes Atrium UI's own RPC service (four administrator-only methods), its first
  backend code; a per-administrator store with no backend code is the alternative, listed for the
  owner to choose.
- **Q:** the owner: "We are not releasing version 8 without this feature. I can't give the users
  atrium UI without supporting plug-ins. No one will use it." **Decision:** plugin pages (D14) are
  required for v8.0.0; the release checklist gains row 9. The tool is written in Python 3 with
  `yaml.safe_load` and `polib`, as OMV's own `omv-mkworkbench` is, so it needs nothing new on the
  NAS. The build starts with the tool, which needs no rule change; the interface's part waits for
  the owner's approval of the rule changes in the design, section 8.2.
- **Q:** the rule changes for plugin pages (UI-4, UI-10, AGENTS rules 6 and 7, D1 for Atrium UI's
  own RPC service, and signing through apt with `dpkg --verify`). The owner: "Yes, I approve", and
  "I don't think we should call it contracts in the UI for users to see, will need something more
  identifiable and relatable, but ultimately yes, it's a contract". **Decision:** the changes are
  made in the rules. Users see "Page setup": the tab Add-ons > a plugin > Page setup, the files
  `<package>.page-setup.json`, the `AtriumUi.*PageSetup*` methods and the tool's messages.
  "Contract" and "fragment" stay the words of the design and the code.

## 2026-12-21 — The plugin pages tool, slice 1 (implementer's decisions)

The tool `omv-atrium-ui-plugins` is in `tools/plugin-pages/`; its two formats are in
`web/packages/spec-api-omv/src/plugin-index/`. These decisions were taken while building it, each
on the design's rule that when the tool is unsure, the stricter result wins. Each is in
[plugin contracts](design/plugin-contracts.md).

- **Checks 3 and 4 hold per page.** A page that calls another package's service, or has a part
  the renderer does not know, stays classic; the plugin's other pages still open. Only the calls
  of the pages that open reach the index. A plugin is published when one page that is not only a
  menu page opens.
- **Links.** A link with an item must go to a page that opens here; a link without one may go to
  a classic page, by its literal address. Links to a core menu group (`/services`) open the
  interface's own page. Every other link keeps the page classic.
- **Addresses.** `/add-ons/<plugin>/<slug>/<item>`: the third segment fills a route's one
  parameter. Two parameters, or query parameters, keep the page classic.
- **`formDialog` actions keep their page classic** in this slice; the task named `url`,
  `request` and `taskDialog` only. This keeps the ZFS pools, datasets and snapshots pages and the
  Podman images page classic.
- **A background process (`execBgProc`) is destructive only when a page runs the call** from an
  action, a button or a save, not when a page only reads a list in the background.
- **A method that checks no parameters** gets a request schema of exactly the parameters its pages
  send. Two datamodels, a datamodel named at run time, or one the tool cannot read keep the pages
  classic.
- **Corrections carry `pluginVersion`.** Names missing in a correction for the installed version
  refuse it whole; names missing after an upgrade are set aside.
- **The picker calls** are fixed in the tool. `ShareMgmt.enumerateSharedFolders`,
  `UserMgmt.enumerateUsers`, `Network.enumerateDevices` and `Network.enumerateConfiguredDevices`
  are not yet in the built contract; the interface's slice adds them, or its pickers use the list
  calls already there.
- **The package must `Depends: python3-yaml`.** `omv-mkworkbench` imports `yaml`, but no OMV
  package declares it. The packaging slice adds it with the trigger; `debian/` is not changed yet.
- **CI** runs the tool in the job `build` (already required), on Python 3.13 with PyYAML 6.0.2
  (Debian 13's version) installed by hash, over OMV at `OMV_REF` and ZFS at `OMV_ZFS_REF`.

## 2026-12-21 — Page setup page, slice 3 (implementer's decisions)

Taken while building the Page setup page, the `AtriumUi` service and the tool's corrections
commands. Each is in [plugin contracts](design/plugin-contracts.md), section 8.1, "As built".

- **The route is `/add-ons/<plugin>/page-setup`;** the tool reserves the slug `page-setup`.
- **Each dialog saves at once,** one change at a time, and shows the tool's answer in words. A
  change that lowers a kind asks first, in the dialog.
- **The tool stores only what differs** from the plugin's own setup; an empty result removes the
  corrections file.
- **An older `pluginVersion` is kept,** so an imported file for an older plugin version sets
  names aside instead of being refused.
- **Export saves the page setup in effect,** not unsaved edits; import asks first when the file
  lowers a kind.
- **The tool takes a lock** for a correction, a reset and an index build.
- **The Add-ons row links Page setup only for a plugin in the index.** A plugin outside the index
  has no pages here; its Page setup still opens by address.
- **Contract drift reads the repository's own datamodel** beside OMV's.
- **Packaging is not part of this slice:** `debian/` does not install the service yet.

## 2026-12-21 — Packaging for plugin pages, slice 4 (implementer's decisions)

Taken while packaging the plugin pages tool, the `AtriumUi` service and the trigger. Each is in
[06](06-plugin-packaging.md#triggers).

- **The engine loads `AtriumUi` through openmediavault's own trigger.** `debian/triggers` has
  `activate-noawait restart-engined`, as every OMV plugin activates it (they write `activate`;
  `-noawait` is the same trigger without making dpkg wait, and keeps lintian clean). No restart in
  the scripts.
- **The rebuild trigger watches four folders:** OMV's `workbench`, `datamodels` and `engined/rpc`,
  and `plugins.d`. So an OMV upgrade also rebuilds the index.
- **A tool failure is logged and ignored.** `postinst` prints the reason and the command to run on
  stderr, writes one line with `logger -t openmediavault-atrium-ui`, and returns 0. The repository
  had no logging convention yet; this is the first.
- **`rebuild`, `enable` and `disable` take the state lock** too, so the trigger and a Page setup save
  take turns. Slice 3 took it only for corrections.
- **The entry script writes no byte code** (`sys.dont_write_bytecode`). Otherwise a root run leaves
  `__pycache__` in `/usr/share`, which dpkg does not remove. No `dh-python`.
- **The tool is `/usr/sbin/omv-atrium-ui-plugins`, a link** to the entry script beside its Python
  package in `/usr/share/openmediavault-atrium-ui/plugin-pages/`, with a manual page.
- **The state folder is made by `postinst`, not shipped,** root only (0700) with `corrections/`, so
  that dpkg does not try to remove it on `remove`. `purge` deletes it.
- **The generated index goes on `remove`** (`prerm`), not only on purge, so dpkg removes the web root
  whole and `remove` leaves no file of the interface. Only the corrections stay.
- **nginx serves only `index.json` from `plugins/`:** an exact location without `try_files`, and the
  rest of the folder is the plain 404, so a temporary file of a write is never served.
- **The container package test uses a stand-in `openmediavault` package** (version 8.6.0-1, the
  tool's synthetic core files, the same trigger interests), because openmediavault does not run in
  a container. The engine itself, the stock interface and the system log line are for the VM run;
  `tools/package-test/on-target.sh` gained those checks.
- **lintian fails on warnings too** in `make docker-deb`. The description's first line was wrapped
  to 80 columns.
- **Security goal 1 names the D14 additions.** It said "static files and one nginx location", which the
  approved tool, index file and `AtriumUi` service (owner, 2026-12-21) went past. The goal now names
  them and points to the table that weighs each one. No `UI-*` rule changed.

## 2026-12-21 — Plugin form dialogs, slice 5 (implementer's decisions)

- **`formDialog` actions open in Atrium UI.** The tool reads a table action's dialog into the
  index: its title, fields (the same checks as a form's) and its button's call (`request`,
  `taskDialog` or `url`). The slice-1 deviation ("`formDialog` actions keep their page classic")
  is replaced. Measured at the pinned refs: 103 of 175 pages open (was 102), 36 destructive calls
  (was 35: Podman's `imageDelete`, `data`).
- **A background job that says it creates or reads is not destructive by being a job** (owner's
  coordinator, review of this slice). A job run from a page whose method name starts or ends
  with pull, add, create, install, download, build, scan, check, refresh, import or backup is
  destructive only when another signal holds (a delete action, a declared confirmation, a
  destructive name, an erasing command). At the pinned refs this changes one call:
  `Podman.imagePullBg`, `data` to not destructive. No delete changed kind.
- **A form's button that opens a dialog keeps its page classic.** OMV's form page runs only `url`,
  `request`, `taskDialog`, `click` and `reloadData` from a button, so there is nothing to copy.
- **`intersectParams` sends the request's parameters that are also fields**, as OMV's dialog does;
  the index holds only those.
- **Where actions stand.** The renderer has no selection; a row is its own selection. An action
  that needs a row (an edit, a delete, `minSelected` of 1 or more, an `enabledConstraints` rule, or
  a call or dialog that reads `_selected`) stands on each row; one that needs none stands once
  above the rows, beside Add, and a menu is split between the two. In OMV's repository only
  bcache's "Clear total statistics" needs no row today.
- **The destructive confirmation is asked when the dialog's button is pressed,** over the dialog,
  with the same typed or plain confirmation as a table action. A refusal shows in the dialog, which
  keeps what was typed.
- **The dialog's button is not disabled while nothing changed** (OMV disables it while the form is
  pristine). A dialog that needs a value says so in words when the button is pressed.
- **A plugin task makes its call before the task list follows it,** so a refusal shows where it was
  asked; the plugin's pages are read again once the task ends.
- **Lists read as background tasks (`store.task`, Podman's `*ListBg`) are followed to their end**
  and their output read as the reply. Podman's published pages needed this already.
- **Podman is the mock's form dialog example** (Images > Pull image, from OMV's own repository at
  the pinned ref). QNAP is not pinned and its page needs `successCopyToClipboard`; ZFS calls a
  service of the built contract, which plugin pages may not call. A pull runs without a
  confirmation.
- **A text field's `suggestions` are offered as the reader types** (a list the browser shows), and
  a read-only text field reads as text, not as a box.

## 2026-12-21 — Plugin pages coverage, slice 6 (implementer's decisions)

- **Measured first.** At the pinned `OMV_REF` and `OMV_ZFS_REF`, 103 of 175 pages opened. The
  reasons, with the count each blocked, are in `docs/design/plugin-contracts.md` section 3.3. After
  this slice 146 open; 39 destructive calls (was 36: ClamAV's scan delete, `access`, its scan run
  and Kubernetes' resource delete, `data`).
- **A page may read named values of its address query (UI-4).** The route stays static and the
  values are not targets: they are identifiers (letters, digits, `_ . : @ -`, at most 128, no `/`),
  only the names the index lists for the page (at most four), and the address must hold exactly
  those names, else the page is "not a page". A value is read only when every link to the page is
  a link of the same plugin that gives it, and no menu entry opens the page. A value every link
  gives as the same literal (Kubernetes' `type=deployment`) is fixed in the index and never read
  from the address. A page that reads the whole query stays classic.
- **`codeEditorPage` is a text page** with its language (JSON, Python, shell, XML, YAML or none):
  read-only, drawn as text, never highlighted or run (UI-2). Any other language keeps it classic.
- **`map` applies a named filter, as OMV's `map` does** (`map('join', ':')` on `entries`). Its
  first argument must be a literal name of one of the fixed filters, not `map`, with that filter's
  number of arguments. `entries` is added to the fixed filters.
- **A `shapeShifter` column draws each value by the kind it names**; its `html` kind is drawn as
  text, never as markup (UI-2).
- **A request's `successCopyToClipboard` shows the text in a dialog first,** with a Copy button,
  so the reader sees what goes to the clipboard before it goes; nothing is copied without a click.
  Not in tasks or task dialogs.
- **`{% for %}` loops** walk a list only, at most 500 items, each in its own scope; a loop over an
  object's pairs, an `else` branch or a variable named `loop` keeps the page classic.
- **`moment(format)` is the time now in the browser,** for a starting value, with a literal format
  of date and time parts only. Any other function call stays classic.
- **A `value` modifier with `deps` is applied at the start and on each change of its deps,** as
  OMV's form does; before, it was applied only when a condition turned on, which left ClamAV's
  schedule description empty.
- **Kept classic for a rule, for the owner:** graphs (`rrdPage`, UI-10 and the 2026-11-24 entry),
  links out of the plugin and `/externalRedirect` (UI-3, UI-7), another package's service
  (`FileSystemMgmt`, `EnvVars`, `Apt`; UI-4 and check 3), an image from data and markdown (UI-2,
  UI-3), `fileInput`, and Kubernetes' settings and apply (a `datatable` field with dialogs, a
  download address, UI-10). Plain-text markdown was not built: it would change what the page says.
- **A read-only guess from how pages use a call was tried and dropped.** Marking every call the
  pages only read as read-only would have marked a call that sends an e-mail
  (`TFAEmailOtp.sendOtpByContext`). The guess stays the method name.
- **Kubernetes is the mock's example** of query pages, code pages, `entries`, loops and the new
  action marks (from OMV's own repository at the pinned ref); ClamAV's scans show `moment()` and
  the schedule description. QNAP and NVIDIA management are not pinned, so `shapeShifter` and the
  copy dialog are shown by component tests and the tool's fixture only.

## 2026-12-21 — Plugin graphs and links to core pages (owner)

**Question.** 29 plugin pages stayed classic for a rule (slice 6). Two of the reasons need only a
small rule change: graph pages (`rrdPage`, UI-10) and links to another page (UI-3, UI-7). May
plugin pages show OMV's graph images, read-only, and link to Atrium UI's own pages?

**Answer (owner).** Yes to both, with these limits:

- **Graphs (UI-10).** The picture is OMV's own graph image from `/download.php` for
  `Rrd.getGraph`, read with `GET` as an `<img>`, as the classic interface does. The transport
  module alone builds the address. The graph name comes from the checked plugin index and is
  letters, digits, `-` and `_` only; the period is one of hour, day, week, month and year. The
  Content Security Policy does not change (`img-src 'self'` already allows it). This lifts the
  2026-11-24 entry for plugin graph pages only; the core Performance statistics page stays as that
  entry says.
- **Links (UI-3).** A plugin page may link to one of the interface's own pages. The tool keeps a
  link only if it maps to a core page; the interface checks it against the route tree again and
  opens it with its router. A link it cannot match is dropped. A link to another site, the
  plugin's own web app on another port included, stays blocked: UI-7 does not change.

## 2026-12-21 — Plugin graphs and core links, slice 7 (implementer's decisions)

- **Measured.** At the pinned `OMV_REF` and `OMV_ZFS_REF`, 150 of 175 pages open (146 before); 18
  of 26 plugins are published (wbprefs is new). The UPS graphs, the two 2FA account pages and the
  wallpaper page open; diskstats' graphs and the 6 pages with `/externalRedirect` stay classic.
  `docs/design/plugin-contracts.md` section 3.4 has the table. 39 destructive calls, as before.
- **The wallpaper is not destructive.** `WbPrefs.setWallpaper` unlinks the picture only when a
  `.orig` divert exists, then runs `dpkg-divert --local --rename --remove` on the same path, which
  puts the package's own picture back. Nothing is lost: it replaces or restores the sign-in
  wallpaper. The classifier now reads exactly this case, an `unlink($path)` that the same method
  then undoes with `dpkg-divert ... --rename --remove $path`, as no erase. Every other unlink is
  read as before.
- **A graph's name is fixed in the plugin.** The tool takes `rrdPage`'s `graphs` (name and label)
  only when each name is letters, digits, `-` and `_`, at most 64, unique, and at most 16 graphs;
  a page with more than one graph needs a label for each. A `store` or a label template that names
  graphs from a call's answer (diskstats) keeps the page classic: no rule checks such a name
  against the answer.
- **One function builds the image address:** `graphImageAddress` in react-api-omv's transport. It
  checks the name again, takes the period from the fixed list, and adds the time in seconds so a
  new read is a new address. A new lint rule allows the strings `rpc.php` and `download.php` only
  in the transport module (UI-3, UI-10).
- **The graph page** shows one graph and one period at a time, Day first (the classic page stacks
  all five periods),
  with a choice of graph, a choice of period, and "Read again", which only takes a new time. The
  classic Reload button also calls `Rrd.generate`; that is a write, so it is not built. When
  `PerfStats.get` says statistics are off, the page says so and links to Monitoring, as the classic
  page warns. A picture that does not load shows "No graph yet".
- **A graph page goes by "<name> graphs"** ("UPS graphs"), so it differs from the plugin's other
  pages of the same name. The tool sets it in the page's title and its menu entry together, so the
  title and the menu always agree; a name that already says "graph" stays.
- **Links to core pages are a fixed table** (`CORE_LINKS` in the tool): OMV's address of each page
  that the interface has, mapped to the interface's route. A test reads `routeTree.gen.ts` and fails
  when a target is not a route, or when an item link and its route do not take one item each. Group
  pages and the dashboard map to the start page. md and zfs are plugins, so they are not in the
  table. A plugin's own route is matched first.
- **The app opens a core link only through the router,** and only when `isOwnPage` knows the
  address with the item filled in. A link it cannot match is not drawn, and a Cancel with
  such a link goes back in the browser's history, as a Cancel without a link does. An item fills the one `$` segment only when it is a plain identifier or
  a UUID.
- **A Cancel or Back to an OMV page the interface does not have is left out, not the page.** Only
  a `url` button without a confirmation; the tool adds a note ("its button Cancel is left out").
  Any other link to such a page, a `successUrl` to one, and every `/externalRedirect` keep the page
  classic. The 2FA pages lose their Cancel to `/account`; the forms still save.
- **The mock** shows the UPS and wallpaper plugins in the default scenario. Its `download.php`
  answers only `Rrd.getGraph`, with a picture it draws in the browser (no third-party address), and
  a 1x1 picture in the tests.

## 2026-12-23 — The release candidate on the owner's server, row 9 (owner)

The owner asked on 2026-12-23 to install the release candidate on their own server for row 9 of
the release checklist: an owner exception to ground rule 2 of `docs/07-implementation-plan.md`,
so that the check runs on real hardware with the owner's own plugins and data. The result there,
before slice 8: 7 of 14 plugins and 54 of 88 pages open in Atrium UI.

## 2026-12-23 — Compose plugin pages, slice 8 (implementer's decisions)

- **Source.** openmediavault-compose 8.2.10 from its public repository, commit
  `2c45df80e102fd532e8e24a321274c7c7b58415b` (the repository has no tags), read only.
- **Measured.** Compose: 28 of 29 pages open (8 before). At the pinned `OMV_REF` and
  `OMV_ZFS_REF`: 151 of 175 pages (150 before) and 40 destructive calls (39 before); bcache's
  `cache` page opens, and its `bcache.deleteCache` is `data`. 18 plugins published, as before.
  `docs/design/plugin-contracts.md` section 3.5 has the table.
- **HTML columns are text.** A pure function (`plugins/htmlText.ts`) takes the characters out:
  tags dropped, the content of `script`, `style`, `template` and `noscript` dropped, a line for
  each break or block, named and numeric character references read (control characters dropped).
  It never parses markup into a document, so the Trusted Types policy is not touched. The cell
  draws each line as text. A link's words stay and its address goes, so compose's port links read
  `8080:80/tcp`. A link whose words only say that it is a link (compose's terminal `link`) goes
  whole: without its address the word promises something that is not there, and an empty cell
  is not shown. Compose's action icons (up, down, pull, logs, build and others) are mapped to
  the interface's own icons, and a `chip` column's `map` now gives the plugin's own words for a
  value ("Up" for `UP`); before, the renderer showed the raw value. No markup is mapped to a chip: compose's HTML
  holds only breaks and links, so there is nothing to map.
- **The code field** is a new `CodeField` in react-ui-components, on `TextareaField` (new `code`
  and `aside` props): mono, `wrap="off"` so indentation reads and a long line scrolls sideways,
  14 lines tall, growing to 32. Its language is named beside the label in words ("YAML",
  "Shell"); `none` names nothing. It takes the whole row, label above, in a form and a dialog.
  The Tab key is not captured, so the keyboard is never trapped. OMV's syntax check runs on save
  in the plugin's PHP, as before (the mock does not run it).
- **The folder chooser** is built, because `FolderBrowser.get` exists in OMV (admin only,
  read-only, it refuses `..`). It is added to the contract with its datamodel, and the request
  schema refuses `..` too. The chooser is a panel under the field, not a dialog, because compose's
  folder fields are inside dialogs. It reads one folder at a time and builds the path only from
  names it listed, as OMV's field writes it (`srv/compose/`). The path stays a text field too.
- **Groups.** `UserMgmt.enumerateAllGroups` is a core picker and is added to the contract,
  removed from `EXCLUDED.md`'s "not needed" row: `getGroupList` lists only the groups that are
  not system groups, and compose defaults to `root` and asks for `users`. The owner reviews this
  change of `EXCLUDED.md`.
- **A table link to another site or to OMV's download page is left out, not the page.** Compose's
  Download log actions and its wiki and documentation links would have kept 5 pages classic. A
  table action whose only run is a link to `/externalRedirect` or `/download?...` is dropped with
  a note, and a menu left empty goes too. This follows UI-3 as written ("a link it cannot match is
  dropped, never followed"), and the rule text does not change. It changes the slice 7 decision
  that every `/externalRedirect` keeps its page classic; it opens bcache's `cache` page as well.
  The home pages of filebrowser, owntone, photoprism and wetty stay classic: their link to the
  service's own web page is a form's button, not a table action. ZFS `pools` stays classic for its
  link to `details`, whose address holds two values.
- **A task's `successUrl` back to its own page** opens: when the task ends, the page reads its
  rows again, which is what the link does on OMV. Any other `successUrl` keeps the page classic.
- **An operator OMV does not know is never true.** Compose's settings write `truty`; OMV's
  constraint service gives `undefined` for it, so the field's condition never holds. The tool
  reads it the same way and adds a note.
- **Destructive reading.** A leading `do` is read past, and a job whose name starts with a
  reading verb (find, get, list, enumerate, show, inspect, stats, logs, preview) is not
  destructive by being a job; a reading verb counts only first, so `doCommandList` stays `data`.
  A lone quoted `'prune'` or `'rmi'` counts as an erase only when the method names a container
  tool. Compose calls whose kind changed: `doFindFreePorts` (was `data`), and, among the calls the
  new pages make, `doImportExistingFolder`, `doImportExistingOne`, `doImportPortainerStacks`,
  `doPreviewImportFolder`, `getJob` and `setJob` read as not destructive. `doDockerVolumeCmd`
  stays `data`. No call at OMV's pinned refs changed kind.
- **Per request, after review.** Compose runs most buttons through general calls that take the
  command as a literal, so Logs and Inspect asked for a typed name. Now a request that passes a
  literal command to a `service` or `data` call carries its command's reading in the index
  (`effect`: read, run, `service` or `data`), and the confirmation follows it. The call keeps
  the worst case for Page setup. Compose: 48 such requests, 19 read, 13 run, 6 `service`, 10
  `data`. `up -d --remove-orphans` reads as `service`, not run: it removes the containers that
  are no longer in the file (their volumes stay). A declared question always shows; a typed
  name only for `data`. Rule and table: `docs/design/plugin-contracts.md` section 3.2.
- **Whole calls re-read, after review.** `restartDocker` and `doDownAll` are `service` (a new
  rule: named for stop, down, kill, pause, restart or shutdown, and no erase seen).
  `enableDockerRepo`, `doHubPush` and `doTag` are not destructive (enable, push and tag join the
  names that add). `clearCacheFiles` is not destructive: it removes the plugin's own list cache,
  rebuilt on the next read; the rule is narrow, so bcache's `clearCacheStatistic` stays `data`.
  `reinstallDocker` stays `data`: it purges the Docker packages, and a purge runs the packages'
  own scripts, which the tool does not read. `doJob` stays `data`: a job can run the plugin's
  prune script. `doGit`, `importChanges`, `doRestore`, `doPrune` and the deletes stay `data`.
  Compose: 23 destructive calls (27 before): 1 `access`, 2 `service`, 20 `data`. The golden file
  at OMV's pinned refs did not change.
- **The example page stays classic.** Its image column's address comes from the answer
  (`/assets/composeImages/<name>`, downloaded at run time into OMV's web root), not a fixed
  packaged file (UI-3).
- **The mock** shows compose in the default scenario with scrubbed answers (`composeAnswers.ts`):
  four compose files, their containers, services, images, networks, volumes, stats, ports,
  configs, a Dockerfile, two scheduled jobs, backups and the settings. Up, stop and down change a
  file's status. `FolderBrowser.get` answers a small tree on the mock, so the chooser can go down
  and up.

## 2026-12-23 — Real-data layout fixes, slice 9 (implementer's decisions)

The owner's server showed what the mock hid: tables cut off at the frame's edge, row buttons over
the chevron, a "Used for" column six lines tall, the index column left as a dashed sketch, NVMe
sticks one under another, and a host name broken inside a word. Each is fixed in the shared part.

- **A table chooses its layout by measuring, not by a width.** `Table` measures its table at its
  narrowest (min-content: each column at its own minimum width or its longest word) after every
  render and on every size change (`table-fit.ts`), and takes the first layout that fits: the
  columns with the row's actions as buttons; the columns with the actions in one menu per row;
  the stacked blocks. Under 40rem it always stacks, as before. The frame carries `data-stacked`
  and `data-row-actions="menu"`; the `stacked:` and `unstacked:` variants (css-ui-style) replace
  `@max-[40rem]:` and `@min-[40rem]:` in every table. A table never scrolls sideways to show a
  column any more; the scroll frame stays only as a safety net. Going back to columns needs 16px
  to spare, so a page scroll bar that comes and goes cannot make a table flip.
- **Stacked in a wide frame, the lines flow into columns** of at least 15rem, the title across
  them and its status at the end. A stacked row is not a thin strip down a wide card.
- **`RowActions`** (react-ui-components): neutral buttons on one line, one "…" menu with the same
  words when the columns are short of room, a line of buttons again when stacked. The menu item's
  accessible name is the button's, and a dialog opened from the menu returns focus to its trigger.
  Used on the ZFS pool's and the RAID array's disks. The tables whose rows already had a menu
  (self-tests, copy jobs, shared folders) keep it. The room kept for the chevron grew from 1.5rem
  to 2rem, so a button never touches it.
- **`CellList`**: a list in a cell shows two lines and "Show 4 more", which opens the rest in
  place (`aria-expanded`). Three lines are shown as three: a button would take the third's place.
  Used for the Disks page's "Used for".
- **Values that read wrong broken stay on one line** in the columns (`TableCell nowrap`; numeric
  cells too). Long model names wrap at most two lines (`line-clamp-2`, the full name as the title),
  so a 200-character model no longer makes a row ten lines tall.
- **Column minimums trimmed** where a table stacked at 1280px only by a few pixels: Disks (model
  11rem, health 9rem) and Shared folders (name 9rem, status 7rem, path 22 characters). Both now
  keep their columns at 1280px with the default mock and stack at 1024px.
- **The index's arrival plays only while it arrives.** Cause: the arrival was CSS animations with
  a hidden first frame (`both`), applied to the index for good. A browser starts such an animation
  again whenever its element comes back into rendering (the column hidden under 1024px and shown
  again, a page zoom, a full-page capture), and does not move it on while the page is not drawn; the
  index then showed its first frame: the masthead's lines as dashes and every page transparent.
  Now `NavIndex` wears `data-arriving` for 900ms after it mounts and the animations are keyed on
  it, so nothing can start them later. A unit test, a stylesheet test and a browser test (the
  column hidden and shown again) cover it.
- **NVMe sticks stand side by side**, one board column each, their words under the slot as a bay's
  are under the bay. The board has up to four columns when there are more sticks than bays; more
  wrap to a new row.
- **`PictureName`**: a name in a picture wraps only between words and after `.`, `/`, `-`, `_`,
  `@` or `:`; a part too long for its line ends in an ellipsis, with the whole name as the title.
  Used in the flow, copy, delete, ports and firewall pictures. The flow picture's name is 1.25rem
  wider than its drawing, so "nas.localdomain" breaks as "nas." over "localdomain".
- **A picture's name never widens the page.** The flow picture's name is as wide as its words, up
  to 1.25rem wider than the drawing. The last thing's name grows back over the cable only, so it
  never passes the picture's end. A first version widened every name both ways, and at 320px the
  NAS's name pushed the page 6px past the screen (CI: two network specs).
- **A row's hover is its area's colour, quick and small** (owner, 2026-12-23, on the real server:
  the sweep was still running two rows after the pointer had left it; then: "add some excitement
  with colour", quick, subtle movement and scaling). Every row that opens something (every table,
  list row and picker row, `src/rows.css`) now takes its page's area wash under the pointer: new
  tokens `area-<name>-hover` (13% of the area's ink in light, 17% in dark), audited in both themes
  for the title, the line, a link, the area's ink and a caption, on the page and on a card (all
  text pairs 4.70:1 or more). Pressed, the row takes the area's fill. The row's icon takes the
  area's ink and grows to 1.05; the chevron takes the area's ink and moves 2px. New motion tokens:
  `duration-hover-in` 120ms on the enter curve and `duration-hover-out` 80ms, both 0 under reduced
  motion, where the hover is the colour alone. The fill only fades, in place; nothing changes
  layout. Keyboard focus shows the same colour (wash, icon and chevron ink) with no movement; the
  ring tells it from hover. Selected keeps its Racing blue tint and a checked box, so hover,
  selected and focus stay three different looks. A fast pointer pass in the browser (25ms a row)
  never lit more than 2 rows at once on Disks, Users or Shared folders. The System map's target
  fill and chevron now appear at once (no sweep, no slide); its wire trace is the row in focus and
  stays as it was. Rules: visual foundation 7.1 and 7.2, style guide 3 and 5.2, design language,
  colour-theory skill.
- **Mock**: the scenario "Disks: twins, long, right-to-left and markup-looking models" also has a
  second NVMe with a long model name and a memory card with six partitions, for the long "Used
  for" list and the two sticks on the dashboard's drawing. The default scenario is unchanged.

## 2026-12-23 — Real snapshot space (owner)

- **Scope.** The owner kept three items from the WebZFS lessons: show ZFS's own note on a pool,
  flag a check that is overdue, and show the real space snapshots hold. This entry is the third.
  SMART monitoring being off and the plugin-call-guard decision are not part of this work.
- **The defect.** A file system's snapshot section said "N snapshots, holding X", with X the sum
  of each snapshot's own `used`. That figure counts only the blocks no other snapshot keeps, so
  space that two or more snapshots share was in no figure. A folder deleted after two daily
  snapshots showed almost nothing, while both together held the whole folder. The delete dialog
  of a file system had the same sum. Each row's "Holds" and the delete dialog of one snapshot
  stay: a snapshot's own `used` is what deleting it alone frees.
- **The contract.** A pending openmediavault-zfs change (branch `dataset-space-breakdown`) adds
  `usedbydataset`, `usedbysnapshots`, `usedbychildren` and `usedbyrefreservation` to each
  file-system and volume row of `Zfs.listPools`, not to pool rows. The contract has them as
  optional integers; the plugin at the pinned `OMV_ZFS_REF` sends none. `tools/contract-drift`
  checks request schemas only, so it does not flag them, and the pin stays.
- **No version check.** A field present is used. Absent, the page states no total: the count, and
  with two or more snapshots the rule that shared space is freed only when all of them are deleted.
  The delete dialog of a file system then gives only the count.
- **Its space.** With the fields, the file system's page lists what its `used` is made of: its own
  files, snapshots, file systems inside (when there are any or they hold space) and a reservation
  (when it holds space).
- **The mock.** The new story `zfsSnapshotSpace` has the mirror `tank` with `tank/media`, whose
  three daily snapshots share 1.5 GiB. Its rows carry the four fields. The other zfs* stories keep
  the plugin as released, without them. The default story has no ZFS plugin: giving it a pool
  takes two of its empty disks and changes 34 tests of disks, S.M.A.R.T., wiping, RAID and Add
  storage, so that is left for its own change.

## 2026-12-23 — ZFS slice C, scrub overdue (implementer's decisions)

- **The rule** is one pure module, `zfs/zfsScrubAge.ts`, used by the ZFS list, a pool's page and
  the dashboard. Overdue: the last scan that ended is older than `SCRUB_OVERDUE_DAYS` (35): Debian's
  zfsutils-linux cron, which the plugin imports as a scrub job, runs on the second Sunday of each
  month, and 35 days allows one missed weekend. `lastscrub`'s date can be the end of a rebuild
  (contract, `ZfsObject`); the last scrub is then older still, so the rule holds. A running or
  paused scrub, a canceled one (the plugin gives only the date it stopped), "Never" and a date this
  page cannot read are never overdue. "Never" reads "Not scrubbed yet": the plugin gives no
  creation time, so a new pool cannot be told from a neglected one.
- **The dashboard reads `Zfs.listPools` once per visit** when the plugin is installed, on the ZFS
  pages' own cache entry, never polled. This widens P14, which allowed the dashboard only
  `getPoolStatus`; on the test VM none of the plugin's reads moved the member disks' I/O counters
  (2026-11-22). A pool with a row by state gets no scrub row: that is the worse news, and a scrub
  can be refused until it is fixed. A failed list read adds no row and does not change the answer.
- **The mock** shows `zfsScrubOverdue` (tank 48 days, backup 3 days). The hand-written stories'
  scrub dates are counted back from this computer's clock, and a scrub finished in the mock ends
  now, so they stay as old as they say. The captured stories keep the captures' time
  (2026-11-21): from 2026-12-26 on, `zfsDegraded` and `zfsReplaced` read as overdue on the mock.
  The tests that render them pin the clock to 2026-11-23 (`src/test/zfsClock.ts`, and Playwright's
  clock in `e2e/zfs.spec.ts`), so they mean the same on any day. A run with the clock on 2027-03-01
  passed; without the pin it failed.

## 2026-12-23 — ZFS in the default mock story (implementer's decisions)

- **Why.** The owner checks visual work only on the default story ("Administrator") of the mock,
  and it had no ZFS plugin, so none of the three ZFS slices showed there.
- **What it has now.** The plugin, so ZFS is in the menu. Pool `tank`, a mirror, ONLINE, scrubbed 4
  days ago, with ZFS's features note (slice B) and `tank/media`, whose three daily snapshots share
  1.5 GiB, with the four `usedby*` fields (slice A). Pool `backup`, one disk, ONLINE, last scrubbed
  48 days ago: "Scrub overdue", and the dashboard's one attention row (slice C). Every date counts
  back from this computer's clock, so tank never ages into overdue. Everything else is unchanged.
- **Disks of their own.** The pools are on three new hard disks, sde and sdf (tank) and sdg
  (backup), after the VM's six, with serials 0007 to 0009 (sr0 has 0006). They are in the disk
  list, the drive kinds and the disk-health check. sdb to sdd stay empty, so the tests of disks,
  wiping, RAID, Add storage and file systems that use them keep their meaning (earlier, a pool on
  sdb and sdc broke 34 of them).
- **Tests.** The "not in the menu when the plugin answers 404" test moved to `zfsNoPlugin`. Counts
  that include the new disks and file systems changed: Disks 9 rows, S.M.A.R.T. 9 disks, Add
  storage 6 unusable disks (with the pool reasons), File systems 6 (tank is the fullest, 63%). The
  shell's "classic page calls nothing" test waits for the dashboard's last reads (each pool's
  disks) first. New tests: the default story's pools, disks, note, space and scrub ages in the
  mock; its Disks rows; its ZFS list; its dashboard's one row.
- **A clipped name in the drawing of the NAS.** With eight bays at 390 px, the NVMe stick's name
  ("nvme0n1") was wider than its column and cut off at both ends. A name wider than its column now
  starts at the column's start and runs on into the gap (`items-center-safe` in the shared
  `NasFront` label); a name that fits stays centred.

## 2026-12-23 — One place for the classic interface, slice 10 (owner)

The owner: "the 'open in classic interface' link is so heavily repeated in the app, that it is
becoming white noise. Can we come up with a better way to present this that isn't appearing in so
many locations and is in a consistent place to access the original interface."

- **Decision.** "Classic" in the top bar, always right before the account menu, opens the page the
  reader is on in the stock interface, in a new tab. A page with no stock page opens the stock start
  page, and its name says so. The word shows from 1024px, the external mark alone from 640px; under
  640px the account menu has the item instead ("Open this page in the classic interface"). It is a
  `plain` control like its neighbours, with no new colour (`TopBarClassicLink`, style guide 5.1).
- **One source of truth.** `navigation/classicPage.ts` maps the current path to the stock page: a
  short table of precise sub-pages (SMB's settings, the Disk health tabs, the firewall rules), then
  the menu's own `classic` path for the entry the page belongs to (an item's page takes its list's),
  then, for a plugin page, the address the checked plugin index gives (its own, else the list it
  belongs to by slug, else the plugin's main entry), else the start page. Its unit test holds every
  footer link's old target, so none was lost. Certificates opens on the TLS tab, as the page does.
- **Removed**: the footer link of 28 pages, including the services' "More settings" line
  (Disks, Date and time, Power, Proxy, Updates, Firewall, Scheduled tasks, Plugins, Users, Groups,
  ZFS, RAID, System logs, File systems, Shared folders, Disk health overview and self-tests, Rsync
  jobs, Interfaces, an interface's page, General, Notifications, Web interface, Certificates, SMB,
  NFS, the Rsync server and every plugin page), and the dashboard's welcome link and shortcut. 58
  strings went and 28 came in (`classic.*`, `classicTask.*`). A footer line that names what is
  missing stays as plain text.
- **Kept inline**, each for a task this interface cannot do yet, named for the task, with the
  external mark:
  1. ZFS pool: "Schedule scrubs". ZFS file system: "Schedule snapshots"; a volume: "Manage ZFS
     volumes".
  2. File systems: "Discover ZFS file systems" when OMV does not know some.
  3. Blockers and "used by" lines, only when this interface has no page for the thing in the way:
     "Manage file systems", "Manage RAID arrays", "Manage ZFS pools", "Move shared folders".
  4. Who can open a folder (shared folder, user and group pages, behind the "why"): "Set file
     permissions".
  5. Users and groups: "Add SSH keys", "Change their groups" (a system group gives administrator
     control), "Open this user" and "Open this group" (a name that matches "add").
  6. Home folders: "Move home folders". NFS with no version set: "Choose an NFS version".
  7. Rsync server, a folder this page cannot save: "Change these settings".
  8. System logs: "Set up remote logging". Monitoring: "See performance graphs".
  9. Plugins, after installing one with no pages here: "Open its pages".
  10. Dashboard, needs attention: "Restart the NAS", "Check SMB settings", "Manage ZFS pools".
  11. A menu page only the stock interface has: "Open Performance statistics".
  12. Sign-in, a second step this interface cannot do: "Open the classic sign-in" (no top bar
      there).
  13. A password field on HTTP: "Turn on HTTPS" (UI-12).
- **Index entries keep their tag**: the menu, the command palette, plugin navigation and Page setup
  keep "Classic" with the external mark. An Add-ons row for a plugin with no pages here now opens
  the stock interface from its name, with the same tag, in place of "Open in the classic
  interface".
- **Now own pages.** "SMB allows a NAS name of at most 15 characters" links to General ("Change the
  hostname"), and an Rsync job's SSH key help links to Certificates ("Open Certificates"), each in a
  new tab so the form in progress stays. Both pointed at the stock interface for things this
  interface does.

## 2026-12-23 — Plugin page polish, slice 11 (implementer's decisions)

The owner's server showed four faults on plugin pages, clearest on the QNAP plugin's overview
(openmediavault-qnap 8.0.26): gauges at a different place in each row, "Level" said twice, rows
titled "Entry 1", "Entry 2", and "Locate" and "Stop locate" drawn as the same triangle. Each is
fixed in the shared renderer, so every plugin page gets it (plugin contracts, section 3.6).

- **Gauges have a place of their own.** A level (`progressBar` column) was a fact in the row's
  flowing fact list: its place moved with the width of the facts before it, and its term "Level"
  stood before a bar that said "Level" again. Now it is a meter (style guide 5.6, the
  `CapacityMeter` of the library) in a slot of one width in every row (20rem from 640px), after the
  row's state and before its actions, so the levels line up down the list; under 640px it is a line
  of its own, from the title's edge. Its column name shows once, as its caption. The figure is the
  plugin's own text ("47 °C, full speed at 70 °C"), which the old bar dropped for a bare
  percentage, and past the plugin's warning threshold the gauge adds a Warning label, as OMV's bar
  turns orange. A level inside a `shapeShifter` cell stays in the facts with no caption.
- **Row titles are read in the renderer, not written by the tool.** What names a row is in the
  row's data, which exists only when the page reads it. Reading it in the renderer also gives the
  titles to indexes already written on a NAS, with no rebuild and no change to the index format.
  The order is the plugin's own row name, then the first text column with a value in the plugin's
  order of columns, then the fields that name things (`name`, `label`, `title`, `device`,
  `devicefile`, `description`, `id`), then the first short text, then "Disk 3" from the page's
  title, then "Entry 3". The columns come before the name fields on purpose: QNAP's overview gives a
  fan group's name in "What" and its sensors' names in "Sensor"; with `label` first every group
  would be titled "Fan power".
- **Action marks come from a fixed table, then from the verb, and one verb has one mark per page.**
  The old table knew 56 names and drew everything else as a triangle. The new one
  (`actionIcons.ts`) reads OMV's own icon names as the MDI names they stand for and maps 112 MDI
  names, retrying a name without its style suffix. An action with no known icon takes the mark of
  the verb its words start with, then of its method name. Over one table, a later action whose mark
  another verb holds takes its own verb's mark, else a plain spare mark (a dot, a diamond, a
  hexagon); it never falls back to "run", which would say something false. Every mark has its own
  glyph (a test checks it), and opposite actions differ in shape. QNAP's Locate and Stop locate
  show the plugin's own lit and unlit bulbs; md's Check, Repair and Stop, which declare no icon,
  show a check, a wrench and a square. Over the 28 plugins read (OMV's 26, ZFS, compose and QNAP)
  no page has two verbs on one mark.
- **The mock has the QNAP plugin.** Its index entry is the tool's reading of the plugin's own
  source at 8.0.26 (12 of 12 pages open), and `qnapAnswers.ts` answers its calls with the shapes of
  its PHP and made-up readings for a four-bay NAS with an M.2 card: no serial numbers, host names
  or addresses. The ZFS plugin's pages are not in the mock: its default story has no ZFS plugin,
  and the ZFS pages of this interface are its own.

## 2026-12-23 — Plugin graphs on the dashboard (owner)

The plugin dashboard items include openmediavault's graph pictures (the plugins' `rrd` widgets,
such as QNAP's temperature and fan speed histories). UI-10 allowed those pictures only on a
plugin's graph page. Asked whether they may also show as dashboard items, the owner answered "go
ahead".

- **Decision.** UI-10 gets one sentence: the same pictures, within exactly the same limits, may
  also show as a plugin's dashboard items. Nothing else in the rule changes: the transport module
  alone builds the `/download.php` address, for `Rrd.getGraph` only, from a graph name the checked
  plugin index gives (letters, digits, `-` and `_`) and a period from the fixed list.
- **What the dashboard adds of its own.** A picture is read once a visit and never on a timer, so
  the dashboard does not keep an idle session in use (UI-14). The pictures are for administrators,
  as on the graph pages.

## 2026-12-23 — Plugin dashboard items, slice 12 (implementer's decisions)

The owner: "The Dashboard gives me no way to see any of the plugin dashboard items, nor do I have a
way to surface dashboard items on offer." The design was decided before the slice: the tool reads
the plugins' dashboard widgets into the index, the dashboard shows a card per plugin in an Add-ons
area, a "Choose dashboard items" page sets what shows and in which order, the choice lives in OMV's
per-user store, and a notice names new items. The decisions made while building it:

- **Five kinds open; the rest stay classic, with the reason in the index.** Gauges (`gauge`,
  `advanced-gauge`), tables, tiles (OMV's grid), single figures and graph pictures open. Doughnut
  charts, `text` widgets (markup, UI-2), stores read from a file, calls that start a task or answer
  with links, calls of another package and templates the tool does not read stay classic. Over the
  mock's plugins, 15 items open and 3 stay classic: compose's terminal links and Kubernetes' two
  doughnut and resource widgets. Over OMV's repository and ZFS, the golden summary gains the UPS,
  md and ZFS items, and the page count is unchanged (151 of 175).
- **The chooser is under Account, for administrators.** The choice is the person's own, kept in
  their store, so it belongs with "Your account". It is for administrators only, as the dashboard's
  sections and the plugins' reads are; a normal user's dashboard is unchanged. The classic
  interface's own page for it is `/#/dashboard/settings`, which "Classic" opens.
- **Atrium UI's sections join the choice.** "Live usage", the system map, the disk temperatures,
  the Add-ons area and "Shortcuts and System" can be moved and, except the Add-ons area, turned
  off. The answer and what needs you stay at the top and cannot be turned off: they are the
  page's reason to exist.
- **Moves are buttons.** Each row has Move up and Move down, which stay focusable at the ends of
  the list, so a keyboard keeps its place. There is no drag.
- **The stored value holds ids only.** `atriumui_dashboard` is
  `{"v":1,"order":[…],"hide":[…],"show":[…],"seen":[…]}`: Atrium UI's section ids, `plugin:<id>`
  and the widgets' UUIDs. No title, description, reading or backend text goes in (UI-13), and a
  value this version cannot read is no value. Ids of a plugin that is not installed now are kept
  when the value is written again, so a plugin taken off and put back keeps its place.
- **The first look comes from the classic choice, in memory only.** With nothing stored, the plugin
  items in `dashboard_widgets` are on and count as shown; every other item is new, so the notice
  appears once. Nothing is written until Save or Dismiss (UI-4), and the disk kinds' writes keep
  their own key.
- **Reads.** Each item reads its call through the plugin index (the transport checks it); items
  that read the same call share one read. An item with a reload period reads again as a background
  read (UI-14), every 5 seconds at the most. "Try again" is a foreground read.
- **Look.** A plugin's card takes its menu area's hue and icon and its name; the items lose the
  plugin's name in front ("QNAP fan power" is "Fan power" in QNAP's card). Gauges stand side by side
  as rings; a tile's state is a status label with the plugin's own words ("Running"), never a
  coloured ground (style guide 3.10). A table shows at most 12 rows and says how many more are on
  the add-on's page. Compose's image column shows as text through the HTML reader. A card with a
  table or a graph takes the full row on a wide page; in half of it the table stacks and the
  picture shrinks. A stacked table cell now breaks a long value with no space (an image name, a
  path) at its column's edge, in the shared table, for every table.
- **The mock.** The default story's store holds a classic choice with two of openmediavault's
  widgets and three plugin items (QNAP's fans and temperatures, compose's containers, the UPS
  battery), so the Add-ons area and the notice show on `pnpm dev:mock`. The mock answers
  `Compose.getContainers` and `Nut.getVariables`, and draws QNAP's two graphs. The UPS plugin has
  no graph widget: its dashboard items are its battery gauge and its information tiles.

## 2026-12-23 — Subtler corners (owner)

The owner, showing the Proxy form with a change waiting (switches, Host, Port, User name and
Password, and the "1 change not saved" dock): "can you make corner radii a little more subtle". The
inputs and buttons read as near pills and the dock as a large rounded slab.

- **Decision.** A little more subtle, not square. `--radius-sm` 6 to 4px (checkboxes, inner marks),
  `--radius-md` 12 to 8px (controls), `--radius-lg` 20 to 12px (cards, dialogs, the save dock,
  menus, popovers, toasts, tiles). The squircles keep the 2026-11-24 proportion: 16 to 11px and
  30 to 18px. Switches, meters, rings and count badges stay round.
- **Chrome follows the utilities.** The save dock, the scan line, the copy job's sticky panel, the
  drive card, the empty-state pictures' grounds and their skeletons took `rounded-lg` (round, no
  squircle) and now take `rounded-card`; picture insets and icon tiles took `rounded-md` and now
  take `rounded-control`. `rounded-e-control` (a field's end button) and `rounded-e-card` (the
  drawer) drew nothing, because Tailwind's edge utilities only read `--radius-*` keys; css-ui-style
  now defines them.
- **Pictures keep their proportions.** The drawing of the NAS and the ports picture used the
  control and card radii for parts of the drawing; they now name their old values, so the drawings
  do not change with the interface.

## 2026-12-23 — One question when leaving (owner)

On the real server, with one unsaved change on the Proxy page, the owner confirmed the app's "Leave
without saving?" and the browser's "Leave this page?" prompt came on top: "how many times do I have
to click a dialog, it should be 1".

- **Cause.** After an update replaces the interface's files, the next page's code is no longer
  there. The router then reloads the whole page to fetch the new files, and the page being left
  still held the browser's prompt. A browser test reproduces it by refusing the next page's script
  once.
- **Decision.** One question per leave. Once the person says "Leave" in the app's dialog, the
  browser's prompt is off for that leave; it is on again when the page stays (another address of
  the same page) or when the person is asked again. A leave the app cannot see (a reload, closing
  the tab) gets the browser's prompt only. `LeaveGuard` is the only place that asks on leaving.

## 2026-12-23 — Livelier row hover (owner)

The owner, about the new row hover on the real server: "the UI/UX equivalent of valium". The wash
was too faint and the row too calm; earlier the same day they asked for "excitement with colour",
quick, with subtle movement and scaling.

- **Colour.** The area's hover wash rises from 13% to 22% of the area's ink in light and from 17%
  to 26% in dark. The title takes the area's ink on a card and its deep ink on the page, where the
  ink alone is 4.1 to 4.3:1 on the wash in light. Pressed is a new step, `area-<name>-pressed`
  (25% and 28%): the most that keeps a row's secondary words at 4.5:1. Every pair is in the audit.
- **Motion.** The row's icon grows to 1.08 (from 1.05) and the chevron moves 3px (from 2px). The
  timing stays 120ms in and 80ms out, transform and opacity only; reduced motion keeps the colour.
- **No leading bar.** The proposed 3px bar on the row's leading edge is item 13 of the owner's list
  of generated-look habits (style guide 10: "a coloured left edge … on rows"), so it is not drawn.
  The stronger wash and the coloured title carry the change instead.
- **Coverage.** Every row that opens something already uses `RowLink`. The pickers' rows had their
  own neutral fill and now take the area's wash too. Rows that open nothing (QNAP's bays, the
  plugins list, the updates list, the dashboard's plugin tables) keep no hover, even with buttons in
  them, so a hover never promises a click.

## 2026-12-23 — One plain usage meter (owner)

The owner, on a real file system row at 8% full (two thin slivers and then grey blocks): "I'm sure
these segments are supposed to mean something, but I have no context."

- **Decision.** The twenty segments of 5% (2026-11-27) go. `SegmentBar` keeps its name, its props
  and its words, so no caller changes, and draws what the capacity meter draws: one rounded track,
  one fill in the usage blue, the status stroke only on the part past a crossed warning level, with
  its word. The warning level is a thin tick in the body ink across the track that reaches past it
  above and below; in a row and on a page its value is written above it, in a cell it is the tick's
  tooltip, and the meter's words carry it everywhere. A value above 0 shows at least 4px.
- **The two meters stay two components.** They now draw the same thing, but `SegmentBar` is one
  percentage against a warning level at one fixed width per size, so the rows of a table line up,
  while `CapacityMeter` takes any amount of any maximum and has the "no reading" and loading forms.
  Merging them would change every caller of both.
- **The tables' overrides went.** The File systems, RAID and Shared folders tables made the bar's
  figures wrap under it in a narrow cell; the cell size now wraps by itself.
- **The plugin folder field is not a meter.** Its `segments` are the parts of a folder path in the
  folder browser; nothing there changed.

## 2026-12-23 — Larger disk pictures in the RAID and ZFS lists (owner)

The owner, on the RAID and ZFS lists: "these images are too small and require someone with very
good eyesight."

- **The disks in a row are twice as large**: 24 by 30px (they were 12 by 15), on a phone too. The
  drive is the library's marker drawing at twice its size, so its outline is 2.2px; the failed
  frame and strike, the missing disk's dashed slot, the offline ring, the errors triangle (now with
  its "!" at this size too) and the rebuilding bar keep 1.5px or more, so each state still differs
  by shape. The bracket under the array and the pool's basin grew with them.
- **At most five disks in a row.** Past that the row draws four and "+N"; the words beside the
  picture say every count. A disk in trouble (failed, missing, rebuilding, offline, with errors,
  joining) is never the one left out, and the drawn disks keep their order.
- **The level and layout glyphs have a row size**: 40px tall, two rows of blocks with 10px letters
  (they were 7px letters scaled to 5px). Two rows still show what the layout does: a mirror's
  columns are identical, parity is a dashed P (and Q, R) block that moves. At most four disks, five
  for RAID-Z3, which needs them for its three parity blocks. The choice cards keep their three rows
  at their size.
- **The tables keep their columns at 1280px** with the RAID6 and the ZFS mirror groups scenarios,
  and stack under 1024px as before (`table-fit.ts` measures the larger pictures).

## 2026-12-23 — One row, one destination (owner)

The owner, on the Disks list: "This UI/UX experience is confusing, the row is linked to a page except
for the 4th column." A press on the row opened the disk, a press on "EXT4 on /dev/sda1" in the same
row opened the file system.

- **Rule (style guide 5.2).** A row that opens a page holds no other link and no link-styled text.
  Names in it are plain text (mono where they have the mono face). The row's actions stay as
  buttons. Rows that open nothing may keep links in running text.
- **What changed.** Disks: "Used for" names the file system, array or pool as text. File systems:
  "On" (the disk, the array, the ZFS pool) and the shared folders count are text in a row with a
  page. RAID and ZFS lists: "Holds" names the file systems as text. "Add storage on it", "Add a
  file system" and "Show progress" are small neutral buttons, which still go to their page.
  Add-ons: "Page setup" left the rows that open the plugin's page (the plugin's home page has it);
  a plugin whose pages are only in the classic interface keeps it, as a small neutral button.
  `CellList`'s "Show 4 more" is a disclosure in the secondary ink with a chevron, not a link.
- **Every cross-link is on the destination page**, checked on the mock: the disk's page links its
  file system, array or pool; the array's page links its file system; a file system's page links
  its disk or array and its shared folders; a pool's page lists its file systems as links. None had
  to be added.
- **The text sits under the row's link**, not in a `RowControl`, so a press on it opens the row.
- **Guard.** The app's test setup checks, after every test, that no row with a `RowLink` holds an
  other link or link-styled text (a button drawn as a link, `data-slot="button"`, is allowed), and
  fails the test that rendered it (`src/test/rowLinkGuard.ts`, with its own tests).

## 2026-12-23 — Help margin pilot (owner: too many (i))

The owner: there are "too many (i)" icons. The design is in
[design/help-margin.md](design/help-margin.md); this is its slice 1, the pilot. The owner decides on
the sweep after seeing it. Every page outside the pilot keeps the (i); `Explain` stays.

- **Pilot pages.** System > Date and time, a ZFS pool's page, and the Compose plugin's settings
  (the long case: 47 fields, 21 of them with a hint). A page opts in with `Page help="auto"` and
  passes its header as `header`; the plugin page opts in by its plugin and page (`HELP_PILOT`).
- **Homes.** The help margin stands beside the content where the page's region is 900px or wider.
  With the rail and the index that is a window of about 1280px or wider: at a 1024px window the
  region is about 670px, so the notes stand inline there. The proposal's "holds at 1024px" did not
  count the index; the 900px rule is kept as designed.
- **One element per note.** The note's own element stays in its owner's place in both homes,
  `hidden` while not shown there, so its id never changes and `aria-describedby` reads it in either
  home. The margin draws the same words again with no ids. (The proposal said a portal; this keeps
  the same id with less machinery.) A settings row is a Base UI field, so its note describes its
  switch, select or text field without wiring by hand, and a field inside the row inherits it.
- **The mark** is the `muted-strong` ground with the words in `foreground`. The proposal named
  `muted`; in light it is lighter than the page by one step and hardly showed. Both are audited
  pairs; no new colour. Hover marks after 300ms and never while a control the reader types or
  chooses in has focus (a text field, a select); a switch or a button does not hold the mark.
- **Keyboard.** The margin holds no controls. When it scrolls inside itself (a long plugin page) it
  is one tab stop, so the keyboard can scroll it (WCAG 2.1.1; axe `scrollable-region-focusable`).
- **Show help** is stored as one boolean in browser storage (`atrium-ui.help`, UI-13) and followed
  across tabs. A create form or dialog that starts it pressed keeps its own, unstored state. The
  palette offers "Show help on this page" or "Hide help on this page" while a page shows the button.
- **Copy.** Date and time's notes and rules as in the proposal's section 6; "Gives the time to"
  split into a note and a rule. On the pool page the scrub's cost stands beside "Scrub now" and the
  technical details' line is in view, so the page has no notes, no margin and no button.
  `zfsCheck.refused.rebuilding` now says "scrub", as the rest of the page does.
- **Compose's two columns** give way to the margin: a form beside a margin keeps one column.
- **Phone fix, in passing.** In a stacked table row (the ZFS and RAID lists at 390px) a label beside
  a value that starts with a drawing (the disks' picture, the space bar, an icon) now aligns with
  the value's top; it sat at the drawing's foot. Text values keep the baseline.

## 2026-12-24 — Help sweep (owner: too many (i))

Slice 15 takes the pilot's pattern to every page and retires the (i). Style guide 5.3 now states it
as the rule; [design/help-margin.md](design/help-margin.md) is marked built.

- **Every page holds its notes.** `Page` gives each page a help system. Settings pages (SMB, SSH,
  Notifications, Power, Web interface, Updates, Monitoring, Network > General, Proxy, Date and time
  and every plugin page) use `help="auto"`: the margin from a 900px region. List and object pages
  keep their notes inline, behind "Show help" in the title line. The SMB page takes the margin with
  its shares table; NFS and the Rsync server, mostly lists, stay inline.
- **Create forms and dialogs** start with "Show help" pressed (`Page helpStartShown`,
  `DialogContent helpStartShown` for a dialog that adds), as the pilot set out; the choice there is
  not stored. A dialog holds its own notes, never in the page's margin, with "Show help" at the end
  of its header. `FormHeader`'s `about` is the form's note; `FormSection` takes a `note`.
- **A hint is a kind.** `FieldHint kind` is "note" (the default), "rule" or "must-see" (it replaces
  `visible`); `FieldRule` is the rule. Library fields take `hintKind`. A hint outside a page or a
  dialog is drawn in view.
- **The copy sort**, 168 strings: 23 rules, 40 must-see items, 84 notes and 21 cut; the ZFS pool's
  technical details line stays as the pilot set it. Cut keys are deleted. In view now, where the (i)
  hid them: what a copy does to a newer file at the destination, the job's clock line, "you may
  leave this page" while a job saves, the SSH key's steps before the first run (with its link), and
  that a shared folder's access settings do not apply to an Rsync module.
- **Retired.** `Explain`, `ExplainText`, `HelpPopover` and `GlossaryTerm` are deleted, with their
  words (`explain.*` and the library's `explain*` words). `HelpDisclosure` is a plain disclosure;
  its (?) branch is gone. ESLint refuses importing the four names (in the one
  `no-restricted-imports` of `eslint.security.js`, with a test). The lab's (i) became visible lines.

## 2026-12-24 — Release 8.0.0 preparation

The release gate was run on branch `release/8.0.0`, from `phase15/help-sweep` at a41beea, for the
owner's sign-off. The release is not cut: no tag, and the review items (row 7) are not signed. Each
result is in the [release checklist](release-checklist.md).

- **Row 1, `make test`:** pass. Lint, typecheck, format, contract, 151 tool tests, build-check,
  colour (990 pairs, 0 failed), drift at 8.6.2 (213 agree, 58 accepted); unit 2550 + 1045 + 6941.
  The plugin pages tool's 157 tests also pass on Debian 13's Python 3.13 and PyYAML 6.0.2, with the
  golden summary at the pinned refs.
- **Row 1a, the browser suite with axe:** 310 passed, with two workers.
- **Row 1b, the library's stories with axe:** 628 of 628 passed, with two workers (17.7 minutes).
- **Row 3, contract drift:** clean against 8.6.2 (the pinned `OMV_REF`) and 8.9.4 (213 agree, 56
  accepted), each with openmediavault-zfs 8.1.4. 8.9.4 is the newest 8.x in OMV's repository today;
  the local OMV source tree is at the same version.
- **Row 4, `pnpm audit`:** no known vulnerabilities. **Row 5, the colour audit:** 0 failed of 990
  pairs. **Row 8:** no journal entry is marked blocking.
- **Row 6, the package test on the VM:** pass. The package 8.0.0 was built with `make docker-deb`
  (its container test and lintian pass). On the VM's snapshot "fresh" (OMV 8.9.1) the lifecycle test
  passed its 141 checks. openmediavault was then upgraded from its repository to 8.9.4 with the
  package installed (`tools/package-test/run.sh <vm> omv-upgrade`, 74 checks), and the lifecycle test
  passed again at 8.9.4.
- **Row 2, the VM browser suite:** not passed. Over HTTP, at 8.9.1: 8 passed, 29 failed, 7 skipped
  and 9 did not run as found; 22 passed, 15 failed, 7 skipped and 9 did not run after the first spec
  fixes. At 8.9.4, with more fixes: 25 passed, 10 failed, 9 skipped and 9 did not run. No failure is
  a fault of the interface. The suite was last made green on the earlier VMware VM and has not
  followed the move to UTM or the later redesigns:
  - The VM's set-up: the suite expects the RAID and ZFS plugins, a mounted data file system and the
    ports enp2s0, enp3s0 and enp26s0. The snapshot "fresh" has no plugin, no data file system and
    one port, so the RAID, ZFS, network and two file system tests fail or do not run.
  - Specs older than a design change, not fixed here: the Disks page now reads each awake disk's
    kind once per visit (journal, 2026-11-28), which the disks spec counts as waking a disk; the two
    shell specs look for the old menu's groups, not the rail and the index; the users journey waits
    for a password message whose words changed.
  - Fixed on this branch, in the specs only: the menu asks whether the ZFS and RAID plugins are
    installed, and OMV answers 404 for a plugin that is not, which the specs did not allow (the
    fixture now allows it only for `Zfs.*` and `MdMgmt.*` calls, and fails on any other 404); the
    pending band can stand shrunk in the top bar's pill after a save, so the SSH journey reveals it
    before Apply; a run of a copy job that deletes asks for the destination's name (journal,
    2026-12-21), so the services journey types it; and the Rsync page has two links to the job.
    After the last fix, the services journey passed alone at 8.9.1 on the VM restored to "fresh"
    (6.1 minutes): a share over NFS and the rsync server, a copy job that deletes, run with the typed
    name to its end, and everything removed.
  - **Not tested at the lowest supported version.** The package needs `openmediavault (>= 8.6)`, but
    8.6 cannot be installed on the VM: OMV's repository offers only 8.9.4, and the VM has no
    snapshot older than 8.9.1. The evidence for 8.6 is the drift check at 8.6.2, the container test
    with a stand-in at 8.6.0, and the development runs on 8.6.1.
- **Row 9, plugin pages:** on the VM at 8.9.4, with 15 plugins that have pages (FTP, compose, md,
  NUT, ClamAV, spindown, standbysystemdisk, cputemp, diskstats, WeTTY, File Browser, wbprefs, SFTP,
  2FA TOTP and omv-extras), `omv-atrium-ui-plugins status` publishes 11 plugins and 75 of 81 pages.
  omv-extras, File Browser and WeTTY stay classic for a link to another site, and diskstats for
  graphs named from an answer. Earlier, the owner's server was used for row 9 under the owner's
  explicit exception of 2026-12-23 to ground rule 2 (a package install on the owner's server): 7 of
  14 plugins and 54 of 88 pages opened there, before slice 8. It was not used again for this run.
- **Release files:** `debian/changelog` has the entry 8.0.0, the release notes are complete for
  8.0.0 with the date "2026-12-24 (pending the owner's sign-off)", and the user guide's install
  paragraph and its way to the classic interface were brought up to date. The checklist's review
  items gained two lines for the owner's signature: `UserMgmt.enumerateAllGroups` out of
  `EXCLUDED.md`, and plugin table links to `/externalRedirect` left out (both slice 8). The UI-8
  reading for staged changes was already there.
- **The VM** was restored to its snapshot "fresh" after the runs and stopped.

## 2026-12-24 — Supported floor raised to 8.9 (implementer's decision under the owner's delivery handover; for the owner's sign-off in the release PR)

The package now depends on `openmediavault (>= 8.9)`, raised from 8.6. OMV's repository no longer
serves 8.6.x: its pool answers 404 for `openmediavault_8.6.1-1` and `8.6.2-1`, while `8.9.1-1` and
`8.9.4-1` are still there. So 8.6 cannot be installed on a fresh VM, and release gate row 2 cannot
run at it. The floor is now the lowest version the gate tests. A NAS on 8.6 to 8.8 gets 8.9.4 from
the same repository: apt upgrades openmediavault when it installs the plugin.

- Changed to match: `debian/control`, the container package test's stand-in (8.9.0-1), the release
  notes' table of supported versions (8.6 was tested during development, but is no longer
  installable from OMV's repository), the user guide's install step, docs/06, checklist rows 2 and
  6, the bug report template's example, and a review item for the owner.
- The CI pin `OMV_REF` moved from `babf50d` (8.6.2) to `2d08652`, the commit OMV 8.9.4 was released
  from (upstream `master`, "Update i18n files", the last commit before 8.9.5's "Bump version"; OMV
  has no release tags). The owner agreed to test a newer OMV. At the new pin the contract drift
  check is clean: 213 operations agree, 56 accepted divergences (58 at 8.6.2; no new divergence).
  `OMV_ZFS_REF` stays at openmediavault-zfs 8.1.4.
- The plugin pages tool's golden test failed once at the new pin: the OneDrive plugin's form gained
  `filterable: true` on its user picker, a setting OMV 8.9 added with its move to Material 3 (a
  search box over a select's options). The tool kept the page classic for a setting it did not
  know. It now reads `filterable` on a select, checks that it is true or false, and leaves it out:
  the select offers the same choices without the search box. A select in the synthetic plugin
  epsilon has it, with a test. The golden summary is unchanged, and the tool's 158 tests pass at
  the new pin (locally with PyYAML 6.0.5; Python 3.15 has no wheel of the pinned 6.0.2).

## 2026-12-24 — Release gate row 2: the VM browser suite green at 8.9.1 and 8.9.4

The VM suite now runs from a snapshot of a fresh install to the end with nothing failed, at the
lowest supported version and at the newest. What it needed, and what it found:

- **Provisioning.** `tools/vm-provision` (`make vm-provision NAS=<vm>`) makes the state the suite
  needs on a disposable VM, and refuses to run without `VM_PROVISION_DISPOSABLE=yes`: the RAID and
  ZFS plugins (with the newest kernel and its headers when Debian no longer offers the running
  kernel's), a mounted EXT4 data file system with a shared folder, SMB on, two extra Ethernet ports
  on a network of their own with a DHCP server, the apt timers off, and, when the caller's
  environment has one, an administrator with a second factor made up for the run (its password and
  secret reach the VM on standard input and are kept in no file). A second pass makes a ZFS pool by
  hand and a two-minute session timeout for the three tests that cannot share a run with the rest.
  docs/08 describes it, with both snapshots.
- **The specs read the VM's facts** (this page's port, the extra ports, the scratch disks) instead
  of the earlier VM's names, and checks that predated later changes now read the copy: the rail
  and index menu, the drive kind on Disks, the shrunk pending band, the save bar's and the done
  pages' sentences, the RAID grow summary. A long RAID wait is watched with background calls only
  (UI-14), so OMV ends the session; the fixtures answer the idle warning as a person would, except
  in its own test.
- **A fault in the interface, fixed.** Right after a disk is added back to a mirror, the kernel can
  still say `clean, degraded` with nothing in progress while mdadm's report already lists the disk
  as rebuilding. The page read that as "a disk is missing", did not poll, and stood at "Replace the
  disk" until it was opened again. A disk the report lists as rebuilding now makes it a rebuild, so
  the page polls and sees it end (`raidModel`, with tests; design phase-5-raid 0.2).
- **On the VM.** For 30 seconds after a boot monit does not answer, and each reload restarts the
  wait, so an apply then fails every retry: provisioning waits for monit. The first start of Samba
  after it is turned on raced with its own restart once: provisioning turns SMB on and restarts it
  once when it did not settle.
- **Results.** Run 1, OMV 8.9.1 (snapshot `fresh`): package test 141 checks; first pass 49 passed,
  0 failed, 4 skipped; second pass 3 passed. Its first second pass failed once, because another
  client on the VM restarted OMV's engine during the idle test; it was repeated on the same VM.
  Run 2, the same start upgraded to 8.9.4 with the package installed (`omv-upgrade`, 73 checks):
  first pass 49 passed, 0 failed, 4 skipped; second pass 3 passed. Its first attempt had one
  failure when the host slept, and was repeated in full with the host kept awake. The four skips:
  the move of this page's own port, by hand (design 18.2 #5), and the three second-pass tests.
- **Snapshots.** The VM keeps `fresh` (8.9.1, the lowest supported) and now `fresh-8.9.4` (the
  same with only openmediavault upgraded to 8.9.4); `fresh` is restored after the runs.

## 2026-12-24 — Slice 16: row highlight, richer Disks, plugin lists and reports, one ZFS, loading screen

The owner's list after the real-hardware install. Decided by the implementer, as delegated.

- **Rows highlight by form, never by a shade** (owner: shading "causes confusion with other items in
  rows that also have shading on hover"). The hovered row lifts 2px onto `shadow-raised`, a 2px
  outline in the area's ink goes round it inside its radius, its title, icon and chevron take the
  area's ink, the icon grows to 1.12 and the chevron moves 4px; 120ms in, 80ms out, by transform,
  opacity, shadow and outline only. Pressed, it settles and the title takes the deep ink. Reduced
  motion: the outline and the ink alone. The card is the link's `::before` on the row's own ground
  (`--row-ground`; `ListRow` sets the page). The `area-<name>-hover` and `-pressed` tokens and
  `row-hover`/`row-pressed` are deleted, with their audit pairs (990 pairs down to 754, 0 failed).
  A pinned first cell does not lift; the outline goes on the row. Style guide 3.10, 5.2 and 9 and
  foundation 7.2 are updated. `e2e/row-hover.spec.ts` checks it with a real pointer: the computed
  `translate` and the card's opacity frame by frame, the neighbours' positions, a fast sweep
  leaving nothing lifted, and reduced motion.
- **The Disks rows draw what they say.** Each row leads with its kind's glyph and names the kind
  under the device (Hard disk, SSD, NVMe SSD, eMMC by the `mmcblk` name; an unknown kind shows the
  plain disk and no word). The kind is what the page already reads for its temperatures
  (`useDriveKinds` with `read: false`), so no extra call and no waking read. Each use that is a thing
  (the system, a file system, an array, a pool) is a chip with its icon, as text; "No file system
  found" and "Not known" stay words. A spun-down disk has a moon beside "Standby (spun down)". A
  temperature at or past Smart.getSettings `tempmax` reads "46 °C, hot" (critical at the limit plus
  5: "too hot") in the status ink with its icon; a fine one stays in the secondary ink with a
  thermometer. The row's only link is its own. Pure rules in `disks/diskRowLook.ts`.
- **Plugin list pages send what the classic page sends.** The workbench's datatable page always
  sends `start: 0, limit: -1`. Where the tool could not read a method's datamodel, it built the
  call's schema from the pages, with no properties, so `{}` passed the transport's check and a
  backend that requires the paging refused it. The page-setup tool
  now names `start` and `limit` in a table store's read schema (`derive.py`, `_table`), and the
  renderer decides a list read from the schema (`getlist` datamodel, or both fields named) and
  sends `start: 0, limit: -1`, the sort only when the page sorts or the schema requires it. An
  empty list says so from the page title ("No snapshot jobs yet.") with "Add the first snapshot
  job to see it here." and Create, or "The ZFS plugin has nothing to list here." with no Create.
- **The ZFS plugin in the mock.** openmediavault-zfs 8.1.4 (public source) joins the mock plugin
  index and page setup, with synthetic answers (`mocks/zfsPluginAnswers.ts`): no snapshot jobs,
  one scrub job, ARC statistics. Its list reads fail as OMV does without `start` and `limit`.
- **Structured text reports.** A plugin text page that reads as a report (`plugins/textReport.ts`:
  underlined, ruled or ALL-CAPS headings, `label:  value` and `name = value` rows; at least two
  headed sections and four rows, three quarters of the lines rows) is drawn as sections of aligned
  figures, a lone percentage with a small usage-blue meter. "Show as text" shows it as it came; Copy
  copies the text. ARC Stats and ClamAV's statistics read as reports; logs and command output stay
  in the code block. Style guide 5.7.
- **One ZFS entry.** A plugin's main entry whose id names a built-in page of the same group
  (`builtInPageFor`, by id, never by text) is not listed again in the Storage index, the rail or
  the palette. The built-in ZFS page lists the plugin's pages under "Jobs, reports and settings",
  and a plugin page's first breadcrumb is the built-in page. A plugin whose main entry is only its
  short id in lower case is named in capitals ("ZFS").
- **The loading screen is the sign-in stage.** The form's place holds the steps (Checking your
  session, Reading the system, Opening the dashboard or Opening the page), each ticked only from a
  real reply: the session probe or the login reply, `System.getInformation` in the cache (which
  also names the NAS), then the landing page drawn and its reads in. The card's light loops while
  loading (the sign-in picture is the opened disk, so there are no bay lights to blink) and the
  head seeks one track per step. After sign-in the form changes into the steps in place. One cap,
  which ticks nothing: once the landing page is drawn the screen waits at most 2.5s for its reads,
  because the transport has no timeout. While it fades the screen is hidden from assistive
  technology and the page under it is usable. `index.html` draws a static first frame with classes
  only (no inline style or script). Known limits: the first frame is always dark, and on HTTP it
  has no connection band, so the stage drops by the band's height once the script runs.
- **Attribution.** AGENTS.md (#160) now welcomes an `Assisted-by` trailer; this slice's brief asked
  for none, so the commit carries the sign-off only.

## 2026-12-24 — Loading screen: no flash of the page

Owner, on real hardware (a fresh load of the Disks page): "something very odd is happening on the
loading screen, for a split second, a table appears and then disappears". The page's table, in its
loading state, showed over the screen's card while the card still said "Working".

- **Cause.** The router runs a change of page in a view transition (foundation 7.2), and a view
  transition's pictures paint in the top layer, above any z-index. The redirect on arrival ran one
  while the loading screen was up, so the page's snapshot showed over the screen. A browser test
  (`e2e/boot-screen.spec.ts`) saw it before the fix: one transition ran while the screen was in the
  page.
- **No transition behind the screen.** The wrapper round `document.startViewTransition`
  (`shell/viewTransitions.ts`) skips every transition started while the screen is up or fading
  (`bootProgress` not done): the page changes at once, nothing is captured or animated.
- **Nothing of the app above the screen.** `#boot` comes before `#root` in the document, so a layer
  of the app at the screen's z-index (dialogs and drawers at `z-50`) would paint over it. The screen
  and `index.html`'s first frame now stand at `z-[200]`, above the pending flight (`z-[100]`). No
  other top-layer use exists (no `showModal`, popover or full screen).
- **The fade reveals a ready page.** The screen waits up to 6s (was 2.5s) for the landing page's
  reads, so a disk list with sleeping disks answers behind the screen and the fade shows rows, not
  skeleton bars. A read slower still shows in the page's own loading state, as designed. Checked
  with the disk list delayed by 3s: the screen stayed until the rows were in, then faded, with no
  view transition in any frame.

## 2026-12-24 — Slice 17: console output as reports

Owner: "what you did for ARC stats is awesome, can you apply this to anywhere else where a console
output is shown". Decisions taken without questions, as the owner asked.

- **Where.** Every view of a command's finished output: the S.M.A.R.T. full report, RAID details,
  a ZFS pool and a ZFS file system, file system details, the diagnostic report, a certificate's
  details, and the SMB, SSH and NFS status. One wrapper (`ConsoleReport`) gives each the report, with
  "Show as text", Copy and (the diagnostic report) Save; text that does not read as a report shows
  in the terminal block alone, as before. "Show as text" holds per kind of output for the visit, in
  memory only (`useConsoleViewStore`, a fixed view name as key, UI-13).
- **What stays raw.** Live streams (task output, running jobs, cron runs, a wipe, the recycle bin,
  a self-test, logs, plugin copy output, server messages): their lines arrive one by one. SSH with
  nobody signed in is one line, and stays text.
- **The reading** (`src/console/`, pure and unit-tested on the contract's examples). Column tables
  are read from the positions blank in every line (`columns.ts`), so a cell keeps its spaces
  ("Sat Nov 21 10:15:02 AM 2026 UTC"); a name over a wider cell goes to the cells beside it. A
  right-aligned key column (mdadm, zpool) is one depth. Chapter headings hold their sections as
  parts. `zfs get`'s NAME PROPERTY VALUE SOURCE table becomes properties, the source a note.
  omv-sysinfo's ruled titles are sections, its underlined parts are parts, and a part that does not
  read as values or a table stays as its lines. `who -u` and `exportfs -v` have readers of their own
  (`serviceStats.ts`), with column names from the catalogue. State words map to status labels
  (`statusWords.ts`). Text goes through the terminal block's `stripControl` first.
- **Tables on a phone.** A console table does not stack as the data tables do: it is read across,
  column by column, so it keeps its columns and scrolls sideways in its own frame. The page never
  scrolls sideways.
- **Contract.** A synthetic `smartctl --xall` report of a SATA disk (`smartGetExtendedInformation`
  example `ata`) joins the NVMe one, so both shapes are tested; the mock gives it to every disk but
  the NVMe one.
- **Default mock.** SMB's status in the default scenario answers its connections (the page shows
  SMB running there), so the tables show without switching scenario.

## 2026-12-24 — Row highlight: no lift, inner outline and glow (owner)

The owner, on the slice 16 row hover: "hover on tables seems to offset the content which looks odd
... the border highlight needs to be inside the row perhaps and can you give the row a small inward
glow around the border". The outline was already drawn inside the row; the offset was the 2px lift,
which moved the row's words up against its neighbours' cells. Decision: the row no longer moves. It
stands on the raised shadow with the 2px outline in its area's ink inside it and a small glow of
that ink reaching inward from the outline (`--row-glow`, 45% of the area ink over about 14px, so the
middle of the row, where its words and controls are, keeps its own ground). Pressed, the shadow goes
and the outline and glow stay. Under reduced motion: outline, glow and ink, no shadow. The inward
glow is the one row glow; an outer glow, a leading bar and a fill stay out (style guide 10).

## 2026-12-24 — Plugin pages and the contract's calls (owner)

- **Q:** the plugin call guard refused contract services by exact name, but the ZFS plugin's pages
  call `zfs.*` and the contract names the service `Zfs`. OMV finds a service whatever its case, so
  those pages could call `Zfs` methods, including the ones the contract owns (`addPool`,
  `deviceReplace`, `deviceOffline`, `deviceOnline` and others). Slice 16 put the plugin's jobs,
  reports and settings on the ZFS page, and they rely on that. **Decision (owner):** a plugin page
  never makes a call the contract owns: each call the contract has, in any case, and each service
  it has except the plugin's own (its id, as `zfs`). The plugin's other calls stay allowed. A page
  that makes such a call does not open here.
- **Effect.** 8 of the ZFS plugin's 41 calls are refused. Its jobs, ARC report, settings, history,
  scrub and removal status and snapshot diff open here. Its pool pages that create a pool or change
  its devices (create, add special device, attach, detach, offline, online, replace, expand) do
  not; they were reached only from its Pools page, which already opens in the classic interface.
- **How.** `contractOwnsCall` in the transport module tests the names in lower case;
  `pageMakesContractCall` gives the app a yes or no per page without a service or method name
  (AGENTS rule 6), and `findPage` leaves such a page out. Plugin contracts, section 8.

## 2026-12-24 — Disk health not watched on the dashboard (owner)

- **Q:** should the dashboard say when nothing watches disk health? It was the last item of the
  confined WebZFS scope ("flag neglect"). **Decision (owner):** yes, both levels, in this slice.
- **Monitoring off** (`Smart.getSettings` `enable` false, OMV's default) is one Warning row with the
  monitoring set-up as its next step. The dashboard read that setting already.
- **Data disks not watched.** `Smart.enumerateMonitoredDevices` was rejected: it calls
  `enumerateDevices`, which runs smartctl on every disk without `--nocheck` and so wakes sleeping
  disks (OMV source, `engined/rpc/smart.inc`). The row instead reads `Smart.getDeviceSettings` for
  each data disk, once per visit and only while monitoring is on, as the S.M.A.R.T. page does
  (`useSmartWatched`). It reads configuration only. A data disk is in a pool, a RAID array (by
  `israid`) or a file system other than the system's; a disk with only the system, often a USB
  stick with no S.M.A.R.T., is left out.
- **Mock.** The default story keeps OMV's default, monitoring off, so it shows the first row. The
  dashboard stories answer each disk's setting; `dashboard24Disks` leaves tank's mirror (sdd, sde)
  unwatched, so it shows the second.

## 2026-12-24 — Switches only switch (owner)

- **Owner (on the real server, a shared folder's SMB section):** "separators that are inconsistent
  lengths, toggles that don't align and seem overloaded in function (one expands, the other turns
  off/on and appears to occur throughout the app)." Three rules follow, binding from now on (style
  guide 5.3).
- **A switch only switches.** It never opens, shows or hides a group. Settings that depend on a
  switch stay in view and are disabled while it is off, with one short line under the switch that
  says why ("Turn on Share over SMB to change these."), never one per row. Show more or advanced is
  a disclosure with a chevron, never a switch. A whole protocol's options that mean nothing while it
  is off are still shown, disabled, and kept compact.
- **One right edge.** Every switch in a group stands in one control column at the group's inline
  end, parent and dependents alike. A dependent shows its dependence by its place under the parent
  and an inset of its label only; no vertical rule, no indent that moves the control.
- **One divider.** Only the group draws the rules between its rows, so every rule starts and ends at
  the same x. The long rule under "Read-only for everyone" was a wrapper round the guest row with a
  rule of its own, as wide as the section, while the rows were capped narrower.
- **How.** The library has `SettingGroup`, `SettingRow`, `SettingDependents`, `SettingReason` and
  `SettingLabel` (`react-ui-components`, `setting-group/`); the app's `SettingSwitch` stands on them
  and its `dependentsReason` gives a parent its line, and `ServiceSettingRow` takes the dependents'
  inset and ink from `SettingDependents`. The shared folder's SMB and NFS sections share one measure,
  so their switches stand on one edge too.
- **Converted** (each hid or showed content by a switch's live value): the shared folder's SMB
  options and the recycle bin's days; its NFS section (off with no entry, the first entry's question
  is in view and disabled); the add form's NFS question and SMB options; the web interface's HTTPS port,
  certificate and HTTPS only; the notification server's sign-in; the time servers; the proxies; the
  root sign-in notice's button; the rsync module's name and password and its "with the name and
  password" choice; the S.M.A.R.T. temperature limits; moving a shared folder's path; and plugin Page
  setup fields whose OMV `visible` or `hidden` modifier depends on a checkbox only (they are now
  disabled; a modifier on a select still hides, as that is not a switch).
- **Also in the slice.** The CI build job may take 30 minutes (one run took 19 of 20). A fresh load
  of a page other than the dashboard said "Opening the dashboard"; the loading screen now takes its
  landing from the address.
- **Disabled must read as disabled** (review before merge). Dependents under an off switch looked
  live: an on switch kept its Racing blue fill, labels stood near full ink, and the NFS question
  kept its selection wash and lit segment. Now, in the library: a disabled switch has a neutral track
  in either state; a disabled row's words, a disabled field's label, hint and unit, and a disabled
  select's value take the disabled ink; fields and selects are flat on the muted ground; a disabled
  choice (`ChoiceCards disabled`) has no wash, its chosen mark neutral; a disabled segment, day or
  value keeps a neutral fill, never lit. A disabled row or field is a disabled group
  (`role="group"`, `aria-disabled`), so its words count as part of an inactive control (WCAG 1.4.3
  exempts them) and axe agrees.

## 2026-12-25 — Slice 19: moving between a plugin's pages (owner)

- **Owner:** "something is bothering me about plugins where they have submenus. Navigating between
  the menus is almost impossible and the average person is going to miss the link up the top to
  navigate back to the plugin root page. I'd like a more richer navigating experience." A plugin was
  one entry in its group's index; its other pages were reached from its home's rows, and the only
  way back or sideways was the breadcrumb.
- **The index nests a plugin's own pages** under its entry while the reader is anywhere in that
  plugin (its home, a page under it, or an add or edit page of one of them), not always: Compose has
  fourteen, QNAP ten, and a long list in every visit would bury the group's own pages. Indented on a
  thin guide line; the page shown takes the index's thumb and `aria-current="page"`; the plugin's
  entry stays a link to its home and reads as the place that holds the page (body ink, semibold, no
  thumb, no second `aria-current`). The nested list is labelled "Pages under <plugin>"
  (`NavIndexItem` `subpages`, `subpagesLabel`, `holdsCurrent` in `react-ui-components`).
- **The guide line is the neutral rule, not the area colour.** A coloured line down the start edge
  would read as the banned coloured left border (design language 2.2); the area colour stays where
  the reader is, on the thumb (6.2).
- **A bar of the plugin's pages under the title** on every page of a plugin whose home has pages
  under it, home included: the home first with the plugin's icon, set apart by a rule, then each page
  that opens here; the page shown marked `aria-current="page"`, the page an edit or add page belongs
  with `aria-current="true"`. Navigation (`nav` named "Pages of <plugin>", links), not tabs or a
  segmented choice. It draws as the index does, on its side: no track, the current page on the
  area's filled thumb in the area's title ink, the thumb sliding (`SectionNav`, `SectionNavItem` in
  `react-ui-components`). From 48rem of page width the pages wrap to a second line, so none is
  hidden past the edge; narrower (a phone, where the index is in the drawer) the row scrolls
  sideways, never wraps, keeps room for focus rings, keeps the current page in view, and the home
  stays pinned at its start, so the way back is always on screen.
- **The breadcrumb stays** as a second way back.
- **Classic-only entries** (Kubernetes' Manifest, Recipes, Settings) are not in the nested list or
  the bar: both list only pages that open here. The plugin's home still lists them as rows that open
  the classic interface.
- **Entries in another group** ("Also in the menu": QNAP graphs and FTP's status in Diagnostics) are
  top entries of their own with no pages under them: they stay single entries of that group, with no
  bar and no nesting. The home's "Also in the menu" section still links them.
- **The ZFS plugin** under the interface's ZFS page (one ZFS entry, 2026-12-24): its pages that open
  here (snapshot, replication and scrub jobs, ARC stats, settings) nest under ZFS in the Storage
  index, and the bar on the ZFS page and on each of those pages starts with the ZFS page. On one of
  them the ZFS entry holds the current page instead of being it.
- **A page deeper than one level** (Kubernetes' Pods under Resources, a pod's logs) marks the page of
  the home it is under (Resources); that page's rows lead further, as before.

## 2026-12-25 — Slice 19: the dashboard's top band (owner)

- **Owner:** "The dashboard page also has a lot of negative space here, perhaps due to the NAS
  rendering, can this be adjusted, even if you have to change the visual representation of the NAS."
  The small drawing stood at the far end of the answer's row, 320px wide, with the NVMe sticks in a
  second row that was half empty, and a wide gap between it and the words.
- **The NAS is drawn in one row**, at both sizes: the bays, then the mainboard after a dashed edge,
  each stick in an M.2 slot as tall as a bay. Chassis wide and short, no half-empty row. The rows of
  drawings and words are shared by every drive (CSS subgrid), so every name starts on one line; a
  stick's column is never narrower than its name. The brackets under the large drawing keep the
  bays' columns.
- **The answer and the drawing are one band.** The words take the width they need, up to 40rem; the
  drawing takes the rest of the row (at least 16rem) and fills it, up to a bay of 8.5rem, so at 1280,
  1440 and 1920 px it reaches the row's end beside the words. A NAS with only a few drives stops
  short of the room and stands at the row's end. Under 48rem of the answer's width (a phone) it goes
  under the words, at the full width.
- **The welcome's large drawing** had the same half-empty row and takes the same one-row layout. On
  a narrow drawing a stick keeps only its name, as a bay already did, and a bracket's name is a step
  smaller.

## 2026-12-25 — Slice 20: staying in Atrium UI (owner)

- **Owner:** "I noticed that some pages still link out to the original web ui such as the schedule
  scrub. Can't we provide an experience that is fully navigatable with Atrium UI?" Every link to the
  classic interface was listed and checked in the code. The top bar's "Classic" button stays.
- **Links that now open a page here:**
  - The ZFS page's scrub jobs and snapshot jobs open the ZFS plugin's own pages under Add-ons
    (`/add-ons/zfs/scrubjobs`, `/add-ons/zfs/snapshotjobs`) when the checked plugin index says they
    open here; otherwise the classic page, as before.
  - The dashboard's "needs attention" rows: a restart opens Power, the SMB row opens the SMB page, a
    pool opens ZFS. The HTTPS notice beside a password field opens the Web interface page.
  - After a plugin is installed, "Open its pages" opens its first page here, or Add-ons; the plugin
    index is read again after an install or a removal.
  - A file system, RAID array or ZFS pool with no page address of its own leads to its list here
    (File systems, RAID, ZFS) in the wipe checks and the "used by" panels.
- **ZFS addresses take every name ZFS allows** (letters, digits, `_`, `-`, `.`, `:` and spaces, up to
  255 characters and 50 levels), so a pool made elsewhere such as `my pool` has a page. The router
  encodes the address; the checks run before any read (UI-4; phase 5 ZFS design 0.7).
- **"Add a person" and "Add a group" moved** to `/usermgmt/add-person` and `/usermgmt/add-group`, so
  a person or group called `add` (made elsewhere) opens its own page. An old link to
  `/usermgmt/users/add` or `/usermgmt/groups/add`, with no such account, goes to the new address,
  which is fixed in code and never read from the URL (UI-3). New accounts still may not be called
  `add` (owner, 2026-11-22).
- **Built here on operations the contract already has** (these reverse earlier design choices, not
  `UI-*` rules; the owner's request is the reason):
  - A person's **SSH keys**: added by pasting one public key, removed one by one, saved with the
    account (`UserMgmt.setUser`). A one-line OpenSSH key is written in RFC 4716 form, the only form
    the contract sends. Reverses phase 5 users P14.
  - A person's **other system groups** (`sudo`, `docker`, `root` and the rest): each a switch, so the
    person can be taken out of one here; a system group is never added here. Reverses the users
    design's 0.5 scope line.
  - **Which NFS versions are offered** (`NFS.setSettings`), on the NFS page.
  - **Moving home folders** to another shared folder (`UserMgmt.setSettings`), with one confirmation.
    Reverses P12.
- **Not verified on the test VM yet:** that OMV stores a key written here as sent; how a home folder
  move of many files behaves inside one request, and what a failure part-way leaves.
- **Still in the classic interface, and why:**
  - **Performance statistics.** The owner's answer was "Stay classic" (2026-12-18), and the 2026-12-21
    graph exception covers plugin graph pages only: UI-10 lets the transport module build a graph
    address only from a name the checked plugin index gives. A core page needs the owner to widen
    UI-10. The Monitoring page's link and the menu's classic entry stay.
  - **ZFS volumes.** The contract leaves volumes out on purpose (`ZfsAddObjectRequest` and
    `ZfsDeleteObjectRequest` say "never a volume"); a contract change first.
  - **Rsync module values** the stricter `RsyncdSetModuleRequest` cannot carry (several sign-ins, a
    name outside its pattern): a contract change first.
  - Moving a shared folder that is in use, quotas, file permissions (ACL), remote logging, importing
    accounts, ZFS import, export, encryption and vdev changes, and the plugin pages the renderer
    cannot draw yet (a later slice).
- **The rail's current tile** no longer breaks a label inside a word ("Diagnostic s" in the light
  theme at 1440px): a label breaks only between words, with slightly closer letters and a little
  more room in the tile (`NavRailItem` in `react-ui-components`).

## 2026-12-25 — Slice 21: TanStack Form and valibot (owner)

- **Owner:** "We still need to implement TanStack forms and Valibot for form and URL params/search
  params into the UI." This amends D7: forms use TanStack Form with valibot instead of
  react-hook-form ([01](01-decisions.md#d7-the-stack-mirrors-the-reference-application),
  [forms](design/forms.md)). `@tanstack/react-form` 1.33.6 (MIT) joins valibot in the "forms"
  catalog. It inserts no `<style>` element; its devtools event client is a no-op outside development
  builds (checked on the built bundle).
- **Addresses:** every route with a path parameter reads it through a valibot schema
  (`routeParams`), including the plugin pages, Page setup, the classic-only menu route and the
  not-found route, which parsed nothing before. No schema throws: a bad value becomes null or "", so
  the page says "not found" without a call. The plugin page query is a valibot schema with
  `readPageQuery`'s limits. No other route reads search parameters.
- **Forms:** the form layer (`useAtriumForm`) holds a page's draft in TanStack Form and checks it with
  the page's rule functions, with the contract's generated request schema under them; secrets stay
  outside the form state (`useSecretField`). Batch 1 is on it: SSH, SMB, NFS, rsync server, Web
  interface, Date and time, Monitoring, Network > General, Notifications, Power, and the SSH key, power job and
  self-test dialogs. Their words, save bars and leave questions are unchanged; their tests pass
  unchanged. Batch 2 (users, groups, shared folders, network interfaces, storage flows, jobs, plugin
  forms) is listed in [forms](design/forms.md#5-pages-on-the-form-layer).
- **Small differences, on purpose:** a field the page's rules let through and the contract refuses
  now shows "The NAS does not accept this value." before any write (for example a mail password with
  a line break). On SSH, an edit back to the stored values also clears "a field was left", as
  Discard does. On Network > General, reads on focus resume once the name card holds no change, not
  only after a save or Discard.

## 2026-12-25 — Slice 22: batch 2 on the form layer

- **Forms:** the forms batch 1 left are on the layer ([forms](design/forms.md#5-pages-on-the-form-layer)):
  the person and group pages, Add a person and Add a group, the shared folder page, Add a shared
  folder and its NFS and move dialogs, the interface, proxy and firewall rule forms, the file system,
  mount, SMART, disk monitoring and disk power settings, a ZFS file system's settings and Add a ZFS
  file system, the copy job and scheduled task pages, Add a copy job, the rsync module dialog, the
  Updates settings, the certificate dialogs, the account details, the plugin forms and the Page setup
  dialogs. Their words, save bars and leave questions are unchanged, and the tests that existed pass
  unchanged.
- **Secrets:** every password and private key of these forms is outside the form state
  (`useSecretField`; a plugin form's secret fields, as many as the plugin index gives, through
  `useSecretValues`). The proxy's typed passwords and a plugin form's secrets were kept in the
  draft before; they are not now. Sign-in and the one-time code keep their flow and inputs; only the
  value moved.
- **Left as they are, on purpose:** wizards of choices (Add storage, SMART set-up, RAID add and
  create, ZFS create and replace), the account password form (its passwords are never in React
  state), the dashboard items board and the Page setup import. The reasons are in
  [forms](design/forms.md#5-pages-on-the-form-layer).
- **Small differences, on purpose:** a value the page's rules let through and the contract refuses
  now shows "The NAS does not accept this value." (for example a person's email address
  `sam@example.1`). On a plugin form, Discard and a save now also empty a secret input on screen.
  On a copy job, a change of side that hides the rsync server password also clears what was typed in
  it. A ZFS file system's new read also clears a stale "amount" problem. The Updates draft, once
  edited, holds all four settings.
- **Follow-up:** the contract generator writes an `additionalProperties` map as an empty strict
  object, so Page setup's generated request schema refuses every real correction. Page setup checks
  with its own rules until the generator carries maps through.

## 2026-12-25 — Slice 23: the remaining exits to the classic interface

- **Owner's question (slice 20):** "Can't we provide an experience that is fully navigatable with
  Atrium UI?" Slice 23 builds the pages that still sent the reader to the classic interface and that
  need contract operations first.
- **Contract additions:** `ShareMgmt.getFileACL` and `setFileACL` (a task; destructive when it
  replaces entries or applies to everything inside), `Syslog.getSettings` and `setSettings`, and for
  ZFS: volumes through `addObject`, `setProperties` and `deleteObjectBg`, `doDiscoverBg`, `addVdev`,
  `expandPool`, `deviceAttach` and `deviceDetach`. The examples are written by hand and marked "Not
  yet captured" until the test VM gives real ones.
- **Decisions in the contract:**
  - File permissions are read and written for the shared folder itself only (`file` is `/`).
  - Remote logging: the contract accepts only a host name or address for the log server.
  - A volume's size only grows (`volsize`), and a new size is a whole number of MiB, GiB or TiB.
  - "Find ZFS file systems" always adds what is missing (`addMissing` true); removing stale entries
    is a choice, off by default.
- **The plugin guard** now hides the ZFS plugin's own pages for adding a cache, log, spare or special
  disk, expanding a pool, attaching and detaching a disk, because those calls are in the contract and
  have native pages. Its scrub job and snapshot job pages stay.
- **The contract generator** writes an `additionalProperties` map as a valibot record, so Page
  setup's corrections are now checked against the contract before they are saved.
- **New pages and sections:**
  - A shared folder's **File permissions** page (owner, group, Read, Write and Execute, and an entry
    per user or group; "Replace existing entries" and "Apply to everything inside", with one
    confirmation that says what is lost). The access sections link to it.
  - **Remote logging** on the System logs page: the switch, the log server, the port and the
    protocol, saved and applied as the service pages are.
  - **ZFS volumes** (list, add, change, delete), the **pool changes** (add a cache, log, spare or
    special disk; expand with a new disk group, which cannot be undone; attach and detach a disk),
    and **Find ZFS file systems** on the File systems page.
- **Small fix:** an interface's save bar no longer names what a new fixed address does to other
  computers while the address field holds a value that is not an address.
- **Still in the classic interface, and why:** performance statistics (UI-10, the owner's
  2026-12-18 answer); downloading and clearing a log; the advanced SMB options of a share; NFS root
  access; ZFS import, export and encryption; importing accounts and quotas; and the plugin pages the
  renderer cannot draw yet.
- **Confirmed on the test VM (2026-12-25, OMV 8.9.4, openmediavault-zfs 8.1.7 with OpenZFS 2.4.5
  on aarch64).** Captured with the new `tools/contract-capture/fileacl.mjs` and `zfs-changes.mjs`
  and three Syslog entries in `captures.json`; every example that was "Not yet captured" is now a
  capture, edited down where the list is long.
  - **File permissions:** `file` is the folder's whole path as getfacl prints it
    (`srv/dev-disk-by-uuid-…/data/`), not the folder's name. The accounts with an entry come first;
    every other user and group follows with `perms: null`, system accounts too (41 users and 66
    groups on a fresh system, the web administrator `admin` among the system users). An entry left
    by a deleted person is listed by its number (`"1004"`) with no `uid` and no `system`. A save
    marks nothing dirty and its output is empty, also with Replace or Apply to everything inside.
    Replace removes the default entries too. Apply to everything inside sets the owner, group and
    entries on every file and folder inside. A name the system does not know makes setfacl refuse
    the whole list and change nothing (the last poll fails with HTTP 500).
  - **Not confirmed, and why:** a folder on a file system without POSIX ACLs. OMV cannot make a
    shared folder on FAT (it fails to set the group), and the ZFS plugin's pools have
    `acltype=posix`, which OMV reports as `posixacl: true`. The page's branch for `false` stays, as
    read from the source.
  - **Remote logging:** OMV's stored defaults are off, no host, UDP port 514. A save marks
    `rsyslog`, also when nothing changed. OMV checks only the types (it stores any host text, also
    an empty one with remote logging on); the classic interface asks for a host name or an
    address, as the contract does, so the stricter check accepts what OMV stores.
  - **ZFS volumes:** a volume is created, grown, changed and deleted as the contract says; a name
    that is taken is answered with 200 and changes nothing (not refused by ZFS, as the contract had
    it). A volume marks fstab, collectd, monit and quota when it is made; a size or compression
    change marks nothing. ZFS refuses a size beyond the free space for a volume that is not thin,
    and deleting a volume with a snapshot ("volume has children").
  - **A bug found:** the plugin gives every volume the icon `images/save.png`, thin or not (it
    compares the parsable refreservation "0" with "none"). The page read the icon and called every
    thin volume full. `thinOf` now reads `usedbyrefreservation` (0 is thin), and the mock gives
    every volume the plugin's icon.
  - **Pool changes:** a cache, a spare, a special disk and a log were each added to a mirror, and a
    second log joined the first as a mirror; nothing marked dirty. `getPoolDevices` names that log
    mirror "mirror-2" like a data group; the report says it is the log, and the page reads the
    report. A disk detached from a mirror, and attached again; a third disk attached. ZFS refuses:
    detaching a single disk or a RAID-Z disk ("only applicable to mirror and replacing vdevs"),
    attaching to a RAID-Z disk ("can only attach to mirrors and top-level disks"), and a basic
    group added to a mirror ("mismatched replication level"). These are the mock's words already;
    the attach refusal's exit code is now the captured 255.
  - **Find ZFS file systems:** a file system made outside OMV is added; with Remove stale, one
    destroyed outside OMV is removed. Either leaves fstab, collectd, monit and quota pending;
    nothing to do marks nothing. The output is empty.
  - **Not captured:** expanding a RAID-Z pool with a group of another kind (the disk was no longer
    offered after the refused attach); the mirror's refusal has the same words.
  - **The capture tool's scrubber** now also replaces a FAT volume ID inside OMV's mount folder
    name (`/srv/dev-disk-by-uuid-1A2B-3C4D`), which it missed.
  - **The pages on the VM:** the package built from this branch was installed and the file
    permissions page (a change saved as a task and read back), remote logging (turned on and read
    back), the ZFS pool page, both volumes, Add a volume and File systems were opened once in a
    browser.

## 2026-12-25 — Release gate row 2 again, after slices 16 to 23

Slices 16 to 23 reached the release branch after the row-2 run of 2026-12-24, so the VM suite ran
again from the snapshots, in the same way: `make vm-provision`, `make package-test`, then both
passes, over HTTP. OMV's repository now offers 8.9.5, so the upgrade from `fresh` went to 8.9.5;
the `fresh-8.9.4` snapshot gave the run at 8.9.4.

- **First run, OMV 8.9.1, package built at 931c96a8:** 41 passed, 7 failed, 3 skipped, 2 did not
  run (the network journeys after the proxy failure); second pass 3 passed. Two of the failures were
  faults in the interface, five were checks that predated slices 16 to 18.
- **Fault: an arrival focus was lost on a fresh load (fixed, `467a1905`).** The loading screen
  (slice 16) holds the app's root inert until it goes, and `focus()` inside an inert element does
  nothing. On a fresh load the sign-in form no longer started on the user name, and the password
  form's own address (`/account/password`, the stock address the set-up checklist links to) no
  longer moved focus to "Change password". `shell/focusWhenLive.ts` focuses at once when it can,
  else waits until no ancestor is inert and focuses only when nothing else took focus meanwhile.
  The sign-in form and the account page use it. Table-driven unit tests, and two mock tests in
  `e2e/boot-screen.spec.ts` that load each page fresh; both failed before the fix.
- **Checks brought up to date (`c67fb1f9`).** Disks and S.M.A.R.T. count the page's own reads from
  its load: the dashboard now reads each awake disk's kind before the loading screen goes, and a new
  load asks again for a kind whose read failed (the VM's virtual disks answer it with a failure, so
  nothing is stored; a real disk's kind is stored and not read again). File systems: the mount
  candidates are polled for, because a call is counted on its reply and the table can be drawn
  first; the ext4 report is drawn as its sections (slice 17). Proxy: off, its fields stay in view,
  disabled and empty (slice 18). The add routes (`/usermgmt/add-person`, `/usermgmt/add-group`)
  were already in the specs since slice 20.
- **Package 8.0.0 built at `c67fb1f9`** (`make build`, `make docker-deb` with its container test and
  lintian). `make test` passed on that tree: unit 1053 + 2698 + 7362, colour 754 pairs 0 failed,
  drift at 8.9.4. The full mock browser suite passed, 327 tests with two workers.
- **Results with that package, each from a snapshot of a fresh install:**
  - OMV 8.9.1 (`fresh`): package test 141 checks; first pass 49 passed, 0 failed, 4 skipped; second
    pass 3 passed.
  - OMV 8.9.5 (`fresh`, the package test's 141 checks, then `omv-upgrade` from 8.9.1 to 8.9.5 with
    the package installed, 73 checks; then provisioned): first pass 49 passed, 0 failed, 4 skipped;
    second pass 3 passed.
  - OMV 8.9.4 (`fresh-8.9.4`): package test 141 checks; first pass 49 passed, 0 failed, 4 skipped;
    second pass 3 passed. Its second pass was started again on the same VM: the first start never
    reached the VM, because the host's SSH agent refused to sign for a while.
  - The four skips, as before: the move of this page's own port (by hand, design 18.2 #5) and the
    three tests of the second pass.
- **Contract drift:** 222 operations agree, 58 accepted, at OMV 8.9.1, 8.9.4 and 8.9.5, each with
  openmediavault-zfs 8.1.4 at `OMV_ZFS_REF` (213 and 56 on 2026-12-24; slices 19 to 23 added the
  operations and two accepted divergences).
- The VM was left stopped with `fresh` restored.

## 2026-12-26 — A signed beta channel before OMV-Extras (owner)

- **Owner's request (2026-12-26):** release Atrium UI as a beta first, like
  openmediavault-hardwareinfo, before it goes into the OMV-Extras repository, and sign it ourselves.
- **What was built:** a GitHub pre-release for each tag `v8.0.0-betaN` (CI job `release`: the
  `.deb`, `SHA256SUMS`, a build attestation), a signed apt repository on the site (`/apt/`, rebuilt
  by Pages from the release run's artifact), the install script at `/install`, and the source, the
  pin and the key in the package. See [releasing.md](releasing.md).
- **The signing key:** ed25519, no expiry, fingerprint
  `B360 65CD 1F00 BD90 DA26  70B4 9B42 CEAF 7DE6 6749`. The private key is only in the
  `APT_SIGNING_KEY` secret of the `apt-signing` environment (main only) and in the owner's offline
  backup.
- **The beta is cut from `release/8.0.0`** before the owner signs the review items of the
  [release checklist](release-checklist.md). Those items, and every other row, still gate the final
  8.0.0.
- **A choice made here:** the key in `/usr/share/keyrings` is put in place by postinst and deleted
  on purge, not shipped at that path. apt fails every update for a source whose key is missing, and
  the source is a conffile that stays on `apt remove` (releasing.md, "Remove and purge").

## 2026-12-26 — Performance statistics in Atrium UI (owner, 2026-12-25)

- **Owner's decision (2026-12-25, in chat):** the core Diagnostics > Performance statistics page may
  show openmediavault's own graph images in Atrium UI, under exactly the limits of the plugin graph
  exception. This lifts the 2026-12-18 answer "Stay classic" for Performance statistics. UI-10 in
  [05-security.md](05-security.md) has the third exception in words.
- **The limits, as built (slice 24):** an `<img>` read with `GET` from `/download.php` for
  `Rrd.getGraph` only; the address built only by the transport module's `graphImageAddress`; graph
  names of letters, digits, `-` and `_` only; the period from the fixed list hour, day, week, month
  and year. The names are a fixed list in code (`cpu-0`, `load`, `memory`, `uptime`) and the names
  OMV's classic pages make from `Network.getInterfaceList` (`interface-<name>`) and
  `FileSystemMgmt.enumerateMountedFilesystems` (`df-root`, else the mount point without its first
  character, every `/` a `-`). No change to the Content Security Policy.
- **A name the check refuses is not requested.** A VLAN's name has a dot (`eth0.10`), and a mount
  point can have one; the page shows a note that this item has no graph here, and the top bar's
  Classic control opens the classic page, which shows it.
- **The interface list.** The classic page reads `Network.enumerateConfiguredDevices`, which stays
  excluded (its rows carry the Wi-Fi password where `x-omv-omit` cannot reach). The page reads
  `Network.getInterfaceList`, the same configured interfaces, as the Interfaces page does.
- **Redraw graphs** runs `Rrd.generate` (the classic interface's "Reload": `omv-mkrrdgraph` as a
  background task, administrators only, no parameters, nothing marked dirty, read from source on
  OMV 8.9.4), which enters the contract with this slice and leaves `EXCLUDED.md`; `Rrd.getGraph`
  stays out of the contract, since it is read only as a picture. When the task ends well, every
  picture is read again with a new `time`. Not captured on the test VM yet: the task's output on
  success is taken as empty, since the script sends rrdtool's output to `/dev/null`.
- **When statistics are off** (`PerfStats.get`, `enable: false`), the page says so, links to
  System > Monitoring, and shows no graph and no Redraw.
- **Six routes, one per classic tab** (`cpu`, `load`, `memory`, `network-interfaces`, `df`,
  `uptime`), so the Classic control opens the same tab there. Monitoring's link to the graphs now
  opens this page. No page that comes with openmediavault is classic-only any more; the `$group/$item`
  route and its classic-only page stay for a menu entry without a route of its own.

## 2026-12-26 — The drawing of the drives groups by storage, with no cage (owner)

- **Owner, on the real NAS:** the drawing split one RAID-Z1 pool into two groups and drew spinning
  disks as SSDs; the drive-bay cage round each disk was busy; and an M.2 SATA SSD must read
  differently from a 2.5-inch SATA SSD.
- **The groups are by what a disk belongs to**, never by its name or its place in the list: each
  pool, array and file system is one group, then the disk the system is on ("System", from
  `DiskMgmt.getList` `isroot` or the disk under the root file system), then the disks in none ("Not in
  use"). Pools first, by name; arrays; file systems by name; System; the rest. In a group, devices in
  the kernel's order (`sdz` before `sdaa`), USB flash drives last.
- **No chassis, no bays.** Each drive is drawn as its own form, all at one height, and a storage's
  drives stand side by side on one shared filled base, its name and layout above it ("bulk", "ZFS
  pool, RAID-Z1"). A disk in no storage stands on its own outline base. Under each drive: its
  device, what it is in words, its size and its temperature. The small drawing beside the answer
  keeps the drives, the bases and the device names; the bases are dashed until the health check.
- **The form, in words and in the drawing:** "Hard disk", "SATA SSD", "M.2 SATA SSD", "M.2 NVMe SSD",
  "USB flash drive", "SSD" when the form factor is not known, and "Disk" when nothing is. An M.2
  SATA stick has the B and M key notches, an NVMe stick the M key only.
- **Where the form comes from**, with no new reads: `Smart.getInformation` `formfactor` ("2.5
  inches", "M.2") and `rotationrate`, read once from an awake disk only and kept in the per-user
  drive store (now version 2, which keeps the form; a version 1 store keeps its hard disks and NVMe
  SSDs, and its SSDs are read again once). A device name `nvme…` is an NVMe SSD. A USB disk is known
  from its udev links (`by-id/usb-…`, `by-path/…-usb-…`), never from `hotpluggable`, which OMV also
  sets for SAS and hot-plug SATA ports. The contract now documents `formfactor` and `rotationrate`.
- **An asleep disk never read is a hard disk** (owner's NAS: its hard disks sleep under the spindown
  plugin). No OMV call gives `rotational` (`DiskMgmt.getList` has no such field), but only a
  spinning disk spins down, so `powermode` standby or sleep is the sign. The USB links win first,
  since a USB stick calls itself rotational. This guess is never stored; the disk's own read, once
  it is awake, replaces it. Only when nothing is known is it "Disk".

## 2026-12-26 — Slice 27: an out-of-date entry for the system file system is not a missing disk

A real NAS showed "The system disk is missing" on the dashboard. The row came from the hidden mount entry that the Share root file system plugin (openmediavault-sharerootfs) makes for "/" at install. The system file system was replaced later, so the entry names a file system that is not found: FileSystemMgmt.getList returns it with mountpoint "/", status 3, not mounted and `_used` false. The NAS runs normally.

Read from source (OMV 8.9.4 and the plugin in the same tree):

- getList returns hidden entries, but neither `hidden` nor the entry's own UUID. On a missing row, `uuid` comes from `fsname` (empty for a `/dev/disk/by-uuid/...` path, which goes to `devicefile`). `_used` is true when any `mntentref` in the configuration names the entry: shared folders, NFS settings or a plugin's.
- FsTab.getByFsName with the row's `devicefile` returns the entry, with its UUID and `hidden`.
- The fstab, monit and quota states skip hidden entries, so start-up is not affected.
- OMV finds a shared folder by its mount entry's folder (ShareMgmt.getList), so folders on such an entry still work.
- Plugin.remove runs `apt-get --auto-remove --purge remove`. The plugin's postrm deletes the entry on purge only when nothing refers to it. Its postinst makes the entry only when none with its fixed UUID exists.
- The classic interface does not hide hidden entries on its File systems page.

What the interface does now:

- A getList row for "/" with status 3 is never a missing file system: no Critical row, no missing item in the drawing of the NAS, no "Missing" on the File systems page. `fsState` takes every "/" row as mounted, so a shared folder on the system disk is judged by its own status.
- The dashboard gives it one Warning row, "OMV's entry for the system file system is out of date". The fix names the plugin only when the entry has the plugin's UUID: remove the plugin and install it again when nothing uses the entry; when something does, it says the reinstall makes a new entry only when no shared folder or setting uses the entry. Any other entry gets a sentence with no plugin advice.
- The File systems page keeps drawing the system disk from what is mounted and leaves the entries for "/" out of its rows, as before. It says the out-of-date entry in its summary (a Warning) and a notice with the same words, with no Mount or Remove. So the entry stays visible in both places.
- A missing file system says "Computers cannot open its shared folders" only when shared folders are on it (by the shared folders read, else `_used`). With something else using it: "The settings that use it do not work until then". With nothing: "Remove it from OMV if the disk is gone for good".

## 2026-12-26 — Slice 27: spare network ports are not a problem

The same NAS showed only "Not connected" ports in the dashboard's network band while it was online. Network.enumerateDevicesList listed five ports that are neither set up in OMV nor connected before the only port set up (DHCP, 10 Gbit/s). The band kept the server's order and drew the first three, so the working port was cut off and three spare ports showed as critical.

- Set up in OMV: the row carries the interface's own settings (`uuid` is not OMV's placeholder and it has a `method`; read from source: enumerateDevices merges the configuration object only when one exists), or it is a bond's member (`_readonly`).
- The band now draws set up and connected first, then set up and not connected (still Critical: a real problem), then not set up but connected. A port that is neither set up nor connected is a spare: it is not drawn, and one quiet line counts them ("5 unused ports"), off the band's connectors. The network chart and the scan line take the first connected port in the same order.
- The Network > Interfaces page already draws connection in neutral words and raises "set up but has no link" only for ports with settings, so it is unchanged.

## 2026-12-26 — Slice 28: the interface on a phone, and eMMC

- **Owner, on an iPhone:** "Mobile rendering is not confined to the screen dimensions which is
  causing a horizontal scroll." Every screen from the loading screen after sign-in on was cut off at
  the right: the top bar's account button, the status tiles, the services band, the add-ons notice.
- **Cause: Safari's focus zoom.** Safari on iOS zooms the page in when a text field whose text is
  smaller than 16px takes focus, and keeps the zoom after the field lets go. The body step is 15px
  (13px compact), so typing the user name on the sign-in page left the page zoomed in, and the
  zoom carried over to every later screen. No page is wider than the screen: every route, the
  sign-in page, the loading screen and the dashboard of four NAS shapes (one shaped like the
  owner's) fit 360 and 393 CSS pixels in Chromium as a phone, and 393 in WebKit 27.2 with Safari's
  iPhone settings; the sign-in page and two dashboards also fit 320 to 393 in WebKit 26.0. A driven
  browser does not perform the focus zoom, so no test can show it; the size that causes it is what
  the tests check.
- **Fix:** on a touch screen (`pointer: coarse`) a text field's text is at least 16px
  (`css-ui-style` `src/touch-fields.css`, outside any layer so a field's own size cannot undo it).
  With a mouse the fields keep the body step. Pinch zoom is untouched: no `maximum-scale` in the
  viewport (WCAG 1.4.4).
- **Test:** `e2e/phone-width.spec.ts`. In CI (Chromium): every page of `support/pages.ts`, the
  sign-in page, the loading screen and four dashboards, at 360 and 393 wide with a touch screen; no
  page is wider than the screen and no text field is under 16px. Locally with `ATRIUM_WEBKIT=1` (CI
  installs Chromium only): the same screens but the pages, in WebKit as an iPhone 15.
- **eMMC or SD card.** A disk named `mmcblk…` is flash on the MMC bus. OMV's MMC backend reads only
  the name: no model (sysfs `device/model` does not exist for MMC), no vendor, and nothing that says
  an eMMC soldered to the mainboard from an SD card in a slot (sysfs `device/type` would, but no OMV
  call returns it). So it is its own kind, known by its name as NVMe is, never read with smartctl,
  and its word is "eMMC or SD card" ("eMMC and SD cards" for the temperatures' group), drawn as a
  flash card with its corner cut, its contacts and a chip; the icon `disk-card`. It no longer shows
  as "Disk" in the drawing or under "Disks of unknown kind".
- **USB flash drives** (known by their udev links since slice 26) now have a kind of their own too,
  so the temperatures draw a USB stick as one, under "USB flash drives", and not as a plain disk
  under "Disks of unknown kind". That group is left for a disk nothing is known of.

## 2026-12-27 — The System map's rows draw no connectors

The owner asked what the horizontal lines between a row's disks, storage and shared folders meant
and why some were short and others long: they lacked context and purpose. They had none: the line
from the disks only filled whatever room the disks left in their column, and the row and the column
headings already say what belongs together. So the rows draw no line at all; the three columns stand
apart as a table's do, under their headings, and the row in focus is shown by its things' plates and
the one target. The network band keeps its path, which is a real one (services, interface, network).

## 2026-12-29 — Slice 30: the way round an area (owner)

The owner said the navigation inside a plugin was terrible: the breadcrumb was barely usable and
moving between pages was laborious, worst of all among the ZFS pools and the RAID arrays. On the
mock that was so: a pool page's only way to another pool was the small "ZFS" link above its title
and then the list; a file system page showed only "tank", never "ZFS"; the Storage index listed no
pool and no array; the ZFS bar of the plugin's pages went away on a pool or file system page; and on
a phone that bar scrolled sideways and hid the snapshot and replication jobs.

- **The breadcrumb is the whole trail** from the area's page down to the parent ("ZFS › tank" over
  "tank/media"), with a chevron between crumbs and a target of at least 24px (about 36px on a touch
  screen). The current page still gets no crumb: the title names it. This replaces the "parent
  page only" rule of 2026-11-25.
- **The index lists the pools and the arrays.** Under ZFS, one entry per pool, then a hairline, then
  the plugin's job pages; under RAID, one entry per array. They show while the reader is in that
  area, from the list queries the list pages already make (nothing new that could wake a disk). On
  a file system or volume page the thumb stays on its pool. So another pool is one press away.
- **The ZFS bar** shows on the pool, file system and volume pages too (not on forms), and it wraps
  at every width instead of scrolling sideways, so all of the plugin's pages are visible on a phone.

## 2026-12-29 — The ZFS pool icon is drives joined into one space (owner)

The owner said the old `zfs-pool` icon (two drives in a basin) leant on the name "tank", which many
pools do not have, and that drives standing in water would read as discs in a fish tank. The icon
now draws what ZFS means by "pool": three drives on stems under one part-filled capacity bar, the
shared space the pool's file systems draw from, as on the pool page under "What it holds". No
water, no basin, no dots; the RAID array keeps its drives on a bus. The large pool picture is
unchanged.

## 2026-12-29 — Slice 31: a pool's and a file system's jobs on their own pages

openmediavault-zfs 8.1.8 added replication jobs that pull from another host, with their own retention
on the destination. Until now a pool or a file system page only linked to the plugin's job pages, so
nothing on tank/media said which jobs snapshot or copy it.

- **The pool page** lists, under "Scrub now…", the scrub jobs of this pool and those of all pools.
- **The file system page** lists, after its snapshots, the snapshot jobs that take it (its own, or a
  recursive one above it) and the replication jobs that copy it or write into it. A pull job's
  source is on the other host, so it shows only on its destination.
- The rows are the plugin's own table, with the same read as its page: on or off, run, delete and
  edit work the same, and a change shows on both. Each list ends with a link to add a job.
- Without the plugin's pages here, the old link stays. The mock index and page setup now hold the
  tool's output for 8.1.8 (commit `b10eae7`), and the default mock has jobs to show.

## 2026-12-29 — Slice 32: the floating rail and the page's entrance (owner)

The owner saw a dashboard template's navigation in a video and said: "I want to emulate the navbar
and the animation to the app." Taken from it: the rail as a floating pill with round ends, set in
from the window's edges; icon-only areas with the name in a small label beside the pill on hover and
focus; the current area on a filled disc with a notch on the pill's edge pointing at the content,
gliding to a new area on a spring (`ease-spring`, 7% overshoot, 450ms); and a page's blocks entering
once when it opens (transparent, soft and 6px lower to sharp and in place, one after another), with
big figures counting up once (`CountUp`). Not taken: its navy and violet, glass, glow and white disc.
The pill stays dark graphite, the disc takes the area's fill (colour marks where you are), and the
index stays beside the pill. A data refresh never animates: no block enters again, no figure rolls.
On a dark page the pill first nearly disappeared; it now lifts off the page on a lighter graphite
with a hairline edge. The shell keeps the rail inside the window while a band shows above it.

## 2026-12-29 — Slice 33: colour in the frame (owner)

The owner said: "The navbar needs some colour in the background like the gradient depicted in the
reel. [...] the app does feel a little too gray, it needs some subtle colour in it." The rail is now
the brand's navy in every area (Racing blue's deep end, the new `navy` primitives), a vertical
gradient lighter at the top, a step lighter on a dark page; its notch paints the same gradient. The
top of the content takes a faint tint of the current area's hue, fading out over 22rem
(`area-tint`), shared by the index. This replaces slice 32's "no navy" and the "one gradient" rule
for these two places only (visual foundation 3.4). Audit: 1602 pairs, 0 failed; neutrals unchanged.

## 2026-12-29 — One palette for every area; the rail's current disc is shaded (owner)

The owner said: "I'm starting to have second thoughts about the colour coded subsystems, it produces
inconsistency. Let's move it to the original theme colour palette." The area hues of 2026-12-17 and
2026-12-20 (storage jade, services sea, network azure, users denim, system graphite) are retired:
every `data-area` resolves to Racing blue's family, and the page's tint (`page-tint`) is one brand
tint in every area. The index's current page wears the selection's thumb (`selected-fill`). On the
rail, hover and current share one circle (at the pill's ends the disc had taken a group selector's
squircle corner), and the current disc is "shaded differently, not tinted": a near-white disc
(`rail-current`) with the drawing in the near-black. Audit: 736 pairs, 0 failed.

## 2026-12-29 — The current disc pressed in, the hovered disc raised (owner)

The owner asked for the selected rail item to "look as if it's been pushed in", and then "perhaps
the hover can be a convex look". Two shadow tokens, the same in both themes: `shadow-rail-current`
(concave: an inner shadow at the top, a light lower lip) and `shadow-rail-hover` (convex: an inner
top highlight, a soft shadow below). A hovered current disc keeps its concave look. No gradient, so
the four kinds of visual foundation 3.4 stand. Design language 6.2.

## 2026-12-29 — The pool picture drops the basin (owner)

The owner asked where the new pool drawing had gone: the icon took design F in slice 31, but the
large and small pool pictures still stood the disks in a basin, the "fish tank" the owner had
rejected. They now draw design F too: the pool's bar on top, with the icon's plane at its left
third, and a stem down to each disk group, spares and other classes. The owner confirmed: "We choose
option f". The ghost picture of the empty state follows. Redesign ZFS 1.1 and 1.2.

## 2026-12-29 — Releases through release-please, from main (owner)

The owner asked: "Should we start considering using release, please, for our pipelines to release?"
and, on the plan, "Yes, and perhaps for the qnap plugin as well". From beta11, releases come from
`main` through release-please (releasing.md, "Cut a release"); the release branch `release/8.0.0`
is retired after beta10.

- **Pull request titles are conventional commits**, checked by the CI job `pr-title`, because each
  pull request is squash-merged under its title and release-please reads it. `feat` and `fix` titles
  are the release notes, written for the NAS owner.
- **The beta's version:** semver `8.0.0-betaN` in the manifest, Debian `8.0.0~betaN`, tag
  `v8.0.0-betaN` as before. Each `feat` or `fix` raises N (release-please's prerelease versioning).
- **debian/changelog** is written on the release pull request by `tools/release/debian-changelog.mjs`
  from the version's CHANGELOG.md section, dated never earlier than the entry before it. beta10 had
  failed lintian once on a hand-written date earlier than beta9's.
- **A draft release first:** release-please creates the tag and a draft; the tag's CI run adds the
  package and publishes it. Pages skips drafts, so the apt repository never lists a release without
  its package.
- **A token of the owner:** the workflow token cannot open a pull request that runs checks, or create
  a `v*` tag (ruleset "release tags", admins only). release-please uses `RELEASE_PLEASE_TOKEN`, a
  fine-grained token the owner creates; until it is set, the workflow does nothing. Releasing by hand
  with a tag still works.
- **main had fallen behind the betas:** the release branch held the OMV 8.9 floor, the VM suite, the
  arrival focus fix and the beta changelog, none of them on `main`. #194 brought `release/8.0.0` to
  `main` before the switch. #159 ("Release 8.0.0", draft) is left for the owner: the final 8.0.0 is
  now the release pull request `chore: release 8.0.0`, which the owner merges after signing the
  release checklist.

## 2026-12-29 — One release token per repository, no expiry; releases only from main (owner)

The owner asked: "Wouldn't it be better to have this set up per repo rather than across multiple
repos?" Yes: each repository has its own `RELEASE_PLEASE_TOKEN`, scoped to that repository only.
On the expiry date the owner said: "Yeah, no expiry on the tokens. It makes no sense", because a
stolen token does its damage long before it expires.

- **What limits a stolen token instead:** it acts as an admin, and the "release tags" ruleset lets
  an admin tag any commit. So the release job now stops unless the tagged commit is on `main`, and
  Pages signs a release only if its tag is on `main` and every file was uploaded by CI. The owner
  agreed: "that to me makes more sense than expiry on a token".
- **v8.0.0-beta10** was made from the retired release branch, before this check. Pages accepts it by
  its pinned commit until a newer release is out; then the pin goes.
- Done in all six repositories (the Atrium UI, QNAP, hardwareinfo, nvidiamanagement, spindown,
  standbysystemdisk); only the first three sign an apt repository.

## 2026-12-30 — ZFS's cache in the memory chart; a choice of how many busy programs (owner)

On a NAS with ZFS the dashboard showed memory at 80 % and no program that used it. The owner
suspected ZFS. On the owner's NAS, 41.5 GiB of the 51 GiB used was the ARC. The ARC is kernel
memory, not a program, so the per-program list cannot show it.

- **Not in the program list:** the owner said: "I wonder if adding arc to the memory list is the
  wrong approach", then: "I think we should also show it in the memory chart". The list stays
  programs only. A line over it says how much of the memory used is the ZFS cache, and that ZFS
  gives it back when programs need it. The memory line in "Right now" carries the cache as a hatched
  band inside it, with a figure, a key and its words in the chart's text alternative.
- **Read through the plugin index, not the contract:** the ARC size comes from the ZFS plugin's
  `zfs.getArcStats` (zarcsummary or arc_summary; it reads the kernel's counters only and wakes no
  disk), every 10 s while the dashboard is shown, as a background read (UI-14). It is called by the
  plugin's id and the index's call key, as the plugin's own ARC Stats page calls it. A contract
  operation for it would make the transport refuse the plugin's ARC Stats page (`contractOwnsCall`),
  so it stays the plugin's call. Without the plugin in the index there is no read and no band.
- **How many lines:** the owner asked: "can we show the top 5, top 3 might not be enough, can this
  value be configurable?" Each list shows 5 until the person chooses 3, 5 or 10 under the lists. The
  choice is a preference in browser storage (`atrium-ui.busiest-count`, one number; UI-13).

## 2026-12-31 — A button to the service's own web page (owner)

The owner noticed that some plugins, File Browser for one, open the classic interface. The renderer
can draw their page; UI-3 kept it classic. File Browser, OwnTone, PhotoPrism and WeTTY each have one
page, a settings form, with an "Open UI" button to the service's own web server on the same NAS,
which the classic interface sends through `/externalRedirect`. "A plugin page never links to another
site" kept the whole page, and so the whole plugin, classic. Dropping only the button was no fix:
that button is why the page exists.

- **The rule change (UI-3):** the owner approved a narrow exception: "Yes please". A form button to
  the service's own web page stands when the classic button builds the address from this page's host
  and a number field of the same form. The interface builds `<scheme>://<this page's host>:<port>/`
  itself (`plugins/servicePage.ts`); no address, host or path comes from the index or the backend. It
  opens in a new tab with `rel="noopener noreferrer"`, marked as external.
- **Stored values, not the draft:** the button opens the port and scheme as saved, which is what the
  service runs on. While the service is off as saved, the button is disabled.
- **What it opens:** all four plugins publish (plugin contracts, section 3.8). Any other
  `/externalRedirect` keeps its page classic, as before.

## 2026-12-31 — File Manager stays classic; column widths are looks (owner)

The owner tested `openmediavault-filemanager` on a NAS and was sent to the classic interface. The
plugin pages tool opens 2 of its 11 pages (the start page and Settings). The browse, edit and search
pages take several values in their address, draw file names as plugin HTML (UI-7), and use
`treeFromRelation` and the `localedate` filter; Trash and the shared-folder list link to them. No
tool rule fixes that: the plugin is a whole file browser drawn in OMV's own interface.

- **No native File Manager page for now:** a page of our own over the plugin's methods was proposed.
  The owner declined: "this feels like the domain of the plugin and this would be doubling up on it.
  I don't see this is as a good move at the moment but it may earn it's place in the future". Its
  browse pages keep opening in the classic interface.
- **Column widths:** `minWidth` and `maxWidth` on a table column only set the classic table's
  narrowest and widest column, so the tool now drops them as looks, like `width` and `flexGrow`.
  This opens 5 more pages of `openmediavault-hardwareinfo` (13 of 14). No plugin of openmediavault's
  own uses them, so `tests/golden-omv.json` is unchanged.

## 2027-01-01 — The upkeep chip: updates and the restart after them, in the top bar (owner)

A forum user asked for update notifications in the top right corner, like the classic interface's
bell. Atrium UI showed the count of updates only on the Dashboard and on System > Information.

- **Not a bell:** the owner asked for something better than a copy: "we are trying to be our own
  thing here with atrium ui". The classic bell is an inbox of news. Atrium UI shows a state instead:
  one chip in the top bar, beside the pending pill, for administrators only, while there is something
  to do. It says "3 updates · 1 security" (a package from a `-security` archive), then "Installing",
  then "Restart needed" when OMV reports one, then "Restarting". When the work is done it leaves;
  there is nothing to dismiss.
- **The whole job in one place:** pressing it opens a small panel. Updates: the packages (security
  first), Install (the Updates page's own task and confirmation) and Review updates. Installing:
  Show progress. Restart needed: Restart now (the Power page's confirmation and wait) or Later.
  Waiting updates come before a restart: install, then restart once.
- **Motion:** the owner asked for "some really clever and relatable animation" and approved the plan:
  "Great plan, go ahead". It is told as a parcel delivery: the parcel drops in and lands with a
  squash, a security seal stamps on, the lid opens and the parcel rocks while it installs with a
  progress track along the chip's foot, the box folds flat and the power mark rises out of it, and
  the arc turns while the NAS restarts. Each step plays once; only real work loops. Under reduced
  motion each stage changes at once and the words carry it.
- **Reads:** no new backend call on opening. The count and the restart come from the shell's
  System.getInformation; the list (Apt.enumerateUpgraded) is a background read only while updates
  wait (UI-14). Install and Restart run only from a press, each after one confirmation (UI-4).

## 2027-01-02 — The dashboard no longer calls a disk "not in use"

A forum report showed the dashboard calling RAID members and LVM physical volumes "not in use".
The 2026-11-27 decision relied on `DiskMgmt.getList` `israid` to find RAID members. Read in OMV's
source, `israid` marks a hardware RAID controller's volume (cciss, arcmsr) and is never true for a
member of a software RAID array. The dashboard reads no arrays and nothing of LVM, so it cannot know
whether a disk with no file system is free.

Decided under the owner's rule of delivering on judgement (2026-12-21), keeping the rule that a
dashboard read never wakes a disk:

- **No new read.** `FileSystemMgmt.getCandidatesBg` would answer it, but it runs `mdadm --detail`,
  which can read an array member, and `wipefs` on a disk udev shows as empty; it stays in the
  add-storage flow.
- **The row says what is known:** the disks hold no file system, may be in a RAID array or LVM, and
  the Disks page shows each one's use. The drawing names the group "No file system". Add storage
  stays on the row.
- The Disks page, which reads the arrays, gains the LVM physical volumes in a change of its own.

## 2027-01-02 — A time format choice (GitHub #222)

- **Report:** with the interface in English, every time read as a 12-hour clock ("3:00 PM"), even in
  a browser set to a 24-hour region. The pages formatted with the interface language "en", which
  Intl reads as US English.
- **Decision (mine, under the owner's standing "use your best judgement"):** one formatter
  (`src/format/dateTime.ts`) for every date and time. The words follow the interface language; the
  clock follows a new preference, **Time format: Automatic, 24-hour, 12-hour**, on the Account page.
  Automatic, the default, takes the clock from the browser's preferred language, and uses the
  browser's own English (en-GB, en-AU) for the date order when it has one.
- **Storage:** one word in `localStorage` (`atrium-ui.time-format`), a non-sensitive preference as
  UI-13 allows, checked when read back.
- **Tests:** the test browser prefers German, then English, so every machine reads the same 24-hour
  clock with English words.

## 2027-01-02 — Plugin dashboard items on openmediavault 8.10 and later

- **Found:** while reading the forum (a note that OMV's own dashboard changed), I checked OMV's
  changelog. openmediavault 8.10 moved a dashboard widget's data to a `dataSource` key with a `kind`
  (`request`, `datastore`, `service`, `none`), and 8.11 added `cols` (the columns a widget spans).
  Most plugins in OMV's tree moved to it: md, lvm2, bcache, nut, podman, k8s, usbbackup. The plugin
  pages tool refused any key it did not know, so on OMV 8.10 and later every one of those items stayed
  in the classic interface: MD devices and the UPS gauge were gone from Atrium UI's dashboard.
- **Fix:** the tool reads `dataSource` of the kinds `request` and `datastore` as the `request` and
  `store` they replace (OMV documents them as the same), and drops `cols` as a look. The kinds
  `service` and `none` have no call to read and stay classic, as does the new `livechart` type
  (Atrium UI draws its own live charts).
- **Checked:** on OMV's tree at 8.11.0 the tool now opens MD devices, LVM volume groups, bcache
  cache devices, the UPS battery and information, and the USB backup jobs; before the fix it opened
  none of them. The contract drift check also passes against 8.11.0, apart from one accepted
  divergence that no longer occurs there (LogFile.getList `search`), to retire when OMV_REF moves.
- **Not changed:** OMV 8.10 also refuses cross-site requests to `download.php`. Atrium UI is served
  from the same origin and sends its POSTs as `application/json`, so it is not affected.

## 2027-01-02 — Plugin live charts on the dashboard

- **Asked:** the owner asked for the `livechart` widget type (openmediavault 8.10) to be drawn in
  Atrium UI. Until now it stayed in the classic interface (entry above).
- **Built:** the plugin pages tool reads a live chart into a `live` item: its read (one reply, or a
  store with the key of each entry), up to four series, the window, the range, the figure and the
  selection. Colours are dropped, as for every item. The dashboard keeps the readings of the visit
  and computes each series as openmediavault does: a value times its scale, a counter as its rate
  per second, a ratio as one change over another; a list shows the busiest entry and changes only
  when another is the plugin's hysteresis times as busy, unless the plugin fixes an entry or the
  person picks one. One series above and one below the line draw as the dashboard's own traffic
  chart; any other set as a line chart.
- **Checked:** on OMV's tree at 8.11.0 the UPS load chart opens; Podman's container resources stay
  classic, because their call is not a read. The mock UPS has a live load chart.

## 2027-01-02 — The system map's rows hover as every row does

- **Owner:** "in the system map section, the hover experience is not consistent with the rest of
  the table rows in the app, and the icons are too small to make sense of them."
- **Was:** the map lit the row under the pointer with a faint blue plate behind each of its things
  and a deeper fill behind the target, and the band's services filled blue. Rows elsewhere highlight
  by form, never by a fill (entry of 2026-12-24).
- **Now:** a map row under the pointer takes the table row's highlight: the raised shadow, the 2px
  outline in the area's ink inside it and the inward glow, with no fill. The target (what a click
  opens) shows as a row's title does: its name and icon in the area's ink, the icon at 1.12 and the
  chevron moved 4px. What it connects to takes the ink alone. A service or an interface in the band
  under the pointer takes the same outline, glow and shadow.
- **Icons:** the icon set gains a 32px size for pictures of things. On the map the disks are 32px
  (24px in the strip of disks without a file system), storage, services and the network 24px, and
  folders and the services that reach them 20px.

## 2027-01-02 — The system map no longer dims anything

- **Owner (on cogs, with a screenshot):** pointing at a service or an interface in the network band
  dimmed the storage rows, while the "Add storage" button on one of them stayed at full strength:
  "a confusing UX".
- **Cause:** a trace from the band lit no storage row, so every row and the map's own things on them
  stepped back (lower opacity, less colour). "Add storage" is the app's button, not one of the map's
  things, so it never took that style.
- **Now:** nothing on the map recedes. A trace lights what the thing under the pointer reaches in the
  area's ink, and everything else stays as it is, which matches the row rule that no other row steps
  back.

## 2027-01-02 — A demo on the project site

- **Owner:** publish the mock (MSW) on the website as a demo people can try, with a sign-in and a
  label that says clearly what the demo's sign-in needs; link it on the site and the forum, clearly
  and visibly.
- **Built:** `pnpm build:demo` (mode `demo`, `.env.demo`, output `dist-demo/`) builds the interface
  on the mock for `/openmediavault-atrium-ui/demo/`, with MSW's worker and a CSP `<meta>` of its own
  (the snippet's policy plus `worker-src`, without Trusted Types, which registering the worker would
  need a policy for). The Pages workflow publishes it at `demo/`. The router's base now comes from the
  build (`/ui/` in the package).
- **UI-11 holds:** the packaged build replaces MODE with "production", so every branch that loads
  the mock is dropped; `tools/build-check` passes on `dist/`. Only the two sentences of the demo's
  sign-in label ship in the language file.
- **Sign-in:** the mock takes any user name and password. In the demo the sign-in card says so first:
  "Demo: sign in with any user name and password", then not to use a real one, and that the demo runs
  only in the browser on example data.
- **Site:** a panel under the front page's buttons gives the same rule with "Open the demo", a Demo
  tile in the rail, a button on "How it's built", and a 404 page that sends a reloaded demo page back
  to the demo's start (GitHub Pages has no fallback to one page).
- **Known limits:** reloading a demo page lands on that 404 page; links to the classic interface go
  nowhere useful on the site.

## 2027-01-02 — The dashboard names the file systems that are not mounted

- **Owner (on gears, with a screenshot):** the dashboard still showed disks as not in use. One disk
  holds a copy of the system disk (ext4 and FAT), the other is a USB flash drive (exFAT and FAT);
  none of their file systems is mounted, and the drawing grouped them under "No file system".
- **Cause:** the dashboard knew only the configured and mounted file systems, so a disk whose file
  systems OMV had not set up looked empty.
- **Now:** the dashboard also reads `FileSystemMgmt.getMountCandidates`, once per visit. Since OMV
  8.6 (the plugin needs 8.9) it reads the udev database and no disk, so the rule that a dashboard
  read never wakes a disk holds; on a NAS with four sleeping disks it answered in about a second
  and woke none. A disk that holds such a file system stands in the drawing's "Not mounted" group,
  and the map's row names what it holds: "Disk sdd holds omv-standby (EXT4) and STANDBY_EFI (FAT),
  not mounted." Only the disks with nothing found are still said to hold no file system. Add
  storage stays on the row: it mounts them.
