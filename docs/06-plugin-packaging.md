# 06 — Plugin packaging

## Package

| Field                     | Value                                                                                                                                                                               |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Source and binary package | `openmediavault-atrium-ui`                                                                                                                                                          |
| Short description         | "new web interface for openmediavault" (Debian synopsis style: no leading article)                                                                                                  |
| Architecture              | `all` (no compiled code)                                                                                                                                                            |
| Depends                   | `openmediavault (>= 8.6)`, `python3`, `python3-yaml`, `${misc:Depends}`. The plugin pages tool needs PyYAML, which `omv-mkworkbench` imports but no openmediavault package declares |
| Build-Depends             | `debhelper-compat (= 13)`. The web bundle is built before packaging (`make build`) and shipped as files, so the package build needs no Node toolchain and no network                |
| Version                   | `8.<minor>.<patch>`; the major follows OMV's major                                                                                                                                  |
| Plugin section            | `XB-Plugin-Section: system`                                                                                                                                                         |
| Licence                   | GPL-3.0-or-later                                                                                                                                                                    |

Follow the conventions of the owner's other OMV plugins for `debian/`, the `Makefile` targets (`make test`, `make build`, `make deb`) and release layout.

## Files installed

```
/var/www/openmediavault-atrium-ui/                                   root:root, dirs 0755, files 0644
    index.html
    assets/…                                                     content-hashed file names
    plugins/                                                     the folder; index.json is generated
/usr/share/openmediavault-atrium-ui/nginx/openmediavault-atrium-ui.conf  the snippet, root:root 0644
/etc/nginx/openmediavault-webgui.d/openmediavault-atrium-ui.conf     symbolic link to it
/usr/share/openmediavault/workbench/navigation.d/atrium-ui.yaml      link in the stock interface
/usr/share/openmediavault/engined/rpc/atriumui.inc                   the AtriumUi RPC service
/usr/share/openmediavault/datamodels/rpc.atriumui.json               its parameter datamodels
/usr/share/openmediavault-atrium-ui/plugin-pages/                    the tool: its entry script and the
    omv-atrium-ui-plugins, omv_atrium_ui_plugins/*.py            Python package (no byte code is written)
/usr/sbin/omv-atrium-ui-plugins                                      symbolic link to the entry script
/usr/share/openmediavault-atrium-ui/plugin-index/                    plugin-index and page-setup schemas
/usr/share/openmediavault-atrium-ui/plugins.d/                       empty; other plugins put their
                                                                 packaged page setup here
/usr/share/man/man8/omv-atrium-ui-plugins.8.gz                       the tool's manual page
/etc/apt/sources.list.d/omv-atrium-ui.sources                        the signed apt repository (conffile)
/etc/apt/preferences.d/omv-atrium-ui.pref                            its pin: this package only (conffile)
/usr/share/openmediavault-atrium-ui/apt/omv-atrium-ui.asc            the repository's public key
/usr/share/doc/openmediavault-atrium-ui/                             README, user guide, copyright, changelog, openapi.json.gz
```

Made by the maintainer scripts, not shipped:

```
/var/www/openmediavault-atrium-ui/plugins/index.json                 written by the tool, root:root 0644
/var/lib/openmediavault-atrium-ui/                                   root:root 0700, made by postinst
    corrections/<package>.json                                   page setup corrections (Page setup page)
    disabled.json                                                plugins taken out by `disable`
/usr/share/keyrings/omv-atrium-ui.asc                                the key the source names, copied by
                                                                 postinst, deleted on purge only
```

