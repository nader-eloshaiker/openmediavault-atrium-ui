# SPDX-License-Identifier: GPL-3.0-or-later
"""Which calls are destructive, and their kind (plugin contracts, section 3.2).

A call is destructive when a page deletes or confirms with it, its name says so, its PHP erases,
or it runs as a background job. A background job whose name says it creates or reads (a pull, an
import, a scan) is not destructive by being a job alone: only another of the signals makes it so.
A destructive call whose PHP only checks, reads and removes
configuration objects is `access`; a call whose name says it stops or restarts something (stop,
down, kill, pause, restart, shutdown), and whose PHP erases nothing the tool can see, is `service`;
every other one is `data`. When the tool is not sure, `data` wins: a wrong guess costs one typed
name, never a lost file.

A general call that runs the command a page passes it as a literal (compose's `doCommand` with
`command: "logs"`) also gets a reading for each request (`request_effect`): what that one command
does, so Logs runs without a question while Remove asks for the typed name.
"""

import copy
import re

from .template import single_field

VERBS = ("delete", "remove", "destroy", "wipe", "purge", "format", "reset", "clear", "restore", "rollback", "prune", "erase")

# A background job named with one of these adds or reads; it erases nothing by being a job.
CREATING = (
    "pull", "add", "create", "install", "download", "build", "scan", "check", "refresh", "import",
    "backup", "enable", "push", "tag",
)
# A background job whose name starts with one of these only reads and shows (compose's
# doFindFreePorts).
READING = ("find", "get", "list", "enumerate", "show", "inspect", "stats", "logs", "preview")

# A name that says the call stops or restarts something: `service`, when nothing else says more.
SERVICE = ("stop", "down", "kill", "pause", "restart", "shutdown")

LOST = {
    "access": "Only its settings are removed.",
    "data": "This may erase data that cannot be recovered.",
}

# What a `service` call or command stops, by its verb. `{it}` is what stops, `{its}` its owner.
SERVICE_LOST = {
    "stop": "{It} stop. Nothing is erased, and {they} can be started again.",
    "kill": "{It} stop at once, without a clean shutdown. Nothing is erased.",
    "pause": "{It} pause until {they} are resumed. Nothing is erased.",
    "down": "{It} stop and are removed, with their networks. Volumes and the files on the NAS stay.",
    "orphans": (
        "Containers that are no longer in the file stop and are removed. Volumes and the files on "
        "the NAS stay."
    ),
    "restart": "It restarts: what runs on it stops for a moment. Nothing is erased.",
    "restart-engine": (
        "The container engine restarts. Every container stops, and those without a restart policy "
        "stay stopped. Nothing is erased."
    ),
    "shutdown": "It shuts down until it is started again. Nothing is erased.",
}

# What stops, by the noun of the call's name.
_STOPS = {
    "container": ("The container", "it"),
    "service": ("The service's containers", "they"),
    "pod": ("The pod's containers", "they"),
    "all": ("The containers of every compose file", "they"),
    None: ("Its containers", "they"),
}


def service_lost(verb, noun=None):
    """The words of a `service` confirmation: what stops, and that nothing is erased."""
    if verb == "restart" and noun == "engine":
        return SERVICE_LOST["restart-engine"]
    it, they = _STOPS.get(noun, _STOPS[None])
    words = SERVICE_LOST[verb]
    if it == "The container":
        words = re.sub(r"\{It\} (stop|pause)\b", r"{It} \1s", words)
        words = words.replace("are removed", "is removed").replace("their networks", "its networks")
        words = words.replace("{they} are resumed", "{they} is resumed")
    return words.replace("{It}", it).replace("{they}", they)


def name_words(method):
    words = [w.lower() for w in re.findall(r"[A-Z]?[a-z0-9]+|[A-Z]+(?![a-z])", method)]
    if len(words) > 1 and words[-1] == "bg":
        words.pop()
    return words


