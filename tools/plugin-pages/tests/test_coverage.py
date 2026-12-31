# SPDX-License-Identifier: GPL-3.0-or-later
"""The parts that slice 6 opens (plugin contracts, section 3), on the synthetic plugin delta:
values in a link's query, and what keeps a page classic all the same."""

import os
import shutil
import tempfile
import unittest

from tests import HERE, TREE

from omv_atrium_ui_plugins import build, index, packages
from omv_atrium_ui_plugins.state import State

CORE = os.path.join(TREE, "openmediavault")
DELTA = os.path.join(HERE, "fixtures", "more-pages", "openmediavault-delta")
PACKAGE = "openmediavault-delta"


class CoverageBase(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="atrium-ui-coverage-")
        self.ctx = build.Context(packages.SourceTree.scan(CORE, DELTA), State(os.path.join(self.tmp, "state")))
        self.r = build.build(self.ctx, PACKAGE, "4.0.0-1")
        self.entry = self.r.entry or {}

    def tearDown(self):
        shutil.rmtree(self.tmp)

    def page(self, slug):
        return next(p for p in self.entry["pages"] if p["slug"] == slug)

    def action(self, slug, words):
        return next(a for a in self.page(slug)["config"]["actions"] if a.get("tooltip") == words)


class QueryTest(CoverageBase):
    def test_the_entry_matches_the_index_format(self):
        self.assertTrue(self.r.published)
        doc = index.make(self.ctx, [self.r])
        self.assertEqual([p["id"] for p in doc["plugins"]], ["delta"])

    def test_a_page_that_reads_its_query_opens_with_its_values(self):
        pg = self.page("resources-describe")
        self.assertTrue(pg["opensHere"], pg.get("why"))
        self.assertEqual(pg["param"], "name")
        # The namespace differs from row to row: the address carries it. The kind is the same
        # literal in every link: the page holds it, and the address never carries it.
        self.assertEqual(pg["query"], ["namespace"])
        self.assertEqual(pg["fixed"], {"kind": "thing"})
        self.assertEqual(
            pg["config"]["get"]["params"]["namespace"],
            {"template": [{"out": {"path": ["_routeQueryParams", "namespace"]}}]},
        )

    def test_a_link_keeps_only_the_values_its_page_takes_from_the_address(self):
        to = self.action("resources", "Describe")["execute"]["to"]
        self.assertEqual(to["page"], "resources-describe")
        self.assertEqual(to["item"], {"template": [{"out": {"path": ["_selected", 0, "name"]}}]})
        self.assertEqual(to["query"], {"namespace": {"template": [{"out": {"path": ["_selected", 0, "namespace"]}}]}})

    def test_a_page_that_no_link_gives_its_values_stays_classic(self):
        pg = self.page("orphan")
        self.assertFalse(pg["opensHere"])
        self.assertIn("it reads a value of its address that no link of this plugin gives", pg["why"])

    def test_a_page_that_reads_the_whole_query_stays_classic(self):
        pg = self.page("whole")
        self.assertFalse(pg["opensHere"])
        self.assertIn("it reads the whole query of its address", pg["why"])

    def test_a_link_with_values_to_a_classic_page_keeps_its_page_classic(self):
        # "elsewhere" links to "whole" with a query, and "whole" stays classic: its classic
        # address cannot carry the values, so "elsewhere" stays classic too, as for an item.
        pg = self.page("elsewhere")
        self.assertFalse(pg["opensHere"])
        self.assertIn("it links to the page whole, which does not open here", pg["why"])


class CodePageTest(CoverageBase):
    def test_a_code_page_opens_as_a_text_page_in_its_language(self):
        pg = self.page("resources-view")
        self.assertTrue(pg["opensHere"], pg.get("why"))
        self.assertEqual(pg["kind"], "text")
        self.assertEqual(pg["config"]["code"], "yaml")
        self.assertEqual(pg["config"]["get"]["call"], "Delta.view")
        self.assertEqual(pg["config"]["get"]["format"], {"template": [{"out": {"filter": "safe", "value": {"path": ["manifest"]}, "args": []}}]})
        self.assertTrue(pg["config"]["copy"])
        self.assertIsNone(self.r.calls["Delta.view"]["destructive"])

    def test_a_language_it_does_not_know_keeps_the_page_classic(self):
        pg = self.page("script")
        self.assertFalse(pg["opensHere"])
        self.assertIn("it shows code in the language brainfuck, which Atrium UI does not know", pg["why"])


class FilterTest(CoverageBase):
    def test_a_list_that_joins_its_labels_opens(self):
        pg = self.page("resources")
        self.assertTrue(pg["opensHere"], pg.get("why"))
        t = pg["config"]["store"]["transform"]["labels"]["template"][0]["out"]
        self.assertEqual((t["filter"], t["args"][0]), ("map", {"lit": "join"}))
        self.assertEqual(t["value"]["filter"], "entries")

    def test_a_column_whose_value_names_its_kind_opens(self):
        cols = {c["prop"]: c for c in self.page("resources")["config"]["columns"]}
        self.assertEqual(cols["load"]["cell"], "shapeShifter")


class CopyTest(CoverageBase):
    def test_a_request_that_copies_its_answer_opens(self):
        req = self.action("resources", "Copy map")["execute"]["request"]
        self.assertEqual(req["call"], "Delta.exportMap")
        self.assertEqual(
            req["copy"],
            {"template": [{"out": {"filter": "safe", "value": {"path": ["_response", "text"]}, "args": []}}]},
        )
        self.assertIsNone(self.r.calls["Delta.exportMap"]["destructive"])

    def test_only_the_copied_text_may_read_the_answer(self):
        from omv_atrium_ui_plugins import template

        with self.assertRaises(template.Unsupported):
            template.compile_template("{{ _response.text }}")


