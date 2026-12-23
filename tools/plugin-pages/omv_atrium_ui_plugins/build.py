# SPDX-License-Identifier: GPL-3.0-or-later
"""One plugin from its files to its index entry, with the checks of plugin contracts, section 7.2.

The checks, in the words `status` uses:

1. Its own files: every file read belongs to the plugin's package, unchanged since install.
2. Page setup format: a packaged page setup parses, matches the format, names its own package
   and holds for this openmediavault.
3. Own calls only: a page calls only the plugin's own services, or the core list calls behind the
   renderer's pickers. A page that calls anything else stays in the classic interface.
4. Every page can be drawn: only known parts. A page with an unknown part stays classic. Every
   page, call and field that a packaged page setup names exists.
5. Every destructive call has its kind.
"""

from . import classify, datamodel, derive, fragment, php, widgets, workbench
from .packages import FRAGMENT_DIR, SHARE

CHECKS = (
    "Its own files",
    "Page setup format",
    "Own calls only",
    "Every page can be drawn",
    "Every destructive call has its kind",
)


class Context:
    """What all plugins share: the core package's datamodels and services, the OMV version and
    the administrator's state."""

    def __init__(self, source, state=None):
        self.source = source
        self.state = state
        self.core = source.core()
        self.core_problems = []
        self.core_datamodels = {}
        self.core_services = {}
        self.omv_version = None
        # The ids of openmediavault's own dashboard widgets: no plugin's item may take one.
        self.core_widget_ids = frozenset()
        # package -> raw page setup to check in place of the packaged one (the `check` command).
        self.override = {}
        # package -> raw corrections to check in place of the stored ones (`set-corrections`).
        self.correction_override = {}
        if self.core is not None:
            self.omv_version = self.core.version
            changed = sorted(f for f in self.core.changed if _relevant(f, None))
            if changed:
                self.core_problems = [f"openmediavault's file /{f} was changed after it was installed" for f in changed]
            else:
                errs = []
                datamodel.load(self.core, self.core_datamodels, errs)
                self.core_services = php.load(self.core, errs)
                self.core_widget_ids = widgets.core_ids(self.core)


def _relevant(rel, fragment_rel):
    return (
        rel.startswith(f"{SHARE}/workbench/")
        or rel.startswith(f"{SHARE}/datamodels/rpc.")
        or rel.startswith(f"{SHARE}/engined/rpc/")
        or rel == fragment_rel
    )


class Result:
    def __init__(self, package, version):
        self.package = package
        self.version = version
        self.id = derive.short_id(package)
        self.checks = [[name, None, []] for name in CHECKS]  # name, passed, words
        self.source = "generated"
        self.corrected = False
        self.correction_refused = []
        self.set_aside = []
        self.disabled = False
        self.pages = []
        self.calls = {}
        self.menu = []
        self.service_status = None
        self.items = []  # the dashboard items that open here (widgets.py)
        self.classic_items = []  # the plugin's dashboard items that stay classic, with the reasons
        self.entry = None

    def fail(self, n, reason):
        self.checks[n - 1][1] = False
        self.checks[n - 1][2].append(reason)

    def note(self, n, words):
        self.checks[n - 1][2].append(words)

    @property
    def published(self):
        return self.entry is not None


