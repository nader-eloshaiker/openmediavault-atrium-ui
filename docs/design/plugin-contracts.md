# Plugin pages from contract fragments: design

Other plugins' pages in Atrium UI, without giving up contract-first development. This answers
[open question 1](../01-decisions.md#open-questions) of the decisions.

**Status: direction decided by the owner (2026-12-21, [D14](../01-decisions.md)). To be built after
v8.0.0.** Section 6 lists the points still to agree before the build.

## 1. The problem

A plugin describes its pages for the classic interface in YAML (`workbench/component.d`): forms,
tables and add and edit forms, and each one names the backend calls it makes. The 27 plugins in
OMV's own repository declare 142 such pages (65 forms, 45 tables, 19 add and edit forms, 13 others).
The plugins from OMV-Extras use the same format.

Drawing those pages straight from the YAML at run time would let a plugin's file choose the backend
calls. Nothing would check them against the private review list, nothing would mark what is
destructive (UI-8), and some of the YAML carries HTML (UI-2). Contract-first development cannot take
a call that it first sees at run time.

## 2. The decision

Each plugin's calls get a **contract fragment**, in the format of `web/packages/spec-api-omv/src`.
For now the fragments live in **their own repository**, which the Atrium UI build takes in. Later, a
plugin may ship its own fragment (section 5).

## 3. Stage 1: a fragments repository, taken in at build

### 3.1 The repository

Name to agree (section 6); this design calls it `atrium-ui-plugin-contracts`.

```
plugins/
  <package>/                    the plugin's Debian package name, such as openmediavault-ftp
    plugin.yaml                 package, the plugin versions the fragment holds for (from, before),
                                the pinned source ref it was read from, who reviewed it
    operations/<Service>/*.yaml the calls, as in spec-api-omv/src/operations
    schemas/*.yaml              the request and response schemas
    examples/*.json             scrubbed captures (rule 2 of AGENTS.md)
    pages.yaml                  the pages, in the vocabulary of section 3.4
    accepted.json               accepted drift, as in tools/contract-drift
```

### 3.2 The checks in its CI

A fragment merges in that repository only when these pass:

1. The contract lint rules of `spec-api-omv` (taken in from this repository as a package, so the
   two never differ).
2. The drift check against the plugin's own source at the pinned ref: no request schema looser than
   the plugin's datamodel.
3. **Its own calls only:** every service a fragment names must be registered by that plugin's own
   source. A fragment can never add one of OMV's calls, so a fragment cannot bring in a call on the
   private review list.
4. Every call that deletes or overwrites carries `x-omv-destructive`, and every call carries
   `x-omv-role`.
5. `pages.yaml` names only calls in the same fragment, and only page parts that section 3.4 lists.

### 3.3 How the build takes it

1. CI pins the repository at a commit (`PLUGIN_CONTRACTS_REF`), moved deliberately, like `OMV_REF`.
2. The contract build merges the pinned fragments into `generated/openapi.json`. Each operation is
   named after the plugin's package, so two plugins can never claim one name.
3. The client is generated from the merged contract, as now. Plugin calls get compile-time types
   like every other call.
4. **The pin-bump pull request is the review gate.** It lists every call added or changed, and the
   owner checks each one against the private review list before it merges (AGENTS rule 5).

### 3.4 The pages

One shared renderer draws a page from its description, in our design and with our components. The
vocabulary is small and closed:

- **Form:** fields (text, number, switch, choice, shared folder, password), the call that reads
  them and the call that saves them. A save goes into the pending-changes banner, as every save
  does.
- **Table:** columns, the call that lists the rows, and row actions (edit, delete, run).
- **Add and edit form:** a form opened from a table.

What the vocabulary cannot express stays in the classic interface, behind its link under
**Add-ons**.

### 3.5 In the interface

- **Add-ons** lists each installed plugin. A plugin with a fragment opens here, and a plugin
  without one opens in the classic interface, as now. "Installed" comes from `Plugin.getList`, as
  for ZFS.
- The routes are static: `/add-ons/$plugin/$page`. Both segments only select an entry of the
  merged table, so anything else is "not found" (UI-4).

### 3.6 The security rules

No `UI-*` rule changes in stage 1:

- **UI-2:** every text from a fragment or a response is drawn as text.
- **UI-3:** a fragment carries no addresses. The only link is the plugin's classic page, built
  from a literal relative path in the table.
- **UI-4 and UI-10:** every call is a contract operation and goes through the transport module.
- **UI-5 and UI-6:** fields marked `x-omv-secret` are masked and never stored.
- **UI-8:** destructive calls get the same confirmations as OMV's own, with a typed name for
  `data`.

The words of AGENTS rule 7 gain a second source for the contract, the pinned fragments. The rule
itself stays as it is.

## 4. What stage 1 costs

- **The renderer:** one build, with its tests and stories.
- **For each plugin:** a fragment (mostly bootstrapped from the plugin's datamodels by
  `tools/contract-bootstrap`), a review, and captures from the test VM.
- **A fragment update needs an Atrium UI release.** The drift check against each plugin's new
  source shows when a fragment is out of date.

## 5. Stage 2, later: fragments that plugins ship

A plugin ships its own fragment and page description in its package. Atrium UI checks it on the NAS
when the plugin installs (the lint rules, its own calls only, the version range), merges the
fragments that pass into one file, and reads that file when it starts. A fragment that fails stays
out, and that plugin keeps its classic link.

This needs the owner to change rules first: UI-4 and UI-10 (calls and one read of a file that the
built contract does not hold), and AGENTS rules 6 and 7. Plugin pages would then get checks at run
time only, not compile-time types. Stage 1's repository is where the format is proved before any
plugin depends on it.

## 6. Points to agree before the build

1. The repository's name and owner account.
2. The first plugins. Proposed: the owner's own plugins, and then the most-used plugins from
   OMV-Extras.
3. Who may review a fragment in the new repository: the owner only, or also a plugin's author.
