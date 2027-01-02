# SPDX-License-Identifier: GPL-3.0-or-later
"""A plugin's dashboard items: openmediavault's dashboard widgets (`workbench/dashboard.d`), read
from the plugin's own files and rebuilt from an allow-list, as its pages are (plugin contracts,
section 3.7).

Each widget becomes one dashboard item of a fixed kind, or stays in the classic interface with the
reason in words:

- `chart` of type `gauge` or `advanced-gauge`: a gauge, its range fixed in the plugin;
- `datatable`: a table, its columns as on a plugin's table page;
- `grid`: tiles, each tile's words and its state from a fixed table of openmediavault's colours;
- `value`: one figure with its name;
- `rrd`: one of openmediavault's own graph pictures, its name fixed in the plugin and checked as a
  graph page's is (UI-10, owner 2026-12-23).

An item reads only a call of the plugin's own services, a read that is not destructive and runs no
background task, with fixed values that match the call's datamodel. Its words are plain text, its
templates data trees (UI-2). A link of an item is dropped (UI-3).
"""

import re

import yaml

from . import classify, datamodel, derive, jsonschema, text
from .packages import SHARE
from .template import Unsupported

# An item's id: openmediavault's widget id, a UUID in lower case.
_ID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")
# The most items of one plugin.
ITEMS_MAX = 64
# How often an item reads again, in seconds: openmediavault's default per type, and the bounds.
DEFAULT_RELOAD = {"chart": 10, "datatable": 10, "grid": 10, "value": 10, "rrd": 60, "livechart": 5}
RELOAD_MIN, RELOAD_MAX = 5, 3600
PERIODS = ("hour", "day", "week", "month", "year")
GAUGES = {"gauge", "advanced-gauge"}
DOUGHNUTS = {"doughnut", "advanced-doughnut"}
PARTS_MAX = 4
LINES_MAX = 6

# Settings that only change how openmediavault draws a widget: dropped.
LOOKS = {
    "maxHeight", "maxWidth", "minWidth", "hideTitle", "circumference", "rotation", "legend",
    "tooltips", "displayValue", "columnMode", "hasHeader", "hasFooter", "sortType", "class",
    "titleClass", "contentClass", "icon", "flexGrow", "i18n", "hasEmptyMessage",
    # openmediavault 8.11: how many columns a widget spans on its grid.
    "cols",
}
COMMON = {"id", "type", "title", "description", "permissions", "reloadPeriod"}


class Widget:
    """One widget as the tool read it: an item of the index, or its reasons for staying classic."""

    def __init__(self, raw, file):
        self.raw = raw
        self.file = file
        self.id = str(raw.get("id", "")).strip().lower()
        self.title = ""
        self.description = None
        self.kind = None
        self.config = None
        self.roles = ["admin", "user"]
        self.reload = 0
        self.problems = []
        # A page-like record for the Deriver's helpers: the calls it makes, and what it leaves out.
        self.page = derive.Page(f"dashboard-item-{self.id}"[:64], {"url": ""}, None, None, None)

    @property
    def opens(self):
        return not self.problems and not self.page.problems


def _only(obj, known, what):
    if not isinstance(obj, dict):
        raise Unsupported(f"a {what} that is not a map")
    for k in obj:
        if k not in known and k not in LOOKS:
            raise Unsupported(f"it uses the setting {k} in a {what}, which Atrium UI does not know")


def _roles(raw):
    perms = raw.get("permissions")
    if perms is None:
        return ["admin", "user"]
    roles = perms.get("role") if isinstance(perms, dict) else None
    if not isinstance(roles, list):
        raise Unsupported("permissions that cannot be read")
    out = sorted({r for r in roles if r in ("admin", "user")})
    if not out:
        raise Unsupported("permissions for no role Atrium UI knows")
    return out


def _reload(raw, wtype):
    v = raw.get("reloadPeriod")
    if v is None:
        return DEFAULT_RELOAD[wtype]
    if isinstance(v, bool) or not isinstance(v, (int, float)) or v < 0:
        raise Unsupported("a reload period that is not a number of milliseconds")
    if v == 0:
        return 0
    return int(max(RELOAD_MIN, min(RELOAD_MAX, round(v / 1000))))


