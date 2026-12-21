# SPDX-License-Identifier: GPL-3.0-or-later
"""A plugin's page setup as the Page setup page shows it, and the administrator's corrections
(plugin contracts, section 8.1).

- `view`: every call the plugin's pages make and every page, each value with its source: the tool's
  reading of the plugin's own files ("reading"), the plugin's packaged page setup ("packaged") or
  the administrator's correction ("correction"). It also holds `pageSetup`, the full page setup in
  the page setup format, which the page exports as `<package>.page-setup.json`.
- `set_corrections`: checks a page setup as a packaged one is checked, keeps only what differs from
  the packaged page setup and the reading, writes it whole, and rebuilds the plugin in the index.
- `reset_corrections`: removes the plugin's corrections and rebuilds it.

A correction can only name pages, calls and fields that the plugin's configuration has. It cannot
add a call, change a request schema or widen a role: the format has no place for them.
"""

import json
import os
import re

from . import FRAGMENT_FORMAT, build, fragment, index
from .classify import LOST
from .packages import PLUGIN_NAME
from .state import write_atomic

# What each kind's confirmation says is lost, when nothing more exact is known.
DEFAULT_LOST = {
    "access": LOST["access"],
    "service": "This stops the service for a moment.",
    "data": LOST["data"],
}

# The format's limits (page-setup.schema.json), so that an export always passes its own check.
LIMITS = {"title": 80, "label": 80, "hint": 600, "emptyText": 200, "lost": 300}
_COMPONENT = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$")
_FIELD = re.compile(r"^[A-Za-z0-9_][A-Za-z0-9_.-]{0,63}$")
_CALL = re.compile(r"^[A-Za-z0-9_]{1,64}\.[A-Za-z0-9_]{1,64}$")
_VERSION = re.compile(r"^[0-9][A-Za-z0-9.+~:-]{0,63}$")


class NotInstalled(LookupError):
    pass


def words_text(v):
    """Index words as a page setup writes them: plain text with {{name}} placeholders. None when
    they cannot be written so (a filter, a condition)."""
    if v is None:
        return None
    if isinstance(v, str):
        return v
    if not isinstance(v, dict) or not isinstance(v.get("template"), list):
        return None
    out = []
    for n in v["template"]:
        if set(n) == {"text"} and isinstance(n["text"], str):
            out.append(n["text"])
            continue
        e = n.get("out") if set(n) == {"out"} else None
        if isinstance(e, dict) and set(e) == {"path"} and len(e["path"]) == 1 and isinstance(e["path"][0], str):
            out.append("{{" + e["path"][0] + "}}")
            continue
        return None
    return "".join(out)


def _fit(v, limit):
    """The words, when a page setup can hold them as they are; else None."""
    s = words_text(v)
    if not s or len(s) > limit or "<" in s or ">" in s or fragment.text_problems("", s):
        return None
    return s


def _by_component(res):
    found = {}
    for p in res.pages:
        found.setdefault(p.component, []).append(p)
    return found


def _opens(pages):
    return all(p.opens for p in pages)


def _type_fields(res, call):
    """The row fields a typed confirmation can ask for: the columns of the pages that make the call."""
    names = set()
    for p in res.pages:
        if p.slug in call.get("usedBy", ()) and p.opens and p.config:
            names.update(n for n in fragment._columns_of(p.config) if _FIELD.match(n))
    d = call.get("destructive") or {}
    if d.get("typeField"):
        names.add(d["typeField"])
    return sorted(names)


