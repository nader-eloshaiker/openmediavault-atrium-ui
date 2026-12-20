# Plugin pages from contract fragments: design

Other plugins' pages in Atrium UI, without giving up contract-first development. This answers
[open question 1](../01-decisions.md#open-questions) of the decisions.

**Status: direction decided by the owner (2026-12-21, [D14](../01-decisions.md)). To be built after
v8.0.0.** It needs the rule changes of section 7, which only the owner can make. Section 8 lists the
points still to agree.

## 1. The problem

A plugin describes its pages for the classic interface in YAML (`workbench/component.d`): forms,
tables and add and edit forms, and each one names the backend calls it makes. The 27 plugins in
OMV's own repository declare 142 such pages (65 forms, 45 tables, 19 add and edit forms, 13 others).
The plugins from OMV-Extras use the same format.

Drawing those pages straight from the YAML would let a plugin's file choose the backend calls.
Nothing would check them, nothing would mark what is destructive (UI-8), and some of the YAML
carries HTML (UI-2). Contract-first development cannot take a call that nothing has checked.

## 2. The decision

Each plugin's calls get a **contract fragment** in the format of `web/packages/spec-api-omv/src`,
with a description of its pages. Atrium UI ships a **tool that the administrator runs on the NAS**.
For each installed plugin, the tool finds the plugin's fragment, checks it against what is
installed, and gives the interface the fragments that pass.

**Where a fragment comes from, in this order:**

1. **The plugin's own package.** A plugin may ship its fragment as a file. It arrives through apt,
   signed with the plugin's repository.
2. **A source that the plugin names.** A plugin may name an HTTPS address for its fragment in its
   package's control fields.
3. **The Atrium UI fragments repository.** When a plugin names nothing, the tool looks there.
4. **None.** The plugin keeps its link to the classic interface under **Add-ons**.

## 3. The fragments repository

Name to agree (section 8); this design calls it `atrium-ui-plugin-contracts`. It holds the fragments
for plugins whose authors do not ship one.

```
plugins/
  <package>/                    the plugin's Debian package name, such as openmediavault-ftp
    plugin.yaml                 package, the plugin versions the fragment holds for (from, before),
                                the pinned source ref it was read from, who reviewed it
    operations/<Service>/*.yaml the calls, as in spec-api-omv/src/operations
    schemas/*.yaml              the request and response schemas
    examples/*.json             scrubbed captures (rule 2 of AGENTS.md)
    pages.yaml                  the pages, in the vocabulary of section 5
    accepted.json               accepted drift, as in tools/contract-drift
```

Its CI runs the checks of section 4.2 against each plugin's source at the pinned ref. It also runs
the contract lint rules of `spec-api-omv`, which it takes in from this repository as a package, so
the two never differ. A release publishes one JSON file for each plugin and version range, and a
signed index of them. The public key that checks the index ships in the Atrium UI package.

The same format is the one a plugin author ships (section 2, sources 1 and 2). This repository is
where the format is proved before any author depends on it.

## 4. The tool on the NAS

### 4.1 What the administrator runs

`omv-atrium-ui-plugins`, installed by the Atrium UI package. It runs as root, from a shell.

- `update`: finds and fetches each installed plugin's fragment, checks it and publishes the
  fragments that pass.
- `status`: lists each installed plugin with the source of its fragment, its version range and the
  result of the check. A failure gives its reason in words.
- `remove <package>`: takes one plugin's pages out of the interface.

A package trigger repeats the check, offline, whenever a plugin is installed, upgraded or removed.
It uses only fragments already on the NAS, because a maintainer script must not reach the network.

### 4.2 The checks

The tool publishes a fragment only when all of these pass. A fragment that fails stays out.

1. **The format:** the file parses as JSON, within a size limit, and matches the fragment schema.
   The tool fetches JSON only, never YAML.
2. **The source:** a fragment from the network comes over HTTPS. One from the fragments repository
   must match its signed index.
3. **The version:** the installed version of the plugin (from `dpkg-query`) is inside the fragment's
   range.
4. **Its own calls only:** every service the fragment names is registered by a file that the
   plugin's own package installs (`/usr/share/openmediavault/engined/rpc/*.inc`, checked with
   `dpkg -S`). A fragment can never name one of OMV's calls or another plugin's. So a fragment can
   never bring in a call from the private review list.
