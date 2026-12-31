# SPDX-License-Identifier: GPL-3.0-or-later
"""A plugin's pages, menu entries and calls, from its own workbench YAML (plugin contracts,
section 3).

Each page config is rebuilt from an allow-list: every setting is either converted, dropped as
looks only (sizes, colours, state ids), or refuses the page. A refused page keeps its link to the
classic interface. Templates compile to the data tree of template.py; text becomes plain text.
"""

import re

from . import template, text
from .template import Unsupported

# The menu groups of the interface: the first segment of a navigation path.
GROUPS = ("storage", "services", "system", "network", "usermgmt", "diagnostics")

# The core list calls behind the renderer's own pickers. They are the only calls to a service of
# another package that a plugin page may make (plugin contracts, section 7.2, check 3). The key is
# what the renderer shows; each holds the exact core methods.
PICKERS = {
    "sharedFolder": (("ShareMgmt", "enumerateSharedFolders"),),
    "sslCertificate": (("CertificateMgmt", "getList"),),
    "sshCertificate": (("CertificateMgmt", "getSshList"),),
    "user": (("UserMgmt", "enumerateUsers"), ("UserMgmt", "enumerateAllUsers")),
    "networkInterface": (
        ("Network", "enumerateDevices"),
        ("Network", "enumerateConfiguredDevices"),
        ("Network", "enumerateDevicesList"),
    ),
    "group": (("UserMgmt", "enumerateAllGroups"),),
}
PICKER_OF_CALL = {f"{s}.{m}".lower(): (kind, s, m) for kind, calls in PICKERS.items() for s, m in calls}
# The folder chooser of a folderBrowser field: the interface's own control, which lists the folders
# under a mount point or shared folder with this core call (admin only, read-only). A plugin's own
# list never calls it; only the field does.
FOLDER_PICKER = ("folder", "FolderBrowser", "get")
FOLDER_TYPES = ("mntent", "sharedfolder")
PICKER_FIELDS = {"sharedFolderSelect": "sharedFolder", "sslCertSelect": "sslCertificate", "sshCertSelect": "sshCertificate"}

PAGE_KINDS = {
    "formPage": "form",
    "datatablePage": "table",
    "textPage": "text",
    "navigationPage": "navigation",
    "tabsPage": "tabs",
    # OMV's code editor page only shows what a call answers (it has no save): drawn as a text page,
    # in code type, never as markup or code that runs (UI-2).
    "codeEditorPage": "text",
    # OMV's graph page: its graph images, read-only, from Rrd.getGraph (UI-10, owner 2026-12-21).
    "rrdPage": "graph",
}
CODE_LANGUAGES = {"json", "python", "shell", "xml", "yaml", "none"}
TAB_KINDS = {"form": "form", "datatable": "table", "text": "text"}

FIELD_TYPES = {
    "checkbox", "textInput", "numberInput", "select", "passwordInput", "textarea", "tagInput",
    "sharedFolderSelect", "sslCertSelect", "sshCertSelect", "hidden", "confObjUuid", "container",
    "divider", "hint", "binaryUnitInput", "slider", "paragraph",
    # Text in a language, edited as it is in a monospace box: never highlighted, run or rendered (UI-2).
    "codeEditor",
    # A path below a mount point or shared folder: typed, or chosen with the interface's own chooser.
    "folderBrowser",
}
CELLS = {
    "text", "checkIcon", "chip", "binaryUnit", "relativeTime", "localeDateTime", "copyToClipboard",
    "progressBar", "unsortedList", "template",
    # The row's value is HTML: the renderer shows its text only, one line per break, its tags
    # dropped and its links' words kept without their addresses (UI-2, UI-3). Never markup.
    "html",
    # The row's value names its own kind ({type, value, text}); its `html` kind is drawn as the
    # characters it is, never as markup (UI-2).
    "shapeShifter",
}
PATTERN_TYPES = {
    "userName", "groupName", "shareName", "email", "macAddress", "ip", "ipv4", "ipv6", "ipList",
    "ipNetCidr", "hostName", "hostNameIpNetCidr", "hostNameIpNetCidrList", "domainName",
    "domainNameList", "domainNameIp", "domainNameIpList", "netbiosName", "port", "time", "numeric",
    "decimal", "integer", "float", "sshPubKey", "sshPubKeyRfc4716", "sshPubKeyOpenSsh", "pgpPubKey",
    "netmask", "wordChars", "binaryUnit",
}
OPERATORS = {
    "&&": "and", "and": "and", "||": "or", "or": "or", "!": "not", "not": "not", "if": "if",
    "==": "eq", "===": "eq", "eq": "eq", "!=": "ne", "!==": "ne", "ne": "ne", "<>": "ne",
    "<": "lt", "lt": "lt", "<=": "le", "le": "le", ">": "gt", "gt": "gt", ">=": "ge", "ge": "ge",
    "empty": "empty", "z": "empty", "notEmpty": "notEmpty", "n": "notEmpty", "in": "in",
    "startsWith": "startsWith", "endsWith": "endsWith", "regex": "regex", "length": "length",
    "UUID": "uuid", "UUIDv4": "uuid", "truthy": "truthy", "falsy": "falsy",
}
MODIFIERS = {"visible", "hidden", "disabled", "enabled", "checked", "unchecked", "focused", "value"}
HINT_TYPES = {"info", "warning", "tip", "error", "success"}
CONFIRM_TEMPLATES = {"confirmation", "confirmation-danger", "confirmation-critical", "yesNo", "yesNoDanger"}

# The checks that OMV's own form knows. A plugin may write others; OMV ignores them, and so does
# Atrium UI.
OMV_VALIDATORS = {"required", "requiredIf", "min", "max", "minLength", "maxLength", "pattern", "patternType", "custom"}