def name_verb(method):
    """The destructive verb at the start or the end of a method name, or None. A leading `do` is
    read past, as for the creating verbs (`doPrune`, `doDeleteBackup`)."""
    words = name_words(method)
    if len(words) > 1 and words[0] == "do":
        words = words[1:]
    if not words:
        return None
    for w in (words[0], words[-1]):
        if w in VERBS:
            return w
    return None


def clears_own_cache(method):
    """A call named for clearing a cache (`clearCache`, `clearCacheFiles`) whose PHP erases
    nothing itself and calls only code named for that cache."""
    words = name_words(method.name)
    if words[:2] != ["clear", "cache"] or words[2:] not in ([], ["files"]):
        return False
    others = method.other_calls
    return bool(others) and not method.erases and all("cache" in c.lower() for c in others)


def call_noun(method):
    """What a call that stops or restarts acts on, from its name: `all` (`doDownAll`), the
    container engine (`restartDocker`), or None."""
    words = name_words(method)
    if "all" in words:
        return "all"
    if words and words[-1] in ("docker", "podman", "containerd"):
        return "engine"
    return None


def service_verb(method):
    """A verb that stops or restarts, first in the name after a leading `do` (`restartDocker`,
    `doDownAll`), or None."""
    words = name_words(method)
    if len(words) > 1 and words[0] == "do":
        words = words[1:]
    return words[0] if words and words[0] in SERVICE else None


def creating_verb(method):
    """The creating or reading verb at the start or the end of a method name, or None. A leading
    `do` is read past: compose's `doFindFreePorts` finds, its `doImportExistingOne` imports."""
    words = name_words(method)
    if len(words) > 1 and words[0] == "do":
        words = words[1:]
    if not words:
        return None
    if words[0] in READING:
        # A reading verb only where a verb stands: first. At the end it is a noun
        # (`doCommandList` runs a command on a list of files).
        return words[0]
    for w in (words[0], words[-1]):
        if w in CREATING:
            return w
    return None


def classify(key, usages, method):
    """`usages`: the derive.Usage records of one call, over all pages that open. `method`: its
    php.Method, or None for a core picker call. Returns (destructive or None, task flag)."""
    if method is None:
        return None, False
    runs = [u for u in usages if u.use in ("run", "save")]
    reads_only = not runs
    reasons = []
    deletes = any(u.delete for u in usages)
    if deletes:
        reasons.append("a page deletes with it")
    if any(u.confirmed for u in usages):
        reasons.append("a page asks for confirmation before it runs")
    verb = name_verb(method.name)
    if verb == "clear" and clears_own_cache(method):
        # The plugin's own cache of lists, read again when it is gone (compose's clearCacheFiles).
        verb = None
    if verb:
        reasons.append(f'its name says "{verb}"')
    if method.erases:
        reasons.append(f"its PHP runs {', '.join(method.erases)}")
    page_task = any(u.task for u in runs)
    # A job that says it creates or reads is destructive only by another signal.
    creates = not reasons and creating_verb(method.name) is not None
    if creates:
        page_task = False
    elif page_task:
        reasons.append("a page runs it as a background job")
    elif method.task and not reads_only:
        reasons.append("its PHP starts a background job")
    task = method.task or any(u.task for u in usages)
    stops = service_verb(method.name)
    if stops and reasons and not verb and not method.erases and not deletes:
        # A call named for stopping or restarting: what it does is in its name. A job or a
        # declared question does not make it erase.
        kept = [r for r in reasons if "background job" not in r]
        return (
            {
                "kind": "service",
                "reasons": kept + [f'its name says "{stops}"', "its PHP erases nothing the tool can see"],
                "lost": service_lost(stops, call_noun(method.name)),
                "typeField": None,
                "typeName": None,
            },
            task,
        )
    if not reasons:
        return None, task
    if method.settings_only and not page_task:
        kind = "access"
        why = "its PHP only checks, reads and removes settings"
    else:
        kind = "data"
        if method.erases:
            why = "its PHP erases"
        elif page_task or method.task:
            why = "a background job can erase where it works, through code the tool cannot see"
        elif not method.found:
            why = "the tool cannot find its PHP"
        elif method.other_calls:
            shown = ", ".join(method.other_calls[:3])
            why = f"its PHP calls code the tool cannot follow ({shown})"
        else:
            why = "the tool cannot tell that it removes only settings"
    rows = [u.row_name for u in usages if u.row_name is not None]
    type_name = rows[0] if rows else None
    type_field = None
    if isinstance(type_name, dict):
        type_field = single_field(type_name["template"])
    elif isinstance(type_name, str) and type_name:
        type_name = None  # a fixed text names no row
    return (
        {
            "kind": kind,
            "reasons": reasons + [why],
            "lost": LOST[kind],
            "typeField": type_field if kind == "data" else None,
            "typeName": type_name if kind == "data" else None,
        },
        task,
    )


