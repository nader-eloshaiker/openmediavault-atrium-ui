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
- `assets/`: IBM Plex (with `fonts/OFL.txt`), `mark.svg` and the pictures (WebP).
- `diagrams/`: the SVG diagrams, inlined by the build.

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

## Pictures and diagrams

A picture is written in a page as `<x-shot name="..." size="WxH" alt="..."></x-shot>`. The build
turns it into a `<picture>`: `assets/<name>-light.webp`, and `assets/<name>-dark.webp` for a dark
system theme. `narrow="<name>:WxH"` adds a copy for screens up to 640px wide (a phone screen or a
two-phone collage, so the words in the picture stay readable). `single` marks one file that shows
both themes (`assets/<name>.webp`). Each `alt` says what the picture shows; read it against the
picture after every new capture.

Diagrams are SVG files in `diagrams/`. `{{diagram:<name>}}` inlines one, so its lines and words take
the colours of `site.css` in both themes. They are drawn 420 units wide, with 1.5 strokes and square
caps like the rail icons, and their words are SVG text with a `<title>` and `<desc>`.

All captures come from the mock only (`vite --mode mock` in `web/apps/omv-web-app`, default
scenario `admin` unless named below), so they hold no data from a real NAS. Desktop: viewport
1440 x 900, scale 1. Phone: viewport 390 x 844, scale 2, scrolled just past the notice that the
connection is not encrypted. Before each page loads, set the theme in
`localStorage["atrium-ui.theme"]` and mark the dashboard's welcome as seen; open the route and
sign in there as `example-admin`; hide the mock's scenario pill before the capture.

| Assets | From |
| ------ | ---- |
| `dashboard`, `dashboard-narrow` | `/ui/` (Dismiss the notice of new dashboard items) |
| `map`, `map-narrow` | `/ui/`, the System map |
| `drawings`, `drawings-narrow` | Crops: the dashboard's NAS front, the pool `tank`'s mirror, the folder `a4share`'s picture, `/ui/network/firewall`, `/ui/network/interfaces` (scenario `networkTwoPorts`), the disk temperatures on `/ui/storage/disks` |
| `storage`, `storage-narrow` | `/ui/storage/zfs/pools/tank` and `/ui/add-ons/zfs/arcstats` |
| `folder`, `folder-narrow` | `/ui/storage/shared-folders/00000000-0000-4000-8000-000000000001` |
| `pending`, `pending-narrow` | `/ui/services/ssh`: turn a switch, press Save |
| `confirm` | Scenario `sharesSome`, the folder Backups (`...000000000203`): Delete… under Delete with its files, type `Back` |
| `palette` | `/ui/`: press `/`, type `sh` |
| `plugins`, `plugins-narrow` | `/ui/add-ons/qnap/home` and the dashboard's QNAP and UPS items |
| `phones`, `phones-narrow`, `pages-narrow` | Phone captures of the dashboard, disks, pool, folder, users and the open navigation |
| `pages` | Six desktop pages: dashboard, disks, pool, folder, users, SSH |
| `signin`, `signin-narrow` | `/ui/sign-in`, not signed in |
| `split-themes` | The pool page: left half light, right half dark |
| `review`, `rail-themes` | The folder page on a phone and a desktop in both themes; the rail and index in both themes |

Collages are laid out as HTML on the page ground (`#ecf4f8` light, `#151a1d` dark) and captured;
they take no frame of their own. Images are WebP at quality 86.

## The owner's details

`src/claude.html` has a comment marked `OWNER` in "What I brought", where a paragraph with the
author's LinkedIn and Medium links and the companies he built front ends for can go. The page
reads complete without it.