def _literal_params(params):
    """The call's values as they are sent: only fixed values, never a template."""

    def fixed(v):
        if isinstance(v, dict):
            return "data" in v and all(fixed(x) for x in v["data"].values())
        if isinstance(v, list):
            return all(fixed(x) for x in v)
        return True

    if not all(fixed(v) for v in params.values()):
        raise Unsupported("its call's values are not fixed in the plugin")


def _number(v, what):
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        raise Unsupported(f"{what} that is not a fixed number")
    return v


def _lines(d, s):
    """The lines of a tile's content: a line for each `<br>` or `&#10;`, each a text of the index."""
    if s is None:
        return []
    if not isinstance(s, str):
        s = str(s)
    parts = []
    for chunk in derive._split_outside_templates(s, "\n"):
        for piece in re.split(r"<br\s*/?>|&#10;|&#x0?[aA];", chunk, flags=re.I):
            parts.append(piece)
    lines = [d._tpl(p, "label") for p in parts]
    lines = [x for x in lines if x not in (None, "")]
    if len(lines) > LINES_MAX:
        raise Unsupported(f"a tile of more than {LINES_MAX} lines")
    return lines


def _tone(d, s):
    """A tile's state, from the classes openmediavault gives it: the template's text, which the
    renderer reads only against its fixed table of openmediavault's colour classes."""
    if s is None:
        return None
    if not isinstance(s, str):
        raise Unsupported("a tile class that is not text")
    v = d._value(s)
    if isinstance(v, str):
        # A fixed class: kept only when it names a state; the rest is looks.
        return v if re.search(r"omv-(?:background-)?(?:color|text)-", v) else None
    return v


def _filters(d, filters):
    if filters is None:
        return None
    items = filters if isinstance(filters, list) else [filters]
    return [d._constraint(c) for c in items]


def _request(d, req, where):
    _only(req, {"service", "method", "params", "task", "transform"}, "request")
    if req.get("task") is True:
        raise Unsupported("its call runs as a background task")
    u = d._call(req.get("service"), req.get("method"), "read", where)
    out = {"call": u.key, "params": d._params(req.get("params"), u)}
    if "transform" in req:
        out["transform"] = d._transform(req["transform"])
    return out


def _gauge(d, cfg):
    _only(cfg, {"type", "request", "label", "dataConfig", "min", "max"}, "chart")
    ctype = cfg.get("type")
    if ctype in DOUGHNUTS:
        raise Unsupported("a doughnut chart, which Atrium UI does not draw on the dashboard")
    if ctype not in GAUGES:
        raise Unsupported(f"a chart of the type {ctype}, which Atrium UI does not draw")
    out = _request(d, cfg.get("request") or {}, "the gauge's reading")
    out["min"] = _number(cfg.get("min", 0), "a gauge's lowest value")
    out["max"] = _number(cfg.get("max", 100), "a gauge's highest value")
    if out["max"] <= out["min"]:
        raise Unsupported("a gauge whose range is empty")
    parts = cfg.get("dataConfig")
    if not isinstance(parts, list) or not parts:
        raise Unsupported("a gauge without values")
    if len(parts) > PARTS_MAX:
        raise Unsupported(f"a gauge with more than {PARTS_MAX} values")
    out["parts"] = []
    for p in parts:
        _only(p, {"label", "prop", "backgroundColor", "labelColor"}, "gauge value")
        if not isinstance(p.get("prop"), str) or not p["prop"]:
            raise Unsupported("a gauge value without a field")
        out["parts"].append({"label": d._tpl(p.get("label", ""), "label"), "prop": p["prop"][:128]})
    label = cfg.get("label")
    out["figure"] = None
    if label is not None:
        _only(label, {"display", "formatter", "formatterConfig", "color", "align", "anchor"}, "gauge label")
        if label.get("formatter") == "template":
            out["figure"] = d._tpl(label.get("formatterConfig", ""), "label")
        elif label.get("formatter") not in (None, "none", "label"):
            raise Unsupported(f"the gauge label {label.get('formatter')}")
    return out


def _called(store):
    """A dashboard item's list is read from the plugin: a list fixed in its files is left out."""
    if not isinstance(store, dict) or "call" not in store:
        raise Unsupported("its list is not read from the plugin")
    return store