5. **No looser than the backend:** every request schema is checked against the plugin's installed
   datamodel (`/usr/share/openmediavault/datamodels/rpc.<service>.json`), as the drift check does.
6. **The marks:** every call carries `x-omv-role`, and every call that deletes or overwrites
   carries `x-omv-destructive`.
7. **The pages:** `pages.yaml` names only calls of the same fragment, and only the page parts of
   section 5.

The tool is written in Python 3 with the standard library only. `openmediavault` already depends on
Python 3, so the package needs nothing new.

### 4.3 What it publishes

One file, `/var/www/openmediavault-atrium-ui/plugins/index.json`, root-owned and not writable by
the web user. It holds the merged fragments that passed. The nginx location already serves that
folder, with the UI-1 headers.

## 5. The pages

One shared renderer draws a page from its description, in our design and with our components. The
vocabulary is small and closed:

- **Form:** fields (text, number, switch, choice, shared folder, password), the call that reads
  them and the call that saves them. A save goes into the pending-changes banner, as every save
  does.
- **Table:** columns, the call that lists the rows, and row actions (edit, delete, run).
- **Add and edit form:** a form opened from a table.

What the vocabulary cannot express stays in the classic interface.

## 6. In the interface

- When it starts, the interface reads `plugins/index.json` once, through the transport module. When
  the file is missing or is not a valid index, there are no plugin pages, and every plugin opens in
  the classic interface.
- **Add-ons** lists each installed plugin. A plugin in the index opens here. A plugin not in the
  index opens in the classic interface, as now.
- The routes are static: `/add-ons/$plugin/$page`. Both segments only select an entry of the
  index, so anything else is "not found".
- A plugin call goes through the transport module by its operation in the index. The transport
  module checks the request against the fragment's schema before it sends it. The backend checks it
  again against its datamodel, as it does for every call.
- Every text from the index or a response is drawn as text (UI-2). The index carries no addresses
  (UI-3). The only link is the plugin's classic page, a literal relative path.
- Fields marked `x-omv-secret` are masked and never stored (UI-5, UI-6).
- Destructive calls get the same confirmations as OMV's own, with a typed name for `data` (UI-8).
- Plugin calls get checks at run time only, not compile-time types, because the interface reads
  them only after the tool runs.

## 7. The rule changes this needs (owner)

Proposed wording. Nothing changes until the owner approves it.

- **UI-4:** add "A plugin call is allowed only if it is in the plugin index that
  `omv-atrium-ui-plugins` published after its checks (plugin contracts, section 4.2)."
- **UI-10:** add "The transport module also reads the plugin index, with `GET`, from its one fixed
  path."
- **AGENTS rule 6:** a plugin page builds no `{service, method}` pair itself. The transport module
  takes the pair from the checked index.
- **AGENTS rule 7:** the plugin index is the second source of types, checked at run time.
- **05-security, "What the plugin adds":** a root tool that may fetch over HTTPS when the
  administrator runs it, a package trigger and one generated file.
- **06-plugin-packaging:** the package installs the tool, the trigger, the index's public key and
  the `plugins/` folder.

## 8. Points to agree before the build

1. The repository's name and owner account.
2. The control field a plugin uses to name its source (proposed: `XB-Atrium-UI-Contract`) and the
   path where a plugin ships its own fragment (proposed:
   `/usr/share/openmediavault-atrium-ui/plugins.d/<package>.json`).
3. The first plugins. Proposed: the owner's own plugins, and then the most-used plugins from
   OMV-Extras.
4. Who may review a fragment in the repository: the owner only, or also a plugin's author.