_2026-12-26 (owner)._ The apt source, its pin and its key: new versions show up in Update Management. The key stays with the source on `remove`, because apt fails every update for a source whose key is missing. See [releasing.md](releasing.md#remove-and-purge).

**The snippet in `/etc` is a symbolic link, not a configuration file** _(recommended, 2026-11-21)_. A regular file under `/etc` would be a dpkg conffile: it would stay behind after `remove`, and once `postinst` had deleted a snippet that failed `nginx -t`, dpkg would treat it as deleted by the administrator and never install it again. The snippet carries the UI-1 headers and is not meant to be edited, so it belongs to the package like any other file: dpkg removes the link on `remove` and puts it back on a reinstall.

No daemon, no system user, no Salt state, no configuration database entry. Version 1 has no settings.

_2026-12-21 (owner, D14; built in slice 4)._ The plugin pages tool, its trigger, the `AtriumUi` RPC service with its datamodel, and the two folders above. The service and its datamodel are this package's own files in openmediavault's folders, which D1 allows (2026-12-21). The corrections are kept on `remove` and deleted on `purge`; the generated index goes on `remove`. See [plugin contracts](design/plugin-contracts.md).

## Triggers

`debian/triggers` has two jobs:

- **`activate-noawait restart-engined`.** openmediavault's engine reads its RPC services and datamodels when it starts. The trigger is openmediavault's own (its postinst runs `monit restart omv-engined` for it), and every openmediavault plugin activates it. dpkg activates it whenever this package is installed, upgraded, removed or purged, so the engine loads `AtriumUi` after an install and drops it after a removal. No restart is written in the maintainer scripts.
- **`interest-noawait` on four folders:** `/usr/share/openmediavault/workbench`, `/usr/share/openmediavault/datamodels`, `/usr/share/openmediavault/engined/rpc` and `/usr/share/openmediavault-atrium-ui/plugins.d`. A package that installs, changes or removes a file there is a plugin (or openmediavault itself) whose pages may have changed. dpkg then runs `postinst triggered`, once for any number of such changes, after the plugin has been set up (in the container test, at the end of the run).

`postinst configure`, `postinst triggered` and `postinst abort-remove` run `omv-atrium-ui-plugins rebuild`. **A failure of the tool never fails the dpkg run** and never touches the stock interface (a run that takes over ten minutes is stopped and counts as a failure): `postinst` prints the reason and the command to run again on stderr, writes the same line to the system log (`logger -t openmediavault-atrium-ui`), and returns 0. The tool writes the index whole or not at all (a temporary file in the same folder, `fsync`, then a rename), so the previous index stays in place. The rebuild takes the tool's lock in `/var/lib/openmediavault-atrium-ui/`, so it waits for a save on the Page setup page, and the other way round.

The tool sees a plugin only once dpkg lists it as installed (`ii`). A plugin that dpkg has unpacked but not configured yet is left out until the next run.

The files are deliberately **not** placed inside `/var/www/openmediavault/`, which belongs to the `openmediavault` package and is rebuilt by its tooling.

## nginx snippet

OMV's site includes `/etc/nginx/openmediavault-webgui.d/*.conf` at the end of its server block. OMV's own `headers.conf` lives in the same directory and is applied at server level too. The plugin adds one file, [`etc/nginx/openmediavault-webgui.d/openmediavault-atrium-ui.conf`](../etc/nginx/openmediavault-webgui.d/openmediavault-atrium-ui.conf). It is the only copy: the browser tests read their headers from it, and `tools/lib/nginx-conf.test.mjs` checks that every location sends exactly the UI-1 set ([05](05-security.md)). It passed `A1` and the `A9` browser run on the test VM (journal, 2026-11-19), and the Phase 2 run with Trusted Types enforced (journal, 2026-11-20).

In outline:

- `location = /ui` redirects to `/ui/`.
- `location ^~ /ui/` serves `/var/www/openmediavault-atrium-ui/` with `alias` and `try_files $uri /ui/index.html` (deep links get `index.html`), the UI-1 headers and `Cache-Control: no-cache`.
- The nested `location ^~ /ui/assets/` serves the hashed files with the same UI-1 headers and `Cache-Control: public, max-age=31536000, immutable`; a missing file goes to the named location below.
- The nested `location = /ui/plugins/index.json` serves the plugin index with `alias`, as `application/json`, with the same UI-1 headers and `Cache-Control: no-store`. It has no `try_files`: a missing index goes to the named location below, never to `index.html`, and the interface then shows no plugin pages. The nested `location ^~ /ui/plugins/` answers the same plain 404 for anything else in that folder.
- `location @openmediavault_atrium_ui_missing` answers a plain `404 Not found`, with the UI-1 headers and `Cache-Control: no-store`.

Every location repeats the complete header set, because `add_header` in a location replaces the ones inherited from the server block.

What `A1` settled:

- `^~` wins over the stock regular-expression locations: `/ui/index.html` gets these headers, not the stock `index.html` ones, and nothing under `/ui/` reaches PHP.
- `alias` works with `try_files` and a nested **prefix** location for assets. A nested regular-expression location is not needed.
- `$uri/` is left out of `try_files`. With it, a directory without an index answers 403.
- The stock `error_page 404` redirects to the stock interface's 404 page, so a missing asset would get a redirect cached as immutable. The named location returns a plain, uncached 404 instead. Deep links are unaffected, because they fall back to `index.html`.
- `absolute_redirect off` keeps the `/ui` redirect relative.
- **HSTS is not repeated.** OMV sends it only when HTTPS is enabled and forced, and a static snippet cannot follow that setting. When HTTPS is forced, OMV's server-level redirect runs before `/ui/`, and every `rpc.php` reply carries HSTS, so the browser gets the policy on the interface's first call. _(Proposed; owner to confirm.)_
- OMV re-rendering its site leaves the file alone, because its Salt state manages only its own files.
- If the snippet is broken, OMV's nginx state fails its own `nginx -t` and keeps the running configuration, but every later apply that touches nginx fails until the file is fixed. That is why `postinst` must remove a snippet that fails the test.

The snippet contains no variable taken from the request and no proxying.

## Link in the stock interface

`/usr/share/openmediavault/workbench/navigation.d/atrium-ui.yaml` adds "New web interface" to the stock menu. Stock navigation entries go through the stock application's router, so the entry points at its external-redirect route, which opens `/ui/` in a new tab (`A5`, observed):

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

The new interface has a matching "Open the classic interface" link to `/`.

## Maintainer scripts

`postinst configure`:

1. `dpkg-trigger update-workbench` (so the stock interface picks up the navigation entry), as other OMV plugins do.
2. Copy the apt repository's key to `/usr/share/keyrings/omv-atrium-ui.asc` (see [releasing.md](releasing.md#remove-and-purge)).
3. Make `/var/lib/openmediavault-atrium-ui/` and its `corrections/` folder, root only (0700), and rebuild the plugin index (see [Triggers](#triggers)).
4. Put the snippet's link back if an earlier failed configure removed it.
5. `nginx -t`; only if it passes, reload nginx. If it fails, remove the link, reload if what is left passes, and exit with a clear error, which says whether the snippet or something else is at fault. A broken snippet must never take OMV's own interface down. The package stays unconfigured, so it is not reported as installed while `/ui/` is not served.

`postinst triggered`: rebuild the plugin index.

`prerm remove`: delete the generated `plugins/index.json` (and a temporary file of an interrupted write), so that dpkg removes the web root whole.

`postrm remove|purge`: dpkg has removed the link and the files; if `nginx -t` passes, reload nginx; trigger the workbench update; remove what is left of the generated index. On `purge` only, delete `/var/lib/openmediavault-atrium-ui/` and the apt key: an administrator who removes and reinstalls the package keeps their corrections, and apt keeps a working source.

No `omv-salt` run. The engine restart comes from the trigger above, not from the scripts.

## Upgrade, removal, failure

- **Upgrade:** files are replaced; `index.html` is served with `no-cache` and assets have content-hashed names, so browsers pick up the new build on next load. A tab left open on the old build keeps working until reloaded; if a call fails in a way that suggests a version mismatch, the interface offers a reload.
- **OMV upgrade:** the plugin owns no file of another package. OMV re-rendering its nginx site does not touch the include directory. Before declaring support for a new OMV release, run `tools/contract-drift` and the integration suite against it.
- **Removal:** leaves no file, user or nginx rule behind, except the administrator's page setup corrections in `/var/lib/openmediavault-atrium-ui/` and the apt source, pin and key, which `purge` deletes. The stock interface is as it was.

All of this is checked on the test VM by `tools/package-test` (`make package-test NAS=<ssh destination>`, never the owner's server): clean install, reinstall, upgrade from an older build, removal, purge, and a deliberately broken snippet rolled back by `postinst`, each followed by the headers under `/ui/` and a comparison of the stock interface's replies with those recorded before the package was installed. `omv-upgrade` mode upgrades openmediavault with the plugin installed. It also checks the plugin index under `/ui/plugins/index.json`, the state folder, and that the engine has the `AtriumUi` service after an install and not after a removal.

CI builds the package in Debian 13, runs lintian (no error and no warning) and then the container package test, `tools/package-test/in-container.sh`, on every pull request (`make docker-deb`). openmediavault itself cannot run in a container, so a stand-in package takes its place: version 8.6.0-1, the synthetic core files of the tool's tests, the same interest in `restart-engined` and `update-workbench` (it records each trigger it receives), and an nginx site with the parts of openmediavault's own that affect `/ui/`. The fake plugins are the tool's test plugins, packaged in the test. It checks:

- the install brings `python3-yaml`, and configure writes a valid, empty index (root:root 0644; the state folders 0700; no byte code beside the tool; `dpkg --verify` clean), and asks for `restart-engined`;
- the apt source and the pin are conffiles, the key is in place as shipped, apt reads the source, and the pin takes only this package from a repository with its origin (a local one, so the test needs no network);
- nginx serves the index as JSON with `no-store` and the UI-1 headers, a missing index and anything else under `/ui/plugins/` as the plain 404, and deep links still as `index.html`;
- installing a fake plugin runs this package's trigger and puts the plugin in the index; a plugin with a page setup in `plugins.d` uses it; removing a plugin takes it out;
- a correction and `disable`/`enable` reach the index; with the tool made to fail, removing a plugin still succeeds, `postinst` says why, and the previous index stays;
- `remove` asks for `restart-engined` again, takes away the web root, the tool and the service and keeps the corrections and the apt source with its key; a reinstall uses them; `purge` leaves every file and folder as before the install.

What only a real openmediavault shows (the engine loading and dropping `AtriumUi`, the stock interface's replies, the system log line) is checked on the test VM.

- **Backend unavailable:** the interface shows a "cannot reach the NAS" state and retries reads.

## Separation for other interface builders

`spec-api-omv`, `ts-api-omv` and `react-api-omv` are independent of the application (D12). They are not published to a registry in version 1; the bundled `openapi.json` is included in `/usr/share/doc/openmediavault-atrium-ui/` so the contract a given plugin version was built against is available on the system.

## Licence

GPL-3.0-or-later for everything in the repository. `LICENSE` holds the text; `debian/copyright` is in machine-readable format; each source file carries `SPDX-License-Identifier: GPL-3.0-or-later`. Runtime dependencies must be compatible; the licence of each is checked when it is added (UI-11). Fonts shipped in the package (Inter, a monospace face) are under the SIL Open Font License and are listed in `debian/copyright`.
