# SPDX-License-Identifier: GPL-3.0-or-later
"""A plugin's page setup from outside its configuration: the fragment that the plugin's owner
packages, and the administrator's corrections (plugin contracts, sections 4 and 8.1).

Both have the same format (page-setup.schema.json). Corrections come first, then the packaged
fragment, then the tool's own reading. Either may only name pages, calls and fields that the
plugin's configuration has. Neither can add a call, change a request schema or widen a role:
the format has no place for them.
"""

import json
import re

from . import FRAGMENT_FORMAT, VERSION, jsonschema, template, text
from .classify import LOST
from .packages import version_key

SIZE_LIMIT = 256 * 1024
_PLACEHOLDER = re.compile(r"\{\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}\}")


class Refused(Exception):
    def __init__(self, reasons):
        super().__init__("; ".join(reasons))
        self.reasons = reasons


def parse(raw, what="the page setup"):
    """Parse and check the format. Returns the fragment, or raises Refused."""
    if isinstance(raw, bytes):
        if len(raw) > SIZE_LIMIT:
            raise Refused([f"{what} is larger than {SIZE_LIMIT // 1024} KiB"])
        try:
            raw = raw.decode("utf-8")
        except UnicodeDecodeError:
            raise Refused([f"{what} is not UTF-8 text"]) from None
    if len(raw.encode("utf-8")) > SIZE_LIMIT:
        raise Refused([f"{what} is larger than {SIZE_LIMIT // 1024} KiB"])
    try:
        frag = json.loads(raw)
    except ValueError as e:
        raise Refused([f"{what} is not valid JSON ({e})"]) from None
    errs = jsonschema.errors(jsonschema.load("page-setup.schema.json"), frag)
    if errs:
        raise Refused([f"{what} does not match the page setup format: {e}" for e in errs])
    problems = []
    for at, s in _texts(frag):
        problems.extend(text_problems(at, s))
    if problems:
        raise Refused(problems)
    return frag


def text_problems(at, s):
    """What keeps one text out of a page setup: markup, an address, a template that is not a
    {{name}} placeholder."""
    problems = []
    if text.has_markup(s):
        problems.append(f"{at} holds HTML; a page setup holds plain text only")
    if text.has_address(s):
        problems.append(f"{at} holds an address; a page setup holds no addresses")
    if "{%" in s or "%}" in s:
        problems.append(f"{at} holds a template; only {{{{name}}}} placeholders are allowed")
    rest = _PLACEHOLDER.sub("", s)
    if "{{" in rest or "}}" in rest:
        problems.append(f"{at} holds a placeholder that is not {{{{name}}}}")
    return problems


def _texts(frag):
    for name, page in (frag.get("pages") or {}).items():
        for k in ("title", "emptyText"):
            if k in page:
                yield f"pages.{name}.{k}", page[k]
        for fname, f in (page.get("fields") or {}).items():
            for k, v in f.items():
                yield f"pages.{name}.fields.{fname}.{k}", v
        for cname, c in (page.get("columns") or {}).items():
            for k, v in c.items():
                yield f"pages.{name}.columns.{cname}.{k}", v
    for key, call in (frag.get("calls") or {}).items():
        d = call.get("destructive") or {}
        if "lost" in d:
            yield f"calls.{key}.destructive.lost", d["lost"]
    st = frag.get("serviceStatus")
    if st and "title" in st:
        yield "serviceStatus.title", st["title"]


def header_problems(frag, package, plugin_version, omv_version):
    """What makes a fragment not hold for this plugin and this OMV."""
    out = []
    if frag.get("format") != FRAGMENT_FORMAT:
        out.append(f"its format {frag.get('format')} is not one this tool reads")
    if frag.get("package") != package:
        out.append(f"it is for {frag.get('package')}, not {package}")
    need = (frag.get("atriumUi") or {}).get("min")
    if need and version_key(need) > version_key(VERSION):
        out.append(f"it needs Atrium UI {need} or later")
    omv = frag.get("omv") or {}
    if omv_version:
        if omv.get("min") and version_key(omv_version) < version_key(omv["min"]):
            out.append(f"it holds for openmediavault {omv['min']} and later, and this is {omv_version}")
        if omv.get("below") and version_key(omv_version) >= version_key(omv["below"]):
            out.append(f"it holds for openmediavault below {omv['below']}, and this is {omv_version}")
    return out


def words(s):
    """A fragment's words for the index: plain text, or a template of {{name}} placeholders."""
    if not isinstance(s, str):
        return s
    if "{{" in s:
        return {"template": template.compile_template(s)}
    return s


def _fields_of(config):
    """name -> list of field dicts, over a page config (containers, tabs and the dialogs of a
    table's actions too)."""
    found = {}

    def fields(fs):
        for f in fs or []:
            if f.get("name"):
                found.setdefault(f["name"], []).append(f)
            fields(f.get("fields"))

    def actions(acts):
        for a in acts or []:
            ex = a.get("execute") or {}
            if ex.get("type") == "dialog":
                fields(ex.get("fields"))
            actions(a.get("actions"))

    def walk(cfg):
        if not cfg:
            return
        fields(cfg.get("fields"))
        actions(cfg.get("actions"))
        for t in cfg.get("tabs") or []:
            walk(t.get("config"))

    walk(config)
    return found


def _columns_of(config):
    found = {}

    def walk(cfg):
        if not cfg:
            return
        for c in cfg.get("columns") or []:
            found.setdefault(c["prop"], []).append(c)
        for t in cfg.get("tabs") or []:
            walk(t.get("config"))

    walk(config)
    return found


