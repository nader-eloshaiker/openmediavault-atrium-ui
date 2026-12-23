# SPDX-License-Identifier: GPL-3.0-or-later
"""The parts that slice 8 opens (plugin contracts, section 3.5), on the synthetic plugin epsilon,
cut from the parts of the compose plugin's pages: html columns, code and folder fields, the group
picker, empty modifiers, a misspelt condition, links that are left out, a job that goes back to its
own page, and the readings of a job's name."""

import os
import shutil
import tempfile
import unittest

from tests import HERE, TREE

from omv_atrium_ui_plugins import build, classify, index, packages, php
from omv_atrium_ui_plugins.state import State

CORE = os.path.join(TREE, "openmediavault")
EPSILON = os.path.join(HERE, "fixtures", "compose-like", "openmediavault-epsilon")
PACKAGE = "openmediavault-epsilon"


class ComposeBase(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="atrium-ui-compose-")
        self.ctx = build.Context(packages.SourceTree.scan(CORE, EPSILON), State(os.path.join(self.tmp, "state")))
        self.r = build.build(self.ctx, PACKAGE, "5.0.0-1")
        self.entry = self.r.entry or {}

    def tearDown(self):
        shutil.rmtree(self.tmp)

    def page(self, slug):
        return next(p for p in self.entry["pages"] if p["slug"] == slug)

    def field(self, slug, name):
        def flat(fields):
            for f in fields:
                yield f
                yield from flat(f.get("fields", []))

        return next(f for f in flat(self.page(slug)["config"]["fields"]) if f.get("name") == name)

    def notes(self):
        return list(self.r.checks[3][2])


class PagesTest(ComposeBase):
    def test_the_entry_matches_the_index_format(self):
        self.assertTrue(self.r.published)
        doc = index.make(self.ctx, [self.r])
        self.assertEqual([p["id"] for p in doc["plugins"]], ["epsilon"])

    def test_an_html_column_opens_and_is_drawn_as_its_text(self):
        pg = self.page("stacks")
        self.assertTrue(pg["opensHere"], pg.get("why"))
        cols = {c["prop"]: c["cell"] for c in pg["config"]["columns"]}
        self.assertEqual(cols["ports"], "html")

    def test_a_code_field_keeps_its_language_and_its_checks(self):
        f = self.field("stacks-edit", "body")
        self.assertEqual(f["type"], "codeEditor")
        self.assertEqual(f["language"], "yaml")
        self.assertEqual(f["validators"], {"required": True})
        self.assertNotIn("lineNumbers", f)

    def test_a_code_field_in_another_language_keeps_its_page_classic(self):
        pg = self.page("badcode")
        self.assertFalse(pg["opensHere"])
        self.assertIn("it edits code in the language lua, which Atrium UI does not know", pg["why"])

    def test_a_folder_field_names_where_it_browses_and_the_chooser_call(self):
        f = self.field("stacks-edit", "path")
        self.assertEqual(f["type"], "folderBrowser")
        self.assertEqual((f["dirType"], f["dirRefIdField"], f["picker"]), ("mntent", "rootfsref", "folder"))
        call = self.entry["calls"]["FolderBrowser.get"]
        self.assertEqual(call["picker"], "folder")
        self.assertTrue(call["readonly"])
        self.assertIsNone(call["destructive"])
        self.assertEqual(sorted(call["request"]["required"]), ["path", "type", "uuid"])

    def test_a_folder_field_whose_place_is_not_a_field_keeps_its_page_classic(self):
        pg = self.page("badfolder")
        self.assertFalse(pg["opensHere"])
        self.assertIn("a folder field whose place is not a field of its form", pg["why"])

    def test_the_groups_are_a_core_picker(self):
        f = self.field("stacks-edit", "group")
        self.assertEqual(f["picker"], "group")
        call = self.entry["calls"]["UserMgmt.enumerateAllGroups"]
        self.assertEqual(call["picker"], "group")
        self.assertTrue(call["readonly"])

    def test_a_filterable_select_opens_without_its_search_box(self):
        # OMV 8.9's `filterable` only adds a search box over the options (the OneDrive plugin's
        # user picker uses it); the select offers the same choices without it.
        pg = self.page("stacks-edit")
        self.assertTrue(pg["opensHere"], pg.get("why"))
        self.assertNotIn("filterable", self.field("stacks-edit", "group"))

    def test_empty_modifiers_are_no_modifiers(self):
        container = next(f for f in self.page("stacks-edit")["config"]["fields"] if f["type"] == "container")
        self.assertNotIn("modifiers", container)

    def test_a_misspelt_condition_is_never_true_as_in_openmediavault(self):
        f = self.field("stacks-edit", "podman")
        self.assertEqual(f["modifiers"][0]["constraint"], {"op": "not", "args": [{"value": True}]})
        self.assertIn('the page stacks-edit opens here, but its condition "truty" is read as never true, as openmediavault reads it', self.notes())

    def test_a_download_link_and_a_link_to_another_site_are_left_out(self):
        actions = self.page("stacks")["config"]["actions"]
        self.assertNotIn("Download log", [a.get("tooltip") for a in actions])
        # The Docs menu held only a link to another site: it is left out whole.
        self.assertNotIn("menu", [a["kind"] for a in actions])
        notes = self.notes()
        self.assertTrue(any('its action "Download log" is left out' in n and "(UI-4)" in n for n in notes), notes)
        self.assertTrue(any('its action "Wiki" is left out: it leads to another site' in n for n in notes), notes)

    def test_a_job_that_goes_back_to_its_own_page_opens(self):
        act = next(a for a in self.page("stacks")["config"]["actions"] if a.get("tooltip") == "Import")
        self.assertEqual(act["execute"]["type"], "task")

    def test_a_job_that_goes_to_another_page_keeps_its_page_classic(self):
        pg = self.page("away")
        self.assertFalse(pg["opensHere"])
        self.assertIn("a background job that goes to another page when it ends", pg["why"])