def build(ctx, package, version, use_corrections=True):
    res = Result(package, version)
    src = ctx.source
    if ctx.state is not None and package in ctx.state.disabled():
        res.disabled = True
    try:
        pkg = src.package(package)
    except LookupError as e:
        res.fail(1, str(e))
        return res
    if res.version is None:
        res.version = pkg.version
    frag_rel = f"{FRAGMENT_DIR}/{package}.json"

    # 1. Its own files.
    for f in sorted(f for f in pkg.changed if _relevant(f, frag_rel)):
        res.fail(1, f"/{f} was changed after the package installed it")
    res.checks[0][2].extend(ctx.core_problems)
    if ctx.core_problems:
        res.checks[0][1] = False
    override = ctx.override.get(package)
    if override is None and not pkg.has(frag_rel):
        owner = src.owner(frag_rel)
        if owner and owner != package:
            res.fail(1, f"its page setup /{frag_rel} belongs to the package {owner}")
    if ctx.core is None:
        res.fail(1, "openmediavault's own datamodels cannot be read")
    if res.checks[0][1] is False:
        return res
    res.checks[0][1] = True

    # 2. Page setup format.
    packaged = None
    if override is not None or pkg.has(frag_rel):
        try:
            raw = override if override is not None else pkg.read(frag_rel, fragment.SIZE_LIMIT)
            packaged = fragment.parse(raw, "its packaged page setup")
            for p in fragment.header_problems(packaged, package, res.version, ctx.omv_version):
                res.fail(2, f"its packaged page setup: {p}")
        except fragment.Refused as e:
            for r in e.reasons:
                res.fail(2, r)
        except Exception as e:  # noqa: BLE001
            res.fail(2, f"its packaged page setup cannot be read: {e}")
        if res.checks[1][1] is False:
            return res
        res.source = "packaged"
        res.note(2, "it packages its own page setup")
    else:
        res.note(2, "no packaged page setup: built from the plugin's own settings pages")
    res.checks[1][1] = True

    correction, strict = None, True
    if use_corrections and (ctx.state is not None or package in ctx.correction_override):
        try:
            raw = ctx.correction_override.get(package)
            if raw is None:
                raw = ctx.state.correction(package, fragment.SIZE_LIMIT)
            if raw is not None:
                correction = fragment.parse(raw, "the correction")
                hp = fragment.header_problems(correction, package, res.version, ctx.omv_version)
                if hp:
                    raise fragment.Refused(hp)
                made_for = correction.get("pluginVersion")
                strict = made_for is None or made_for == res.version
        except fragment.Refused as e:
            res.correction_refused = e.reasons
            correction = None
        except OSError as e:
            res.correction_refused = [f"the correction cannot be read: {e}"]
            correction = None

    errors = []
    wb = workbench.load(pkg)
    services = php.load(pkg, errors)
    dms = dict(ctx.core_datamodels)
    datamodel.load(pkg, dms, errors)
    d = derive.Deriver(package, wb, services, ctx.core_services).run()
    by_component = {}
    for p in d.pages:
        by_component.setdefault(p.component, []).append(p)
    registered = {f"{k}.{m}" for k, svc in services.items() for m in svc.methods}
    view = {"pages": by_component, "calls": {}, "registered": registered}

    if packaged is not None:
        problems, _ = fragment.apply_pages(packaged, "packaged", view, True)
        for p in problems:
            res.fail(4, f"its packaged page setup: {p}")
    if correction is not None:
        problems, aside = fragment.apply_pages(correction, "correction", view, strict)
        if problems:
            return _without_corrections(ctx, package, version, problems)
        res.set_aside.extend(aside)
    d.close_links()

    calls = _calls(d, services, ctx, dms)
    view["calls"] = calls
    if packaged is not None:
        problems, _ = fragment.apply(packaged, "packaged", view, True)
        for p in problems:
            res.fail(4, f"its packaged page setup: {p}")
    if res.checks[3][1] is False:
        res.pages = d.pages
        return res
    if correction is not None:
        problems, aside = fragment.apply(correction, "correction", view, strict)
        if problems:
            return _without_corrections(ctx, package, version, problems)
        res.set_aside.extend(aside)
        res.corrected = True
    res.service_status = view.get("serviceStatus")

    # 3 and 4, per page.
    foreign = [p for p in d.pages if any("a service of another package" in x for x in p.problems)]
    for p in foreign:
        res.note(3, f"the page {p.slug} stays in the classic interface: {p.problems[0]}")
    res.checks[2][1] = True
    for e in wb.problems + errors:
        res.note(4, e)
    for p in d.pages:
        if not p.opens and p not in foreign:
            res.note(4, f"the page {p.slug} stays in the classic interface: {p.problems[0]}")
        elif p.opens:
            for words in p.left_out:
                res.note(4, f"the page {p.slug} opens here, but {words}")
    res.checks[3][1] = True

    # 5.
    for key, c in calls.items():
        dz = c.get("destructive")
        if dz is not None and dz.get("kind") not in ("data", "access", "service"):
            res.fail(5, f"the call {key} has no destructive kind")
    if res.checks[4][1] is None:
        res.checks[4][1] = True

    # The plugin's dashboard items (section 3.7): the calls that only they make join the calls.
    res.items, res.classic_items, found = widgets.build(d, wb, services, ctx, dms, calls, ctx.core_widget_ids)
    for w in found:
        if not w.opens:
            res.note(4, f"the dashboard item {w.title or w.id} stays in the classic interface: {(w.problems + w.page.problems)[0]}")
        for words in w.page.left_out if w.opens else []:
            res.note(4, f"the dashboard item {w.title} opens here, but {words}")
    res.pages = d.pages
    res.calls = calls
    res.menu = d.menu_entries()
    opening = [p for p in d.pages if p.opens and p.kind != "navigation"]
    if not opening:
        res.note(4, "no page of this plugin opens here")
    if all(c[1] for c in res.checks) and opening and not res.disabled:
        res.entry = entry(res)
    return res