def _table(d, cfg):
    _only(cfg, {"columns", "store", "sorters"}, "table")
    if "store" not in cfg:
        raise Unsupported("a table without a data source")
    store = dict(cfg["store"]) if isinstance(cfg["store"], dict) else cfg["store"]
    filters = store.pop("filters", None) if isinstance(store, dict) else None
    out = {"store": _called(d._store(store, "the table's rows"))}
    if out["store"].get("task"):
        raise Unsupported("its call runs as a background task")
    if "call" not in out["store"]:
        raise Unsupported("a table that reads no call")
    columns = d._columns(cfg.get("columns") or [])
    if not columns:
        raise Unsupported("a table without columns")
    out["columns"] = columns
    if cfg.get("sorters"):
        out["sorters"] = d._sorters(cfg["sorters"])
    f = _filters(d, filters)
    if f:
        out["filter"] = f
    return out


def _tiles(d, cfg, widget):
    _only(cfg, {"item", "store", "emptyMessage"}, "grid")
    item = cfg.get("item") or {}
    _only(item, {"title", "content", "tooltip", "url", "class"}, "grid tile")
    store = cfg.get("store")
    if not isinstance(store, dict):
        raise Unsupported("a grid without a data source")
    if "url" in store:
        raise Unsupported("its tiles are read from a file, not a call (UI-10)")
    store = dict(store)
    rows = store.pop("itemTemplates", None)
    filters = store.pop("filters", None)
    out = {"store": _called(d._store(store, "the grid's tiles"))}
    if out["store"].get("task"):
        raise Unsupported("its call runs as a background task")
    if rows is not None:
        if not isinstance(rows, list) or not rows or len(rows) > ITEMS_MAX:
            raise Unsupported("tile templates that cannot be read")
        out["rows"] = []
        for r in rows:
            if not isinstance(r, dict):
                raise Unsupported("a tile template that is not a map")
            out["rows"].append({"data": {str(k): d._value(v) for k, v in r.items()}})
    f = _filters(d, filters)
    if f:
        out["filter"] = f
    out["title"] = d._tpl(item["title"], "label") if item.get("title") else None
    out["lines"] = _lines(d, item.get("content"))
    out["tooltip"] = d._tpl(item["tooltip"], "tooltip") if item.get("tooltip") else None
    out["tone"] = _tone(d, item.get("class"))
    out["emptyText"] = d._tpl(cfg["emptyMessage"], "empty") if cfg.get("emptyMessage") else None
    if out["title"] is None and not out["lines"]:
        raise Unsupported("tiles without words")
    if "url" in item:
        widget.page.left_out.append("its tiles' links are left out (UI-3)")
    return out


def _value(d, cfg, widget):
    _only(cfg, {"request", "title", "value", "url"}, "value")
    out = _request(d, cfg.get("request") or {}, "the value's reading")
    out["title"] = d._tpl(cfg["title"], "label") if cfg.get("title") else None
    if cfg.get("value") is None:
        raise Unsupported("a value without words")
    out["value"] = d._tpl(cfg["value"], "label")
    if "url" in cfg:
        widget.page.left_out.append("its link is left out (UI-3)")
    return out


# A live chart (openmediavault 8.10): the most series, and the time it shows or rates, in seconds.
LIVE_SERIES_MAX = 4
LIVE_WINDOW_MIN, LIVE_WINDOW_MAX = 30, 3600
LIVE_KINDS = ("value", "counter", "ratio")


def _plain_tpl(d, s, kind):
    """A template that may hold openmediavault's bold and line breaks: those go, the words stay."""
    if s is None:
        return None
    if not isinstance(s, str):
        raise Unsupported(f"a {kind} that is not text")
    s = re.sub(r"</?(?:strong|b|em|i)>", "", s, flags=re.I)
    s = re.sub(r"<br\s*/?>|\n", " · ", s, flags=re.I)
    return d._tpl(s, "label")


def _window(v, what):
    if v is None:
        return 300
    v = _number(v, what)
    if not LIVE_WINDOW_MIN <= v <= LIVE_WINDOW_MAX:
        raise Unsupported(f"{what} outside {LIVE_WINDOW_MIN} to {LIVE_WINDOW_MAX} seconds")
    return int(v)


