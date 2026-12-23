# SPDX-License-Identifier: GPL-3.0-or-later
"""A plugin's workbench YAML, read as omv-mkworkbench reads it (`yaml.safe_load`), from the
package's own files only."""

import copy

import yaml

from .packages import SHARE

WORKBENCH = f"{SHARE}/workbench"
PAGE_TYPES = {
    "blankPage", "navigationPage", "formPage", "selectionListPage", "textPage", "tabsPage",
    "datatablePage", "rrdPage", "codeEditorPage",
}


class Workbench:
    def __init__(self):
        self.components = {}  # name -> {"type", "config", "file"}
        self.routes = []  # {"url", "title", "component", "editing", "notificationTitle", "file"}
        self.navigation = []  # {"path", "text", "icon", "url", "position", "roles", "hidden", "file"}
        self.widgets = []  # {"data", "file"}: the plugin's dashboard widgets, read by widgets.py
        self.problems = []  # files that cannot be read, in words


def _load(package, rel, kind, wb):
    try:
        doc = yaml.safe_load(package.read(rel))
    except Exception as e:  # noqa: BLE001
        wb.problems.append(f"/{rel} cannot be read: {e}")
        return None
    if not isinstance(doc, dict) or doc.get("type") != kind or not isinstance(doc.get("data"), dict):
        wb.problems.append(f"/{rel} is not a {kind} file")
        return None
    return doc["data"]


def _merge(obj, src):
    for k, v in src.items():
        if isinstance(v, dict):
            node = obj.get(k)
            if not isinstance(node, dict):
                node = obj[k] = {}
            _merge(node, v)
        else:
            obj[k] = v
    return obj


def load(package):
    wb = Workbench()
    for rel in package.list(f"{WORKBENCH}/component.d", ".yaml"):
        data = _load(package, rel, "component", wb)
        if data is None:
            continue
        name, ptype = data.get("name"), data.get("type")
        if not isinstance(name, str) or ptype not in PAGE_TYPES:
            wb.problems.append(f"/{rel} has no name or an unknown page type")
            continue
        if name in wb.components:
            wb.problems.append(f"the page {name} is declared twice")
            continue
        config = data.get("config") or {}
        if not isinstance(config, dict):
            wb.problems.append(f"/{rel} has a config that is not a map")
            continue
        wb.components[name] = {"type": ptype, "config": config, "extends": data.get("extends"), "file": rel}
    bases = {name: comp.pop("extends", None) for name, comp in wb.components.items()}
    for name, comp in wb.components.items():
        base = bases[name]
        if base is None:
            continue
        if base not in wb.components or bases.get(base):
            comp["unsupported"] = f"it extends the page {base}, which is not one of this plugin's own"
            continue
        comp["config"] = _merge(copy.deepcopy(wb.components[base]["config"]), comp["config"])
    for rel in package.list(f"{WORKBENCH}/route.d", ".yaml"):
        data = _load(package, rel, "route", wb)
        if data is None:
            continue
        if not isinstance(data.get("url"), str) or not isinstance(data.get("component"), str):
            wb.problems.append(f"/{rel} has no url or component")
            continue
        wb.routes.append(
            {
                "url": data["url"],
                "title": data.get("title"),
                "component": data["component"],
                "editing": data.get("editing") is True,
                "notificationTitle": data.get("notificationTitle"),
                "kind": data.get("kind", "workbench"),
                "file": rel,
            }
        )
    for rel in package.list(f"{WORKBENCH}/navigation.d", ".yaml"):
        data = _load(package, rel, "navigation-item", wb)
        if data is None:
            continue
        if not all(isinstance(data.get(k), str) for k in ("path", "text", "url")):
            wb.problems.append(f"/{rel} has no path, text or url")
            continue
        roles = (data.get("permissions") or {}).get("role")
        wb.navigation.append(
            {
                "path": data["path"],
                "text": data["text"],
                "icon": data.get("icon") if isinstance(data.get("icon"), str) else None,
                "url": data["url"],
                "position": data.get("position") if isinstance(data.get("position"), int) else None,
                "roles": roles if isinstance(roles, list) else None,
                "hidden": data.get("hidden") is True,
                "file": rel,
            }
        )
    for rel in package.list(f"{WORKBENCH}/dashboard.d", ".yaml"):
        data = _load(package, rel, "dashboard-widget", wb)
        if data is not None:
            wb.widgets.append({"data": data, "file": rel})
    wb.routes.sort(key=lambda r: r["url"])
    wb.navigation.sort(key=lambda n: n["path"])
    return wb
