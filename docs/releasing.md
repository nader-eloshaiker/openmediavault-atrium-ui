# Releasing

Maintainer notes: how a version reaches a NAS. The release gate itself is the
[release checklist](release-checklist.md).

## Cut a release

Releases come from `main` through release-please (owner, 2026-12-29). There is no release branch.

1. **Title every pull request as a conventional commit.** It is squash-merged under its title, and
   that title is what release-please reads. The check `pr-title` in `ci.yml` refuses any other.
   - `feat:` and `fix:` go in the release notes, so write them for the NAS owner: "feat(zfs): a
     pool's page lists its scrub jobs", not "Slice 31". `perf:` and `revert:` are listed too.
   - `docs:`, `test:`, `build:`, `ci:`, `refactor:`, `style:` and `chore:` are left out.
   - A `!` after the type, or a `BREAKING CHANGE:` footer, marks a breaking change.
2. **release-please keeps the release pull request.** After each push to `main`, the workflow
   `release-please.yml` opens or updates one pull request, `chore: release <version>`. It holds:
   - the version, in `.release-please-manifest.json` and `version.txt`. During the beta each `feat`
     or `fix` raises the beta number: `8.0.0-beta10` becomes `8.0.0-beta11`;
   - the notes, in `CHANGELOG.md`;
   - the `debian/changelog` entry, which the workflow writes on the pull request's branch with
     `tools/release/debian-changelog.mjs`. A beta `8.0.0-beta11` is Debian `8.0.0~beta11`, which
     sorts before `8.0.0`. The entry is dated now, and never earlier than the entry before it
     (lintian refuses that).
   Edit the entry's words on the pull request's branch if they need it, just before merging:
   release-please rewrites the branch whenever `main` moves.
3. **Merge the release pull request** when `build` passes, and install the package from its CI run
   on the test VM if the release needs it. release-please then creates the tag `v<version>` on the
   merge commit and a **draft** release.
4. **The tag runs `ci.yml`.** It checks that the tag matches `debian/changelog` (`v8.0.0-beta11` for
   `8.0.0~beta11`) and runs the build and browser jobs. Then the job `release` adds the `.deb`,
   `SHA256SUMS` and a build attestation to the draft, replaces its notes with
   `dist/release-notes.md` (a beta notice, then the newest `debian/changelog` entry) and publishes
   it. While `PRERELEASE: "true"` is set in `ci.yml`, it is a pre-release titled `<tag> (beta)`. The
   release stays a draft until it has its package, and Pages skips drafts, so the apt repository
   never sees a release without one.
5. The job `release` starts `pages.yml` on `main` with its run ID. Pages rebuilds the site and the
   signed apt repository from that run's artifact `openmediavault-atrium-ui-deb`, and signs the
   packages only if they match the SHA-256 GitHub recorded for the release assets. A few minutes
   later, check that
   <https://nader-eloshaiker.github.io/openmediavault-atrium-ui/apt/Packages> lists the new version.

If the tag's CI run does not start, start it by hand: `gh workflow run ci.yml --ref v<version>`.

### The release 8.0.0

The release `8.0.0` needs every row of the [release checklist](release-checklist.md) and every
signature. Then, in one pull request: set `"prerelease": false` in `release-please-config.json`,
`PRERELEASE: "false"` in `ci.yml`, and give the commit a `Release-As: 8.0.0` footer. The next
release pull request is `chore: release 8.0.0`; the owner signs it off by merging it.

### The token

release-please runs with the secret `RELEASE_PLEASE_TOKEN`: a fine-grained personal access token of
the owner, for this repository only, with **Contents** and **Pull requests** set to read and
write. The workflow token cannot do the job: a pull request it opens runs no checks, so `build`
never passes, and only an admin may create a `v*` tag (the ruleset "release tags"). Without the
secret the workflow does nothing. To replace the token, make a new one and set the secret again:
`gh secret set RELEASE_PLEASE_TOKEN --repo nader-eloshaiker/openmediavault-atrium-ui`.