def _without_corrections(ctx, package, version, problems):
    res = build(ctx, package, version, use_corrections=False)
    res.correction_refused = problems
    return res


def _calls(d, services, ctx, dms):
    """The calls of the pages that open, each with its role, request schema and destructive
    reading. A call whose request cannot be read closes the pages that make it."""
    while True:
        groups = {}
        for p in d.pages:
            if p.opens:
                for u in p.usages:
                    groups.setdefault(u.key, []).append(u)
        calls, closing = {}, {}
        for key, us in sorted(groups.items()):
            u0 = us[0]
            if u0.picker:
                core = ctx.core_services.get(u0.service.lower())
                m = core.methods.get(u0.method) if core else None
                if m is None:
                    closing[key] = f"the core list call {key} is not in openmediavault"
                    continue
                try:
                    schema = datamodel.request_schema(dms, m.params) or datamodel.from_pages(set().union(*(u.params for u in us)))
                except datamodel.Unreadable as e:
                    closing[key] = f"the core list call {key}: {e}"
                    continue
                calls[key] = {
                    "service": u0.service,
                    "method": u0.method,
                    "role": m.role,
                    "readonly": True,
                    "task": False,
                    "destructive": None,
                    "request": schema,
                    "picker": u0.picker,
                    "usedBy": sorted({u.page for u in us}),
                    "from": {},
                }
                continue
            m = services[u0.service.lower()].methods[u0.method]
            if m.params_unreadable:
                closing[key] = f"its call {key} checks its parameters in a way the tool cannot read"
                continue
            try:
                schema = datamodel.request_schema(dms, m.params)
            except datamodel.Unreadable as e:
                closing[key] = f"its call {key}: {e}"
                continue
            if schema is None:
                schema = datamodel.from_pages(set().union(*(u.params for u in us)))
            destructive, task = classify.classify(key, us, m)
            calls[key] = {
                "service": u0.service,
                "method": u0.method,
                "role": m.role,
                "readonly": derive.is_read_name(u0.method) and destructive is None,
                "task": task,
                "destructive": destructive,
                "request": schema,
                "picker": None,
                "usedBy": sorted({u.page for u in us}),
                "from": {"destructive": "reading", "readonly": "reading"},
            }
        if not closing:
            return calls
        for p in d.pages:
            if p.opens:
                for u in p.usages:
                    if u.key in closing:
                        p.problems.append(closing[u.key])
                        break
        d.close_links()


def entry(res):
    """The plugin's entry in the index."""
    pages = []
    for p in res.pages:
        e = {
            "slug": p.slug,
            "component": p.component,
            "classicUrl": p.route["url"] if derive._classic(p.route["url"]) else None,
            "title": p.title or "",
            "kind": p.kind or "unknown",
            "param": p.param,
            "opensHere": p.opens,
            "roles": p.roles or ["admin"],
            "from": dict(p.from_),
        }
        if p.opens:
            if p.query:
                e["query"] = list(p.query)
            if p.fixed:
                e["fixed"] = dict(p.fixed)
            e["config"] = classify.with_effects(p.config, res.calls)
        else:
            e["why"] = list(p.problems)
        pages.append(e)
    return {
        "id": res.id,
        "package": res.package,
        "version": res.version,
        "source": res.source,
        "corrected": res.corrected,
        "menu": res.menu,
        "pages": pages,
        "calls": res.calls,
        "serviceStatus": res.service_status,
        **({"dashboard": {"items": res.items, "classic": res.classic_items}} if res.items or res.classic_items else {}),
    }