# The core pages a plugin's links may lead to (UI-3, owner 2026-12-21): each of openmediavault's
# classic core addresses that Atrium UI has a page for, and that page's route. One entry per route
# that exists (tests/test_reading.py checks each against the app's route tree); the interface checks
# the route again before it opens it. A menu group's page and the dashboard open the dashboard: the
# interface has no page for a menu group. An address with a value (`:name`) maps only to a route
# that takes the same value, in the same form. Any other address of openmediavault has no page
# here: a link to it is dropped (a Cancel or Back button) or keeps its page classic.
CORE_LINKS = {
    "/dashboard": "/",
    **{f"/{g}": "/" for g in GROUPS},
    "/account/password": "/account/password",
    "/account/settings": "/account/settings",
    "/diagnostics/performance-statistics": "/diagnostics/performance-statistics",
    "/diagnostics/performance-statistics/cpu": "/diagnostics/performance-statistics/cpu",
    "/diagnostics/performance-statistics/df": "/diagnostics/performance-statistics/df",
    "/diagnostics/performance-statistics/load": "/diagnostics/performance-statistics/load",
    "/diagnostics/performance-statistics/memory": "/diagnostics/performance-statistics/memory",
    "/diagnostics/performance-statistics/network-interfaces": "/diagnostics/performance-statistics/network-interfaces",
    "/diagnostics/performance-statistics/uptime": "/diagnostics/performance-statistics/uptime",
    "/diagnostics/processes": "/diagnostics/processes",
    "/diagnostics/report": "/diagnostics/report",
    "/diagnostics/services": "/diagnostics/services",
    "/diagnostics/services/nfs": "/diagnostics/services/nfs",
    "/diagnostics/services/smb": "/diagnostics/services/smb",
    "/diagnostics/services/ssh": "/diagnostics/services/ssh",
    "/diagnostics/system-information": "/diagnostics/system-information",
    "/diagnostics/system-logs": "/diagnostics/system-logs",
    "/diagnostics/system-logs/logs": "/diagnostics/system-logs",
    "/network/firewall": "/network/firewall",
    "/network/firewall/rules": "/network/firewall",
    "/network/firewall/rules/inet": "/network/firewall",
    "/network/firewall/rules/inet6": "/network/firewall",
    "/network/general": "/network/general",
    "/network/interfaces": "/network/interfaces",
    "/network/interfaces/details/:devicename": "/network/interfaces/$iface",
    "/network/proxy": "/network/proxy",
    "/services/nfs": "/services/nfs",
    "/services/nfs/settings": "/services/nfs",
    "/services/nfs/shares": "/services/nfs",
    "/services/rsync": "/services/rsync",
    "/services/rsync/tasks": "/services/rsync",
    "/services/rsync/tasks/create": "/services/rsync/jobs/add",
    "/services/rsync/tasks/edit/:uuid": "/services/rsync/jobs/$job",
    "/services/rsync/server": "/services/rsync/server",
    "/services/rsync/server/modules": "/services/rsync/server",
    "/services/rsync/server/settings": "/services/rsync/server",
    "/services/smb": "/services/smb",
    "/services/smb/settings": "/services/smb",
    "/services/smb/shares": "/services/smb",
    "/services/ssh": "/services/ssh",
    "/storage/disks": "/storage/disks",
    "/storage/filesystems": "/storage/filesystems",
    "/storage/shared-folders": "/storage/shared-folders",
    "/storage/shared-folders/create": "/storage/shared-folders/add",
    "/storage/shared-folders/edit/:uuid": "/storage/shared-folders/$folder",
    "/storage/smart": "/storage/smart/overview",
    "/storage/smart/devices": "/storage/smart/overview",
    "/storage/smart/settings": "/storage/smart/settings",
    "/storage/smart/tasks": "/storage/smart/self-tests",
    "/system/certificate": "/system/certificate",
    "/system/certificate/ssh": "/system/certificate",
    "/system/certificate/ssl": "/system/certificate",
    "/system/cron": "/system/cron",
    "/system/cron/create": "/system/cron/add",
    "/system/cron/edit/:uuid": "/system/cron/$uuid",
    "/system/date-time": "/system/date-time",
    "/system/monitoring": "/system/monitoring",
    "/system/notification": "/system/notification",
    "/system/notification/events": "/system/notification",
    "/system/notification/settings": "/system/notification",
    "/system/plugins": "/system/plugins",
    "/system/powermgmt": "/system/powermgmt",
    "/system/powermgmt/settings": "/system/powermgmt",
    "/system/powermgmt/tasks": "/system/powermgmt",
    "/system/updatemgmt": "/system/updatemgmt",
    "/system/updatemgmt/settings": "/system/updatemgmt",
    "/system/updatemgmt/updates": "/system/updatemgmt",
    "/system/workbench": "/system/workbench",
    "/system/workbench/settings": "/system/workbench",
    "/usermgmt/groups": "/usermgmt/groups",
    "/usermgmt/groups/create": "/usermgmt/add-group",
    "/usermgmt/groups/edit/:name": "/usermgmt/groups/$group",
    "/usermgmt/settings": "/usermgmt/settings",
    "/usermgmt/users": "/usermgmt/users",
    "/usermgmt/users/create": "/usermgmt/add-person",
    "/usermgmt/users/edit/:name": "/usermgmt/users/$name",
}
# The buttons that only leave the page: one whose link leads to a core page that Atrium UI does
# not have is left out, and the page opens without it.
LEAVE_BUTTONS = ("cancel", "back")
# The page that sends to another site (`/externalRedirect/<address>`): never a core page (UI-7).
EXTERNAL_REDIRECT = "/externalRedirect"
# A form page's button to the service's own web page (UI-3, owner 2026-12-31): the classic page
# builds `<scheme>://<this page's host>:<port>` and sends it through `/externalRedirect`. Only these
# two forms are read: the scheme literal in the list, or `https` when a field holds a value (a
# certificate) and `http` when not. The port is a number field of the same form. The interface
# builds the address itself (plugins/servicePage.ts); nothing of the template reaches it.
_SP_NAME = r"[A-Za-z_][A-Za-z0-9_]{0,63}"
_SERVICE_PAGE = re.compile(
    r"^/externalRedirect/"
    r"(?:\{%\s*if\s+(?P<tls>" + _SP_NAME + r")\s*%\}https\{%\s*else\s*%\}http\{%\s*endif\s*%\})?"
    r"\{\{\s*\[\s*'(?P<scheme>https?)?://'\s*,\s*location\(\)\s*\|\s*get\('hostname'\)\s*,\s*':'\s*,\s*"
    r"(?P<port>" + _SP_NAME + r")\s*\]\s*\|\s*join\s*\|\s*encodeuricomponent\s*\}\}$"
)
# openmediavault's download page (`/download?service=...&method=...`): a plugin page never uses it;
# the download endpoint is only for the built contract's fixed list (UI-4).
DOWNLOAD = "/download"

# A graph name, as the transport checks it again (UI-10): letters, digits, `-` and `_` only.
_GRAPH = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
# The most graphs a graph page shows.
GRAPHS_MAX = 16

# Settings that only change looks or the classic interface's own state: dropped.
LOOKS = {"flexGrow", "flex", "class", "stateId", "autofocus", "autocomplete", "icon", "monospace", "hasClearButton", "width", "minWidth", "maxWidth", "height", "align", "buttonAlign", "id"}

# Page slugs the interface keeps for its own pages of a plugin: /add-ons/<plugin>/page-setup is the
# plugin's Page setup page (plugin contracts, section 8.1). No plugin page takes one.
RESERVED_SLUGS = frozenset({"page-setup"})

_NAME = re.compile(r"^[A-Za-z0-9_][A-Za-z0-9_.-]{0,63}$")
_ICON = re.compile(r"^(?:mdi:)?[a-z0-9]+(?:-[a-z0-9]+)*$")
_PARAM = re.compile(r"^:([A-Za-z_][A-Za-z0-9_]*)$")
_QUERY_NAME = re.compile(r"^[A-Za-z_][A-Za-z0-9_]{0,63}$")
# A value an address may carry, as the renderer checks its item: a name, never a path (UI-4).
_ITEM = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.:@-]{0,127}$")
# The most values an address's query may give a page.
QUERY_MAX = 4


def short_id(package):
    return package[len("openmediavault-"):] if package.startswith("openmediavault-") else package


def is_read_name(method):
    return bool(re.match(r"^(?:get|enumerate|list)(?:[A-Z0-9_]|$)", method))


class Usage:
    """One place where a page makes a call."""

    def __init__(self, service, method, use, page, where):
        self.service = service
        self.method = method
        self.use = use  # "read", "save" or "run"
        self.page = page
        self.where = where
        self.delete = False
        self.confirmed = False
        self.task = False  # run as a background job by the page (taskDialog, or `task: true`)
        self.row_name = None  # the rowEnumFmt nodes when run on a table row
        self.params = set()
        self.picker = None

    @property
    def key(self):
        return f"{self.service}.{self.method}"


class Page:
    def __init__(self, slug, route, component, kind, title):
        self.slug = slug
        self.route = route
        self.component = component
        self.kind = kind
        self.title = title
        self.param = None
        self.query = []  # the names of the values the address's query gives (UI-4)
        self.fixed = {}  # query values every link to the page gives as the same literal
        self.config = None
        self.problems = []
        self.links = set()
        self.value_links = set()  # pages this page links to with values in a query
        self.link_outs = []  # (target slug, the link's index entry), for resolve_query
        self.usages = []
        self.roles = None
        self.closed_by = None  # "packaged" or "correction" when a page setup keeps it classic
        self.from_ = {}  # value -> "packaged" or "correction"
        self.left_out = []  # buttons the page opens without, in words

    @property
    def opens(self):
        return not self.problems


def _url_segments(url):
    if "?" in url or "#" in url:
        raise Unsupported("a link with a query")
    return [s for s in url.split("/") if s != ""]


def _split_outside_templates(s, sep):
    """Split at `sep`, but never inside a {{ }} or {% %} block."""
    parts, cur, i = [], "", 0
    while i < len(s):
        if s.startswith("{{", i) or s.startswith("{%", i):
            end = s.find("}}" if s.startswith("{{", i) else "%}", i + 2)
            if end < 0:
                raise Unsupported("a link that cannot be read")
            cur += s[i:end + 2]
            i = end + 2
        elif s.startswith(sep, i):
            parts.append(cur)
            cur = ""
            i += len(sep)
        else:
            cur += s[i]
            i += 1
    parts.append(cur)
    return parts


def _query_reads(obj):
    """The names a page's templates read from `_routeQueryParams`; None when one reads the whole
    query (`_routeQueryParams | keys`)."""
    found = set()

    def walk(x):
        if isinstance(x, dict):
            path = x.get("path")
            if isinstance(path, list) and path and path[0] == "_routeQueryParams":
                if len(path) < 2 or not isinstance(path[1], str):
                    raise LookupError
                found.add(path[1])
            for v in x.values():
                walk(v)
        elif isinstance(x, list):
            for v in x:
                walk(v)

    try:
        walk(obj)
    except LookupError:
        return None
    return found


def slug_for(url, plugin, taken):
    segs = [s for s in url.split("/") if s and not s.startswith(":")]
    full = "-".join(segs)
    rest = list(segs)
    if len(rest) > 1 and rest[0] in GROUPS and rest[0] != "diagnostics":
        rest = rest[1:]
        if rest and rest[0] == plugin:
            rest = rest[1:]
    for candidate in ("-".join(rest) or "home", full or "home"):
        s = re.sub(r"[^a-z0-9]+", "-", candidate.lower()).strip("-")[:64].strip("-") or "home"
        if s not in taken:
            return s
    n = 2
    while f"{s}-{n}" in taken:
        n += 1
    return f"{s}-{n}"