A release is made only from a commit on main. The release job stops on a tag anywhere else, and
Pages signs a release only if its tag is on main and CI uploaded every file. So even this token,
which acts as an admin, cannot get its own code released or signed. The token has no expiry date:
these checks, not an expiry, limit what a stolen token can do.

### By hand

A tag pushed by an admin still releases: `git tag -a v<version> -m "<debian version>"` on a commit of
`main` whose `debian/changelog` has that version, then push it. The job `release` creates the release
when there is no draft. Bump `.release-please-manifest.json` to the same version in the next pull
request, or release-please proposes it again.

An installed NAS sees the new version in **System > Update Management** only if its version is
higher than the installed one. A rebuilt package with the same version never reaches it.

Until OMV-Extras carries the plugin, this repository is its only package source.

## The apt repository

- The site publishes it at <https://nader-eloshaiker.github.io/openmediavault-atrium-ui/apt/>: a flat
  repository (`Suites: ./`) with the packages of the newest release, pre-releases included
  (`gh release list`, because "latest" skips pre-releases). Its `Release` file has
  `Origin: openmediavault-atrium-ui`, and is signed as `InRelease` and `Release.gpg`. Pages checks
  both signatures with the shipped public key before it publishes them.
- Before the first release, the repository is signed and empty, so a NAS that has the source still
  passes `apt-get update`.
- The site's `apt/` folder also holds the three files the package ships, and `site/install`
  (published at `/install`) copies them into place before it installs the plugin from the
  repository. The script counts nothing and sends nothing.
- The package ships:
  - `/etc/apt/sources.list.d/omv-atrium-ui.sources`, the source, which names the key with
    `Signed-By`;
  - `/etc/apt/preferences.d/omv-atrium-ui.pref`, the pin: from that origin, the package
    `openmediavault-atrium-ui` at priority 500 and every other package at -1, so the repository or
    its key can never replace a Debian or openmediavault package;
  - the public key in `/usr/share/openmediavault-atrium-ui/apt/omv-atrium-ui.asc`, which postinst
    copies to `/usr/share/keyrings/omv-atrium-ui.asc` at every configure.

### Remove and purge

The source and the pin are conffiles: dpkg keeps them on remove and deletes them on purge. apt fails
every `apt-get update` (`E: The repository ... is not signed`, exit 100) for a source whose
`Signed-By` key is missing, and that also fails openmediavault's **Update Management**. Policy forbids
a maintainer script to delete a conffile, so the key must stay as long as the source does.

So the key at `/usr/share/keyrings/omv-atrium-ui.asc` is not a file of the package. postinst puts it
there, and postrm deletes it on purge only. After `apt remove`, the source, the pin and the key stay
together, apt still checks the repository, and a reinstall finds it. After `apt purge`, all three are
gone. **System > Plugins > Remove** in openmediavault purges (`apt-get --purge remove`), so it leaves
nothing. The container package test (`make docker-deb`) checks both cases.

The other choice, a conffile key in `/etc/apt/keyrings`, would also stay on remove, but that folder
is for keys the administrator adds, and it would differ from openmediavault-hardwareinfo.

## The signing key

- **Fingerprint:** `B360 65CD 1F00 BD90 DA26  70B4 9B42 CEAF 7DE6 6749`
- **Type:** ed25519, no expiry
- **Public key:** `usr/share/keyrings/omv-atrium-ui.asc` in this repository, and `apt/omv-atrium-ui.asc`
  on the site.
- **Private key:** only in the `APT_SIGNING_KEY` secret of the GitHub environment `apt-signing`
  (only `main` may use it), and in the owner's offline backup. Pages, run on `main`, is the only
  workflow that reads it.

Losing the private key means a new key. Every NAS would then have to replace its keyring by hand
before it sees another update, so keep the backup. If the key leaks, the pin still keeps every other
package away, but the key must be replaced at once: publish a version with the new key, signed by
the old one, then rotate the secret.