# Per request: the literal command a page passes to a general call.
_COMMAND_KEY = re.compile(r"^(command|cmd|action|subcommand|args)\d*$")
# Words that erase wherever they stand (`image prune`, `down -v`, `rm`).
_DATA_WORDS = {
    "rm", "rmi", "prune", "delete", "remove", "destroy", "wipe", "purge", "erase", "-v",
    "--volumes", "--rmi",
}
# Nouns before the verb (`container prune`, `image ls`).
_NOUNS = {"docker", "podman", "compose", "container", "image", "network", "volume", "system", "builder"}
_READ = {
    "logs", "inspect", "ps", "config", "stats", "top", "ls", "list", "images", "port", "version",
    "show", "cat", "events", "history", "info", "df",
}
_RUN = {"up", "start", "restart", "pull", "build", "init", "create", "tag", "push", "unpause"}
_NOUN_OF_CALL = ("container", "service", "pod")


def command_words(request):
    """The literal words of a request's command parameters, or None when it has none, or when
    one of them is not a literal (a template, a field's value)."""
    params = request.get("params")
    if not isinstance(params, dict):
        return None
    found, words = False, []
    for k, v in params.items():
        if not _COMMAND_KEY.match(k):
            continue
        if not isinstance(v, str):
            return None
        found = True
        words.extend(v.split())
    return words if found else None


def command_effect(words, method):
    """What one literal command does: (kind, verb, lost) with kind read, run, service or data,
    or None when the command is not one the tool knows."""
    lower = [w.lower() for w in words]
    if any(w in _DATA_WORDS for w in lower):
        return "data", next(w for w in lower if w in _DATA_WORDS), None
    verbs = [w for w in lower if not w.startswith("-") and w not in _NOUNS]
    if not verbs:
        return None
    verb = verbs[0]
    noun = next((w for w in name_words(method) if w in _NOUN_OF_CALL), None)
    if verb in _READ or verb.startswith("diff"):
        return "read", verb, None
    if verb in _RUN:
        if "--remove-orphans" in lower:
            return "service", verb, SERVICE_LOST["orphans"]
        return "run", verb, None
    if verb in ("stop", "down", "kill", "pause"):
        if verb == "down" and "--remove-orphans" in lower:
            return "service", verb, service_lost("down", noun)
        return "service", verb, service_lost(verb, noun)
    return None


def with_effects(config, calls):
    """A copy of a page config in which each request that passes a literal command to a call
    read as `service` or `data` carries that command's own reading (`effect`). The call's own
    reading stays the worst case; the renderer asks by the request's."""
    out = copy.deepcopy(config)

    def walk(node):
        if isinstance(node, dict):
            if isinstance(node.get("call"), str) and "params" in node:
                call = calls.get(node["call"])
                dz = call.get("destructive") if call else None
                words = command_words(node)
                if dz is not None and dz.get("kind") in ("service", "data") and words is not None:
                    found = command_effect(words, call["method"])
                    if found is not None:
                        kind, verb, lost = found
                        node["effect"] = {"kind": kind, "command": " ".join(words)[:200], "lost": lost}
            for v in node.values():
                walk(v)
        elif isinstance(node, list):
            for v in node:
                walk(v)

    walk(out)
    return out
