# SPDX-License-Identifier: GPL-3.0-or-later
"""Compile the subset of Nunjucks that workbench YAML uses into a small, data-only tree.

The browser never parses a template. It walks the tree this module returns, and the tree can only
read fields of the row or the route, combine literals and apply a fixed set of filters. Anything
outside the subset raises Unsupported, and the page that holds it stays in the classic interface.
"""

import re

FILTERS = {
    # name: (min args, max args)
    "default": (0, 2),
    "encodeuricomponent": (0, 0),
    "decodeuricomponent": (0, 0),
    "join": (0, 2),
    "substr": (1, 2),
    "replace": (2, 2),
    "title": (0, 0),
    "lower": (0, 0),
    "upper": (0, 0),
    "trim": (0, 0),
    "length": (0, 0),
    "translate": (0, 0),
    "notavailable": (0, 1),
    "get": (1, 2),
    "cron2human": (0, 0),
    "safe": (0, 0),
    "round": (0, 2),
    "tobytes": (0, 0),
    "binaryunit": (0, 1),
    # OMV's `map` applies another filter, named by its first argument, to each item:
    # `map("join", ":")`. The name must be one of these filters, given as a literal.
    "map": (1, 3),
    "first": (0, 0),
    "last": (0, 0),
    "string": (0, 0),
    "int": (0, 0),
    "split": (0, 2),
    "capitalize": (0, 0),
    "toboolean": (0, 0),
    "tofixed": (0, 1),
    "keys": (0, 0),
    "values": (0, 0),
    # An object's [key, value] pairs, as OMV's own `entries` filter gives them.
    "entries": (0, 0),
    # A part of a list or a text, as OMV's own `slice` filter (it replaces Nunjucks' own):
    # `status | slice(0, 3)`.
    "slice": (0, 2),
    # A number of seconds as a duration, in one of the fixed formats of DURATIONS.
    "duration": (0, 1),
}

# The formats OMV's `duration` filter is given in the plugins' own templates, which the renderer
# writes itself. Any other format keeps the template's page or dashboard item classic.
DURATIONS = ("HH:mm:ss", "H:mm:ss", "mm:ss", "mmm[m]ss[s]", "mmm[m] ss[s]")


class Unsupported(ValueError):
    pass


# What a template may read: the fields of the row or form (a bare name) and these few names that
# the renderer provides. Anything else that starts with an underscore is refused. A page that reads
# `_routeQueryParams` opens only when the links to it give each value it reads (derive.py,
# Deriver.resolve_query).
ROOTS = {"_selected", "_routeParams", "_routeConfig", "_routeQueryParams"}

_ESCAPES = {"n": "\n", "t": "\t", "r": "\r", "\\": "\\", "'": "'", '"': '"'}


def _unescape(s):
    return re.sub(r"\\(.)", lambda m: _ESCAPES.get(m.group(1), m.group(1)), s)


_TOKEN = re.compile(
    r"""\s*(?:
    (?P<num>\d+(?:\.\d+)?)
  | (?P<str>'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")
  | (?P<op>===|!==|==|!=|<=|>=|\|\||&&|[-+*/%<>|()\[\],.:])
  | (?P<name>[A-Za-z_][A-Za-z0-9_]*)
)""",
    re.X,
)


def _tokens(src):
    pos, out = 0, []
    while pos < len(src):
        if src[pos:].strip() == "":
            break
        m = _TOKEN.match(src, pos)
        if not m or m.end() == pos:
            raise Unsupported(f"cannot read {src[pos:pos + 20]!r}")
        kind = m.lastgroup
        val = m.group(kind)
        if kind == "str":
            val = _unescape(val[1:-1])
        elif kind == "num":
            val = float(val) if "." in val else int(val)
        out.append((kind, val))
        pos = m.end()
    out.append(("end", None))
    return out


