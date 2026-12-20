# Plugin pages from contract fragments: design

Other plugins' pages in Atrium UI, without giving up contract-first development. This answers
[open question 1](../01-decisions.md#open-questions) of the decisions.

**Status: direction decided by the owner (2026-12-21, [D14](../01-decisions.md)). To be built after
v8.0.0.** It needs the rule changes of section 8.1, which only the owner can make. Section 9 lists
the points still to agree.

## 1. The problem

A plugin describes its pages for the classic interface in YAML (`workbench/component.d`): forms,
tables and add and edit forms, and each one names the backend calls it makes. The 27 plugins in
OMV's own repository declare 142 such pages (65 forms, 45 tables, 19 add and edit forms, 13 others).
The plugins from OMV-Extras use the same format.

Drawing those pages straight from the YAML, with nothing else, would let a plugin's files choose
the backend calls with nobody's review. Nothing would mark what is destructive (UI-8), and some of
the YAML carries HTML (UI-2).

## 2. The decision

1. **The plugin's own configuration is the main source.** A plugin already says most of what
   Atrium UI needs: its pages, fields, labels, menu place and calls in its workbench YAML, and its
   exact request parameters in its datamodels. The tool reads those on the NAS. A plugin owner does
   not copy any of it into another format (section 3).
2. **A small, signed fragment says the rest** (section 4): what the plugin's configuration cannot
   say, such as what a destructive action loses, and which pages open here.
3. **Where the fragment comes from, in this order:**
   1. **Inside the plugin's own package**, attached by the plugin's owner.
   2. **The Atrium UI fragments repository**, when the package carries none.
   3. **None: the tool generates the plugin's pages from its configuration alone** (owner,
      2026-12-21), when the plugin is installed (section 3.1).
4. **Every fragment is signed** (owner, 2026-12-21; section 5).

## 3. What comes from the plugin's own configuration

The tool reads only files that the plugin's own package installs (checked with `dpkg -S`).

| Atrium UI needs | Taken from |
| --------------- | ---------- |
| The pages, their kind (form, table) and their order | `workbench/route.d` and `component.d` |
| The menu place, title and position | `workbench/navigation.d` (`path`, `text`, `position`). The parent path gives the menu group (`services.ftp` joins Services) and so the area colour |
| The menu icon | The `icon` name, mapped to the interface's own icon set by a fixed table. An unknown name gets the group's icon |
| Form fields: type, name, label, help, starting value | The form's `fields` (`checkbox`, `textInput`, `numberInput`, `select`, `passwordInput`, `textarea`, `tagInput`, `sharedFolderSelect`, `sslCertSelect`, ...) |
| Fields that show or are required only for a given value | The fields' `modifiers` and `validators` (`requiredIf`, `visible`, ...) |
| Fields that refer to an OMV object | `sharedFolderSelect`, `sslCertSelect` and the like. The renderer uses its own picker and OMV's list call from the built contract |
| Secret fields (`x-omv-secret`) | `passwordInput` |
| Table columns and how each is shown | The table's `columns` (`prop`, `name`, `cellTemplateName`: `checkIcon` as a switch, `binaryUnit` as a size, `chip` as tags, ...) |
| The name of a row, for confirmations | The table's `rowEnumFmt` (`{{ sharedfoldername }}`) |
| Row actions: add, edit, delete, run | The table's `actions` (`template: create`, `edit`, `delete`) |
| The calls a page makes | `request` and `store.proxy`: the service and the methods |
| Background tasks (`x-omv-task`) | Actions of type `taskDialog` |
| The exact request parameters | The plugin's datamodels (`datamodels/rpc.<service>.json`). The request schema is built from them, so it is never looser than the backend |
| Who sees the pages | The routes' `permissions`. Administrators only when none is given |
| Each call's role | The PHP method's own role check (section 3.2) |
| Which calls are destructive, and their kind | The pages' actions, the method names and the PHP methods (section 3.2) |
| The words | The `_("...")` labels, in English, and later the plugin's own translations |
| The classic page, for "Open in the classic interface" | The route's `url`, as a literal relative path |

