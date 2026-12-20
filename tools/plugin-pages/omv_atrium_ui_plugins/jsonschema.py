# SPDX-License-Identifier: GPL-3.0-or-later
"""A small JSON Schema (2020-12) checker for the two schemas this tool owns: the fragment
(page-setup.schema.json) and the index (plugin-index.schema.json). Standard library only, as the
tool runs on the NAS with python3 and python3-yaml. It knows the keywords those schemas use and
refuses a schema with any other, so a keyword is never ignored without notice."""

import json
import os
import re

KNOWN = {
    "$schema", "$id", "$defs", "$ref", "$comment", "title", "description", "type", "properties",
    "required", "additionalProperties", "propertyNames", "maxProperties", "items", "maxItems",
    "minItems", "enum", "const", "pattern", "maxLength", "minLength", "minimum", "maximum",
    "oneOf", "anyOf", "uniqueItems", "default", "examples",
}

_SCHEMAS = {}


def schema_dir():
    """Where the schemas are: $OMV_ATRIUM_UI_SCHEMA_DIR, the installed copy, or this repository's
    spec package."""
    here = os.path.dirname(os.path.abspath(__file__))
    for d in (
        os.environ.get("OMV_ATRIUM_UI_SCHEMA_DIR"),
        "/usr/share/openmediavault-atrium-ui/plugin-index",
        os.path.normpath(os.path.join(here, "..", "..", "..", "web", "packages", "spec-api-omv", "src", "plugin-index")),
    ):
        if d and os.path.isfile(os.path.join(d, "plugin-index.schema.json")):
            return d
    raise FileNotFoundError("the plugin index schemas are not installed")


def load(name):
    if name not in _SCHEMAS:
        with open(os.path.join(schema_dir(), name), encoding="utf-8") as fh:
            _SCHEMAS[name] = json.load(fh)
    return _SCHEMAS[name]


def _type_ok(t, v):
    if t == "object":
        return isinstance(v, dict)
    if t == "array":
        return isinstance(v, list)
    if t == "string":
        return isinstance(v, str)
    if t == "integer":
        return isinstance(v, int) and not isinstance(v, bool)
    if t == "number":
        return isinstance(v, (int, float)) and not isinstance(v, bool)
    if t == "boolean":
        return isinstance(v, bool)
    if t == "null":
        return v is None
    raise ValueError(f"unknown type {t}")


def errors(schema, value, root=None, at="$", limit=20):
    """The places where `value` does not match `schema`, as "path: what" strings."""
    root = root if root is not None else schema
    out = []
    _check(schema, value, root, at, out, limit)
    return out


def _resolve(ref, root):
    if not ref.startswith("#/"):
        raise ValueError(f"only local references are read: {ref}")
    node = root
    for part in ref[2:].split("/"):
        node = node[part]
    return node


def _check(s, v, root, at, out, limit):
    if len(out) >= limit:
        return
    if s is True or s == {}:
        return
    if s is False:
        out.append(f"{at}: not allowed")
        return
    unknown = set(s) - KNOWN
    if unknown:
        raise ValueError(f"the schema at {at} uses keywords this checker does not know: {sorted(unknown)}")
    if "$ref" in s:
        _check(_resolve(s["$ref"], root), v, root, at, out, limit)
    if "type" in s:
        types = s["type"] if isinstance(s["type"], list) else [s["type"]]
        if not any(_type_ok(t, v) for t in types):
            out.append(f"{at}: should be {' or '.join(types)}")
            return
    if "const" in s and v != s["const"]:
        out.append(f"{at}: should be {json.dumps(s['const'])}")
    if "enum" in s and v not in s["enum"]:
        out.append(f"{at}: should be one of {', '.join(json.dumps(x) for x in s['enum'])}")
    if isinstance(v, str):
        if "maxLength" in s and len(v) > s["maxLength"]:
            out.append(f"{at}: longer than {s['maxLength']} characters")
        if "minLength" in s and len(v) < s["minLength"]:
            out.append(f"{at}: shorter than {s['minLength']} characters")
        if "pattern" in s and not re.search(s["pattern"], v):
            out.append(f"{at}: does not match {s['pattern']}")
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        if "minimum" in s and v < s["minimum"]:
            out.append(f"{at}: less than {s['minimum']}")
        if "maximum" in s and v > s["maximum"]:
            out.append(f"{at}: more than {s['maximum']}")
    if isinstance(v, dict):
        props = s.get("properties", {})
        for name in s.get("required", []):
            if name not in v:
                out.append(f"{at}: {name} is missing")
        if "maxProperties" in s and len(v) > s["maxProperties"]:
            out.append(f"{at}: more than {s['maxProperties']} entries")
        for k, x in v.items():
            if "propertyNames" in s:
                _check(s["propertyNames"], k, root, f"{at}.{k}(name)", out, limit)
            if k in props:
                _check(props[k], x, root, f"{at}.{k}", out, limit)
            elif "additionalProperties" in s:
                _check(s["additionalProperties"], x, root, f"{at}.{k}", out, limit)
    if isinstance(v, list):
        if "maxItems" in s and len(v) > s["maxItems"]:
            out.append(f"{at}: more than {s['maxItems']} items")
        if "minItems" in s and len(v) < s["minItems"]:
            out.append(f"{at}: fewer than {s['minItems']} items")
        if "items" in s:
            for i, x in enumerate(v):
                _check(s["items"], x, root, f"{at}[{i}]", out, limit)
        if s.get("uniqueItems"):
            seen = [json.dumps(x, sort_keys=True) for x in v]
            if len(seen) != len(set(seen)):
                out.append(f"{at}: items repeat")
    for key in ("oneOf", "anyOf"):
        if key in s:
            fits = 0
            for alt in s[key]:
                sub = []
                _check(alt, v, root, at, sub, limit)
                if not sub:
                    fits += 1
            if (key == "oneOf" and fits != 1) or (key == "anyOf" and fits == 0):
                out.append(f"{at}: matches {'none' if fits == 0 else 'more than one'} of the allowed forms")