_NOW_TOKENS = ("YYYY", "MM", "M", "DD", "D", "HH", "H", "mm", "m", "ss", "s")
_NOW_SEPARATORS = frozenset("-:/ .T")


def _is_now_format(fmt):
    """A moment() format made only of the date and time tokens the renderer knows and separators.
    Scanned token by token, longest first, so no pattern can backtrack on a long input."""
    if not isinstance(fmt, str) or not fmt or len(fmt) > 64:
        return False
    i = 0
    while i < len(fmt):
        if fmt[i] in _NOW_SEPARATORS:
            i += 1
            continue
        token = next((t for t in _NOW_TOKENS if fmt.startswith(t, i)), None)
        if token is None:
            return False
        i += len(token)
    return True


class _Expr:
    """Recursive descent over: or > and > not > comparison > additive > multiplicative > filter >
    primary."""

    def __init__(self, src, local=()):
        self.t = _tokens(src)
        self.i = 0
        self.local = set(local)

    def peek(self, kind=None, val=None):
        k, v = self.t[self.i]
        if kind and k != kind:
            return False
        if val is not None and v != val:
            return False
        return True

    def take(self, kind=None, val=None):
        if not self.peek(kind, val):
            raise Unsupported(f"expected {val or kind}, found {self.t[self.i][1]!r}")
        tok = self.t[self.i]
        self.i += 1
        return tok[1]

    def parse(self):
        e = self.cond()
        self.take("end")
        return e

    def cond(self):
        e = self.or_()
        if self.peek("name", "if"):
            self.take()
            c = self.or_()
            other = {"lit": ""}
            if self.peek("name", "else"):
                self.take()
                other = self.cond()
            return {"op": "ifelse", "c": c, "a": e, "b": other}
        return e

    def or_(self):
        e = self.and_()
        while self.peek("name", "or"):
            self.take()
            e = {"op": "or", "a": e, "b": self.and_()}
        return e

    def and_(self):
        e = self.not_()
        while self.peek("name", "and"):
            self.take()
            e = {"op": "and", "a": e, "b": self.not_()}
        return e

    def not_(self):
        if self.peek("name", "not"):
            self.take()
            return {"op": "not", "a": self.not_()}
        return self.cmp()

    def cmp(self):
        e = self.add()
        for op in ("===", "!==", "==", "!=", "<=", ">=", "<", ">"):
            if self.peek("op", op):
                self.take()
                return {"op": {"===": "==", "!==": "!="}.get(op, op), "a": e, "b": self.add()}
        if self.peek("name", "in"):
            self.take()
            return {"op": "in", "a": e, "b": self.add()}
        return e

    def add(self):
        e = self.mul()
        while self.peek("op", "+") or self.peek("op", "-"):
            op = self.take()
            e = {"op": op, "a": e, "b": self.mul()}
        return e

    def mul(self):
        e = self.filt()
        while self.peek("op", "*") or self.peek("op", "/") or self.peek("op", "%"):
            op = self.take()
            e = {"op": op, "a": e, "b": self.filt()}
        return e

    def filt(self):
        e = self.primary()
        while self.peek("op", "|"):
            self.take()
            name = self.take("name")
            if name not in FILTERS:
                raise Unsupported(f"filter {name}")
            args = []
            if self.peek("op", "("):
                self.take()
                while not self.peek("op", ")"):
                    args.append(self.cond())
                    if not self.peek("op", ")"):
                        self.take("op", ",")
                self.take("op", ")")
            lo, hi = FILTERS[name]
            if not lo <= len(args) <= hi:
                raise Unsupported(f"filter {name} with {len(args)} arguments")
            if name == "duration" and args and args[0].get("lit") not in DURATIONS:
                raise Unsupported("filter duration with a format Atrium UI does not write")
            if name == "map":
                inner = args[0].get("lit")
                if not isinstance(inner, str) or inner not in FILTERS or inner == "map":
                    raise Unsupported("filter map with a filter it does not know")
                ilo, ihi = FILTERS[inner]
                if not ilo <= len(args) - 1 <= ihi:
                    raise Unsupported(f"filter map of {inner} with {len(args) - 1} arguments")
                if inner == "duration" and len(args) > 1 and args[1].get("lit") not in DURATIONS:
                    raise Unsupported("filter duration with a format Atrium UI does not write")
            e = {"filter": name, "value": e, "args": args}
        return e

    def moment(self):
        """OMV's `moment(format)`: the time now in the browser, as a starting value
        (`{{ moment('H:m:ss') | split(':') | get(1) }}`, the minute now). Only date and time parts."""
        self.take("op", "(")
        fmt = "HH:mm:ss"
        if not self.peek("op", ")"):
            if not self.peek("str"):
                raise Unsupported("function moment() with a format that is not text")
            fmt = self.take()
        self.take("op", ")")
        if not _is_now_format(fmt):
            raise Unsupported(f"function moment() with the format {fmt!r}")
        return {"now": fmt}

    def primary(self):
        if self.peek("num") or self.peek("str"):
            return {"lit": self.take()}
        if self.peek("name", "true") or self.peek("name", "false"):
            return {"lit": self.take() == "true"}
        if self.peek("name", "null") or self.peek("name", "none"):
            self.take()
            return {"lit": None}
        if self.peek("op", "("):
            self.take()
            e = self.cond()
            self.take("op", ")")
            return e
        if self.peek("op", "["):
            self.take()
            items = []
            while not self.peek("op", "]"):
                items.append(self.or_())
                if not self.peek("op", "]"):
                    self.take("op", ",")
            self.take("op", "]")
            return {"list": items}
        if self.peek("op", "-"):
            self.take()
            return {"op": "neg", "a": self.primary()}
        name = self.take("name")
        if self.peek("op", "(") and name == "moment":
            return self.moment()
        if self.peek("op", "("):
            raise Unsupported(f"function {name}()")
        if name.startswith("_") and name not in ROOTS and name not in self.local:
            raise Unsupported(f"the value {name}")
        path = [name]
        while True:
            if self.peek("op", "."):
                self.take()
                path.append(self.take("name"))
            elif self.peek("op", "["):
                self.take()
                k = self.or_()
                self.take("op", "]")
                if "lit" not in k:
                    raise Unsupported("computed index")
                path.append(k["lit"])
            else:
                break
        return {"path": path}