def document(res):
    """The plugin's full page setup in the page setup format: every value in effect, whatever its
    source. Words that the format cannot hold as they are (too long, a filter) are left out."""
    doc = {"format": FRAGMENT_FORMAT, "package": res.package}
    if res.version and _VERSION.match(res.version):
        doc["pluginVersion"] = res.version
    pages = {}
    for comp, ps in sorted(_by_component(res).items()):
        if not _COMPONENT.match(comp):
            continue
        p0 = ps[0]
        e = {"opensHere": _opens(ps)}
        if p0.opens and p0.config is not None:
            title = _fit(p0.title, LIMITS["title"])
            if title:
                e["title"] = title
            empty = _fit(p0.config.get("emptyText"), LIMITS["emptyText"])
            if empty:
                e["emptyText"] = empty
            fields = {}
            for name, fs in sorted(fragment._fields_of(p0.config).items()):
                if not _FIELD.match(name):
                    continue
                fw = {}
                for k in ("label", "hint"):
                    w = _fit(fs[0].get(k), LIMITS[k])
                    if w:
                        fw[k] = w
                if fw:
                    fields[name] = fw
            if fields:
                e["fields"] = fields
            cols = {}
            for prop, cs in sorted(fragment._columns_of(p0.config).items()):
                w = _fit(cs[0].get("name"), LIMITS["label"]) if _FIELD.match(prop) else None
                if w:
                    cols[prop] = {"name": w}
            if cols:
                e["columns"] = cols
        pages[comp] = e
    if pages:
        doc["pages"] = pages
    calls = {}
    for key, c in sorted(res.calls.items()):
        if c.get("picker") or not _CALL.match(key):
            continue
        d = c.get("destructive")
        if d is None:
            dd = {"kind": "none"}
        else:
            dd = {"kind": d["kind"]}
            lost = _fit(d.get("lost"), LIMITS["lost"])
            if lost:
                dd["lost"] = lost
            if d["kind"] == "data" and d.get("typeField") and _FIELD.match(d["typeField"]):
                dd["typeField"] = d["typeField"]
        e = {"destructive": dd, "readonly": bool(c.get("readonly")) and d is None}
        for k in ("omit", "presence", "int64", "coerce"):
            if c.get(k):
                e[k] = list(c[k])
        calls[key] = e
    if calls:
        doc["calls"] = calls
    st = res.service_status
    if st:
        title = _fit(st.get("title"), LIMITS["title"])
        if title and _CALL.match(st["call"]):
            doc["serviceStatus"] = {"call": st["call"], "title": title}
            for k in ("enabledField", "runningField"):
                if st.get(k):
                    doc["serviceStatus"][k] = st[k]
    try:
        fragment.parse(json.dumps(doc))
    except fragment.Refused:
        # A fault of this tool; the page setup without words still holds the kinds and the pages.
        for e in (doc.get("pages") or {}).values():
            for k in ("title", "emptyText", "fields", "columns"):
                e.pop(k, None)
        doc.pop("serviceStatus", None)
        fragment.parse(json.dumps(doc))
    return doc


