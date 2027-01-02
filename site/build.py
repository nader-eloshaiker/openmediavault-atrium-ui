# SPDX-License-Identifier: GPL-3.0-or-later
# Builds the public site: wraps each page body in src/ in the shared shell (rail + index), writes the
# pages to the folder named on the command line and copies site.css and assets/ beside them.
# Standard library only. Usage: python3 site/build.py <output folder>
#
# Each src/*.html starts with "title: ..." and "description: ..." lines, then a line "---", then the
# body. HTML comments in a body are notes for the author and are removed, so they are never published.
# The pages run under the CSP in the <meta> below: no script, no inline style, nothing from another
# origin. Keep them that way. <x-shot ...> tags become <picture> elements (see shot() below), and
# {{diagram:name}} inlines diagrams/name.svg, so the diagram's lines and words follow the site's theme.
import html, pathlib, re, shutil, sys

if len(sys.argv) != 2:
    sys.exit("usage: python3 site/build.py <output folder>")
SITE = pathlib.Path(__file__).resolve().parent
SRC = SITE / "src"
OUT = pathlib.Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)
REPO = "https://github.com/nader-eloshaiker/openmediavault-atrium-ui"

SVG = ('<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" '
       'stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true" focusable="false">{}</svg>')
DRAW = {
  "overview": '<path class="plane" d="M6 16a6 6 0 0 1 12 0Z"/><rect x="3" y="4.5" width="18" height="15" rx="2"/>'
              '<path d="M6 16a6 6 0 0 1 12 0M13 14.85l2-2.35M12 10v1.25M7.75 11.75l.9.9"/><circle class="led" cx="12" cy="16" r="1.5"/>',
  "built": '<path class="plane" d="M14.5 3.5v5h5Z"/><path d="M5 3.5h9.5l5 5v12H5ZM14.5 3.5v5h5M8 12h8M8 15h8M8 18h4.5"/>'
           '<rect class="led" x="8" y="7" width="3" height="2"/>',
  "claude": '<path class="plane" d="M15.5 4l4.5 4.5-9 9H6.5V13Z"/><path d="M15.5 4l4.5 4.5-9 9H6.5V13ZM13 6.5l4.5 4.5M3.5 20.5h17"/>'
            '<rect class="led" x="7.75" y="14.25" width="2" height="2"/>',
  "components": '<path class="plane" d="M3.5 11h11.5v8.5H3.5Z"/><rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/>'
                '<path d="M3.5 11h17M11 4.5V11M15 11v8.5"/><rect class="led" x="16.75" y="6.75" width="2" height="2"/>',
  "demo": '<path class="plane" d="M10 10.5v6l5-3Z"/><rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/>'
          '<path d="M3.5 8h17M10 10.5v6l5-3Z"/><rect class="led" x="5.5" y="5.5" width="1.5" height="1.5"/>',
  "source": '<rect class="plane" x="5.5" y="17" width="3" height="3"/><path d="M7 7v10M17 10v1.5a3 3 0 0 1-3 3H7"/>'
            '<rect x="5.5" y="4" width="3" height="3"/><rect x="5.5" y="17" width="3" height="3"/><rect class="led" x="15.5" y="7" width="3" height="3"/>',
}
MARK = ('<span class="mark" aria-hidden="true"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" '
        'stroke-linecap="square" stroke-linejoin="miter" focusable="false"><rect x="2" y="3" width="16" height="5" rx="1.6"/>'
        '<rect x="2" y="12" width="16" height="5" rx="1.6"/><path d="M5.5 5.5h3M5.5 14.5h3"/></svg></span>')

PAGES = {
  "overview": ("index.html", "Overview"),
  "built": ("how-it-is-built.html", "How it is built"),
  "claude": ("made-with-claude.html", "Made with Claude"),
}
TILES = [("overview", "index.html", "Overview", ""),
         ("built", "how-it-is-built.html", "How it is built", ""),
         ("claude", "made-with-claude.html", "Made with Claude", ""),
         ("demo", "demo/", "Demo", ""),
         ("components", "storybook/", "Components", "")]

def rail(current):
    items = []
    for key, href, label, _ in TILES:
        cur = ' aria-current="page"' if key == current else ""
        items.append(f'<li><a class="rail-tile" href="{href}"{cur}>{SVG.format(DRAW[key])}<span>{label}</span></a></li>')
    foot = (f'<a class="rail-tile rail-foot" href="{REPO}" rel="noopener noreferrer">{SVG.format(DRAW["source"])}'
            '<span>Source<span class="visually-hidden">, on GitHub</span></span></a>')
    return ('<div class="rail">'
            f'<a class="rail-brand" href="index.html">{MARK}<span>Atrium UI</span></a>'
            f'<ul class="rail-list">{"".join(items)}</ul>{foot}</div>')

def index(current, sections):
    name = PAGES[current][1]
    links = "".join(f'<li><a href="#{sid}">{html.escape(t)}</a></li>' for sid, t in sections)
    return (f'<div class="index" role="group" aria-labelledby="index-heading"><div class="masthead">{SVG.format(DRAW[current])}'
            f'<p class="masthead-name" id="index-heading">{name}</p></div><ul class="index-list">{links}</ul></div>')