def expression(src, local=()):
    return _Expr(src, local).parse()


_BLOCK = re.compile(r"(\{\{.*?\}\}|\{%-?.*?-?%\})", re.S)


def compile_template(src, roots=()):
    """Return a list of nodes: {"text"}, {"out": expr}, {"set": name, "value": expr | nodes},
    {"if": [[cond, nodes], ...], "else": nodes}. `roots`: names besides ROOTS that this one
    template may read (`_response`, in the text a request copies)."""
    parts = _BLOCK.split(src)
    pos = 0
    local = set(re.findall(r"\{%-?\s*set\s+([A-Za-z_][A-Za-z0-9_]*)", src)) | set(roots)

    def expression(s):
        return _Expr(s, local).parse()

    def block(stop):
        nonlocal pos
        nodes = []
        while pos < len(parts):
            p = parts[pos]
            pos += 1
            if p.startswith("{{"):
                nodes.append({"out": expression(p[2:-2])})
            elif p.startswith("{%"):
                body = p.strip("{%-} \n\t")
                word = body.split()[0] if body else ""
                if word in stop:
                    return nodes, word, body
                if word == "if":
                    branches = [[expression(body[2:]), None]]
                    els = []
                    while True:
                        sub, end, eb = block({"elif", "else", "endif"})
                        if branches[-1][1] is None:
                            branches[-1][1] = sub
                        if end == "elif":
                            branches.append([expression(eb[4:]), None])
                        elif end == "else":
                            els, end2, _ = block({"endif"})
                            if end2 != "endif":
                                raise Unsupported("if without endif")
                            break
                        elif end == "endif":
                            break
                        else:
                            raise Unsupported("if without endif")
                    nodes.append({"if": branches, "else": els})
                elif word == "set":
                    rest = body[3:].strip()
                    if "=" in rest:
                        name, val = rest.split("=", 1)
                        name = name.strip()
                        if not re.fullmatch(r"[A-Za-z_]\w*", name):
                            raise Unsupported("set target")
                        nodes.append({"set": name, "value": expression(val)})
                    else:
                        if not re.fullmatch(r"[A-Za-z_]\w*", rest):
                            raise Unsupported("set target")
                        sub, end, _ = block({"endset"})
                        if end != "endset":
                            raise Unsupported("set without endset")
                        nodes.append({"set": rest, "nodes": sub})
                elif word == "for":
                    # A loop over a list of the row (`{% for port in spec.ports %}`), with
                    # loop.first, loop.last, loop.index and loop.index0 inside. No else branch.
                    m = re.fullmatch(r"for\s+([A-Za-z_]\w*)\s+in\s+(.+)", body, re.S)
                    if not m or m.group(1) == "loop":
                        raise Unsupported("statement for that cannot be read")
                    local.update((m.group(1), "loop"))
                    sub, end, _ = block({"endfor", "else"})
                    if end != "endfor":
                        raise Unsupported("for without endfor")
                    nodes.append({"for": m.group(1), "in": expression(m.group(2)), "nodes": sub})
                else:
                    raise Unsupported(f"statement {word}")
            elif p:
                nodes.append({"text": p})
        return nodes, None, None

    nodes, end, _ = block(set())
    if end:
        raise Unsupported(f"stray {end}")
    return nodes