def _live(d, cfg, widget):
    """A live line chart: each reading is one sample per series, drawn over the last minutes. A
    counter is drawn as its rate per second, a ratio as the change of one counter over another's.
    The series' colours go: Atrium UI's chart series take their places in order."""
    _only(cfg, {"request", "store", "keyProp", "subTitle", "series", "chart", "selection", "selectable"}, "live chart")
    if "store" in cfg:
        store = dict(cfg["store"]) if isinstance(cfg["store"], dict) else cfg["store"]
        out = {"source": "rows", "store": _called(d._store(store, "the chart's readings"))}
        if out["store"].get("task"):
            raise Unsupported("its call runs as a background task")
        key = cfg.get("keyProp")
        if not isinstance(key, str) or not key:
            raise Unsupported("a chart of a list that names no field to tell its entries apart")
        out["key"] = key[:128]
    elif "request" in cfg:
        out = {"source": "reply", **_request(d, cfg["request"] or {}, "the chart's readings")}
    else:
        raise Unsupported("a live chart without a data source")
    series = cfg.get("series")
    if not isinstance(series, list) or not series:
        raise Unsupported("a live chart without series")
    if len(series) > LIVE_SERIES_MAX:
        raise Unsupported(f"a live chart with more than {LIVE_SERIES_MAX} series")
    out["series"] = []
    for one in series:
        _only(one, {"prop", "label", "kind", "per", "scale", "plot", "color", "text"}, "live chart series")
        prop = one.get("prop")
        if not isinstance(prop, str) or not prop:
            raise Unsupported("a live chart series without a field")
        kind = one.get("kind", "value")
        if kind not in LIVE_KINDS:
            raise Unsupported(f"a live chart series of the kind {kind}")
        entry = {
            "prop": prop[:128],
            "label": d._tpl(one.get("label", ""), "label"),
            "kind": kind,
            "scale": _number(one.get("scale", 1), "a series scale"),
            "below": one.get("plot", "above") == "below",
            "text": _plain_tpl(d, one.get("text"), "series text"),
        }
        if one.get("plot", "above") not in ("above", "below"):
            raise Unsupported(f"a series drawn {one.get('plot')}")
        if kind == "ratio":
            per = one.get("per")
            if not isinstance(per, str) or not per:
                raise Unsupported("a ratio series without the counter it is divided by")
            entry["per"] = per[:128]
        out["series"].append(entry)
    chart = cfg.get("chart") or {}
    _only(chart, {"window", "min", "max", "height", "ticks"}, "live chart settings")
    out["window"] = _window(chart.get("window"), "a chart window")
    out["min"] = None if chart.get("min") is None else _number(chart["min"], "a chart's lowest value")
    out["max"] = None if chart.get("max") is None else _number(chart["max"], "a chart's highest value")
    if out["min"] is not None and out["max"] is not None and out["max"] <= out["min"]:
        raise Unsupported("a chart whose range is empty")
    ticks = chart.get("ticks") or {}
    _only(ticks, {"value"}, "live chart ticks")
    out["figure"] = _plain_tpl(d, ticks.get("value"), "value format")
    out["subtitle"] = _plain_tpl(d, cfg.get("subTitle"), "subtitle")
    selection = cfg.get("selection") or {}
    _only(selection, {"mode", "key", "window", "hysteresis"}, "live chart selection")
    mode = selection.get("mode", "auto")
    if mode not in ("auto", "fixed"):
        raise Unsupported(f"a selection of the kind {mode}")
    hysteresis = _number(selection.get("hysteresis", 1.5), "a selection hysteresis")
    if hysteresis < 1:
        raise Unsupported("a selection hysteresis under 1")
    out["selection"] = {
        "fixed": None if mode == "auto" else str(selection.get("key", ""))[:128],
        "window": _window(selection.get("window"), "a selection window"),
        "hysteresis": hysteresis,
    }
    out["selectable"] = bool(cfg.get("selectable", False)) and mode == "auto" and out["source"] == "rows"
    return out


def _graph(cfg):
    _only(cfg, {"kind", "period"}, "graph")
    name = cfg.get("kind")
    if not isinstance(name, str) or not derive._GRAPH.match(name):
        raise Unsupported("a graph whose name is not only letters, digits, - and _ (UI-10)")
    period = cfg.get("period", "day")
    if period not in PERIODS:
        raise Unsupported(f"a graph period {period}, which Atrium UI does not show")
    return {"graph": name, "period": period}


KINDS = {
    "chart": "gauge",
    "datatable": "table",
    "grid": "tiles",
    "value": "value",
    "rrd": "graph",
    "livechart": "live",
}