def diagram(m):
    """Inline a diagram from diagrams/, so its lines and words take the page's colours in both themes."""
    svg = (SITE / "diagrams" / f"{m.group(1)}.svg").read_text(encoding="utf-8")
    return svg.replace(' xmlns="http://www.w3.org/2000/svg"', "").strip()

def shot(m):
    """<x-shot name="..." size="WxH" alt="..." [narrow="name:WxH"] [single]> -> <picture> with the
    dark copy (name-dark.webp) for a dark system theme and, if given, a narrow copy for phones."""
    a = dict(re.findall(r'([a-z]+)="([^"]*)"', m.group(1)))
    single = re.search(r"(^|\s)single(\s|$)", re.sub(r'"[^"]*"', '""', m.group(1))) is not None
    name, (w, h) = a["name"], a["size"].split("x")
    src = lambda n, t: f"assets/{n}.webp" if single else f"assets/{n}-{t}.webp"
    out = ["<picture>"]
    if "narrow" in a:
        nn, (nw, nh) = a["narrow"].split(":")[0], a["narrow"].split(":")[1].split("x")
        if not single:
            out.append(f'<source srcset="{src(nn, "dark")}" media="(max-width: 640px) and (prefers-color-scheme: dark)" width="{nw}" height="{nh}">')
        out.append(f'<source srcset="{src(nn, "light")}" media="(max-width: 640px)" width="{nw}" height="{nh}">')
    if not single:
        out.append(f'<source srcset="{src(name, "dark")}" media="(prefers-color-scheme: dark)">')
    out.append(f'<img src="{src(name, "light")}" width="{w}" height="{h}" alt="{a["alt"]}" decoding="async">')
    out.append("</picture>")
    return "".join(out)

FOOTER = f'''<footer class="footer">
<ul class="footer-links">
<li><a href="{REPO}" rel="noopener noreferrer">Source on GitHub</a></li>
<li><a href="{REPO}/releases" rel="noopener noreferrer">Releases</a></li>
<li><a href="{REPO}/blob/main/docs/user-guide.md" rel="noopener noreferrer">User guide</a></li>
<li><a href="storybook/">Component library</a></li>
<li><a href="{REPO}/blob/main/SECURITY.md" rel="noopener noreferrer">Report a security problem</a></li>
</ul>
<p>Atrium UI is free software under the GNU General Public License, version 3 or later. It is an unofficial community plugin: it is not the official openmediavault interface, and the openmediavault project does not endorse it.</p>
<p>The type is IBM Plex, used under the <a href="assets/fonts/OFL.txt">SIL Open Font License</a>.</p>
</footer>'''

for key, (fname, name) in PAGES.items():
    body = (SRC / f"{key}.html").read_text(encoding="utf-8")
    meta, body = body.split("\n---\n", 1)
    body = re.sub(r"<!--.*?-->\n?", "", body, flags=re.S)
    body = re.sub(r"<x-shot ([^>]*)></x-shot>", shot, body)
    body = re.sub(r"\{\{diagram:([a-z]+)\}\}", diagram, body)
    fields = dict(l.split(": ", 1) for l in meta.strip().splitlines())
    sections = re.findall(r'<section class="[^"]*section[^"]*" id="([^"]+)"[^>]*>\s*<h2[^>]*>(.*?)</h2>', body, re.S)
    sections = [(s, re.sub(r"<[^>]+>", "", t)) for s, t in sections]
    page = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; font-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<meta name="color-scheme" content="light dark">
<title>{fields["title"]}</title>
<meta name="description" content="{fields["description"]}">
<link rel="stylesheet" href="site.css">
<link rel="icon" href="assets/mark.svg" type="image/svg+xml">
</head>
<body>
<a class="skip-link" href="#content">Skip to the content</a>
<div class="shell">
<nav class="site-nav" aria-label="Main navigation">
{rail(key)}
{index(key, sections)}
</nav>
<main class="main" id="content" tabindex="-1">
<div class="page">
{body.strip()}
{FOOTER}
</div>
</main>
</div>
</body>
</html>
'''
    (OUT / fname).write_text(page, encoding="utf-8")
    print(fname, len(sections), "sections")

# GitHub Pages answers every missing address with this page, at whatever depth, so its links are
# absolute. A page of the demo (demo/, the interface on the mock) that is reloaded lands here too:
# the demo is one page that the browser moves through, so it says how to start it again.
BASE = "/openmediavault-atrium-ui/"
(OUT / "404.html").write_text(f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; font-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<meta name="color-scheme" content="light dark">
<meta name="robots" content="noindex">
<title>Page not found: Atrium UI</title>
<link rel="stylesheet" href="{BASE}site.css">
<link rel="icon" href="{BASE}assets/mark.svg" type="image/svg+xml">
</head>
<body>
<main class="main" id="content">
<div class="page">
<header class="lead">
<h1>Page not found</h1>
<p class="standfirst">If you reloaded a page of the demo, open it again: it starts at its sign-in page, with any user name and any password.</p>
<div class="actions">
<a class="button button-primary" href="{BASE}demo/">Open the demo</a>
<a class="button" href="{BASE}">Atrium UI overview</a>
</div>
</header>
</div>
</main>
</body>
</html>
''', encoding="utf-8")
print("404.html")

shutil.copy2(SITE / "site.css", OUT / "site.css")
if (OUT / "assets").exists():
    shutil.rmtree(OUT / "assets")
shutil.copytree(SITE / "assets", OUT / "assets")
print("site.css and assets/ copied")