def view(res):
    """What the Page setup page shows: each call and page with the source of each value."""
    calls = []
    for key, c in sorted(res.calls.items()):
        if c.get("picker"):
            continue
        d = c.get("destructive")
        src = c.get("from") or {}
        calls.append(
            {
                "key": key,
                "kind": d["kind"] if d else "none",
                "reasons": list(d["reasons"]) if d else [],
                "lost": words_text(d.get("lost")) if d else None,
                "typeField": d.get("typeField") if d else None,
                "typeFields": _type_fields(res, c),
                "readonly": bool(c.get("readonly")),
                "task": bool(c.get("task")),
                "usedBy": list(c.get("usedBy") or []),
                "from": {
                    "kind": src.get("destructive", "reading"),
                    "readonly": src.get("readonly", "reading"),
                },
            }
        )
    pages = []
    for comp, ps in sorted(_by_component(res).items(), key=lambda kv: kv[1][0].slug):
        p0 = ps[0]
        opens = _opens(ps)
        closed = any(p.closed_by for p in ps)
        e = {
            "component": comp,
            "slugs": [p.slug for p in ps],
            "title": words_text(p0.title) or "",
            "kind": p0.kind or "unknown",
            "opensHere": opens,
            "canOpen": all(p.opens or p.closed_by for p in ps),
            "why": [] if opens or closed else list(next(p for p in ps if not p.opens).problems),
            "emptyText": None,
            "fields": [],
            "columns": [],
            "from": {"opensHere": p0.from_.get("opensHere", "reading"), "title": p0.from_.get("title", "reading")},
        }
        if p0.opens and p0.config is not None:
            e["emptyText"] = words_text(p0.config.get("emptyText"))
            e["from"]["emptyText"] = p0.from_.get("emptyText", "reading")
            for name, fs in sorted(fragment._fields_of(p0.config).items()):
                label, hint = words_text(fs[0].get("label")), words_text(fs[0].get("hint"))
                if label is None and hint is None:
                    continue
                e["fields"].append(
                    {
                        "name": name,
                        "label": label,
                        "hint": hint,
                        "from": {
                            "label": p0.from_.get(f"fields.{name}.label", "reading"),
                            "hint": p0.from_.get(f"fields.{name}.hint", "reading"),
                        },
                    }
                )
            for prop, cs in sorted(fragment._columns_of(p0.config).items()):
                name = words_text(cs[0].get("name"))
                if name:
                    e["columns"].append({"prop": prop, "name": name, "from": {"name": p0.from_.get(f"columns.{prop}.name", "reading")}})
        pages.append(e)
    return {
        "package": res.package,
        "version": res.version,
        "plugin": res.id,
        "published": res.published,
        "disabled": res.disabled,
        "source": res.source,
        "corrected": res.corrected,
        "checks": [{"name": n, "passed": ok, "notes": list(notes)} for n, ok, notes in res.checks],
        "correctionRefused": list(res.correction_refused),
        "setAside": list(res.set_aside),
        "defaultLost": dict(DEFAULT_LOST),
        "calls": calls,
        "pages": pages,
        "pageSetup": document(res),
    }


def status(results):
    """What `status` prints, as data: one entry per plugin."""
    out = []
    for r in results:
        out.append(
            {
                "package": r.package,
                "version": r.version,
                "plugin": r.id,
                "published": r.published,
                "disabled": r.disabled,
                "source": r.source,
                "corrected": r.corrected,
                "checks": [{"name": n, "passed": ok, "notes": list(notes)} for n, ok, notes in r.checks],
                "correctionRefused": list(r.correction_refused),
                "setAside": list(r.set_aside),
                "pages": {"total": len(r.pages), "open": sum(1 for p in r.pages if p.opens)},
                "destructive": [
                    {"key": k, "kind": c["destructive"]["kind"]} for k, c in sorted(r.calls.items()) if c.get("destructive")
                ],
            }
        )
    return out


def _version_of(ctx, package):
    if not isinstance(package, str) or not PLUGIN_NAME.match(package):
        raise NotInstalled(f"{package} is not a plugin name")
    versions = dict(ctx.source.plugins())
    if package not in versions:
        raise NotInstalled(f"{package} is not an installed plugin")
    return versions[package]


def build_one(ctx, package, use_corrections=True):
    return build.build(ctx, package, _version_of(ctx, package), use_corrections=use_corrections)


def _differs(a, b):
    return json.dumps(a, sort_keys=True) != json.dumps(b, sort_keys=True)


