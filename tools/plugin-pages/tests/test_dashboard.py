# SPDX-License-Identifier: GPL-3.0-or-later
"""A plugin's dashboard items (plugin contracts, section 3.7): which widgets open, which stay in the
classic interface and why, and the calls the items add to the index."""

import os
import shutil
import tempfile
import textwrap
import unittest

from tests import TREE

from omv_atrium_ui_plugins import build, index, jsonschema, packages, template

ALPHA = "openmediavault-alpha"
BOARD = "usr/share/openmediavault/workbench/dashboard.d"

WIDGETS = {
    "gauge": """
        id: 11111111-1111-4111-8111-111111111111
        title: _("Alpha load")
        description: _("The load.")
        type: chart
        reloadPeriod: 2000
        chart:
          type: gauge
          maxHeight: "150px"
          min: 0
          max: 100
          request:
            service: Alpha
            method: getStats
          label:
            formatter: template
            formatterConfig: "{{ value | tofixed(0) }} %"
          dataConfig:
            - label: _("Load")
              prop: load
              backgroundColor: "#4cd964"
    """,
    "table": """
        id: 22222222-2222-4222-8222-222222222222
        title: _("Alpha jobs")
        type: datatable
        permissions:
          role: [admin]
        datatable:
          columns:
            - name: _("Name")
              prop: name
              flexGrow: 1
            - name: _("Note")
              prop: note
              cellTemplateName: html
          store:
            proxy:
              service: Alpha
              get:
                method: getJobList
                params:
                  start: 0
                  limit: 25
    """,
    "tiles": """
        id: 33333333-3333-4333-8333-333333333333
        title: _("Alpha volumes")
        type: grid
        grid:
          item:
            content: '{{ name }}<br>{{ size | binaryunit }}'
            class: 'omv-text-center {% if ok %}omv-background-color-pair-success{% else %}omv-background-color-pair-error{% endif %}'
            url: '/services/alpha/volumes'
          store:
            proxy:
              service: Alpha
              get:
                method: getVolumeList
                params:
                  start: 0
                  limit: 25
            filters:
              - operator: ne
                arg0:
                  prop: name
                arg1: "spare"
    """,
    "graph": """
        id: 44444444-4444-4444-8444-444444444444
        title: _("Alpha history")
        type: rrd
        rrd:
          kind: exec-alpha
          period: week
    """,
    "bad-graph": """
        id: 55555555-5555-4555-8555-555555555555
        title: _("Alpha bad graph")
        type: rrd
        rrd:
          kind: "../alpha"
    """,
    "text": """
        id: 66666666-6666-4666-8666-666666666666
        title: _("Alpha text")
        type: text
        text:
          request:
            service: Alpha
            method: getStats
    """,
    "not-a-read": """
        id: 77777777-7777-4777-8777-777777777777
        title: _("Alpha run")
        type: value
        value:
          title: _("Run")
          value: "{{ x }}"
          request:
            service: Alpha
            method: runJob
    """,
    "doughnut": """
        id: 88888888-8888-4888-8888-888888888888
        title: _("Alpha parts")
        type: chart
        chart:
          type: doughnut
          request:
            service: Alpha
            method: getStats
          dataConfig:
            - label: _("A")
              prop: a
    """,
    "unknown-filter": """
        id: 99999999-9999-4999-8999-999999999999
        title: _("Alpha hashed")
        type: value
        value:
          value: "{{ name | md5 }}"
          request:
            service: Alpha
            method: getStats
    """,
    "twice": """
        id: 11111111-1111-4111-8111-111111111111
        title: _("Alpha load again")
        type: rrd
        rrd:
          kind: exec-alpha
    """,
    "from-a-file": """
        id: aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa
        title: _("Alpha links")
        type: grid
        grid:
          item:
            title: "{{ name }}"
          store:
            url: "/assets/alpha.json"
    """,
    "other-service": """
        id: bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb
        title: _("Alpha disks")
        type: value
        value:
          value: "{{ x }}"
          request:
            service: Smart
            method: getList
    """,
    "wrong-values": """
        id: cccccccc-cccc-4ccc-8ccc-cccccccccccc
        title: _("Alpha wrong")
        type: datatable
        datatable:
          columns:
            - name: _("Name")
              prop: name
          store:
            proxy:
              service: Alpha
              get:
                method: getJobList
                params:
                  start: "first"
    """,
    # openmediavault 8.10 and later: the data in `dataSource`, a span in `cols`.
    "source-gauge": """
        id: dddddddd-dddd-4ddd-8ddd-dddddddddddd
        title: _("Alpha battery")
        type: chart
        cols: 2
        dataSource:
          kind: request
          service: Alpha
          method: getStats
        chart:
          type: advanced-gauge
          min: 0
          max: 100
          dataConfig:
            - label: _("Charge")
              prop: charge
              backgroundColor: "#4cd964"
    """,
    "source-tiles": """
        id: eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee
        title: _("Alpha devices")
        type: grid
        dataSource:
          kind: datastore
          proxy:
            service: Alpha
            get:
              method: getVolumeList
              params:
                start: 0
                limit: -1
          sorters:
            - prop: name
              dir: asc
        grid:
          item:
            title: '{{ name }}'
            content: '{{ state }}'
    """,
    "live-reply": """
        id: 12121212-1212-4121-8121-121212121212
        title: _("Alpha load live")
        type: livechart
        reloadPeriod: 30000
        dataSource:
          kind: request
          service: Alpha
          method: getStats
        livechart:
          series:
            - prop: load
              color: "#5dacdf"
              label: _("Load")
          chart:
            window: 300
            min: 0
            max: 100
            ticks:
              value: '{{ value | tofixed(0) }}%'
    """,
    "live-rows": """
        id: 13131313-1313-4131-8131-131313131313
        title: _("Alpha volume traffic")
        type: livechart
        dataSource:
          kind: datastore
          proxy:
            service: Alpha
            get:
              method: getVolumeList
        livechart:
          keyProp: name
          subTitle: '<strong>{{ name }}</strong>'
          series:
            - prop: read_bytes
              kind: counter
              plot: above
              label: _("Read")
            - prop: busy
              kind: ratio
              per: total
              scale: 100
              plot: below
              label: _("Busy")
              text: '{{ note }}'
          chart:
            ticks:
              value: '{{ value | binaryunit }}/s'
          selection:
            mode: auto
            hysteresis: 2
          selectable: true
    """,
    "live-service": """
        id: 14141414-1414-4141-8141-141414141414
        title: _("Alpha system live")
        type: livechart
        dataSource:
          kind: service
          name: system-information
        livechart:
          series:
            - prop: cpu
              label: _("CPU")
    """,
    "source-service": """
        id: ffffffff-ffff-4fff-8fff-ffffffffffff
        title: _("Alpha system")
        type: value
        dataSource:
          kind: service
          name: system-information
        value:
          value: "{{ hostname }}"
    """,
}


