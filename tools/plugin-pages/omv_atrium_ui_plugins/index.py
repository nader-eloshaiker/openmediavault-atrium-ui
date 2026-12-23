# SPDX-License-Identifier: GPL-3.0-or-later
"""The plugin index (plugin contracts, section 7.3): one file, written whole or not at all."""

import json

from . import INDEX_FORMAT, VERSION, build, jsonschema
from .state import write_atomic


def build_all(ctx, only=None):
    """Every plugin of the source, built and checked. Returns the results in name order."""
    results = []
    for name, version in ctx.source.plugins():
        if only and name not in only:
            continue
        results.append(build.build(ctx, name, version))
    return results


def make(ctx, results):
    """The index document. A plugin entry that does not match the index schema (a fault of this
    tool) is left out, with the reason, rather than published."""
    schema = jsonschema.load("plugin-index.schema.json")
    plugin_schema = {"$ref": "#/$defs/plugin"}
    plugins = []
    taken = set()
    for r in results:
        if r.entry is None:
            continue
        _unique_items(r.entry, taken)
        errs = jsonschema.errors(plugin_schema, r.entry, root=schema)
        if errs:
            r.fail(4, "the tool built an entry that does not match the index format: " + errs[0])
            r.entry = None
            continue
        plugins.append(r.entry)
    doc = {
        "format": INDEX_FORMAT,
        "generator": f"omv-atrium-ui-plugins {VERSION}",
        "omvVersion": ctx.omv_version,
        "plugins": plugins,
    }
    errs = jsonschema.errors(schema, doc)
    if errs:
        raise ValueError("the index does not match its format: " + "; ".join(errs))
    return doc


def _unique_items(entry, taken):
    """A dashboard item's id is unique over every plugin: a later plugin's item with an id already
    taken stays in the classic interface."""
    board = entry.get("dashboard")
    if not board:
        return
    kept = []
    for item in board["items"]:
        if item["id"] in taken:
            board["classic"].append({"id": item["id"], "title": item["title"], "why": ["its id is taken by another plugin's dashboard item"]})
            continue
        taken.add(item["id"])
        kept.append(item)
    board["items"] = kept


def dumps(doc):
    return json.dumps(doc, sort_keys=True, ensure_ascii=False, separators=(",", ":")) + "\n"


def write(path, doc):
    write_atomic(path, dumps(doc), mode=0o644)


def summary(results):
    """What the renderer's own tests compare (plugin contracts, section 6): per plugin, whether it
    is published, the pages that open, and each destructive call with its kind. A plugin without
pages is left out."""
    out = {}
    for r in results:
        if not r.pages:
            continue  # a plugin with no settings pages (it may have no workbench folder at all)
        out[r.package] = {
            "published": r.published,
            "opens": sorted(p.slug for p in r.pages if p.opens),
            "destructive": {k: c["destructive"]["kind"] for k, c in sorted(r.calls.items()) if c.get("destructive")},
        }
        if r.items or r.classic_items:
            out[r.package]["dashboard"] = {
                "opens": sorted(f"{i['kind']}: {i['title']}" for i in r.items),
                "classic": sorted(c["title"] for c in r.classic_items),
            }
    return out


def update(ctx, path, package):
    """Build one plugin again and put its entry in the index at `path` in place of the old one (or
    take it out when it no longer passes). The whole index is built again when the file is missing
    or is not one this tool reads."""
    try:
        with open(path, encoding="utf-8") as fh:
            old = json.load(fh)
    except (OSError, ValueError):
        old = None
    plugins = old.get("plugins") if isinstance(old, dict) and old.get("format") == INDEX_FORMAT else None
    if not isinstance(plugins, list):
        write(path, make(ctx, build_all(ctx)))
        return
    versions = dict(ctx.source.plugins())
    fresh = make(ctx, [build.build(ctx, package, versions[package])]) if package in versions else make(ctx, [])
    others = [p for p in plugins if isinstance(p, dict) and p.get("package") != package]
    doc = dict(fresh, plugins=sorted(others + fresh["plugins"], key=lambda p: str(p.get("package"))))
    if jsonschema.errors(jsonschema.load("plugin-index.schema.json"), doc):
        doc = make(ctx, build_all(ctx))
    write(path, doc)