def minimize(corr, base):
    """The corrections without what the packaged page setup and the reading already say. `base` is
    the page setup document without corrections. A name that `base` does not have is kept, so that
    the checks refuse it or set it aside."""
    out = {"format": corr["format"], "package": corr["package"]}
    if "pluginVersion" in corr:
        out["pluginVersion"] = corr["pluginVersion"]
    bpages = base.get("pages") or {}
    pages = {}
    for comp, e in (corr.get("pages") or {}).items():
        b = bpages.get(comp)
        if b is None:
            pages[comp] = e
            continue
        m = {}
        for k in ("opensHere", "title", "emptyText"):
            if k in e and e[k] != b.get(k):
                m[k] = e[k]
        for part, keys in (("fields", ("label", "hint")), ("columns", ("name",))):
            got = {}
            for name, w in (e.get(part) or {}).items():
                bw = (b.get(part) or {}).get(name) or {}
                d = {k: w[k] for k in keys if k in w and w[k] != bw.get(k)}
                if d:
                    got[name] = d
            if got:
                m[part] = got
        if m:
            pages[comp] = m
    if pages:
        out["pages"] = pages
    bcalls = base.get("calls") or {}
    calls = {}
    for key, e in (corr.get("calls") or {}).items():
        b = bcalls.get(key)
        if b is None:
            calls[key] = e
            continue
        m = {}
        d, bd = e.get("destructive"), b.get("destructive") or {"kind": "none"}
        if d is not None and (
            d["kind"] != bd.get("kind")
            or ("lost" in d and d["lost"] != bd.get("lost"))
            or ("typeField" in d and d["typeField"] != bd.get("typeField"))
        ):
            m["destructive"] = d
        if "readonly" in e and e["readonly"] != b.get("readonly", False):
            m["readonly"] = e["readonly"]
        for k in ("omit", "presence", "int64", "coerce"):
            if k in e and _differs(sorted(e[k]), sorted(b.get(k) or [])):
                m[k] = e[k]
        if m:
            calls[key] = m
    if calls:
        out["calls"] = calls
    if "serviceStatus" in corr and _differs(corr["serviceStatus"], base.get("serviceStatus")):
        out["serviceStatus"] = corr["serviceStatus"]
    return out


def _empty(corr):
    return not any(k in corr for k in ("pages", "calls", "serviceStatus"))


def set_corrections(ctx, package, raw, out_file):
    """Check `raw` as the plugin's corrections and keep them. Returns the answer: saved or refused
    with the reasons in words, and the page setup now in effect."""
    version = _version_of(ctx, package)
    try:
        corr = fragment.parse(raw, "the page setup")
        hp = fragment.header_problems(corr, package, version, ctx.omv_version)
        if hp:
            raise fragment.Refused([f"the page setup: {p}" for p in hp])
    except fragment.Refused as e:
        return {"package": package, "saved": False, "refused": list(e.reasons)}
    corr.pop("atriumUi", None)
    corr.pop("omv", None)
    # A page setup for this version, or for none, is checked strictly and kept for this version. One
    # written for another version keeps it, so that what the plugin no longer has stays set aside.
    if corr.get("pluginVersion") in (None, version):
        corr["pluginVersion"] = version
    base = build.build(ctx, package, version, use_corrections=False)
    failed = [n for _name, ok, notes in base.checks if ok is False for n in notes]
    if failed:
        return {"package": package, "saved": False, "refused": [f"the plugin does not pass its checks: {n}" for n in failed]}
    small = minimize(corr, document(base))
    data = json.dumps(small, indent=2, sort_keys=True, ensure_ascii=False) + "\n"
    with ctx.state.lock():
        if _empty(small):
            _remove(ctx.state.correction_file(package))
        else:
            ctx.correction_override = {package: data.encode("utf-8")}
            try:
                trial = build.build(ctx, package, version)
            finally:
                ctx.correction_override = {}
            if trial.correction_refused:
                return {"package": package, "saved": False, "refused": list(trial.correction_refused)}
            write_atomic(ctx.state.correction_file(package), data, mode=0o644)
        index.update(ctx, out_file, package)
    res = build.build(ctx, package, version)
    return {"package": package, "saved": True, "refused": [], "pageSetup": view(res)}


def reset_corrections(ctx, package, out_file):
    """Remove the plugin's corrections and rebuild it in the index."""
    version = _version_of(ctx, package)
    with ctx.state.lock():
        removed = _remove(ctx.state.correction_file(package))
        index.update(ctx, out_file, package)
    res = build.build(ctx, package, version)
    return {"package": package, "reset": removed, "pageSetup": view(res)}


def _remove(path):
    try:
        os.unlink(path)
        return True
    except FileNotFoundError:
        return False