class LoopTest(CoverageBase):
    def test_a_column_with_a_loop_opens(self):
        cols = {c["prop"]: c for c in self.page("resources")["config"]["columns"]}
        nodes = cols["ports"]["cellConfig"]["template"]["template"]
        self.assertEqual((nodes[0]["for"], nodes[0]["in"]), ("port", {"path": ["ports"]}))


class GraphTest(CoverageBase):
    """Graph pages (OMV's rrdPage; UI-10, owner 2026-12-21)."""

    def test_a_graph_page_with_fixed_names_opens(self):
        pg = self.page("graphs")
        self.assertTrue(pg["opensHere"], pg.get("why"))
        self.assertEqual(pg["kind"], "graph")
        self.assertEqual(
            pg["config"]["graphs"],
            [{"name": "delta-load", "label": "Load"}, {"name": "delta_rate", "label": "Rate"}],
        )
        # A graph page makes no call of the plugin: the image is the core Rrd.getGraph.
        self.assertNotIn("Rrd.getGraph", self.r.calls)

    def test_a_graph_page_and_its_menu_entry_go_by_the_same_graphs_name(self):
        # Beside the plugin's other pages named "Delta", the title and the menu say "Delta graphs".
        self.assertEqual(self.page("graphs")["title"], "Delta graphs")
        entry = next(m for m in self.entry["menu"] if m["page"] == "graphs")
        self.assertEqual(entry["text"], "Delta graphs")
        # A classic graph page keeps its own name.
        self.assertEqual(self.page("badgraph")["title"], "Bad graph")

    def test_a_graph_name_with_other_characters_keeps_the_page_classic(self):
        pg = self.page("badgraph")
        self.assertFalse(pg["opensHere"])
        self.assertEqual(pg["why"], ["a graph whose name is not only letters, digits, - and _ (UI-10)"])

    def test_graphs_named_from_a_call_keep_the_page_classic(self):
        pg = self.page("diskgraphs")
        self.assertFalse(pg["opensHere"])
        self.assertIn("a graph's name must be fixed in the plugin (UI-10)", pg["why"][0])


class CoreLinkTest(CoverageBase):
    """Links to the interface's own pages (UI-3, owner 2026-12-21)."""

    def test_a_link_to_a_core_page_opens_its_route(self):
        buttons = self.page("account")["config"]["buttons"]
        self.assertEqual(buttons[0]["execute"], {"type": "link", "to": {"core": "/usermgmt/users"}})

    def test_a_cancel_to_a_core_page_the_interface_does_not_have_is_left_out(self):
        pg = self.page("account")
        self.assertTrue(pg["opensHere"], pg.get("why"))
        self.assertEqual([b["kind"] for b in pg["config"]["buttons"]], ["button"])
        notes = [n for c in self.r.checks for n in c[2]]
        self.assertIn(
            "the page account opens here, but its button Cancel is left out: it leads to /account, which Atrium UI does not have",
            notes,
        )

    def test_a_column_width_is_looks_only_and_dropped(self):
        pg = self.page("people")
        self.assertTrue(pg["opensHere"], pg.get("why"))
        col = pg["config"]["columns"][0]
        self.assertNotIn("minWidth", col)
        self.assertNotIn("maxWidth", col)

    def test_an_item_link_to_a_core_page_takes_the_same_item(self):
        acts = self.page("people")["config"]["actions"]
        self.assertEqual(
            acts[0]["execute"]["to"],
            {"core": "/usermgmt/users/$name", "item": {"template": [{"out": {"path": ["_selected", 0, "name"]}}]}},
        )
        # A trailing slash names the same page.
        self.assertEqual(acts[1]["execute"]["to"], {"core": "/usermgmt/groups"})

    def test_an_action_to_a_core_page_the_interface_does_not_have_keeps_the_page_classic(self):
        pg = self.page("away")
        self.assertFalse(pg["opensHere"])
        self.assertEqual(pg["why"], ["it links to a page outside this plugin"])


class ServicePageTest(CoverageBase):
    """A form button to the service's own web page (UI-3, owner 2026-12-31)."""

    def test_https_when_a_field_holds_a_value(self):
        pg = self.page("web")
        self.assertTrue(pg["opensHere"], pg.get("why"))
        button = pg["config"]["buttons"][0]
        self.assertEqual(button["execute"], {"type": "servicePage", "port": "port", "httpsWhen": "usetls"})
        self.assertEqual((button["label"], button["enabled"]["op"]), ("Open UI", "truthy"))

    def test_a_literal_scheme(self):
        pg = self.page("plainweb")
        self.assertTrue(pg["opensHere"], pg.get("why"))
        self.assertEqual(pg["config"]["buttons"][0]["execute"], {"type": "servicePage", "port": "port", "https": False})

    def test_a_port_that_is_not_a_number_field_keeps_the_page_classic(self):
        pg = self.page("textweb")
        self.assertFalse(pg["opensHere"])
        self.assertIn("a port that is not a number field of the form", pg["why"][0])

    def test_another_host_keeps_the_page_classic(self):
        pg = self.page("otherweb")
        self.assertFalse(pg["opensHere"])
        self.assertIn("(UI-3, UI-7)", pg["why"][0])