def read(d, entry):
    """One widget file's data, as a Widget."""
    raw = entry["data"]
    w = Widget(raw, entry["file"])
    if not _ID.match(w.id):
        w.problems.append("its id is not a UUID")
        return w
    try:
        w.title = text.words(raw.get("title"), "title")
        if not isinstance(w.title, str) or not w.title:
            raise Unsupported("a title that is not plain text")
    except Unsupported as e:
        w.problems.append(f"its title cannot be read ({e})")
        return w
    try:
        desc = raw.get("description")
        w.description = text.plain(desc, text.LIMITS["message"]) if isinstance(desc, str) else None
    except Exception:  # noqa: BLE001
        w.description = None
    wtype = raw.get("type")
    if wtype == "text":
        w.problems.append("openmediavault draws its text as markup, and Atrium UI draws no markup (UI-2)")
        return w
    if wtype not in KINDS:
        w.problems.append(f"its kind {wtype} is not drawn in Atrium UI")
        return w
    cfg = raw.get(wtype)
    d.cur = w.page
    try:
        for k in raw:
            if k not in COMMON and k != wtype and k not in LOOKS and k != "dataSource":
                raise Unsupported(f"it uses the setting {k}, which Atrium UI does not know")
        w.roles = _roles(raw)
        w.reload = _reload(raw, wtype)
        if not isinstance(cfg, dict):
            raise Unsupported(f"its {wtype} settings are not a map")
        cfg = _data_source(raw, wtype, cfg)
        if wtype == "chart":
            w.config = _gauge(d, cfg)
        elif wtype == "datatable":
            w.config = _table(d, cfg)
        elif wtype == "grid":
            w.config = _tiles(d, cfg, w)
        elif wtype == "value":
            w.config = _value(d, cfg, w)
        elif wtype == "livechart":
            w.config = _live(d, cfg, w)
        else:
            w.config = _graph(cfg)
            w.roles = ["admin"]  # Rrd.getGraph is for administrators only
        w.kind = KINDS[wtype]
    except Unsupported as e:
        w.problems.append(str(e))
        w.config = None
    return w


def _data_source(raw, wtype, cfg):
    """openmediavault 8.10 moved a widget's data to `dataSource` beside its settings, with a `kind`:
    `request` is the call a gauge or a value read as `request`, `datastore` the list a table or a grid
    read as `store`. The rest of it is the same as before, so it goes back where the settings had it.
    The other kinds (a browser-side service, no data) have no call Atrium UI could read."""
    if "dataSource" not in raw:
        return cfg
    ds = raw["dataSource"]
    if not isinstance(ds, dict):
        raise Unsupported("its data source is not a map")
    ds = dict(ds)
    kind = ds.pop("kind", None)
    into = {
        "request": ("chart", "value", "livechart"),
        "datastore": ("datatable", "grid", "livechart"),
    }.get(kind)
    if into is None:
        raise Unsupported(f"its data comes from {kind}, which is not a call Atrium UI can read")
    if wtype not in into:
        raise Unsupported(f"a {wtype} whose data source is of the kind {kind}")
    key = "request" if kind == "request" else "store"
    cfg = dict(cfg)
    if key in cfg:
        raise Unsupported(f"it names its data twice, in dataSource and in {key}")
    cfg[key] = ds
    return cfg


