# SPDX-License-Identifier: GPL-3.0-or-later
"""Request schemas from the plugin's `rpc.*` datamodels (plugin contracts, section 3).

OMV's datamodel dialect becomes a JSON Schema (2020-12) that the transport module checks a
request against. It accepts what OMV accepts, or less: never more. The rules follow
tools/contract-bootstrap/translate.mjs, except that a JSON Schema keeps OMV's type lists as they
are.
"""

import json

from .packages import SHARE

# Patterns equivalent to OMV's own format checks; the same table as
# tools/contract-bootstrap/translate.mjs. A format that OMV checks with a PHP filter has none, and
# the backend still checks it.
FORMAT_PATTERNS = {
    "username": "^[a-zA-Z0-9_.][a-zA-Z0-9_.-]*\\$?$",
    "no-multi-line": "^[^\\r\\n]*$",
    "uuidv4": "^[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}$",
    "devicefile": "^/dev(/disk/by-id)?/[a-zA-Z0-9/.:_+-]+$",
    "sharename": '^(?! )[^"\\x00-\\x1F\\\\/\\[\\]:|<>+=;,*?]+(?<! )$',
    "domainname": "^[a-zA-Z0-9]([-a-zA-Z0-9]{0,61}[a-zA-Z0-9])?([.][a-zA-Z0-9]([-a-zA-Z0-9]{0,61}[a-zA-Z0-9])?)*$",
    "netbiosname": "^[\\w !#$%&'()\\-.@^_{}~]{1,15}$",
    "hostname": "^[a-zA-Z0-9]([-a-zA-Z0-9]{0,61}[a-zA-Z0-9])?$",
    "time": "^\\d{2}:\\d{2}:\\d{2}$",
    "date": "^\\d{4}-\\d{2}-\\d{2}$",
}

_KEEP = ("minimum", "maximum", "enum", "pattern", "maxLength", "minLength", "minItems", "maxItems", "uniqueItems")
_TYPES = {"string", "integer", "number", "boolean", "object", "array", "null", "any"}


class Unreadable(ValueError):
    pass


def load(package, into, errors):
    """Read the `rpc.*.json` datamodels of a package into `into` (lower-case id -> params)."""
    folder = f"{SHARE}/datamodels"
    for rel in package.list(folder, ".json"):
        name = rel.rsplit("/", 1)[-1]
        if not name.startswith("rpc."):
            continue
        try:
            data = json.loads(package.read(rel))
        except Exception as e:  # noqa: BLE001 - every reason is reported, none is fatal here
            errors.append(f"the datamodel file /{rel} cannot be read: {e}")
            continue
        for entry in data if isinstance(data, list) else [data]:
            if isinstance(entry, dict) and entry.get("type") == "rpc" and isinstance(entry.get("id"), str):
                into[entry["id"].lower()] = entry.get("params", {})
    return into


def translate(omv, at="$"):
    """One OMV schema -> a JSON Schema. Raises Unreadable for what cannot be read safely."""
    if not isinstance(omv, dict):
        raise Unreadable(f"{at}: not a schema")
    if "$ref" in omv:
        raise Unreadable(f"{at}: a reference")
    if isinstance(omv.get("oneOf"), list):
        outer = {k: v for k, v in omv.items() if k not in ("oneOf", "not")}
        out = {"oneOf": [translate({**outer, **alt}, f"{at}|{i}") for i, alt in enumerate(omv["oneOf"])]}
        if "not" in omv:
            out["not"] = translate(omv["not"], f"{at}!")
        return out
    raw = omv.get("type")
    types = raw if isinstance(raw, list) else ([] if raw is None else [raw])
    for t in types:
        if t not in _TYPES:
            raise Unreadable(f"{at}: the type {t!r}")
    out = {}
    if types and "any" not in types:
        out["type"] = types[0] if len(types) == 1 else list(types)
    main = [t for t in types if t not in ("null", "any")]
    if "object" in main or (not types and "properties" in omv):
        props = omv.get("properties") or {}
        if not isinstance(props, dict):
            raise Unreadable(f"{at}: properties")
        out["properties"] = {}
        required = []
        for name, prop in props.items():
            if isinstance(prop, dict) and prop.get("required") is True:
                required.append(name)
            rest = {k: v for k, v in prop.items() if k != "required"} if isinstance(prop, dict) else prop
            out["properties"][name] = translate(rest, f"{at}.{name}")
        if required:
            out["required"] = required
    if "array" in main and "items" in omv:
        items = omv["items"]
        if isinstance(items, list):
            raise Unreadable(f"{at}: a tuple of items")
        out["items"] = translate(items, f"{at}[]")
    for key in _KEEP:
        if key in omv:
            out[key] = omv[key]
    fmt = omv.get("format")
    if isinstance(fmt, str):
        out["x-omv-format"] = fmt
        if fmt in FORMAT_PATTERNS and "pattern" not in out:
            out["pattern"] = FORMAT_PATTERNS[fmt]
    if "not" in omv:
        out["not"] = translate(omv["not"], f"{at}!")
    return out


def request_schema(datamodels, ids):
    """The request schema for a method whose PHP checks its parameters against `ids`.

    No id: the method checks nothing, so the schema names nothing either and the caller narrows
    it to what the pages send. Two or more ids (the method picks one at run time): refused, as the
    tool cannot tell which holds.
    """
    if not ids:
        return None
    if len(set(i.lower() for i in ids)) > 1:
        raise Unreadable("its PHP checks its parameters against more than one datamodel")
    key = ids[0].lower()
    if key not in datamodels:
        raise Unreadable(f"its parameters are checked against {ids[0]}, which the tool cannot read")
    schema = translate(datamodels[key])
    schema["x-omv-datamodel"] = ids[0]
    return schema


def from_pages(names):
    """A request schema for a method whose PHP checks no parameters: exactly the parameters the
    plugin's pages send, of any value, and nothing else."""
    return {
        "type": "object",
        "properties": {n: {} for n in sorted(names)},
        "additionalProperties": False,
        "x-omv-datamodel": None,
    }