def has_template(s):
    return isinstance(s, str) and ("{{" in s or "{%" in s)


def map_text(nodes, fn):
    """Apply fn to every literal text node of a compiled template, in place, and return it."""
    for n in nodes:
        if "text" in n:
            n["text"] = fn(n["text"])
        elif "if" in n:
            for _cond, sub in n["if"]:
                map_text(sub, fn)
            map_text(n["else"], fn)
        elif "nodes" in n:
            map_text(n["nodes"], fn)
    return nodes


def compile_value(v):
    """A value from a plugin's config for the index: a template string compiles to
    {"template": nodes}; any other scalar, list or object is kept as data, recursively."""
    if isinstance(v, str):
        return {"template": compile_template(v)} if has_template(v) else v
    if isinstance(v, list):
        return [compile_value(x) for x in v]
    if isinstance(v, dict):
        return {"data": {str(k): compile_value(x) for k, x in v.items()}}
    return v


def single_field(nodes):
    """The field name when a template is just one field of the row (`{{ name }}`, with or without
    `| safe`), else None."""
    if len(nodes) != 1 or "out" not in nodes[0]:
        return None
    e = nodes[0]["out"]
    while "filter" in e and e["filter"] == "safe":
        e = e["value"]
    if "path" in e and len(e["path"]) == 1 and not str(e["path"][0]).startswith("_"):
        return e["path"][0]
    return None


def paths(nodes):
    """Every value path a compiled template reads, as tuples."""
    found = []

    def expr(e):
        if not isinstance(e, dict):
            return
        if "path" in e:
            found.append(tuple(e["path"]))
        for k in ("a", "b", "c", "value"):
            if k in e:
                expr(e[k])
        for x in e.get("args", []) + e.get("list", []):
            expr(x)

    def walk(ns):
        for n in ns:
            if "out" in n:
                expr(n["out"])
            elif "if" in n:
                for cond, sub in n["if"]:
                    expr(cond)
                    walk(sub)
                walk(n["else"])
            elif "set" in n:
                if "value" in n:
                    expr(n["value"])
                else:
                    walk(n["nodes"])
            elif "for" in n:
                expr(n["in"])
                walk(n["nodes"])

    walk(nodes)
    return found
