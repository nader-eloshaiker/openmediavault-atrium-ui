# Atrium UI

`openmediavault-atrium-ui`: Atrium UI, an unofficial, community plugin that gives [openmediavault](https://www.openmediavault.org) 8 a new web interface.

- **Website:** [nader-eloshaiker.github.io/openmediavault-atrium-ui](https://nader-eloshaiker.github.io/openmediavault-atrium-ui/): what it is, how to install it and how it is built.
- **Component library:** [the published Storybook](https://nader-eloshaiker.github.io/openmediavault-atrium-ui/storybook/): every component and foundation page, in light and dark.

The plugin installs a new single-page application beside the stock one. It talks to OMV's existing backend endpoint (`rpc.php`) with the user's existing login. It does not modify openmediavault, and the stock interface keeps working.

> **Status: beta.** Every page that comes with openmediavault is in the new interface, except Diagnostics > Performance statistics. Betas are released as `8.0.0-betaN` on the [releases page](https://github.com/nader-eloshaiker/openmediavault-atrium-ui/releases), and the final 8.0.0 is in progress. CI builds a development package on every pull request.

## Install

Atrium UI is a beta, and not in OMV-Extras yet. It needs openmediavault 8.9 or later. Log in to the NAS as root (at its keyboard, or with `ssh root@NAS_HOST`) and run:

```sh
wget -O - https://nader-eloshaiker.github.io/openmediavault-atrium-ui/install | bash
```

The script adds the plugin's signed package repository and installs the plugin from it, so new betas show up in **System > Update Management**. The repository is pinned: apt takes only this plugin from it, never another package. The script sends nothing anywhere. Then click **New web interface** in the classic menu, or open `/ui/` on the NAS (the [user guide](docs/user-guide.md#open-it) shows how to write the address).

To install by hand instead, download the `.deb` and `SHA256SUMS` from the [releases page](https://github.com/nader-eloshaiker/openmediavault-atrium-ui/releases), check the download with `sha256sum -c --ignore-missing SHA256SUMS`, and run `apt install ./openmediavault-atrium-ui_<version>_all.deb` as root; the package adds the same repository. With the GitHub CLI, `gh attestation verify openmediavault-atrium-ui_<version>_all.deb --repo nader-eloshaiker/openmediavault-atrium-ui` also checks that this repository's release workflow built the file. How a release is made and signed is in [docs/releasing.md](docs/releasing.md).

## Using it

The [user guide](docs/user-guide.md) tells how to install, open and remove Atrium UI, and what it does not change about security. The [release notes](docs/release-notes.md) list what is in each release and the supported openmediavault versions.

## Read in this order

| # | Document | What it answers |
|---|----------|-----------------|
| 00 | [Overview](docs/00-overview.md) | Goals, non-goals, glossary, the facts the design rests on |
| 01 | [Decisions](docs/01-decisions.md) | Every decision taken and why, including why the backend endpoint is unchanged |
| 02 | [Architecture](docs/02-architecture.md) | How it is served, the workspace layout, the layers of the application |
| 03 | [RPC transport](docs/03-rpc-transport.md) | How `rpc.php` behaves: requests, login, errors, tasks, downloads, quirks |
| 04 | [API contract](docs/04-api-contract.md) | The hand-written OpenAPI contract and the generated client |
| 05 | [Security](docs/05-security.md) | What the interface must do, and what it inherits and cannot fix |
| 06 | [Plugin packaging](docs/06-plugin-packaging.md) | Debian package, files, nginx, install and removal |
| 07 | [Implementation plan](docs/07-implementation-plan.md) | Phases, tasks, acceptance criteria, hand-off notes |
| 08 | [Test and verification](docs/08-test-and-verification.md) | What is tested and the release gate |
| — | [Release checklist](docs/release-checklist.md) | The release gate, item by item, with the last result |
| — | [Style guide](docs/design/style-guide.md) | Visual design, colour system, components |
| — | [UX audit](docs/design/ux-audit.md) | The stock interface's common jobs counted, and the job-based flows that replace them |

Implementing agents start with [AGENTS.md](AGENTS.md).

`docs/later-gateway/` holds a complete, parked design for replacing `rpc.php` with a hardened API gateway. It is **not** part of the current build. See [its README](docs/later-gateway/README.md).

## Running it locally

You need Node.js 24 or later and pnpm (run `corepack enable` once; it provides the pinned version). Then, from the repository root:

```sh
make dev
```

That installs the dependencies the first time and starts the app on a mock backend, so no NAS is needed. Open `http://localhost:5173/ui/` and sign in with any user name and password. The panel in the bottom corner switches between mock scenarios (a healthy NAS, failing disks, a normal user, and so on). `make` on its own lists every command.

| Command | What it does |
| --- | --- |
| `make dev` | The app on the mock backend. |
| `make dev-nas` | The app against a real OMV 8 test system (see below). |
| `make storybook` | The component library's stories, at `http://localhost:6006` (the published copy of `main` is [on the website](https://nader-eloshaiker.github.io/openmediavault-atrium-ui/storybook/)). |
| `make build` | The production bundle in `web/apps/omv-web-app/dist/`, checked for the security rules. |
| `make preview` | Serves the last production build. |
| `make test` | Everything a pull request must pass: lint, types, formatting, unit tests, the contract and the colour audit. |
| `make browser` | The browser tests on the production bundle under the plugin's real headers (the first time, get the browser with `cd web && pnpm test:browser:install`). |

Add `PORT=<n>` for another port: `make dev PORT=5180`. In development, the design lab (three early looks, mock only) is at `/ui/lab`.

**Against a test system.** `make dev-nas` sends the app's backend calls to the system named by `NAS_HOST`. Put a line `NAS_HOST=nas.example.org` in `~/.config/atrium-ui/test.env`, or pass it for one run: `NAS_HOST=nas.example.org make dev-nas`. Use a disposable test system, not a NAS you depend on.

**With pnpm.** The same commands exist as pnpm scripts in `web/`, the pnpm workspace: `pnpm dev`, `pnpm dev:nas`, `pnpm storybook`, `pnpm build`, `pnpm preview`, `pnpm test`, `pnpm lint`, `pnpm typecheck` and `pnpm format:check`. Run `pnpm install` there first. Add `--port <n>` for another port.

The rules for what has to pass before a change is done are in [.agents/rules/verification.md](.agents/rules/verification.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and the [code of conduct](CODE_OF_CONDUCT.md). Report security problems privately: see [SECURITY.md](SECURITY.md).

## Relationship to openmediavault

This is not the official openmediavault interface and is not endorsed by the openmediavault project.

## Licence

GPL-3.0-or-later. See [LICENSE](LICENSE).
