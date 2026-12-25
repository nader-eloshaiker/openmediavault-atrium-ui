# The public site

Three static pages about Atrium UI (overview, how it is built, made with Claude) and the component
library's Storybook, published on GitHub Pages by `.github/workflows/pages.yml` at
`/openmediavault-atrium-ui/`, with Storybook under `storybook/`.

- `src/*.html`: the body of each page. Each file starts with `title:` and `description:` lines, then
  a line `---`, then the body. HTML comments are notes for the author: the build removes them.
- `build.py`: wraps each body in the shared rail and index, writes `index.html`,
  `how-it-is-built.html` and `made-with-claude.html`, and copies `site.css` and `assets/` beside
  them. Python's standard library only.
- `site.css`: the one stylesheet. Its colours are copies of `design/tokens.css`; change them there
  first.
- `assets/`: IBM Plex (with `fonts/OFL.txt`), `mark.svg` and the screenshots.

The pages have no script and no inline style, and load nothing from another origin. Their CSP is
in a `<meta>` element that `build.py` writes; keep the pages within it.

## Build and preview

From the repository root:

```
python3 site/build.py /tmp/site/openmediavault-atrium-ui
pnpm -C web --filter @atrium-ui/react-ui-components build-storybook
cp -R web/packages/react-ui-components/storybook-static /tmp/site/openmediavault-atrium-ui/storybook
python3 -m http.server 5196 --bind 127.0.0.1 --directory /tmp/site
```

Then open `http://127.0.0.1:5196/openmediavault-atrium-ui/`. Serving the parent folder gives the
same sub-path as GitHub Pages, so a link that works here works there. Stop the server when you are
done.

## Screenshots

The pages show each screenshot in a light and a dark copy (`<picture>` with
`prefers-color-scheme`). The sizes are written into the pages: desktop shots are 1440 x 900
(viewport 1440 x 900, scale 1, one screen), phone shots are 780 x 1688 (viewport 390 x 844,
scale 2). No frame, bezel or shadow: the page adds one hairline edge.

They come from the mock only (`vite --mode mock` in `web/apps/omv-web-app`), so they hold no data
from a real NAS. For each shot:

1. Before the page loads, set the theme in `localStorage["atrium-ui.theme"]` as
   `{"state":{"preference":"light"},"version":1}` (or `"dark"`), mark the dashboard's welcome as
   seen in `localStorage["atrium-ui.seen.dashboard-welcome"]` as
   `{"state":{"seen":true},"version":1}`, and choose the scenario in
   `sessionStorage["atrium-ui.dev-mock-scenario"]` as `{"state":{"scenario":"<name>"},"version":1}`.
2. Open the route itself and sign in there as `example-admin` with any password. The mock forgets
   the session on a reload, so do not sign in first and then navigate.
3. Wait until the page's data is on screen, do the steps below, then hide the mock's scenario pill
   (`[aria-label^="Mock scenario"]`; it is development-only and never ships) and move the pointer
   out of the page.

| File (`-light.png` / `-dark.png`) | Route                                                             | Scenario            | Steps                                                                                                              |
| --------------------------------- | ----------------------------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `shot-dashboard`                  | `/ui/`                                                            | `dashboardAllOk`    | Press Check disk health, so the headline reads "Everything is working."; Dismiss the notice of new dashboard items |
| `shot-attention`                  | `/ui/`                                                            | `dashboardNeedsYou` | Dismiss the notice of new dashboard items                                                                          |
| `shot-folder`                     | `/ui/storage/shared-folders/00000000-0000-4000-8000-000000000201` | `sharesSome`        | None (the folder Photos)                                                                                           |
| `shot-pending`                    | `/ui/services/ssh`                                                | `pendingChanges`    | None                                                                                                               |
| `shot-confirm`                    | `/ui/storage/shared-folders/00000000-0000-4000-8000-000000000203` | `sharesSome`        | Press Delete… under Delete with its files (the folder Backups); type `Back` in the field                           |
| `shot-plugin`                     | `/ui/add-ons/ftp/settings`                                        | `admin`             | None                                                                                                               |
| `shot-phone-dashboard`            | `/ui/`                                                            | `dashboardAllOk`    | Phone size; press Check disk health                                                                                |
| `shot-phone-nav`                  | `/ui/storage/disks`                                               | `admin`             | Phone size; press Open navigation                                                                                  |

After a capture, read every shot against its `alt` text and caption in `src/overview.html`, and
correct the words where they do not match the picture. Check that nothing but mock data is in view.
Keep the PNG files as the browser writes them, or run them through a lossless optimiser such as
`oxipng`; a plain re-save made them larger.

## The owner's details

`src/claude.html` has a comment marked `OWNER` in "What I brought", where a paragraph with the
author's LinkedIn and Medium links and the companies he built front ends for can go. The page
reads complete without it.
