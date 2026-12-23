# SPDX-License-Identifier: GPL-3.0-or-later
"""Which calls are destructive, and their kind (plugin contracts, section 3.2).

A call is destructive when a page deletes or confirms with it, its name says so, its PHP erases,
or it runs as a background job. A background job whose name says it creates or reads (a pull, an
import, a scan) is not destructive by being a job alone: only another of the signals makes it so.
A destructive call whose PHP only checks, reads and removes
configuration objects is `access`; every other one is `data`. When the tool is not sure, `data`
wins: a wrong guess costs one typed name, never a lost file.
"""

import re

from .template import single_field

VERBS = ("delete", "remove", "destroy", "wipe", "purge", "format", "reset", "clear", "restore", "rollback", "prune", "erase")

# A background job named with one of these adds or reads; it erases nothing by being a job.
CREATING = ("pull", "add", "create", "install", "download", "build", "scan", "check", "refresh", "import", "backup")
# A background job whose name starts with one of these only reads and shows (compose's
# doFindFreePorts).
READING = ("find", "get", "list", "enumerate", "show", "inspect", "stats", "logs", "preview")

LOST = {
    "access": "Only its settings are removed.",
    "data": "This may erase data that cannot be recovered.",
}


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
    if any(u.delete for u in usages):
        reasons.append("a page deletes with it")
    if any(u.confirmed for u in usages):
        reasons.append("a page asks for confirmation before it runs")
    verb = name_verb(method.name)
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