def write_widgets(root):
    folder = os.path.join(root, ALPHA, BOARD)
    os.makedirs(folder, exist_ok=True)
    for name, body in WIDGETS.items():
        data = textwrap.indent(textwrap.dedent(body).strip(), "  ")
        with open(os.path.join(folder, f"alpha-{name}.yaml"), "w", encoding="utf-8") as fh:
            fh.write(f'version: "1.0"\ntype: dashboard-widget\ndata:\n{data}\n')


class DashboardItemsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix="atrium-ui-dashboard-")
        root = os.path.join(cls.tmp, "tree")
        shutil.copytree(TREE, root)
        write_widgets(root)
        cls.ctx = build.Context(packages.SourceTree.scan(root), None)
        versions = dict(cls.ctx.source.plugins())
        cls.res = build.build(cls.ctx, ALPHA, versions[ALPHA])
        cls.items = {i["title"]: i for i in cls.res.items}
        cls.classic = {c["title"]: c for c in cls.res.classic_items}

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.tmp)

    def test_the_drawable_widgets_open(self):
        self.assertEqual(
            {t: i["kind"] for t, i in self.items.items()},
            {
                "Alpha load": "gauge",
                "Alpha jobs": "table",
                "Alpha volumes": "tiles",
                "Alpha history": "graph",
                "Alpha battery": "gauge",
                "Alpha devices": "tiles",
                "Alpha load live": "live",
                "Alpha volume traffic": "live",
            },
        )

    def test_a_gauge_keeps_its_range_parts_and_words(self):
        g = self.items["Alpha load"]
        self.assertEqual(g["config"]["call"], "Alpha.getStats")
        self.assertEqual((g["config"]["min"], g["config"]["max"]), (0, 100))
        self.assertEqual(g["config"]["parts"], [{"label": "Load", "prop": "load"}])
        self.assertIn("template", g["config"]["figure"])
        # A reload under the floor reads every five seconds; the colour goes.
        self.assertEqual(g["reloadSeconds"], 5)
        self.assertNotIn("#4cd964", str(g))

    def test_a_table_takes_its_columns_and_role(self):
        t = self.items["Alpha jobs"]
        self.assertEqual([c["cell"] for c in t["config"]["columns"]], ["text", "html"])
        self.assertEqual(t["roles"], ["admin"])
        self.assertEqual(t["reloadSeconds"], 10)

    def test_tiles_have_a_line_for_each_break_and_drop_their_link(self):
        t = self.items["Alpha volumes"]
        self.assertEqual(len(t["config"]["lines"]), 2)
        self.assertIn("template", t["config"]["tone"])
        self.assertEqual(t["config"]["filter"][0]["op"], "ne")
        self.assertEqual(t["notes"], ["its tiles' links are left out (UI-3)"])
        self.assertNotIn("/services/alpha/volumes", str(t))

    def test_a_graph_is_for_administrators_with_its_period(self):
        g = self.items["Alpha history"]
        self.assertEqual(g["config"], {"graph": "exec-alpha", "period": "week"})
        self.assertEqual(g["roles"], ["admin"])
        self.assertEqual(g["reloadSeconds"], 60)

    def test_a_data_source_reads_as_the_settings_did(self):
        g = self.items["Alpha battery"]
        self.assertEqual(g["config"]["call"], "Alpha.getStats")
        self.assertEqual(g["config"]["parts"], [{"label": "Charge", "prop": "charge"}])
        t = self.items["Alpha devices"]
        self.assertEqual(t["config"]["store"]["call"], "Alpha.getVolumeList")
        self.assertEqual(t["config"]["store"]["sorters"][0]["prop"], "name")

    def test_a_live_chart_of_one_reply_keeps_its_series_range_and_words(self):
        c = self.items["Alpha load live"]
        self.assertEqual(c["reloadSeconds"], 30)
        cfg = c["config"]
        self.assertEqual((cfg["source"], cfg["call"]), ("reply", "Alpha.getStats"))
        self.assertEqual((cfg["min"], cfg["max"], cfg["window"]), (0, 100, 300))
        self.assertEqual(cfg["series"][0]["kind"], "value")
        self.assertIn("template", cfg["figure"])
        self.assertNotIn("#5dacdf", str(c))

    def test_a_live_chart_of_a_list_picks_an_entry_by_its_key(self):
        c = self.items["Alpha volume traffic"]
        self.assertEqual(c["reloadSeconds"], 5)
        cfg = c["config"]
        self.assertEqual((cfg["source"], cfg["key"]), ("rows", "name"))
        self.assertEqual(cfg["store"]["call"], "Alpha.getVolumeList")
        busy = cfg["series"][1]
        self.assertEqual((busy["kind"], busy["per"], busy["scale"], busy["below"]), ("ratio", "total", 100, True))
        self.assertEqual(cfg["selection"], {"fixed": None, "window": 300, "hysteresis": 2})
        self.assertTrue(cfg["selectable"])
        self.assertNotIn("strong", str(cfg["subtitle"]))

    def test_what_stays_classic_says_why(self):
        why = {t: c["why"][0] for t, c in self.classic.items()}
        self.assertIn("UI-10", why["Alpha bad graph"])
        self.assertIn("markup", why["Alpha text"])
        self.assertIn("not a read", why["Alpha run"])
        self.assertIn("doughnut", why["Alpha parts"])
        self.assertIn("template", why["Alpha hashed"])
        self.assertIn("taken", why["Alpha load again"])
        self.assertIn("file", why["Alpha links"])
        self.assertIn("another package", why["Alpha disks"])
        self.assertIn("do not match", why["Alpha wrong"])
        self.assertIn("service", why["Alpha system"])
        self.assertIn("service", why["Alpha system live"])

    def test_the_items_calls_join_the_index_with_their_ids(self):
        calls = self.res.calls
        self.assertIn("11111111-1111-4111-8111-111111111111", calls["Alpha.getStats"]["dashboardItems"])
        self.assertTrue(calls["Alpha.getStats"]["readonly"])
        self.assertEqual(calls["Alpha.getJobList"]["dashboardItems"], ["22222222-2222-4222-8222-222222222222"])
        self.assertNotIn("Alpha.runJob", {k for k, c in calls.items() if c.get("dashboardItems")})
        self.assertNotIn("Smart.getList", calls)

    def test_the_index_holds_the_items_and_matches_its_format(self):
        doc = index.make(self.ctx, [self.res])
        entry = doc["plugins"][0]
        self.assertEqual(len(entry["dashboard"]["items"]), 8)
        self.assertEqual(len(entry["dashboard"]["classic"]), 11)
        self.assertEqual(jsonschema.errors(jsonschema.load("plugin-index.schema.json"), doc), [])

    def test_the_summary_names_the_items(self):
        summary = index.summary([self.res])[ALPHA]["dashboard"]
        self.assertIn("gauge: Alpha load", summary["opens"])
        self.assertIn("Alpha text", summary["classic"])

    def test_an_item_id_taken_by_another_plugin_stays_classic(self):
        doc = index.make(self.ctx, [self.res, self.res_copy()])
        second = doc["plugins"][1]["dashboard"]
        self.assertEqual(second["items"], [])
        self.assertIn("another plugin", second["classic"][-1]["why"][0])

    def res_copy(self):
        versions = dict(self.ctx.source.plugins())
        other = build.build(self.ctx, ALPHA, versions[ALPHA])
        other.entry = dict(other.entry, id="alpha-copy", package="openmediavault-alpha-copy")
        return other


class TemplateFiltersTest(unittest.TestCase):
    def test_slice_and_a_fixed_duration_compile(self):
        nodes = template.compile_template("{{ status | slice(0, 3) }} {{ t | duration('mmm[m]ss[s]') }}")
        self.assertEqual(nodes[0]["out"]["filter"], "slice")
        self.assertEqual(nodes[2]["out"]["filter"], "duration")

    def test_a_duration_in_another_format_is_refused(self):
        with self.assertRaises(template.Unsupported):
            template.compile_template("{{ t | duration(fmt) }}")
        with self.assertRaises(template.Unsupported):
            template.compile_template("{{ t | duration('YYYY') }}")


if __name__ == "__main__":
    unittest.main()
