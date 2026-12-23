# omv-atrium-ui-plugins

The NAS-side tool of [plugin contracts](../../docs/design/plugin-contracts.md). It reads each
installed plugin's own files (its workbench YAML, its `rpc.*` datamodels and its RPC services'
PHP), builds the plugin's page setup, checks it, and writes the plugin index that Atrium UI reads:
`/var/www/openmediavault-atrium-ui/plugins/index.json`. It also reads the plugin's dashboard widgets
(`workbench/dashboard.d`) into the index as dashboard items (plugin contracts, section 3.7). It
never reaches the network.

It needs Python 3 (Debian 13 has 3.13) and PyYAML (`python3-yaml`), nothing else.

## Commands

Run as root on the NAS. A package trigger runs `rebuild` when a plugin is installed, upgraded or
removed.

| Command                                 | What it does                                                                                                                                                                                                                                                                                              |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `status [package ...]`                  | Each plugin: its page setup (packaged or built from its own settings pages), the result of each check with its reasons, its pages, and each destructive call with its kind and why. `--short` shows the checks only                                                                                       |
| `rebuild`                               | Builds every plugin's page setup again and writes the index                                                                                                                                                                                                                                               |
| `disable <package>`, `enable <package>` | Takes a plugin's pages out of Atrium UI, or puts them back, then rebuilds                                                                                                                                                                                                                                 |
| `check <file>`                          | Checks a page setup file against its plugin. Publishes nothing                                                                                                                                                                                                                                            |
| `summary`                               | Per plugin, the pages that open, the destructive calls and the dashboard items, as JSON. The golden test compares it                                                                                                                                                                                      |
| `page-setup <package>`                  | One plugin's page setup in effect. With `--json`, every call and page with where each value comes from (the plugin's own pages, its packaged page setup or a correction), and `pageSetup`, the full page setup that Atrium UI exports                                                                     |
| `set-corrections <package> <file>`      | Checks a page setup file as a packaged one is checked and keeps it as the plugin's corrections, then publishes that plugin again. Only what differs from the packaged page setup and the tool's reading is kept, with the plugin version it was made for. A refusal gives its reasons and changes nothing |
| `reset-corrections <package>`           | Removes the plugin's corrections, then publishes that plugin again                                                                                                                                                                                                                                        |

`status`, `page-setup`, `set-corrections` and `reset-corrections` take `--json`; Atrium UI's
`AtriumUi` RPC service runs them so (the Page setup page, plugin contracts section 8.1). Writes take
a lock in the state folder, so two saves and the package trigger take turns. A page slug
`page-setup` is kept for that page: no plugin page takes it.

Options, after the command:

- `--tree DIR`: read plugins from a source tree instead of the installed packages. `DIR` is
  openmediavault's `deb/` folder, or one plugin's repository root. Give it more than once to read
  more trees. In a tree nothing counts as changed.
- `--state DIR`: where the administrator's choices are kept (default
  `/var/lib/openmediavault-atrium-ui`): `disabled.json` and `corrections/<package>.json`.
- `--out FILE`: where `rebuild` writes the index.

The tool reads the JSON Schemas of the index and the page setup from
`$OMV_ATRIUM_UI_SCHEMA_DIR`, then `/usr/share/openmediavault-atrium-ui/plugin-index/`, then this
repository's `web/packages/spec-api-omv/src/plugin-index/`.

## On the NAS

The package `openmediavault-atrium-ui` installs the tool and runs it
([docs/06](../../docs/06-plugin-packaging.md#triggers)):

- `/usr/sbin/omv-atrium-ui-plugins`, a link to the entry script in
  `/usr/share/openmediavault-atrium-ui/plugin-pages/`, beside the `omv_atrium_ui_plugins` package.
  The entry script writes no byte code there.
- The two schemas in `/usr/share/openmediavault-atrium-ui/plugin-index/`.
- An empty `/usr/share/openmediavault-atrium-ui/plugins.d/` for packaged page setups.
- `/var/lib/openmediavault-atrium-ui/`, root only, made by `postinst`, kept on remove and deleted
  on purge.

A dpkg trigger on openmediavault's `workbench`, `datamodels` and `engined/rpc` folders and on
`plugins.d` runs `rebuild` whenever a package changes a file there. `rebuild`, `enable` and
`disable` take the lock in the state folder, as a save does. When the tool fails during a dpkg run,
the run goes on, the previous index stays, and the reason goes to stderr and the system log.

## For a plugin's owner: packaging a page setup

Without a page setup, the tool builds one from your plugin's settings pages. Package one only to
say what your configuration cannot: the exact words for what a destructive action loses, a better
kind for a call, pages that should stay in the classic interface, or better words.

1. Write `<package>.page-setup.json` in the format of
   `web/packages/spec-api-omv/src/plugin-index/page-setup.schema.json`. An administrator can also
   export the full page setup from Add-ons > the plugin > Page setup, and you can package that
   file as it is.
2. Check it on a NAS with your plugin installed:

   ```sh
   omv-atrium-ui-plugins check openmediavault-example.page-setup.json
   ```

   Or check it against your repository, with openmediavault's own tree for the core datamodels:

   ```sh
   python3 omv-atrium-ui-plugins check openmediavault-example.page-setup.json \
       --tree ~/src/openmediavault-example --tree ~/src/openmediavault/deb
   ```

   It prints every check and every destructive call, and says whether the page setup passes.

3. Install it in your package as
   `/usr/share/openmediavault-atrium-ui/plugins.d/<package>.json`.

What the tool reads, and what keeps a page in the classic interface, is in plugin contracts
section 3; section 3.3 counts it over OMV's own plugins. A page that reads values of its address
query (`_routeQueryParams.namespace`) opens when every link to it in your plugin gives them; a
`codeEditorPage` opens as read-only text; `{% for %}` loops over a list, `moment()` as a starting
value, `shapeShifter` columns and `successCopyToClipboard` (shown in a dialog before it is copied)
are read as well.

A table action's form dialog (`formDialog`) is part of its page: a page setup corrects its fields'
words and its button's call as it corrects a page's. A form's button that opens a dialog keeps its
page classic, because openmediavault opens dialogs only from a table's actions.

A page setup refers to your pages by the component's `name` and to calls as `Service.method`. It
cannot add a call, change a request schema or widen a role. It holds plain text only: no HTML, no
addresses, and only `{{name}}` placeholders.

## Tests

```sh
cd tools/plugin-pages
python3 -m unittest discover -s tests -t .
```

The unit tests use the small synthetic plugins in `tests/fixtures/tree`, the form dialogs of
`tests/fixtures/dialogs`, and the slice-6 kinds (query values, code pages, loops, copy text) of
`tests/fixtures/more-pages`. The golden test runs when
`OMV_SOURCE_DIR` names an openmediavault checkout at the pinned `OMV_REF` (and reads the ZFS plugin
when `OMV_ZFS_SOURCE_DIR` names its checkout at `OMV_ZFS_REF`). It compares every plugin with
`tests/golden-omv.json` and fails when a page that opened no longer does, or a destructive reading
changes. After a deliberate change, write the summary again with `summary` (see
`tests/test_golden.py`).