class NoCorePage(Unsupported):
    """A link to a literal address outside the plugin that Atrium UI has no page for: one of
    openmediavault's own pages the interface does not have, or another plugin's page."""

    def __init__(self, url):
        super().__init__("it links to a page outside this plugin")
        self.url = url


class Deriver:
    """Builds the pages of one plugin. `services` are the plugin's own (php.load), `core` the core
    package's services, for the picker calls."""

    def __init__(self, package, wb, services, core_services):
        self.package = package
        self.plugin = short_id(package)
        self.wb = wb
        self.services = services
        self.core_services = core_services or {}
        self.pages = []
        self.menu = []
        self.by_url = {}

    # --- pages -------------------------------------------------------------------------------

    def run(self):
        taken = set(RESERVED_SLUGS)
        for route in self.wb.routes:
            if route["kind"] != "workbench":
                continue
            comp = self.wb.components.get(route["component"])
            slug = slug_for(route["url"], self.plugin, taken)
            taken.add(slug)
            ptype = comp["type"] if comp else None
            page = Page(slug, route, route["component"], PAGE_KINDS.get(ptype), None)
            self.pages.append(page)
            self.by_url[route["url"]] = page
        for page in self.pages:
            self._page(page)
        self.resolve_query()
        self.close_links()
        return self

    def _page(self, page):
        route = page.route
        comp = self.wb.components.get(page.component)
        try:
            page.title = text.words(route.get("title"), "title")
        except Unsupported as e:
            page.problems.append(f"its title uses a template Atrium UI does not read ({e})")
        if comp is None:
            page.problems.append(f"its page {page.component} is not one of this plugin's own")
            return
        if comp.get("unsupported"):
            page.problems.append(comp["unsupported"])
            return
        if page.kind is None:
            page.problems.append(f"its page type {comp['type']} is not drawn in Atrium UI")
            return
        params = []
        try:
            for seg in _url_segments(route["url"]):
                if seg.startswith(":"):
                    m = _PARAM.match(seg)
                    if not m:
                        raise Unsupported(f"the address part {seg}")
                    params.append(m.group(1))
        except Unsupported as e:
            page.problems.append(f"its address cannot be read ({e})")
            return
        if len(params) > 1:
            page.problems.append("its address holds more than one value")
            return
        page.param = params[0] if params else None
        self.cur = page
        try:
            page.config = self._kind_config(page.kind, comp["config"], page)
            if route.get("notificationTitle") is not None:
                page.config["notice"] = text.words(route["notificationTitle"], "message")
            page.config["editing"] = route.get("editing", False)
        except Unsupported as e:
            page.problems.append(str(e))
            page.config = None
            page.usages = []
            page.links = set()
            page.value_links = set()
            page.link_outs = []
            page.left_out = []

    def _kind_config(self, kind, cfg, page):
        if kind == "form":
            return self._form(cfg)
        if kind == "table":
            return self._table(cfg)
        if kind == "text":
            comp = self.wb.components.get(page.component) or {}
            return self._text(cfg, code=comp.get("type") == "codeEditorPage" and page is self.cur and cfg is comp.get("config"))
        if kind == "tabs":
            return self._tabs(cfg)
        if kind == "navigation":
            self._only(cfg, set(), "navigation page")
            return {}
        if kind == "graph":
            return self._graph(cfg)
        raise Unsupported(f"the page kind {kind}")

    # --- helpers ------------------------------------------------------------------------------

    def _only(self, obj, known, what):
        if not isinstance(obj, dict):
            raise Unsupported(f"a {what} that is not a map")
        for k in obj:
            if k not in known and k not in LOOKS:
                raise Unsupported(f"it uses the setting {k} in a {what}, which Atrium UI does not know")

    def _tpl(self, s, kind="text"):
        try:
            return text.words(s, kind)
        except Unsupported as e:
            raise Unsupported(f"it uses a template Atrium UI does not read ({e})") from None

    def _value(self, v):
        """Data from the config: `_("...")` strings become plain text, templates compile."""
        if isinstance(v, str):
            if v.strip().startswith("_("):
                return self._tpl(v, "label")
            try:
                return template.compile_value(v)
            except Unsupported as e:
                raise Unsupported(f"it uses a template Atrium UI does not read ({e})") from None
        if isinstance(v, list):
            return [self._value(x) for x in v]
        if isinstance(v, dict):
            return {"data": {str(k): self._value(x) for k, x in v.items()}}
        return v

    def _params(self, params, usage):
        if params is None:
            return {}
        if not isinstance(params, dict):
            raise Unsupported("call parameters that are not a map")
        out = {}
        for k, v in params.items():
            if not isinstance(k, str) or not _NAME.match(k):
                raise Unsupported("a call parameter with an unusual name")
            out[k] = self._value(v)
            usage.params.add(k)
        return out

    def _bool(self, v, what):
        if not isinstance(v, bool):
            raise Unsupported(f"{what} that is not true or false")
        return v

    def _call(self, service, method, use, where):
        if not isinstance(service, str) or not isinstance(method, str):
            raise Unsupported("a call without a service or method")
        page = self.cur
        own = self.services.get(service.lower())
        if own is None:
            pick = PICKER_OF_CALL.get(f"{service}.{method}".lower())
            if pick and use == "read":
                kind, svc, meth = pick
                u = Usage(svc, meth, "read", page.slug, where)
                u.picker = kind
                page.usages.append(u)
                return u
            raise Unsupported(f"it calls {service}.{method}, a service of another package")
        if method not in own.methods:
            raise Unsupported(f"it calls {own.name}.{method}, which its service does not register")
        u = Usage(own.name, method, use, page.slug, where)
        page.usages.append(u)
        return u

    def _picker(self, kind, where):
        svc, meth = PICKERS[kind][0]
        u = Usage(svc, meth, "read", self.cur.slug, where)
        u.picker = kind
        self.cur.usages.append(u)

    def _link(self, url):
        """A url action: a route of this plugin ({"page", "item"}), else one of the interface's own
        pages (CORE_LINKS: {"core"}, with "item" when its route takes a value)."""
        if not isinstance(url, str):
            raise Unsupported("a link that is not text")
        if url == EXTERNAL_REDIRECT or url.startswith(EXTERNAL_REDIRECT + "/"):
            raise Unsupported("it links to another site, which a plugin page never does (UI-3, UI-7)")
        if "#" in url:
            raise Unsupported("it links to an address with a fragment")
        path, _, raw_query = url.partition("?")
        query = self._link_query(raw_query) if raw_query else {}
        segs = _url_segments(path)
        own = self._own_link(segs, query)
        if own is not None:
            return own
        if query:
            raise Unsupported("it links to a page outside this plugin")
        return self._core_link(url, segs)

    def _core_link(self, url, segs):
        """A link to one of openmediavault's own pages, by the fixed table: its route here, and the
        value its route takes. A literal address that the table does not hold is a core page that
        Atrium UI does not have (NoCorePage); anything else leads outside the plugin."""
        for classic, route in CORE_LINKS.items():
            csegs = [s for s in classic.split("/") if s]
            if len(csegs) != len(segs):
                continue
            item, ok = None, True
            for a, c in zip(segs, csegs):
                if c.startswith(":"):
                    if not template.has_template(a) and not _ITEM.match(a):
                        ok = False
                        break
                    item = self._value(a)
                elif a != c:
                    ok = False
                    break
            if ok:
                return {"core": route} if item is None else {"core": route, "item": item}
        if _classic(url.rstrip("/") or "/") and url != "/":
            raise NoCorePage(url.rstrip("/"))
        raise Unsupported("it links to a page outside this plugin")

    def _own_link(self, segs, query):
        for route_url, target in self.by_url.items():
            rsegs = [s for s in route_url.split("/") if s]
            if len(rsegs) != len(segs):
                continue
            item, ok = None, True
            for a, r in zip(segs, rsegs):
                if r.startswith(":"):
                    item = self._value(a)
                elif a != r:
                    ok = False
                    break
            if ok:
                self.cur.links.add(target.slug)
                out = {"page": target.slug, "item": item}
                if query:
                    out["query"] = query
                    self.cur.value_links.add(target.slug)
                self.cur.link_outs.append((target.slug, out))
                return out
        return None

    def _link_query(self, raw):
        """A link's query (`?namespace={{ ns }}&type=pod`): each name and its value. The page it
        leads to takes from it only the values that it reads (resolve_query)."""
        out = {}
        for pair in _split_outside_templates(raw, "&"):
            if pair == "":
                continue
            name, eq, value = pair.partition("=")
            if not eq or not _QUERY_NAME.match(name) or name in out:
                raise Unsupported("it links to an address with a query that cannot be read")
            if not template.has_template(value) and not _ITEM.match(value):
                raise Unsupported("it links to an address with a query value that is not a name")
            out[name] = self._value(value)
        if len(out) > QUERY_MAX:
            raise Unsupported("it links to an address with a query of more than four values")
        return out

    def resolve_query(self):
        """A page that reads values of its address's query (`_routeQueryParams.namespace`) opens
        only when every link of this plugin to it gives each of them, and no menu entry opens it
        without them. A value that every link gives as the same literal (`type=pod`) becomes the
        page's own (`fixed`): the address never carries it. The others are the identifiers of the
        object the page shows (`query`), which the address carries and the renderer checks as it
        checks an item (UI-4). Each link then keeps only the values its page takes."""
        by_slug = {p.slug: p for p in self.pages}
        incoming = {}
        for p in self.pages:
            for target, out in p.link_outs:
                incoming.setdefault(target, []).append(out)
        menu_urls = {n["url"] for n in self.wb.navigation}
        for page in self.pages:
            page.query, page.fixed = [], {}
            if page.config is None or page.problems:
                continue
            reads = _query_reads([page.title, page.config])
            if reads is None:
                page.problems.append("it reads the whole query of its address")
                continue
            if not reads:
                continue
            links = incoming.get(page.slug, [])
            if not links or page.route["url"] in menu_urls:
                page.problems.append("it reads a value of its address that no link of this plugin gives")
                continue
            for name in sorted(reads):
                values = [out.get("query", {}).get(name) for out in links]
                if any(v is None for v in values):
                    page.problems.append(f"a link to it does not give the value {name} of its address")
                    break
                if all(isinstance(v, str) for v in values) and len(set(values)) == 1:
                    page.fixed[name] = values[0]
                else:
                    page.query.append(name)
            if len(page.query) > QUERY_MAX:
                page.problems.append("its address holds more than four values")
        for p in self.pages:
            for target, out in p.link_outs:
                t = by_slug.get(target)
                q = {k: v for k, v in out.get("query", {}).items() if t is not None and k in t.query}
                if q:
                    out["query"] = q
                else:
                    out.pop("query", None)

    def _constraint(self, c):
        if isinstance(c, dict) and "operator" in c:
            op = OPERATORS.get(c["operator"])
            if op is None and isinstance(c["operator"], str) and re.match(r"^[A-Za-z]{1,32}$", c["operator"]):
                # openmediavault's form reads an operator it does not know (a misspelt `truty`) as
                # never true, whatever its arguments: so does Atrium UI.
                self.cur.left_out.append(f'its condition "{c["operator"]}" is read as never true, as openmediavault reads it')
                return {"op": "not", "args": [{"value": True}]}
            if op is None:
                raise Unsupported(f"the condition {c['operator']}")
            self._only(c, {"operator", "arg0", "arg1"}, "condition")
            args = [self._operand(c[k]) for k in ("arg0", "arg1") if k in c]
            return {"op": op, "args": args}
        raise Unsupported("a condition that cannot be read")

    def _operand(self, a):
        if isinstance(a, dict):
            if "operator" in a:
                return self._constraint(a)
            if "prop" in a:
                self._only(a, {"prop"}, "condition")
                if not isinstance(a["prop"], str):
                    raise Unsupported("a condition on an unusual field")
                return {"prop": a["prop"]}
            if "value" in a:
                self._only(a, {"value"}, "condition")
                return {"value": self._value(a["value"])}
            raise Unsupported("a condition that cannot be read")
        return {"value": self._value(a)}

    def _confirm(self, c):
        if c is None:
            return None
        self._only(c, {"template", "title", "message"}, "confirmation")
        if "template" in c and c["template"] not in CONFIRM_TEMPLATES:
            raise Unsupported(f"the confirmation {c['template']}")
        out = {"danger": "danger" in str(c.get("template", "")).lower() or "critical" in str(c.get("template", ""))}
        if "title" in c:
            out["title"] = self._tpl(c["title"], "title")
        if "message" in c:
            out["message"] = self._tpl(c["message"], "message")
        return out

    def _hints(self, hints):
        if hints is None:
            return None
        if not isinstance(hints, list):
            raise Unsupported("hints that are not a list")
        out = []
        for h in hints:
            self._only(h, {"type", "text", "dismissible"}, "hint")
            t = h.get("type", "info")
            if t not in HINT_TYPES:
                raise Unsupported(f"the hint type {t}")
            out.append({"type": t, "text": self._tpl(h.get("text", ""), "hint"), "dismissible": h.get("dismissible") is True})
        return out

    # --- calls and actions --------------------------------------------------------------------

    def _request(self, req, where, use="run", row_name=None, sends=None):
        """execute.request or taskDialog.config.request -> {"call", "params", ...}. `sends`: in a
        dialog, the names of the dialog's fields that a request sends with its own parameters."""
        known = {
            "service", "method", "params", "task", "progressMessage", "successNotification", "successUrl",
            "reloadDataOnSuccess", "successCopyToClipboard",
        }
        if sends is not None:
            known = known | {"intersectParams"}
        self._only(req, known, "request")
        u = self._call(req.get("service"), req.get("method"), use, where)
        u.row_name = row_name
        out = {"call": u.key, "params": self._params(req.get("params"), u)}
        if sends is not None:
            # OMV's dialog sends its fields' values with the request's own parameters, or, with
            # intersectParams, only the parameters the request names that are also its fields.
            if req.get("intersectParams") is True:
                out["intersect"] = True
                out["params"] = {k: v for k, v in out["params"].items() if k in sends}
                u.params &= sends
            elif "intersectParams" in req and req["intersectParams"] is not False:
                raise Unsupported("an intersectParams setting that is not true or false")
            else:
                u.params |= sends
        if req.get("task") is True:
            u.task = True
            out["task"] = True
        if "progressMessage" in req:
            out["progressMessage"] = self._tpl(req["progressMessage"], "message")
        if "successNotification" in req:
            out["successNotification"] = self._tpl(req["successNotification"], "message")
        if "successUrl" in req:
            out["then"] = self._link(req["successUrl"])
        if "reloadDataOnSuccess" in req:
            out["reload"] = self._bool(req["reloadDataOnSuccess"], "a reload setting")
        if "successCopyToClipboard" in req:
            out["copy"] = self._copy_text(req["successCopyToClipboard"], out)
        return out, u

    def _copy_text(self, src, out):
        """A request's successCopyToClipboard: the text OMV copies from the answer
        (`{{ _response.text }}`). Atrium UI shows it in a dialog, as text, with a button that
        copies it, so the user sees what they copy (UI-2)."""
        if out.get("task"):
            raise Unsupported("a background job that copies its answer, which Atrium UI does not do")
        if not isinstance(src, str) or len(src) > 2000:
            raise Unsupported("a text to copy that cannot be read")
        try:
            nodes = template.compile_template(text.strip_gettext(src), ("_response",))
        except Unsupported as e:
            raise Unsupported(f"it uses a template Atrium UI does not read ({e})") from None
        return {"template": nodes}

    def _execute(self, ex, where, row_name=None, delete=False, confirmed=False, dialog=False, sends=None):
        """`dialog`: a table's action, which may open a formDialog. `sends`: the button of a
        dialog, with the names of the fields its request sends."""
        if not isinstance(ex, dict):
            raise Unsupported("an action without a way to run")
        t = ex.get("type")
        if t == "url":
            self._only(ex, {"type", "url"}, "link action")
            return {"type": "link", "to": self._link(ex.get("url"))}
        if t == "formDialog":
            if not dialog:
                raise Unsupported("a button opens a dialog, which openmediavault does only from a table's actions")
            self._only(ex, {"type", "formDialog"}, "dialog action")
            return self._dialog(ex.get("formDialog"), where, row_name, delete, confirmed)
        if t == "request":
            self._only(ex, {"type", "request"}, "request action")
            out, u = self._request(ex.get("request") or {}, where, row_name=row_name, sends=sends)
            u.delete, u.confirmed = delete, confirmed
            return {"type": "request", "request": out}
        if t == "taskDialog":
            self._only(ex, {"type", "taskDialog"}, "task action")
            td = ex.get("taskDialog") or {}
            self._only(td, {"config", "successUrl"}, "task action")
            if "successUrl" in td:
                # A job that goes back to its own page when it ends: the page is read again once
                # the job ends, so there is nothing more to do. Any other page keeps it classic.
                to = self._link(td["successUrl"])
                if to.get("page") != self.cur.slug or to.get("item") is not None or to.get("query"):
                    raise Unsupported("a background job that goes to another page when it ends")
            cfg = td.get("config") or {}
            self._only(cfg, {"title", "startOnInit", "request", "showCompletion", "buttons", "autoScroll"}, "task action")
            out, u = self._request(cfg.get("request") or {}, where, row_name=row_name)
            if "copy" in out:
                raise Unsupported("a background job that copies its answer, which Atrium UI does not do")
            u.task, u.delete, u.confirmed = True, delete, confirmed
            res = {"type": "task", "request": out, "title": self._tpl(cfg.get("title", ""), "title")}
            res["startOnInit"] = cfg.get("startOnInit") is not False
            if "showCompletion" in cfg:
                res["showCompletion"] = self._bool(cfg["showCompletion"], "a completion setting")
            buttons = cfg.get("buttons") or {}
            self._only(buttons, {"stop", "start", "close"}, "task buttons")
            stop = buttons.get("stop") or {}
            self._only(stop, {"hidden"}, "task button")
            res["canStop"] = stop.get("hidden") is not True
            return res
        raise Unsupported(f"it uses a {t} action, which Atrium UI does not draw")

    def _dialog(self, fd, where, row_name, delete, confirmed):
        """A table action's formDialog: a form in a dialog, opened with the selected row, whose
        button runs one call (or goes to a page). Its fields are the form fields of a form page."""
        self._only(fd, {"id", "title", "subTitle", "icon", "width", "fields", "buttons"}, "dialog")
        out = {"type": "dialog", "title": self._tpl(fd.get("title", ""), "title")}
        if "subTitle" in fd:
            out["subtitle"] = self._tpl(fd["subTitle"], "message")
        out["fields"] = self._folder_refs(self._fields(fd.get("fields")))
        if not out["fields"]:
            raise Unsupported("a dialog without fields")
        buttons = fd.get("buttons") or {}
        self._only(buttons, {"submit", "cancel"}, "dialog buttons")
        submit = buttons.get("submit") or {}
        self._only(submit, {"text", "hidden", "dialogResult", "execute"}, "dialog button")
        ex = submit.get("execute")
        if submit.get("hidden") is True or not isinstance(ex, dict):
            raise Unsupported("a dialog whose button runs nothing")
        if ex.get("type") not in ("request", "taskDialog", "url"):
            raise Unsupported(f"a dialog button of the kind {ex.get('type')}, which Atrium UI does not draw")
        sends = {
            f["name"]
            for f in _flat(out["fields"])
            if f.get("name") and f.get("submitValue", True) and f["type"] not in ("container", "divider", "hint", "paragraph")
        }
        label = text.plain(submit.get("text") or "")
        run = self._execute(ex, f"{where}, its dialog's button \"{label}\"", row_name=row_name, delete=delete, confirmed=confirmed, sends=sends)
        out["submit"] = {"execute": run}
        if "text" in submit:
            out["submit"]["label"] = self._tpl(submit["text"], "label")
        cancel = buttons.get("cancel") or {}
        # A hidden Cancel only changes looks: the dialog always closes with Escape and Cancel here.
        self._only(cancel, {"text", "hidden", "dialogResult"}, "dialog button")
        if "text" in cancel:
            out["cancelLabel"] = self._tpl(cancel["text"], "label")
        return out

    def _enabled(self, ec):
        if ec is None:
            return None
        self._only(ec, {"minSelected", "maxSelected", "constraint"}, "action rule")
        out = {}
        for k in ("minSelected", "maxSelected"):
            if k in ec:
                if not isinstance(ec[k], int) or isinstance(ec[k], bool):
                    raise Unsupported("an action rule that is not a number")
                out[k] = ec[k]
        if "constraint" in ec:
            cons = ec["constraint"] if isinstance(ec["constraint"], list) else [ec["constraint"]]
            out["constraint"] = [self._constraint(c) for c in cons]
        return out

    def _left_out(self, a):
        """The words for a table action that is only a link the interface never follows: one to
        another site (`/externalRedirect`, UI-3, UI-7) or to openmediavault's download page (UI-4).
        The page opens without it, as it does without a Cancel to a page it does not have. None for
        any other action."""
        ex = a.get("execute") if isinstance(a, dict) else None
        if a.get("template") is not None or not isinstance(ex, dict) or ex.get("type") != "url":
            return None
        url = ex.get("url")
        if not isinstance(url, str) or a.get("confirmationDialogConfig") is not None:
            return None
        label = text.plain(a.get("text") or a.get("tooltip") or "") or "Open"
        if url == EXTERNAL_REDIRECT or url.startswith(EXTERNAL_REDIRECT + "/"):
            return f'its action "{label}" is left out: it leads to another site (UI-3, UI-7)'
        if url == DOWNLOAD or url.startswith(DOWNLOAD + "?"):
            return f'its action "{label}" is left out: it downloads through openmediavault\'s download page, which a plugin page does not use (UI-4)'
        return None

    def _actions(self, actions, row_name, in_menu=False):
        """A table's actions, or a menu's, without those it is left without (_left_out). A menu
        left with no action is left out too."""
        if not isinstance(actions, list):
            raise Unsupported("actions that are not a list" if not in_menu else "a menu that is not a list")
        out = []
        for a in actions:
            words = self._left_out(a) if isinstance(a, dict) else None
            if words is not None:
                self.cur.left_out.append(words)
                continue
            x = self._action(a, row_name, in_menu=in_menu)
            if x is not None:
                out.append(x)
        while out and out[-1]["kind"] == "divider":
            out.pop()
        return out

    def _action(self, a, row_name, in_menu=False):
        if not isinstance(a, dict):
            raise Unsupported("an action that is not a map")
        tpl, typ = a.get("template"), a.get("type")
        known = {"template", "type", "execute", "tooltip", "text", "enabledConstraints", "confirmationDialogConfig", "actions", "hidden"}
        self._only(a, known, "action")
        if tpl is not None:
            if tpl not in ("create", "edit", "delete"):
                raise Unsupported(f"it uses the action {tpl}, which Atrium UI does not draw")
            kind = tpl
        elif typ in ("iconButton", "button"):
            kind = "button"
        elif typ == "menu":
            kind = "menu"
        elif typ == "divider":
            kind = "divider"
        elif in_menu and typ is None:
            kind = "button"
        else:
            raise Unsupported(f"it uses the action {typ}, which Atrium UI does not draw")
        out = {"kind": kind}
        if a.get("icon") and isinstance(a["icon"], str) and _ICON.match(a["icon"]):
            out["icon"] = a["icon"]
        for k, kk in (("tooltip", "tooltip"), ("text", "label")):
            if k in a:
                out[kk] = self._tpl(a[k], "tooltip")
        if "enabledConstraints" in a:
            out["enabled"] = self._enabled(a["enabledConstraints"])
        confirm = self._confirm(a.get("confirmationDialogConfig"))
        if confirm:
            out["confirm"] = confirm
        if kind == "menu":
            out["actions"] = self._actions(a.get("actions") or [], row_name, in_menu=True)
            return out if any(x["kind"] != "divider" for x in out["actions"]) else None
        if kind == "divider":
            return out
        if "execute" not in a:
            raise Unsupported("an action without a way to run")
        where = {"create": "the add action", "edit": "the edit action", "delete": "the delete action"}.get(
            kind, f"the action \"{text.plain(a.get('tooltip') or a.get('text') or '')}\""
        )
        out["execute"] = self._execute(
            a["execute"], where, row_name=row_name, delete=kind == "delete", confirmed=confirm is not None, dialog=True
        )
        return out

    def _button(self, b, form_fields=None):
        self._only(b, {"template", "text", "execute", "url", "enabledConstraint", "disabled", "confirmationDialogConfig"}, "button")
        tpl = b.get("template")
        if tpl is not None and tpl not in ("submit", "cancel", "back"):
            raise Unsupported(f"the button {tpl}")
        out = {"kind": tpl or "button"}
        if "text" in b:
            out["label"] = self._tpl(b["text"], "label")
        if "enabledConstraint" in b:
            out["enabled"] = self._constraint(b["enabledConstraint"])
        if "disabled" in b:
            out["disabled"] = self._bool(b["disabled"], "a disabled setting")
        confirm = self._confirm(b.get("confirmationDialogConfig"))
        if confirm:
            out["confirm"] = confirm
        leaves = "url" in b or (isinstance(b.get("execute"), dict) and b["execute"].get("type") == "url")
        web = self._service_page(b, tpl, confirm, form_fields)
        if web is not None:
            out["execute"] = web
            return out
        try:
            if "url" in b:
                out["execute"] = {"type": "link", "to": self._link(b["url"])}
            elif "execute" in b:
                where = f"the button \"{text.plain(b.get('text') or tpl or '')}\""
                out["execute"] = self._execute(b["execute"], where, confirmed=confirm is not None)
            elif tpl is None:
                raise Unsupported("a button without a way to run")
        except NoCorePage as e:
            # A Cancel or Back button only leaves the page: without it the page still says and does
            # all it did. Any other button keeps its page classic.
            if tpl not in LEAVE_BUTTONS or not leaves or confirm:
                raise Unsupported(str(e)) from None
            label = text.plain(b.get("text") or "") or tpl.capitalize()
            self.cur.left_out.append(f"its button {label} is left out: it leads to {e.url}, which Atrium UI does not have")
            return None
        return out

    def _buttons(self, buttons, form_fields=None):
        """`form_fields`: a form page's fields, the only place a button to the service's own web
        page may stand (_service_page)."""
        if not isinstance(buttons, list):
            raise Unsupported("buttons that are not a list")
        return [x for x in (self._button(b, form_fields) for b in buttons) if x is not None]

    def _service_page(self, b, tpl, confirm, form_fields):
        """A form button whose link is the service's own web page (_SERVICE_PAGE): `{"type":
        "servicePage", "port": <field>}` with `"https": <bool>` or `"httpsWhen": <field>`. None for
        any other button, which _link then reads (and an `/externalRedirect` keeps classic)."""
        ex = b.get("execute")
        url = b.get("url") if "url" in b else (ex.get("url") if isinstance(ex, dict) and ex.get("type") == "url" else None)
        m = _SERVICE_PAGE.match(url) if isinstance(url, str) else None
        if m is None:
            return None
        if isinstance(ex, dict):
            self._only(ex, {"type", "url"}, "link action")
        if tpl is not None or confirm or form_fields is None:
            raise Unsupported("it links to another site, which a plugin page never does (UI-3, UI-7)")
        if (m.group("tls") is None) == (m.group("scheme") is None):
            raise Unsupported("it links to the service's own web page in a way the tool cannot read")
        by_name = {f["name"]: f for f in _flat(form_fields) if f.get("name")}
        port = by_name.get(m.group("port"))
        if port is None or port["type"] != "numberInput":
            raise Unsupported("it links to the service's own web page on a port that is not a number field of the form")
        out = {"type": "servicePage", "port": port["name"]}
        if m.group("tls") is not None:
            if m.group("tls") not in by_name:
                raise Unsupported("it links to the service's own web page with https set by a value the form does not hold")
            out["httpsWhen"] = m.group("tls")
        else:
            out["https"] = m.group("scheme") == "https"
        return out

    # --- fields -------------------------------------------------------------------------------

    _FIELD_KEYS = {
        "type", "name", "label", "hint", "placeholder", "tooltip", "title", "text", "value", "readonly",
        "disabled", "submitValue", "multiple", "rows", "hintType", "validators", "modifiers", "store",
        "valueField", "textField", "hasEmptyOption", "emptyOptionText", "fields", "defaultUnit",
        "fractionDigits", "valueType", "hasCopyToClipboardButton", "suggestions", "dismissible", "min",
        "max", "step", "separator", "wrap", "trim", "hasCreateButton", "language", "lineNumbers",
        "dirType", "dirRefIdField", "dirVisible", "filterable",
    }
    # The settings that only one field type reads.
    _ONLY_FOR = {
        "language": "codeEditor", "lineNumbers": "codeEditor", "dirType": "folderBrowser",
        "dirRefIdField": "folderBrowser", "dirVisible": "folderBrowser",
        # OMV 8.9: a search box over a select's options. Atrium UI's select has none; the field
        # offers the same choices without it, so the setting is read and left out.
        "filterable": "select",
    }

    def _fields(self, fields):
        if fields is None:
            return []
        if not isinstance(fields, list):
            raise Unsupported("fields that are not a list")
        return [self._field(f) for f in fields]

    def _field(self, f):
        if not isinstance(f, dict):
            raise Unsupported("a field that is not a map")
        t = f.get("type")
        if t not in FIELD_TYPES:
            raise Unsupported(f"it uses the field type {t}, which Atrium UI does not draw")
        self._only(f, self._FIELD_KEYS, f"{t} field")
        for k, owner in self._ONLY_FOR.items():
            if k in f and t != owner:
                raise Unsupported(f"it uses the setting {k} in a {t} field, which Atrium UI does not know")
        out = {"type": t}
        if "name" in f:
            if not isinstance(f["name"], str) or not _NAME.match(f["name"]):
                raise Unsupported("a field with an unusual name")
            out["name"] = f["name"]
        elif t == "confObjUuid":
            out["name"] = "uuid"
        for k, kind in (("label", "label"), ("placeholder", "label"), ("tooltip", "tooltip"), ("title", "title"), ("emptyOptionText", "label")):
            if k in f:
                out[k] = self._tpl(f[k], kind)
        for k in ("hint", "text"):
            if k in f:
                out[k] = self._tpl(f[k], "hint")
        if "value" in f:
            out["value"] = self._value(f["value"])
        for k in ("readonly", "submitValue", "multiple", "hasEmptyOption", "hasCopyToClipboardButton", "suggestions", "dismissible", "trim"):
            if k in f:
                out[k] = self._bool(f[k], f"the setting {k}")
        if "filterable" in f:
            self._bool(f["filterable"], "the setting filterable")
        if "disabled" in f:
            out["disabled"] = self._value(f["disabled"]) if isinstance(f["disabled"], str) else self._bool(f["disabled"], "a disabled setting")
        for k in ("rows", "fractionDigits", "min", "max", "step"):
            if k in f:
                if not isinstance(f[k], (int, float)) or isinstance(f[k], bool):
                    raise Unsupported(f"the setting {k} that is not a number")
                out[k] = f[k]
        for k in ("valueField", "textField", "defaultUnit", "valueType", "separator", "wrap"):
            if k in f:
                if not isinstance(f[k], str) or len(f[k]) > 64:
                    raise Unsupported(f"the setting {k}")
                out[k] = f[k]
        if "hintType" in f:
            if f["hintType"] not in HINT_TYPES:
                raise Unsupported(f"the hint type {f['hintType']}")
            out["hintType"] = f["hintType"]
        if t == "passwordInput":
            out["secret"] = True
        if t == "codeEditor":
            # The language is only named beside the box; line numbers only change looks.
            lang = f.get("language", "none")
            if lang not in CODE_LANGUAGES:
                raise Unsupported(f"it edits code in the language {lang}, which Atrium UI does not know")
            out["language"] = lang
            if "lineNumbers" in f:
                self._bool(f["lineNumbers"], "a line numbers setting")
        if t == "folderBrowser":
            out.update(self._folder(f))
        if t in PICKER_FIELDS:
            out["picker"] = PICKER_FIELDS[t]
            self._picker(out["picker"], f"the field {f.get('name')}")
        if "store" in f:
            out["options"] = self._store(f["store"], f"the field {f.get('name')}", options=True)
            if "call" in out["options"] and out["options"].get("picker"):
                out["picker"] = out["options"]["picker"]
        if "validators" in f:
            out["validators"] = self._validators(f["validators"])
        if "modifiers" in f:
            mods = self._modifiers(f["modifiers"])
            if mods:
                out["modifiers"] = mods
        if t == "container":
            out["fields"] = self._fields(f.get("fields"))
        elif "fields" in f:
            raise Unsupported(f"fields inside a {t} field")
        return out

    def _folder(self, f):
        """A folderBrowser field: a path relative to the mount point or shared folder whose uuid is
        the value of another field of the same form (`dirRefIdField`, checked by _folder_refs). The
        renderer offers its own folder chooser, which reads FolderBrowser.get through the contract;
        the field stays a text field the reader may type in."""
        typ = f.get("dirType")
        if typ not in FOLDER_TYPES:
            raise Unsupported("a folder field that does not say where it browses")
        ref = f.get("dirRefIdField")
        if not isinstance(ref, str) or not _NAME.match(ref):
            raise Unsupported("a folder field that does not say where it browses")
        if "dirVisible" in f:
            self._bool(f["dirVisible"], "a dirVisible setting")
        kind, svc, meth = FOLDER_PICKER
        u = Usage(svc, meth, "read", self.cur.slug, f"the field {f.get('name')}")
        u.picker = kind
        self.cur.usages.append(u)
        return {"dirType": typ, "dirRefIdField": ref, "picker": kind}

    def _folder_refs(self, fields):
        """Each folder field's `dirRefIdField` names a field of the same form."""
        names = {x.get("name") for x in _flat(fields)}
        for x in _flat(fields):
            if x["type"] == "folderBrowser" and x["dirRefIdField"] not in names:
                raise Unsupported("a folder field whose place is not a field of its form")
        return fields

    def _validators(self, v):
        if not isinstance(v, dict):
            raise Unsupported("validators that are not a map")
        out = {}
        for k, x in v.items():
            if k == "required":
                out[k] = self._bool(x, "a required setting")
            elif k == "requiredIf":
                out[k] = self._constraint(x)
            elif k in ("min", "max", "minLength", "maxLength"):
                if not isinstance(x, (int, float)) or isinstance(x, bool):
                    raise Unsupported(f"the check {k} that is not a number")
                out[k] = x
            elif k == "pattern":
                pat = x.get("pattern") if isinstance(x, dict) else x
                if not isinstance(pat, str) or len(pat) > 300:
                    raise Unsupported("a pattern check that cannot be read")
                out[k] = {"pattern": pat}
                if isinstance(x, dict):
                    self._only(x, {"pattern", "errorData"}, "pattern check")
                    if "errorData" in x:
                        out[k]["message"] = self._tpl(x["errorData"], "message")
            elif k == "patternType":
                if x not in PATTERN_TYPES:
                    raise Unsupported(f"the check {x}")
                out[k] = x
            elif k == "custom":
                items = x if isinstance(x, list) else [x]
                res = []
                for c in items:
                    self._only(c, {"constraint", "errorData"}, "custom check")
                    item = {"constraint": self._constraint(c.get("constraint"))}
                    if "errorData" in c:
                        item["message"] = self._tpl(c["errorData"], "message")
                    res.append(item)
                out[k] = res
            elif k not in OMV_VALIDATORS:
                continue
        return out

    def _modifiers(self, mods):
        if mods is None:
            # `modifiers:` with nothing after it: YAML reads it as null, and OMV as no modifiers.
            return []
        if not isinstance(mods, list):
            raise Unsupported("modifiers that are not a list")
        out = []
        for m in mods:
            self._only(m, {"type", "constraint", "opposite", "typeConfig", "deps"}, "modifier")
            if m.get("type") not in MODIFIERS:
                raise Unsupported(f"the modifier {m.get('type')}")
            item = {"type": m["type"]}
            if "constraint" in m:
                item["constraint"] = self._constraint(m["constraint"])
            if "opposite" in m:
                item["opposite"] = self._bool(m["opposite"], "an opposite setting")
            if "typeConfig" in m:
                item["typeConfig"] = self._value(m["typeConfig"])
            if "deps" in m:
                deps = m["deps"] if isinstance(m["deps"], list) else [m["deps"]]
                if not all(isinstance(x, str) and _NAME.match(x) for x in deps):
                    raise Unsupported("a modifier that watches unusual fields")
                item["deps"] = deps
            out.append(item)
        return out

    def _sorters(self, s):
        items = s if isinstance(s, list) else [s]
        out = []
        for x in items:
            self._only(x, {"dir", "prop"}, "sort order")
            if x.get("dir") not in ("asc", "desc") or not isinstance(x.get("prop"), str):
                raise Unsupported("a sort order that cannot be read")
            out.append({"dir": x["dir"], "prop": x["prop"]})
        return out

    def _store(self, store, where, options=False):
        self._only(store, {"proxy", "data", "sorters", "filters", "fields", "transform", "uniqBy", "idProperty"}, "data source")
        out = {}
        if "proxy" in store:
            proxy = store["proxy"]
            self._only(proxy, {"service", "get", "sorters"}, "data source")
            get = proxy.get("get") or {}
            self._only(get, {"method", "params", "task"}, "data source")
            u = self._call(proxy.get("service"), get.get("method"), "read", where)
            out["call"] = u.key
            out["params"] = self._params(get.get("params"), u)
            if get.get("task") is True:
                u.task = True
                out["task"] = True
            if u.picker:
                out["picker"] = u.picker
            if "sorters" in proxy:
                out["sorters"] = self._sorters(proxy["sorters"])
        if "data" in store:
            if not isinstance(store["data"], list):
                raise Unsupported("a list of choices that is not a list")
            out["data"] = [self._value(x) for x in store["data"]]
        if "sorters" in store:
            out["sorters"] = self._sorters(store["sorters"])
        if "filters" in store:
            out["filters"] = self._value(store["filters"])
        if "fields" in store:
            out["fields"] = [str(x) for x in store["fields"]] if isinstance(store["fields"], list) else None
        if "transform" in store:
            out["transform"] = self._transform(store["transform"])
        if "uniqBy" in store:
            out["uniqBy"] = str(store["uniqBy"])
        return out

    def _transform(self, t):
        if not isinstance(t, dict):
            raise Unsupported("a transform that is not a map")
        return {str(k): self._value(v) for k, v in t.items()}

    def _columns(self, cols):
        if not isinstance(cols, list):
            raise Unsupported("columns that are not a list")
        out = []
        for c in cols:
            self._only(c, {"name", "prop", "sortable", "hidden", "cellTemplateName", "cellTemplateConfig"}, "column")
            cell = c.get("cellTemplateName") or "text"
            if cell not in CELLS:
                raise Unsupported(f"it uses the column kind {cell}, which Atrium UI does not draw")
            if not isinstance(c.get("prop"), str):
                raise Unsupported("a column without a field")
            col = {"prop": c["prop"], "name": self._tpl(c.get("name", ""), "label"), "cell": cell}
            for k in ("sortable", "hidden"):
                if k in c:
                    col[k] = self._bool(c[k], f"the setting {k}")
            if "cellTemplateConfig" in c:
                col["cellConfig"] = self._cell_config(cell, c["cellTemplateConfig"])
            out.append(col)
        return out

    def _cell_config(self, cell, cfg):
        if cell == "template":
            if not isinstance(cfg, str):
                raise Unsupported("a template column that cannot be read")
            return {"template": self._tpl(cfg, "text")}
        self._only(cfg, {"separator", "map", "template", "text", "tooltip", "warningThreshold", "trueIcon", "falseIcon"}, "column")
        out = {}
        for k, x in cfg.items():
            if k == "separator":
                out[k] = str(x)[:8]
            elif k == "map":
                if not isinstance(x, dict):
                    raise Unsupported("a column map that cannot be read")
                m = {}
                for key, val in x.items():
                    if isinstance(val, dict):
                        self._only(val, {"value", "class", "tooltip"}, "column map")
                        m[str(key)] = {kk: self._tpl(vv, "label") for kk, vv in val.items() if kk in ("value", "tooltip")}
                    else:
                        m[str(key)] = {"value": self._tpl(val, "label")}
                out[k] = m
            elif k in ("template", "text"):
                out[k] = self._tpl(x, "text")
            elif k == "tooltip":
                out[k] = x if isinstance(x, bool) else self._tpl(x, "tooltip")
            elif k == "warningThreshold":
                if isinstance(x, bool) or not isinstance(x, (int, float, str)):
                    raise Unsupported("a threshold that cannot be read")
                out[k] = self._value(x)
        return out

    # --- page kinds ---------------------------------------------------------------------------

    def _form(self, cfg):
        self._only(cfg, {"request", "fields", "buttons", "hints", "autoReload"}, "form page")
        out = {}
        req = cfg.get("request")
        if req is not None:
            self._only(req, {"service", "get", "post"}, "form request")
            svc = req.get("service")
            if "get" in req:
                g = req["get"]
                self._only(g, {"method", "params", "filter", "transform"}, "form request")
                u = self._call(svc, g.get("method"), "read", "the form's loading")
                out["get"] = {"call": u.key, "params": self._params(g.get("params"), u)}
                if "filter" in g:
                    out["get"]["filter"] = self._value(g["filter"])
                if "transform" in g:
                    out["get"]["transform"] = self._transform(g["transform"])
            if "post" in req:
                p = req["post"]
                self._only(p, {"method", "params", "confirmationDialogConfig", "progressMessage", "task"}, "form request")
                u = self._call(svc, p.get("method"), "save", "the form's save")
                out["post"] = {"call": u.key, "params": self._params(p.get("params"), u)}
                confirm = self._confirm(p.get("confirmationDialogConfig"))
                if confirm:
                    out["post"]["confirm"] = confirm
                    u.confirmed = True
                if "progressMessage" in p:
                    out["post"]["progressMessage"] = self._tpl(p["progressMessage"], "message")
                if p.get("task") is True:
                    u.task = True
                    out["post"]["task"] = True
        out["fields"] = self._folder_refs(self._fields(cfg.get("fields")))
        post = out.get("post")
        if post:
            # A save sends the form's fields: name them, for a method that checks nothing.
            names = {
                f["name"]
                for f in _flat(out["fields"])
                if f.get("name") and f.get("submitValue", True) and f["type"] not in ("divider", "hint", "paragraph")
            }
            for u in self.cur.usages:
                if u.key == post["call"] and u.use == "save":
                    u.params |= names
        if "buttons" in cfg:
            out["buttons"] = self._buttons(cfg["buttons"], out["fields"])
        hints = self._hints(cfg.get("hints"))
        if hints:
            out["hints"] = hints
        if "autoReload" in cfg:
            out["autoReload"] = _reload(cfg["autoReload"])
        return out

    def _table(self, cfg):
        known = {
            "store", "columns", "actions", "sorters", "rowId", "rowEnumFmt", "selectionType",
            "hasSearchField", "limit", "remoteSorting", "remotePaging", "remoteSearching",
            "autoReload", "hints", "hasHeader", "hasFooter", "hasActionBar", "columnMode",
            "sortType", "searchFields",
        }
        self._only(cfg, known, "table page")
        out = {}
        row_name = None
        if "rowEnumFmt" in cfg:
            out["rowName"] = self._tpl(cfg["rowEnumFmt"], "label")
            row_name = out["rowName"]
        if "store" not in cfg:
            raise Unsupported("a table without a data source")
        out["store"] = self._store(cfg["store"], "the table's rows")
        call = out["store"].get("call")
        if call is not None and not out["store"].get("picker"):
            # OMV's datatable page always sends `start: 0, limit: -1` with its store's own
            # parameters (workbench datatable-page applyLoadParams): name them, for a method that
            # checks nothing, so the renderer may send them as the classic page does.
            for u in self.cur.usages:
                if u.key == call and u.use == "read":
                    u.params |= {"start", "limit"}
        out["columns"] = self._columns(cfg.get("columns") or [])
        out["actions"] = self._actions(cfg.get("actions") or [], row_name)
        if "sorters" in cfg:
            out["sorters"] = self._sorters(cfg["sorters"])
        if "rowId" in cfg:
            out["rowId"] = str(cfg["rowId"])
        if "selectionType" in cfg:
            if cfg["selectionType"] not in ("single", "multi", "none"):
                raise Unsupported(f"the selection {cfg['selectionType']}")
            out["selection"] = cfg["selectionType"]
        for k in ("hasSearchField", "remoteSorting", "remotePaging", "remoteSearching", "hasHeader", "hasFooter", "hasActionBar"):
            if k in cfg:
                out[k] = self._bool(cfg[k], f"the setting {k}")
        if "limit" in cfg:
            if not isinstance(cfg["limit"], int) or isinstance(cfg["limit"], bool):
                raise Unsupported("a page size that is not a number")
            out["limit"] = cfg["limit"]
        if "autoReload" in cfg:
            out["autoReload"] = _reload(cfg["autoReload"])
        hints = self._hints(cfg.get("hints"))
        if hints:
            out["hints"] = hints
        return out

    def _text(self, cfg, code=False):
        known = {"request", "hasReloadButton", "hasCopyToClipboardButton", "buttons", "contentFormat", "autoReload"}
        if code:
            # Line numbers only change looks; the language names what the text is.
            known = (known - {"contentFormat"}) | {"language", "lineNumbers"}
            if cfg.get("language", "none") not in CODE_LANGUAGES:
                raise Unsupported(f"it shows code in the language {cfg.get('language')}, which Atrium UI does not know")
            if "lineNumbers" in cfg:
                self._bool(cfg["lineNumbers"], "a line numbers setting")
        self._only(cfg, known, "code page" if code else "text page")
        if cfg.get("contentFormat", "plain") not in ("plain", "text"):
            raise Unsupported(f"it shows {cfg['contentFormat']}, which Atrium UI draws only as plain text")
        req = cfg.get("request") or {}
        self._only(req, {"service", "get"}, "text request")
        g = req.get("get") or {}
        self._only(g, {"method", "params", "format"}, "text request")
        u = self._call(req.get("service"), g.get("method"), "read", "the page's text")
        out = {"get": {"call": u.key, "params": self._params(g.get("params"), u)}}
        if "format" in g:
            out["get"]["format"] = self._tpl(g["format"], "text")
        for k, kk in (("hasReloadButton", "reload"), ("hasCopyToClipboardButton", "copy")):
            if k in cfg:
                out[kk] = self._bool(cfg[k], f"the setting {k}")
        if "buttons" in cfg:
            out["buttons"] = self._buttons(cfg["buttons"])
        if "autoReload" in cfg:
            out["autoReload"] = _reload(cfg["autoReload"])
        if code:
            out["code"] = cfg.get("language", "none")
        return out

    def _graph(self, cfg):
        """A graph page (OMV's rrdPage): openmediavault's own graph images, read-only. Each graph's
        name is fixed in the plugin and checked here (letters, digits, `-` and `_`); the transport
        checks it again and builds the image's address (UI-10). A page whose graphs are named from
        what a call answers (a graph per disk, from `store`) stays classic: its names would come from
        the backend, not from the checked index."""
        if isinstance(cfg, dict) and ("store" in cfg or "label" in cfg):
            raise Unsupported(
                "its graphs are named from what a call answers, and a graph's name must be fixed in the plugin (UI-10)"
            )
        self._only(cfg, {"graphs"}, "graph page")
        graphs = cfg.get("graphs")
        if not isinstance(graphs, list) or not graphs:
            raise Unsupported("a graph page without graphs")
        if len(graphs) > GRAPHS_MAX:
            raise Unsupported(f"a graph page with more than {GRAPHS_MAX} graphs")
        out, names = [], set()
        for g in graphs:
            self._only(g, {"name", "label"}, "graph")
            name = g.get("name")
            if name is None:
                raise Unsupported("a graph without a name")
            if not isinstance(name, str) or not _GRAPH.match(name):
                raise Unsupported("a graph whose name is not only letters, digits, - and _ (UI-10)")
            if name in names:
                raise Unsupported(f"the graph {name} twice")
            names.add(name)
            item = {"name": name}
            if "label" in g:
                item["label"] = self._tpl(g["label"], "label")
            elif len(graphs) > 1:
                raise Unsupported("a graph without a label on a page of several graphs")
            out.append(item)
        return {"graphs": out}

    def _tabs(self, cfg):
        self._only(cfg, {"tabs"}, "tabs page")
        tabs = cfg.get("tabs")
        if not isinstance(tabs, list) or not tabs:
            raise Unsupported("tabs that cannot be read")
        out = []
        for t in tabs:
            self._only(t, {"type", "label", "config"}, "tab")
            kind = TAB_KINDS.get(t.get("type"))
            if kind is None:
                raise Unsupported(f"a tab of the kind {t.get('type')}, which Atrium UI does not draw")
            out.append({"label": self._tpl(t.get("label", ""), "title"), "kind": kind, "config": self._kind_config(kind, t.get("config") or {}, self.cur)})
        return {"tabs": out}

    # --- links and menu -----------------------------------------------------------------------

    def close_links(self):
        """A page that links, with an item, to a page that does not open here does not open
        either. A link without an item to such a page opens the page's literal classic address."""
        by_slug = {p.slug: p for p in self.pages}
        changed = True
        while changed:
            changed = False
            for p in self.pages:
                if not p.opens:
                    continue
                for target in sorted(p.links):
                    t = by_slug.get(target)
                    needs_values = t is not None and (t.param or target in p.value_links)
                    if t is not None and t is not p and not t.opens and (needs_values or not _classic(t.route["url"])):
                        p.problems.append(f"it links to the page {target}, which does not open here")
                        changed = True
                        break

    def menu_entries(self):
        self.menu = []
        # A graph page goes by "<name> graphs", in its title and its menu entry alike, so it differs
        # from the plugin's other page of the same name (nut's "UPS").
        for p in self.pages:
            if p.opens and p.kind == "graph" and isinstance(p.title, str):
                p.title = graphs_name(p.title)
        by_url = {r["url"]: p for p in self.pages for r in [p.route]}
        for n in self.wb.navigation:
            if n["hidden"]:
                continue
            group = n["path"].split(".", 1)[0]
            target = by_url.get(n["url"])
            words = text.plain(n["text"], text.LIMITS["title"])
            if target is not None and target.opens and target.kind == "graph":
                words = graphs_name(words)
            entry = {
                "path": n["path"],
                "group": group if group in GROUPS else None,
                "text": words,
                "icon": n["icon"] if n["icon"] and _ICON.match(n["icon"]) else None,
                "position": n["position"],
                "page": target.slug if target is not None and target.opens else None,
                "classicUrl": n["url"] if _classic(n["url"]) else None,
                "roles": _roles(n["roles"]),
            }
            if target is not None and n["roles"]:
                target.roles = _roles(n["roles"])
            self.menu.append(entry)
        return self.menu


def graphs_name(name):
    """A graph page's name: "UPS" gives "UPS graphs"; a name that already says graph stays."""
    if not name or "graph" in name.lower():
        return name
    return text.plain(f"{name} graphs", text.LIMITS["title"])


def _flat(fields):
    for f in fields:
        yield f
        if f.get("fields"):
            yield from _flat(f["fields"])


def _reload(v):
    if isinstance(v, bool) or (isinstance(v, int) and v >= 1000):
        return v
    raise Unsupported("an automatic reload that cannot be read")


def _classic(url):
    """A classic address the interface may open: a literal relative path, no value in it."""
    return isinstance(url, str) and bool(re.match(r"^/[A-Za-z0-9/_-]*$", url))


def _roles(roles):
    if not roles:
        return ["admin"]
    out = sorted({r for r in roles if r in ("admin", "user")})
    return out or ["admin"]