def apply_pages(frag, source, plugin, strict):
    """Stage 1: which pages open here. Returns (problems, set_aside)."""
    problems, set_aside = [], []
    for comp, entry in (frag.get("pages") or {}).items():
        pages = plugin["pages"].get(comp)
        if not pages:
            (problems if strict else set_aside).append(f"it names the page {comp}, which the plugin does not have")
            continue
        if "opensHere" not in entry:
            continue
        if entry["opensHere"] is True and not all(p.opens or p.closed_by for p in pages):
            why = next(p.problems[0] for p in pages if not p.opens)
            problems.append(f"it opens the page {comp} here, which Atrium UI cannot draw: {why}")
            continue
        for p in pages:
            if entry["opensHere"] is False and p.opens:
                p.problems.append(f"the {source_words(source)} keeps it in the classic interface")
                p.closed_by = source
            elif entry["opensHere"] is True and p.closed_by:
                p.problems = [x for x in p.problems if "keeps it in the classic interface" not in x]
                p.closed_by = None
            p.from_["opensHere"] = source
    return problems, set_aside


def apply(frag, source, plugin, strict):
    """Stage 2, after the calls are built: words, calls and the service status, in place.

    `plugin` holds "pages" (component name -> derive.Page list) and "calls" (key -> call dict).
    Names that do not exist are refused when `strict` (a packaged fragment, or corrections made
    for this very version), and set aside otherwise (corrections from before an upgrade).
    Returns (problems, set_aside).
    """
    problems, set_aside = [], []

    def missing(msg):
        (problems if strict else set_aside).append(msg)

    for comp, entry in (frag.get("pages") or {}).items():
        for p in plugin["pages"].get(comp) or []:
            if not p.opens:
                continue
            if "title" in entry:
                p.title = words(entry["title"])
                p.from_["title"] = source
            if "emptyText" in entry:
                p.config["emptyText"] = words(entry["emptyText"])
                p.from_["emptyText"] = source
            fields = _fields_of(p.config)
            for fname, fw in (entry.get("fields") or {}).items():
                if fname not in fields:
                    missing(f"it names the field {fname} of the page {comp}, which the page does not have")
                    continue
                for f in fields[fname]:
                    for k in ("label", "hint"):
                        if k in fw:
                            f[k] = words(fw[k])
                            p.from_[f"fields.{fname}.{k}"] = source
            cols = _columns_of(p.config)
            for cname, cw in (entry.get("columns") or {}).items():
                if cname not in cols:
                    missing(f"it names the column {cname} of the page {comp}, which the page does not have")
                    continue
                for c in cols[cname]:
                    if "name" in cw:
                        c["name"] = words(cw["name"])
                        p.from_[f"columns.{cname}.name"] = source

    calls = plugin["calls"]
    for key, entry in (frag.get("calls") or {}).items():
        call = calls.get(key) or calls.get(_ci(calls, key))
        if call is None:
            if _registered(plugin, key):
                continue  # a call of a page that stays classic: nothing to set
            missing(f"it names the call {key}, which the plugin's services do not offer")
            continue
        if call.get("picker"):
            problems.append(f"it names the call {key}, which belongs to openmediavault itself")
            continue
        src = call["from"]
        d = entry.get("destructive")
        if d is not None:
            kind = d["kind"]
            if kind == "none":
                call["destructive"] = None
            else:
                old = call.get("destructive") or {}
                lost = d.get("lost") or (old.get("lost") if old.get("kind") == kind else None) or LOST.get(kind) or (
                    "This stops the service for a moment." if kind == "service" else None
                )
                type_field = d.get("typeField", old.get("typeField")) if kind == "data" else None
                call["destructive"] = {
                    "kind": kind,
                    "reasons": [f"the {source_words(source)} says so"]
                    + [r for r in old.get("reasons", []) if not r.endswith(" says so")],
                    "lost": words(lost),
                    "typeField": type_field,
                    "typeName": old.get("typeName") if kind == "data" and type_field == old.get("typeField") else None,
                }
            src["destructive"] = source
        if "readonly" in entry:
            if entry["readonly"] and call.get("destructive"):
                problems.append(f"it marks the call {key} read-only, and the call is destructive")
            else:
                call["readonly"] = entry["readonly"]
                src["readonly"] = source
        for k in ("omit", "presence", "int64", "coerce"):
            if k in entry:
                call[k] = list(entry[k])
                src[k] = source
        overlap = set(call.get("omit") or []) & set(call.get("presence") or [])
        if overlap:
            problems.append(f"it lists {sorted(overlap)[0]} of the call {key} to be both removed and replaced")

    st = frag.get("serviceStatus")
    if st is not None:
        call = calls.get(st["call"]) or calls.get(_ci(calls, st["call"]))
        if call is None and _registered(plugin, st["call"]):
            pass  # its page stays classic, and so does the status
        elif call is None or call.get("picker"):
            missing(f"its service status reads the call {st['call']}, which the plugin's pages do not make")
        elif not call.get("readonly"):
            problems.append(f"its service status reads the call {st['call']}, which is not read-only")
        else:
            plugin["serviceStatus"] = {
                "call": call["service"] + "." + call["method"],
                "title": st.get("title"),
                "enabledField": st.get("enabledField"),
                "runningField": st.get("runningField"),
                "from": source,
            }
    return problems, set_aside


def _registered(plugin, key):
    svc, _, meth = key.partition(".")
    return f"{svc.lower()}.{meth}" in plugin.get("registered", ())


def source_words(source):
    return {"packaged": "packaged page setup", "correction": "administrator's correction"}.get(source, source)


def _ci(calls, key):
    low = key.lower()
    for k in calls:
        svc, _, meth = k.partition(".")
        ks, _, km = key.partition(".")
        if svc.lower() == ks.lower() and meth == km:
            return k
    return low
