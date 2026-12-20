# SPDX-License-Identifier: GPL-3.0-or-later
"""omv-atrium-ui-plugins: the commands (plugin contracts, section 7.1). Every command works
offline; nothing here reaches the network. Users see "page setup", never "contract"."""

import argparse
import json
import sys

from . import VERSION, build, fragment, index, packages, text
from .state import INDEX_FILE, STATE_DIR, State


def _source(args):
    if args.tree:
        return packages.SourceTree.scan(*args.tree)
    return packages.Installed()


def _words(v):
    """Index text (a string or a template) as one line for the shell."""
    if v is None:
        return ""
    if isinstance(v, str):
        return v
    parts = []
    for n in v.get("template", []):
        if "text" in n:
            parts.append(n["text"])
        elif "out" in n and "path" in n["out"]:
            parts.append("{" + ".".join(str(x) for x in n["out"]["path"]) + "}")
        else:
            parts.append("{...}")
    return "".join(parts)


def print_result(r, out, verbose=True):
    if r.disabled:
        state = "disabled by the administrator"
    elif r.published:
        state = "opens in Atrium UI"
    else:
        state = "stays in the classic interface"
    origin = "its packaged page setup" if r.source == "packaged" else "a page setup built from its own settings pages"
    out.write(f"{r.package} {r.version or ''}: {state}\n")
    out.write(f"  Page setup: {origin}{', with corrections' if r.corrected else ''}\n")
    out.write("  Checks:\n")
    for name, ok, notes in r.checks:
        mark = "passed" if ok else ("FAILED" if ok is False else "not run")
        out.write(f"    {mark:8} {name}\n")
        for n in notes:
            out.write(f"             - {n}\n")
    if r.correction_refused:
        out.write("  The correction was refused, and is not used:\n")
        for n in r.correction_refused:
            out.write(f"    - {n}\n")
    if r.set_aside:
        out.write("  Set aside from the correction (the plugin no longer has these):\n")
        for n in r.set_aside:
            out.write(f"    - {n}\n")
    if not verbose:
        out.write("\n")
        return
    if r.pages:
        opening = [p for p in r.pages if p.opens]
        out.write(f"  Pages: {len(opening)} of {len(r.pages)} open here\n")
        for p in r.pages:
            where = "here   " if p.opens else "classic"
            title = _words(p.title) or p.slug
            out.write(f"    {where}  {p.slug}  ({title})\n")
    destructive = [(k, c) for k, c in sorted(r.calls.items()) if c.get("destructive")]
    if destructive:
        out.write("  Destructive calls:\n")
        for k, c in destructive:
            d = c["destructive"]
            src = c["from"].get("destructive", "reading")
            src = "" if src == "reading" else f" [from the {fragment.source_words(src)}]"
            out.write(f"    {k}: {d['kind']}{src}\n")
            out.write(f"      why: {'; '.join(d['reasons'])}\n")
            out.write(f"      asks: {_words(d['lost'])}")
            if d.get("typeField"):
                out.write(f" The user types the row's {d['typeField']}.")
            out.write("\n")
    out.write("\n")


def cmd_status(args, out):
    ctx = build.Context(_source(args), State(args.state))
    results = index.build_all(ctx, set(args.package) if args.package else None)
    for r in results:
        print_result(r, out, verbose=not args.short)
    if not results:
        out.write("No plugin is installed.\n")
    return 0


def cmd_rebuild(args, out):
    ctx = build.Context(_source(args), State(args.state))
    results = index.build_all(ctx)
    doc = index.make(ctx, results)
    index.write(args.out, doc)
    published = sum(1 for r in results if r.published)
    out.write(f"Wrote {args.out}: {published} of {len(results)} plugins open in Atrium UI.\n")
    return 0


def cmd_enable(args, out, disabled=False):
    src = _source(args)
    names = {n for n, _v in src.plugins()}
    if args.package not in names:
        out.write(f"{args.package} is not an installed plugin.\n")
        return 1
    State(args.state).set_disabled(args.package, disabled)
    out.write(f"{args.package}: {'taken out of' if disabled else 'put back in'} Atrium UI.\n")
    return cmd_rebuild(args, out)