**What the tool does with the plugin's text.** It reads every text as plain text. It removes HTML
tags, keeps their words and drops their addresses (UI-2, UI-3). It evaluates no template except the
few fixed forms the renderer knows (a row's field, a route parameter). A page that uses anything
else stays in the classic interface.

**Pending changes need nothing from the plugin.** After any plugin save, the interface reads OMV's
pending-changes state again, with a call already in the built contract, and shows the banner.

### 3.1 A plugin without a fragment

When neither the plugin's package nor the fragments repository has a fragment, the tool generates
the plugin's pages from its configuration alone. The package trigger does this when the plugin is
installed or upgraded, offline.

- **The tool marks the destructive calls itself**, from the plugin's own files (section 3.2). So
  UI-8 holds as written: each one asks, names the object and says what is lost, and a
  `data`-destructive one asks the user to type the name.
- **Every page that can be drawn opens here.** A page with a part the renderer does not know keeps
  its classic link.
- **The other checks still apply** (section 7.2, checks 3 to 6). Above all, the pages call only the
  plugin's own services, so a generated page can never reach a call on the private review list.
- **The page says where it came from.** A generated page carries one line under its title: "Built
  from this plugin's own settings pages. Its actions are not reviewed for Atrium UI." Add-ons shows
  the same words beside the plugin.

A generated plugin moves to its fragment as soon as one appears, in its package or in the
repository.

### 3.2 How the tool tells a destructive call

The tool reads three things that the plugin already ships. Each call that its pages make gets one
of three results.

**1. Is the call destructive?** Yes when any one of these holds:

- A page runs it from a delete action (`template: delete`) or after a confirmation that the plugin
  declares (`confirmationDialogConfig`).
- Its method name says so: delete, remove, destroy, wipe, purge, format, reset, clear, restore,
  rollback, prune or erase, at the start or the end of the name (`deleteShare`, `imageDelete`).
- Its PHP method (in the plugin's `engined/rpc/*.inc`) runs a command or function that erases:
  `rm`, `unlink`, `rmdir`, `wipefs`, `mkfs`, `dd`, `sgdisk`, `blkdiscard`, `lvremove`, `vgremove`,
  `zfs destroy` or a container tool's remove.
- A page runs it as a background task (`taskDialog`) that the tool cannot follow to its end. A job
  run can delete at its destination through a script that the PHP only starts, as Atrium UI's own
  Rsync jobs can (the run of a copy job asks for a typed name).

**2. Which kind?**

- **`access`, settings only:** the PHP method does nothing but check the caller and the parameters,
  read and delete configuration objects, and notify. This is the common delete of a plugin's
  settings entry (an FTP share, a ban rule). The confirmation names the row and says: "Only its
  settings are removed."
- **`data`, in every other case:** the method erases, calls other code that the tool cannot follow,
  or anything else. The confirmation names the row, says "This may erase data that cannot be
  recovered.", and asks the user to type the row's name.

So when the tool is not sure, it takes the strictest kind. A wrong guess costs one typed name, never
a lost file.

**3. Who may call it?** The PHP method's own role check (`validateMethodContext`) gives the role, and
the parameter check (`validateMethodParams`) names the datamodel of its request.

**How good this is.** Over the 204 methods of the 27 plugins in OMV's repository, the method names
mark 19 calls. The delete actions add the ones that the names miss (`rmi` in the Kubernetes
plugin). The PHP adds the ones with neither (`restoreSnapshot`, which overwrites). The USB backup
plugin's run is caught by the task rule: its `rsync --delete` is in a script that its PHP only
starts, where no reading of the PHP can see it. The fragments repository's CI runs the same reading over every plugin it knows and
shows each result, so a reviewer confirms the result rather than writing it.

A fragment overrides the result for any call it names: a better kind, and exact words for what is
lost.

## 4. What the fragment adds

A fragment is one small JSON file. It refers to the plugin's pages and calls by the names in the
plugin's own configuration (the component's `name`, the service and method). The fragment schema in
this repository holds every field and its limits.

1. **A header:**
   - The fragment format's version, and the Atrium UI versions that can read it.
   - The plugin's package name, the plugin versions it holds for (`from`, `before`), and the OMV
     versions.
   - A serial number (section 5).
2. **The pages it opens in Atrium UI.** Only the pages it lists open here. The others keep their
   classic link.
3. **For each destructive call (UI-8):** its kind (`data`, `access` or `service`) and the sentence
   that says what is lost, where they differ from the tool's own reading (section 3.2). For `data`,
   the name to type is the row's `rowEnumFmt` unless the fragment names another field.
4. **For each call, what the configuration cannot say:** whether it is read-only, and the reply fields that must not reach the page (`x-omv-omit`,
   `x-omv-presence`) or that need the number fixes (`x-omv-int64`, `x-omv-coerce`).
5. **The service status**, if the plugin runs a service, so that it joins Diagnostics > Services
   and the dashboard's services.
6. **Words that replace the plugin's own**, where they need it: a label, help text or empty state.
   Plain text with `{{name}}` placeholders only, within length limits so that a phone layout holds.

**Not allowed in a fragment:** HTML, addresses, styles, pictures, and `x-omv-download`. The download
endpoint stays limited to the built contract's fixed list (UI-4).

## 5. Signing

**Every fragment is signed** with a detached OpenPGP signature. The tool checks it with `gpgv` before
it reads anything else in the file, and refuses a fragment without a valid one.

| Where the fragment is | Signed by | The public key comes from |
| --------------------- | --------- | ------------------------- |
| Inside the plugin's package | The plugin's owner | A key file in the same package, at a fixed path |
| The fragments repository | The Atrium UI release key | The Atrium UI package |

Every key reaches the NAS inside a package that apt has already checked. A key file in one plugin's
package checks only that plugin's fragment. The plugin's own configuration needs no second
signature: it arrives in the same package, checked by apt.

**What the signature covers.** The fragment is signed whole. It names its plugin package, its
version range and a serial number, so a valid fragment for one plugin cannot be passed off as
another's. The tool remembers the highest serial it accepted for each plugin and refuses a lower
one, so nobody can roll a plugin back to an older fragment.

**The tool checks** against only the one key of that source, never the system's keyrings. The Atrium
UI package gains `Depends: gpgv`, because Debian 13's apt no longer pulls it in.

**A key is replaced** by a new version of the package that carries it. The Atrium UI release key is
kept offline by the owner, never in CI (section 9).

## 6. The fragments repository

Name to agree (section 9); this design calls it `atrium-ui-plugin-contracts`. It holds the fragments
for plugins whose packages carry none.

```
plugins/
  <package>/                 the plugin's Debian package name, such as openmediavault-ftp
    fragment.yaml            section 4; built to fragment.json for a release
    source.yaml              the plugin's source repository and the ref it was checked against
    examples/*.json          scrubbed example replies (rule 2 of AGENTS.md)
```

Its CI runs the tool's derivation and checks (sections 3 and 7.2) against each plugin's source at
the pinned ref, so a fragment that names a missing page, call or field fails there first. It also
runs the contract lint rules of `spec-api-omv` over the derived contract. The examples are not
published: they feed the renderer's tests and a mock scenario, so that each plugin's pages can be
seen on the mock before a release. CI builds the release files; the owner signs them.

A plugin owner who attaches a fragment to their package can run the same CI checks, from a template
in this repository.

## 7. The tool on the NAS

### 7.1 What the administrator runs

`omv-atrium-ui-plugins`, installed by the Atrium UI package. It runs as root, from a shell.

- `update`: for each installed plugin, finds its fragment (section 2), fetches the repository's
  fragments when needed, checks everything and publishes the plugins that pass.
- `status`: lists each installed plugin with where its fragment came from, its version range and
  the result of the check. A failure gives its reason in words.
- `remove <package>`: takes one plugin's pages out of the interface.

A package trigger runs, offline, whenever a plugin is installed, upgraded or removed, because the
plugin's configuration may have changed. It uses the plugin's own fragment, or a repository fragment
already on the NAS, or else generates the plugin's pages (section 3.1). A maintainer script must
not reach the network, so only `update` fetches the repository's fragments.

### 7.2 The checks

The tool publishes a plugin only when all of these pass. Checks 1 and 2 apply to a fragment. A
fragment that fails them is set aside, and the plugin is generated (section 3.1). A plugin that
fails checks 3 to 7 keeps its classic link.

1. **The signature** of the fragment is valid for the one key of its source, and its serial is not
   lower than the last one accepted. Checked first, on the raw bytes, before anything is parsed.
2. **The format:** the fragment parses as JSON, within a size limit, matches the fragment schema and
   names the plugin it was asked for. The tool fetches JSON only, and only over HTTPS.
3. **The version:** the installed plugin (from `dpkg-query`) and OMV are inside the fragment's
   ranges.
4. **Its own files:** every configuration file the tool reads belongs to the plugin's package.
5. **Its own calls only:** every service that the plugin's pages call is registered by a file of
   the plugin's own package (`/usr/share/openmediavault/engined/rpc/*.inc`). The only other calls
   are the built contract's list calls behind the renderer's own pickers. So a plugin page can never
   reach a call from the private review list.
6. **Every page the fragment lists can be drawn:** only known field types, column kinds, actions
   and template forms. Every page, call and field the fragment names exists in the configuration.
7. **Every destructive call has its kind**, from the fragment or from the tool's own reading
   (section 3.2).

The tool is written in Python 3 with the standard library only. It reads YAML through a small,
safe reader of the subset that workbench files use. `openmediavault` already depends on Python 3;
the one new dependency is `gpgv`.

### 7.3 What it publishes

One file, `/var/www/openmediavault-atrium-ui/plugins/index.json`, root-owned and not writable by
the web user: for each plugin that passed, its derived calls, pages and words, merged with its
fragment. The nginx location already serves that folder, with the UI-1 headers.

## 8. In the interface

- When it starts, the interface reads `plugins/index.json` once, through the transport module. When
  the file is missing or is not a valid index, there are no plugin pages, and every plugin opens in
  the classic interface.
- **Add-ons** lists each installed plugin. A plugin in the index opens here; any other opens in the
  classic interface, as now. A plugin's pages also appear in the menu group the index gives.
- The routes are static: `/add-ons/$plugin/$page`. Both segments only select an entry of the index,
  so anything else is "not found".
- One shared renderer draws forms, tables, and add and edit forms, in our design and with our
  components. A save goes into the pending-changes banner, as every save does.
- A plugin call goes through the transport module by its entry in the index. The transport module
  checks the request against its schema before it sends it. The backend checks it again against its
  datamodel, as it does for every call.
- Every text is drawn as text (UI-2). Secret fields are masked and never stored (UI-5, UI-6).
  Destructive calls get the same confirmations as OMV's own (UI-8), whether their kind comes from a
  fragment or from the tool's reading.
- Plugin calls get checks at run time only, not compile-time types.

### 8.1 The rule changes this needs (owner)

Proposed wording. Nothing changes until the owner approves it.

- **UI-4:** add "A plugin call is allowed only if it is in the plugin index that
  `omv-atrium-ui-plugins` published after its checks (plugin contracts, section 7.2)."
- **UI-10:** add "The transport module also reads the plugin index, with `GET`, from its one fixed
  path."
- **AGENTS rule 6:** a plugin page builds no `{service, method}` pair itself. The transport module
  takes the pair from the checked index.
- **AGENTS rule 7:** the plugin index is the second source of types, checked at run time.
- **05-security, "What the plugin adds":** a root tool that may fetch signed fragments over HTTPS
  when the administrator runs it, a package trigger and one generated file.
- **06-plugin-packaging:** the package installs the tool, the trigger, the Atrium UI release key
  and the `plugins/` folder, and depends on `gpgv`.

## 9. Points to agree before the build

1. The repository's name and owner account.
2. Where a plugin attaches its fragment and its key (proposed:
   `/usr/share/openmediavault-atrium-ui/plugins.d/<package>.json`, `.json.sig` and `.asc`).
3. The Atrium UI release key: who holds it and where it is kept offline. Proposed: the owner, with a
   second, offline key ready to replace it.
4. The first plugins. Proposed: the owner's own plugins, and then the most-used plugins from
   OMV-Extras.
5. Who may review a fragment in the repository: the owner only, or also a plugin's author.
