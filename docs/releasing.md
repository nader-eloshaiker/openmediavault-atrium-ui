# Releasing

Maintainer notes: how a version reaches a NAS. The release gate itself is the
[release checklist](release-checklist.md).

## Cut a release

1. Set the version in `debian/changelog`. A beta is `8.0.0~betaN`; the release is `8.0.0`. Debian
   sorts `8.0.0~beta1` before `8.0.0`, so the release replaces every beta.
2. Run `make test`, `make build` and `make docker-deb`, and install the package on the test VM.
3. Tag the commit and push the tag. A git tag cannot hold `~`, so write it as `-`:
   `git tag -a v8.0.0-beta1 -m "8.0.0~beta1" && git push origin v8.0.0-beta1`.
   - A beta is tagged on the head of the release branch (`release/8.0.0`). It can be cut before the
     owner's review items are signed.
   - The release `8.0.0` is tagged on the merge commit on `main`, after every row of the
     [release checklist](release-checklist.md) passes and every review item is signed.
4. CI (`ci.yml`) checks that the tag matches `debian/changelog` (`v8.0.0-beta1` for `8.0.0~beta1`),
   runs the build and browser jobs, then the job `release` publishes the GitHub release with the
   `.deb`, `SHA256SUMS` and a build attestation. The notes are `dist/release-notes.md`, which the
   build job writes: a beta notice, then the newest `debian/changelog` entry. While
   `PRERELEASE: "true"` is set in `ci.yml`, the release is a pre-release titled `<tag> (beta)`.
5. The job `release` starts `pages.yml` on `main` with its run ID. Pages rebuilds the site and the
   signed apt repository from that run's artifact `openmediavault-atrium-ui-deb`, and signs the
   packages only if they match the SHA-256 GitHub recorded for the release assets. A few minutes
   later, check that
   <https://nader-eloshaiker.github.io/openmediavault-atrium-ui/apt/Packages> lists the new version.

The tag runs the workflow files of the tagged commit, so the release branch must hold this release
job: merge `main` into it first.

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