class ReadingTest(ComposeBase):
    def kind(self, key):
        d = self.entry["calls"][key]["destructive"]
        return None if d is None else d["kind"]

    def test_a_job_named_for_finding_or_importing_is_not_destructive(self):
        self.assertIsNone(self.kind("Epsilon.doFindFreePorts"))
        self.assertIsNone(self.kind("Epsilon.doImportFolder"))

    def test_a_job_with_list_as_its_last_word_is_still_a_job(self):
        # `doCommandList` runs a command (down) on a list of files: "list" there is a noun.
        self.assertEqual(self.kind("Epsilon.doCommandList"), "data")

    def test_another_signal_wins_over_a_creating_name(self):
        # `doPull` runs `docker image prune`: the erasing command keeps it destructive.
        self.assertEqual(self.kind("Epsilon.doPull"), "data")

    def test_a_lone_prune_word_without_a_container_tool_is_a_setting(self):
        self.assertIsNone(self.kind("Epsilon.setStack"))
        self.assertIsNone(self.kind("Epsilon.getStack"))

    def test_the_verbs_after_a_leading_do(self):
        self.assertEqual(classify.creating_verb("doFindFreePorts"), "find")
        self.assertEqual(classify.creating_verb("doImportExistingOne"), "import")
        self.assertIsNone(classify.creating_verb("doCommandList"))
        self.assertIsNone(classify.creating_verb("doDockerVolumeCmd"))
        self.assertEqual(classify.name_verb("doPrune"), "prune")
        self.assertEqual(classify.name_verb("doDeleteBackup"), "delete")

    def test_a_container_tool_word_with_the_tool_is_an_erase(self):
        src = "<?php\nclass A { public function getName() { return 'A'; } public function initialize() { $this->registerMethod('x'); $this->registerMethod('y'); }\n public function x($p, $c) { $cmd = ['docker', 'volume', 'prune']; }\n public function y($p, $c) { $keys = ['backup', 'prune']; } }"
        svc = php.read_services(src)[0]
        self.assertEqual(svc.methods["x"].erases, ["a container tool's remove"])
        self.assertEqual(svc.methods["y"].erases, [])


if __name__ == "__main__":
    unittest.main()


class CommandTest(ComposeBase):
    """A general call that runs the command a page passes as a literal: each request gets that
    command's own reading (`effect`), and the call keeps the worst case."""

    def effects(self):
        out = {}

        def walk(node, label):
            if isinstance(node, dict):
                label = node.get("tooltip", node.get("label", label))
                if "effect" in node:
                    out[label] = node["effect"]
                for v in node.values():
                    walk(v, label)
            elif isinstance(node, list):
                for v in node:
                    walk(v, label)

        walk(self.page("stacks")["config"], None)
        return out

    def test_the_call_keeps_the_worst_case(self):
        self.assertEqual(self.entry["calls"]["Epsilon.doContainerCommand"]["destructive"]["kind"], "data")

    def test_each_literal_command_reads_as_what_it_does(self):
        e = self.effects()
        self.assertEqual((e["logs"]["kind"], e["logs"]["command"], e["logs"]["lost"]), ("read", "logs --follow", None))
        self.assertEqual(e["restart"]["kind"], "run")
        self.assertEqual(e["init"]["kind"], "run")
        self.assertEqual(e["stop"]["kind"], "service")
        self.assertEqual(e["stop"]["lost"], "The container stops. Nothing is erased, and it can be started again.")
        self.assertEqual(e["remove"]["kind"], "data")
        self.assertEqual(e["down with volumes"]["kind"], "data")
        # A list of stacks taken down: service, and its words say what stops.
        self.assertEqual(e["down"]["kind"], "service")
        self.assertIn("Volumes and the files on the NAS stay.", e["down"]["lost"])

    def test_a_command_the_tool_does_not_know_or_a_value_keeps_the_call_kind(self):
        e = self.effects()
        self.assertNotIn("exec", e)
        self.assertNotIn("typed", e)

    def test_a_job_that_only_reads_gets_no_effect(self):
        # doFindFreePorts is not destructive: there is nothing to make milder.
        self.assertNotIn("Find free ports", self.effects())


class CallKindTest(ComposeBase):
    def kind(self, key):
        dz = self.entry["calls"][key]["destructive"]
        return None if dz is None else dz["kind"]

    def test_a_restart_is_service_even_with_a_question(self):
        self.assertEqual(self.kind("Epsilon.restartEngine"), "service")
        self.assertIn("Nothing is erased", self.entry["calls"]["Epsilon.restartEngine"]["destructive"]["lost"])

    def test_clearing_a_cache_and_a_tag_job_are_not_destructive(self):
        self.assertIsNone(self.kind("Epsilon.clearCacheFiles"))
        self.assertIsNone(self.kind("Epsilon.doTag"))

    def test_service_words(self):
        self.assertEqual(classify.service_verb("doDownAll"), "down")
        self.assertEqual(classify.service_verb("restartDocker"), "restart")
        self.assertIsNone(classify.service_verb("containerRestart"))
        self.assertEqual(
            classify.command_effect(["image", "prune", "--all"], "doPrune")[0], "data"
        )
        self.assertEqual(classify.command_effect(["up", "-d", "--remove-orphans"], "doCommand")[0], "service")
        self.assertEqual(classify.command_effect(["diffc"], "doGit")[0], "read")
        self.assertIsNone(classify.command_effect(["exec"], "doCommand"))