def cmd_check(args, out):
    try:
        with open(args.file, "rb") as fh:
            raw = fh.read(fragment.SIZE_LIMIT + 1)
        frag = fragment.parse(raw, "the page setup")
    except OSError as e:
        out.write(f"{args.file} cannot be read: {e}\n")
        return 1
    except fragment.Refused as e:
        out.write(f"{args.file} is refused:\n")
        for r in e.reasons:
            out.write(f"  - {r}\n")
        return 1
    src = _source(args)
    ctx = build.Context(src, None)
    ctx.override = {frag["package"]: raw}
    names = dict(src.plugins())
    if frag["package"] not in names:
        out.write(f"{frag['package']} is not installed (or not in the tree).\n")
        return 1
    r = build.build(ctx, frag["package"], names[frag["package"]], use_corrections=False)
    print_result(r, out)
    if r.published:
        out.write("The page setup passes its checks. Nothing was published.\n")
        return 0
    out.write("The page setup does not pass its checks. Nothing was published.\n")
    return 1


def cmd_summary(args, out):
    ctx = build.Context(_source(args), None)
    results = index.build_all(ctx)
    index.make(ctx, results)  # every entry must match the index format
    out.write(json.dumps(index.summary(results), indent=2, sort_keys=True) + "\n")
    return 0


def parser():
    common = argparse.ArgumentParser(add_help=False)
    common.add_argument(
        "--tree",
        action="append",
        metavar="DIR",
        help="read plugins from a source tree (OMV's deb/ folder or a plugin's repository) instead of the installed packages; repeat for more than one",
    )
    common.add_argument("--state", default=STATE_DIR, metavar="DIR", help=f"the administrator's choices (default {STATE_DIR})")
    common.add_argument("--out", default=INDEX_FILE, metavar="FILE", help=f"where the index goes (default {INDEX_FILE})")
    p = argparse.ArgumentParser(
        prog="omv-atrium-ui-plugins",
        description="Builds the page setup of each installed plugin for Atrium UI, and publishes the plugins that pass their checks.",
    )
    p.add_argument("--version", action="version", version=f"%(prog)s {VERSION}")
    sub = p.add_subparsers(dest="command", required=True, metavar="command")
    s = sub.add_parser("status", parents=[common], help="each plugin: its page setup, its checks and its destructive calls")
    s.add_argument("package", nargs="*")
    s.add_argument("--short", action="store_true", help="only the checks")
    sub.add_parser("rebuild", parents=[common], help="build every plugin's page setup again and publish the index")
    e = sub.add_parser("enable", parents=[common], help="put a plugin's pages back in Atrium UI")
    e.add_argument("package")
    d = sub.add_parser("disable", parents=[common], help="take a plugin's pages out of Atrium UI")
    d.add_argument("package")
    c = sub.add_parser("check", parents=[common], help="check a page setup file against its plugin, without publishing anything")
    c.add_argument("file")
    sub.add_parser("summary", parents=[common], help="what the tests compare: per plugin, the pages that open and the destructive calls (JSON)")
    return p


def main(argv=None, out=None):
    out = out or sys.stdout
    args = parser().parse_args(argv)
    try:
        if args.command == "status":
            return cmd_status(args, out)
        if args.command == "rebuild":
            return cmd_rebuild(args, out)
        if args.command == "enable":
            return cmd_enable(args, out, disabled=False)
        if args.command == "disable":
            return cmd_enable(args, out, disabled=True)
        if args.command == "check":
            return cmd_check(args, out)
        if args.command == "summary":
            return cmd_summary(args, out)
    except (OSError, ValueError, LookupError) as e:
        sys.stderr.write(f"omv-atrium-ui-plugins: {text.plain(str(e))}\n")
        return 2
    return 2