def build(d, wb, services, ctx, dms, calls, core_ids=frozenset()):
    """The plugin's dashboard items and the ones that stay classic. Adds the calls that only the
    items make to `calls`, with `dashboardItems`; a call that the pages make too gets the items'
    ids. Returns (items, classic) for the index entry."""
    seen = set(core_ids)
    widgets = []
    for entry in wb.widgets:
        w = read(d, entry)
        if w.id in seen and _ID.match(w.id):
            w.problems.append("its id is taken by another dashboard item")
        seen.add(w.id)
        widgets.append(w)
    for w in widgets:
        if not w.opens:
            continue
        for u in w.page.usages:
            if u.picker:
                w.problems.append(f"it calls {u.key}, a service of another package")
                break
            m = services[u.service.lower()].methods[u.method]
            if not derive.is_read_name(u.method):
                w.problems.append(f"its call {u.key} is not a read")
                break
            if m.task:
                w.problems.append(f"its call {u.key} starts a background task")
                break
            if m.links:
                w.problems.append(f"its call {u.key} answers with links, which a dashboard item never shows (UI-3, UI-5)")
                break
            known = calls.get(u.key)
            if known is not None:
                if known["destructive"] is not None or not known["readonly"] or known["task"]:
                    w.problems.append(f"its call {u.key} is not a read")
                    break
                schema = known["request"]
            else:
                if m.params_unreadable:
                    w.problems.append(f"its call {u.key} checks its values in a way the tool cannot read")
                    break
                try:
                    schema = datamodel.request_schema(dms, m.params)
                except datamodel.Unreadable as e:
                    w.problems.append(f"its call {u.key}: {e}")
                    break
                if schema is None:
                    schema = datamodel.from_pages(set(u.params))
                destructive, _task = classify.classify(u.key, [u], m)
                if destructive is not None:
                    w.problems.append(f"its call {u.key} is destructive")
                    break
            given = _params_of(w.config)
            try:
                _literal_params(given)
            except Unsupported as e:
                w.problems.append(str(e))
                break
            errs = jsonschema.errors(_loose(schema), _plain(given))
            if errs:
                w.problems.append(f"its call's values do not match what {u.key} accepts: {errs[0]}")
                break
            if m.role == "admin":
                w.roles = [r for r in w.roles if r == "admin"]
                if not w.roles:
                    w.problems.append("it is for normal users, and its call is for administrators only")
                    break
            if known is None:
                calls[u.key] = {
                    "service": u.service,
                    "method": u.method,
                    "role": m.role,
                    "readonly": True,
                    "task": False,
                    "destructive": None,
                    "request": schema,
                    "picker": None,
                    "usedBy": [],
                    "from": {"destructive": "reading", "readonly": "reading"},
                }
    items, classic = [], []
    for w in widgets:
        if w.opens and len(items) < ITEMS_MAX:
            for u in w.page.usages:
                c = calls[u.key]
                c["dashboardItems"] = sorted(set(c.get("dashboardItems", [])) | {w.id})
            items.append(entry_of(w))
        elif len(classic) < ITEMS_MAX:
            why = (w.problems + w.page.problems)[:8] or ["the plugin offers more dashboard items than Atrium UI shows"]
            classic.append({"id": w.id if _ID.match(w.id) else None, "title": w.title or "", "why": [x[:300] for x in why]})
    classic = [c for c in classic if c["id"] is not None]
    return items, classic, widgets


def _loose(schema):
    """The request schema for the values an item fixes: without its notes for the transport
    (`x-omv-*`), and without `required` at the top, since the renderer adds a list's paging."""
    if isinstance(schema, list):
        return [_loose(x) for x in schema]
    if not isinstance(schema, dict):
        return schema
    return {k: (_strip(v) if k != "required" else v) for k, v in schema.items() if k != "required" and not k.startswith("x-")}


def _strip(v):
    if isinstance(v, dict):
        return {k: _strip(x) for k, x in v.items() if not k.startswith("x-")}
    if isinstance(v, list):
        return [_strip(x) for x in v]
    return v


def _params_of(config):
    if config is None:
        return {}
    if "store" in config:
        return config["store"].get("params", {})
    return config.get("params", {})


def _plain(v):
    """A fixed value of the index as the value sent: a map unwrapped from {data}."""
    if isinstance(v, dict):
        if "data" in v:
            return {k: _plain(x) for k, x in v["data"].items()}
        return {k: _plain(x) for k, x in v.items()}
    if isinstance(v, list):
        return [_plain(x) for x in v]
    return v


def entry_of(w):
    e = {
        "id": w.id,
        "title": w.title,
        "description": w.description,
        "roles": w.roles,
        "reloadSeconds": w.reload,
        "kind": w.kind,
        "config": w.config,
    }
    if w.page.left_out:
        e["notes"] = [x[:300] for x in w.page.left_out[:8]]
    return e


def core_ids(core):
    """The ids of openmediavault's own dashboard widgets, which no plugin's item may take."""
    if core is None:
        return frozenset()
    out = set()
    for rel in core.list(f"{SHARE}/workbench/dashboard.d", ".yaml"):
        try:
            doc = yaml.safe_load(core.read(rel))
            wid = str(((doc or {}).get("data") or {}).get("id", "")).lower()
        except Exception:  # noqa: BLE001
            continue
        if _ID.match(wid):
            out.add(wid)
    return frozenset(out)
