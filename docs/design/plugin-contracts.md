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

**Every fragment is signed** (owner, 2026-12-21). The tool checks the signature before it reads
anything else in the file, and refuses a fragment without a valid one (section 4.2).

**Where a fragment comes from, in this order:**

1. **The plugin's own package.** A plugin may ship its fragment as a file, with its signature.
2. **A source that the plugin names.** A plugin may name an HTTPS address for its fragment in its
   package's control fields.
3. **The Atrium UI fragments repository.** When a plugin names nothing, the tool looks there.
4. **None.** The plugin keeps its link to the classic interface under **Add-ons**.

### 2.1 Who signs, and how the tool knows the key

| Source | Signed by | The public key comes from |
| ------ | --------- | ------------------------- |
| The plugin's own package | The plugin's author | A key file in the plugin's own package, at a fixed path |
| A source the plugin names | The plugin's author | The same key file. A named source without a key file in the package is refused |
| The fragments repository | The Atrium UI release key | The Atrium UI package |

So every key reaches the NAS inside a package that apt has already checked. A key file from one
plugin's package checks only that plugin's fragments. A fragment from a named source cannot be
changed by whoever runs the web server, because they do not hold the author's key.

**What the signature covers.** A fragment is one file, signed whole with a detached OpenPGP
signature. The file names its plugin package, its version range and a serial number, so a valid
fragment for one plugin cannot be passed off as another's. The tool remembers the highest serial it
accepted for each plugin and refuses a lower one, so nobody can roll a plugin back to an older
fragment.

**The tool checks with `gpgv`,** against only the one key that section 2.1 names for that source,
never the system's keyrings. The Atrium UI package gains `Depends: gpgv`, because Debian 13's apt
no longer pulls it in.

**A key is replaced** by a new version of the package that carries it. The Atrium UI release key is
kept offline by the owner (section 8).

### 2.2 What a fragment carries

A fragment is one JSON file with five parts. The fragment schema in this repository holds every
field and its limits. The tool and the renderer accept nothing outside it.

**1. Its header**

- The fragment format's version, and the Atrium UI versions that can read it. An Atrium UI that is
  too old or too new for the format leaves the plugin on its classic link.
- The plugin's package name, the plugin versions it holds for (`from`, `before`), and the OMV
  versions it holds for.
- The serial number of section 2.1.

**2. Its calls, with every mark that OMV's own calls carry** ([04](../04-api-contract.md#extensions))

- `x-omv-rpc` (the service and method), `x-omv-role` and `x-omv-readonly`.
- `x-omv-dirty`: the modules that a save marks as changed, so that the pending-changes banner and
  Apply work.
- `x-omv-task`: a call that starts a background task, so that the task helper follows it.
- `x-omv-destructive`, its kind, and which field names the object that a confirmation names and
  that `data` asks the user to type.
- `x-omv-secret` on secret fields, `x-omv-omit` and `x-omv-presence` on reply fields that must not
  reach the page, and `x-omv-int64` and `x-omv-coerce` for the backend's number quirks, so that the
  transport module normalises a plugin's replies as it does OMV's.
- Request and response schemas. The request schemas are no looser than the plugin's datamodel
  (section 4.2).
- **Not allowed:** `x-omv-download`. The download endpoint stays limited to the built contract's
  fixed list (UI-4).

**3. Its place in the interface**

- The menu group it joins (Storage, Services, System, Network, Users or Diagnostics). Its pages
  take that group's area colour.
- Its menu title, and an icon chosen by name from the interface's own icon set. A fragment carries
  no pictures and no styles.
- Who sees it: administrators only, or every user.
- The plugin's classic page, as a literal relative path, for the link "Open in the classic
  interface".

**4. Its pages**

- Each page in the vocabulary of section 5: its title, its sections, and for each field its type,
  its label and its help.
- For each field that refers to an OMV object (a shared folder, a certificate, a user, a network
  interface), the kind of object. The renderer then uses its own picker and OMV's own list call,
  which is in the built contract.
- For each table: the field that identifies a row, the columns and how each is shown (text, size,
  date and time, a switch, a status word), and the row actions.
- Fields that show only when another field has a given value.
- The service status, if the plugin runs a service, so that it joins Diagnostics > Services and the
  dashboard's services.

**5. Its words**

- Every label, help text, empty state, confirmation and status word, in English, as plain text with
  `{{name}}` placeholders only. No HTML and no addresses (UI-2, UI-3).
- The "what is lost" sentence of each destructive call (UI-8).
- A length limit on each kind of text, so that a long label cannot break a page on a phone.
- Room for other languages later, keyed as in the interface's own locale files.

The fragments repository also keeps an example reply for each call (scrubbed, rule 2 of AGENTS.md).
These are not part of the published file. They feed the renderer's tests and a mock scenario, so
that each plugin's pages can be seen and checked on the mock before a release.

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
the two never differ. A release publishes one JSON file for each plugin and version range, each
with its signature by the Atrium UI release key. CI builds the files; the owner signs them, so the
key never sits in CI.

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

1. **The signature:** the fragment's signature is valid for the one key of its source (section
   2.1), and its serial is not lower than the last one accepted. The tool checks this first, on the
   raw bytes, before it parses anything.
2. **The format:** the file parses as JSON, within a size limit, and matches the fragment schema.
   It names the plugin it was asked for. The tool fetches JSON only, never YAML, and only over
   HTTPS.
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
Python 3. The one new dependency is `gpgv`.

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
  administrator runs it and accepts only signed fragments, a package trigger and one generated
  file.
- **06-plugin-packaging:** the package installs the tool, the trigger, the Atrium UI release key
  and the `plugins/` folder, and depends on `gpgv`.

## 8. Points to agree before the build

1. The repository's name and owner account.
2. The control field a plugin uses to name its source (proposed: `XB-Atrium-UI-Contract`), and the
   paths where a plugin ships its own fragment and its key (proposed:
   `/usr/share/openmediavault-atrium-ui/plugins.d/<package>.json`, `.json.sig` and `.asc`).
3. The Atrium UI release key: who holds it and where it is kept offline. Proposed: the owner, with a
   second, offline key ready to replace it.
4. The first plugins. Proposed: the owner's own plugins, and then the most-used plugins from
   OMV-Extras.
5. Who may review a fragment in the repository: the owner only, or also a plugin's author.
