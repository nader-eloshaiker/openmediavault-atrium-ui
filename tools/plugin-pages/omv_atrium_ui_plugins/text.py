# SPDX-License-Identifier: GPL-3.0-or-later
"""A plugin's words as plain text (UI-2, UI-3).

Every text from a plugin's files is read as plain text: `_("...")` gives its English words, HTML
tags are removed and their words kept, and addresses are dropped. Nothing here is ever markup.
"""

import html.parser
import re

from . import template

_GETTEXT = re.compile(r"""^_\(\s*(["'])(.*)\1\s*\)$""", re.S)
_ADDRESS = re.compile(r"\b(?:[a-z][a-z0-9+.-]*://|www\.|mailto:)[^\s<>\"')\]]*", re.I)
_EMPTY_BRACKETS = re.compile(r"\(\s*\)|\[\s*\]")
_SPACES = re.compile(r"[ \t\r\f\v]+")
_CONTROL = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")

# Upper limits, in characters, so that a phone layout holds. A plugin's own text longer than its
# limit is cut at a word; a fragment's text longer than its limit is refused (fragment.py).
LIMITS = {
    "title": 80,
    "label": 120,
    "hint": 1200,
    "text": 2000,
    "tooltip": 120,
    "message": 600,
    "lost": 300,
    "empty": 200,
}


def strip_gettext(value):
    """`_("Shares")` -> `Shares`, recursively, as omv-mkworkbench does."""
    if isinstance(value, dict):
        return {k: strip_gettext(v) for k, v in value.items()}
    if isinstance(value, list):
        return [strip_gettext(v) for v in value]
    if isinstance(value, str):
        m = _GETTEXT.match(value.strip())
        if m:
            return m.group(2)
    return value


class _Words(html.parser.HTMLParser):
    BREAKS = {"br", "p", "div", "li", "ul", "ol", "tr", "h1", "h2", "h3", "h4", "h5", "h6"}
    DROP = {"script", "style"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out = []
        self.dropping = 0

    def handle_starttag(self, tag, attrs):
        if tag in self.DROP:
            self.dropping += 1
        elif tag in self.BREAKS:
            self.out.append("\n" if tag != "li" else "\n- ")

    def handle_endtag(self, tag):
        if tag in self.DROP and self.dropping:
            self.dropping -= 1
        elif tag in self.BREAKS:
            self.out.append("\n")

    def handle_data(self, data):
        if not self.dropping:
            self.out.append(data)


def has_markup(s):
    return isinstance(s, str) and bool(re.search(r"<[A-Za-z/!][^>]*>|&[#A-Za-z0-9]+;", s))


def has_address(s):
    return isinstance(s, str) and bool(_ADDRESS.search(s))


def plain(s, limit=None):
    """Plain text from a plugin's text: no tags, no entities, no addresses, tidy spaces."""
    if s is None:
        return None
    if not isinstance(s, str):
        s = str(s)
    s = strip_gettext(s)
    if "<" in s or "&" in s:
        p = _Words()
        p.feed(s)
        p.close()
        s = "".join(p.out)
    s = _CONTROL.sub("", s)
    s = _ADDRESS.sub("", s)
    s = _EMPTY_BRACKETS.sub("", s)
    lines = [_SPACES.sub(" ", line).strip() for line in s.split("\n")]
    out, blank = [], False
    for line in lines:
        if not line:
            blank = bool(out)
            continue
        if blank:
            out.append("")
            blank = False
        out.append(line)
    s = "\n".join(out)
    s = re.sub(r"\s+([.,;:!?])", r"\1", s)
    if limit and len(s) > limit:
        cut = s[: limit - 1]
        if " " in cut[limit // 2:]:
            cut = cut[: cut.rfind(" ")]
        s = cut.rstrip(" ,;:") + "\u2026"
    return s


def words(s, kind="label"):
    """A text value for the index: a plain string, or {"template": nodes} when the text holds a
    template the renderer fills in (a row's field, a route parameter). Raises
    template.Unsupported for a template outside the subset."""
    if s is None:
        return None
    if not isinstance(s, str):
        if isinstance(s, (int, float)) and not isinstance(s, bool):
            return str(s)
        raise template.Unsupported("a text that is not a string")
    s = strip_gettext(s)
    limit = LIMITS.get(kind, LIMITS["text"])
    if not template.has_template(s):
        return plain(s, limit)
    nodes = template.compile_template(s)
    return {"template": template.map_text(nodes, lambda t: plain_fragment(t, limit))}


def plain_fragment(s, limit):
    """Like plain(), for a piece of a template: keeps the spaces at its ends."""
    lead = " " if s[:1].isspace() else ""
    trail = " " if s[-1:].isspace() else ""
    body = plain(s, limit)
    if not body:
        return lead or trail
    return lead + body + trail
