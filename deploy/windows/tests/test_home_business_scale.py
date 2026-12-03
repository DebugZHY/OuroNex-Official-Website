"""Enterprise demos and the business flow's static delivery fallback."""

import json
import unittest
from pathlib import Path
from urllib.parse import urlsplit

from test_home_content import descendants, elements, find_by_id, has_class, normalised_text, parse
from test_home_styles import find_rules, media_block, squash

ROOT = Path(__file__).resolve().parents[3]


class BusinessFlowTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.page = parse((ROOT / 'index.html').read_text(encoding='utf-8'))
        cls.business = find_by_id(cls.page, 'business')
        cls.application = find_by_id(cls.page, 'application')
        cls.home_copy = json.loads((ROOT / 'assets/i18n/home.json').read_text(encoding='utf-8'))
        cls.public_paths = {entry['path'] for entry in json.loads(
            (ROOT / 'package-manifest.json').read_text(encoding='utf-8'))['files']}

    def test_static_flow_explains_entry_decision_delivery_and_output(self):
        fallback, = [node for node in descendants(self.business) if 'data-flow-fallback' in node['attrs']]
        entry, fan_in, gate, fan_out, lanes, delivery = elements(fallback)
        self.assertTrue(has_class(entry, 'flow-stage--entry'))
        self.assertTrue(has_class(lanes, 'flow-stage--lane'))
        self.assertTrue(has_class(gate, 'flow-band'))
        self.assertTrue(has_class(delivery, 'flow-final'))
        for stage in (entry, lanes):
            self.assertEqual([child['tag'] for child in elements(stage)], ['article'] * 3)
            for card in elements(stage):
                self.assertEqual(len([child for child in elements(card) if child['tag'] == 'h3']), 1)
        for fan in (fan_in, fan_out):
            self.assertEqual(fan['attrs'].get('aria-hidden'), 'true')
        self.assertIn('SIDA', normalised_text(delivery))
        logo, = [node for node in elements(delivery) if node['tag'] == 'img']
        self.assertIn(logo['attrs']['src'], self.public_paths)

    def test_fallback_translations_match_the_visible_copy(self):
        localized = [node for node in descendants(self.business) if 'data-i18n' in node['attrs']]
        self.assertGreaterEqual(len(localized), 22)
        for node in localized:
            key = node['attrs']['data-i18n']
            with self.subTest(key=key):
                dictionary = self.home_copy[key]
                self.assertEqual(dictionary['en'], normalised_text(node))
                self.assertTrue(dictionary['zh-CN'] and dictionary['zh-TW'])

    def test_flow_cards_have_a_narrow_layout_without_truncation(self):
        desktop = find_rules('home.css', '.flow-stage')[0]
        self.assertEqual(squash(desktop['grid-template-columns']), 'repeat(3,minmax(0,1fr))')
        mobile = squash(media_block('home.css', '(max-width:760px)'))
        self.assertIn('.flow-stage.flow-card{min-height:156px;padding:12px8px;overflow-wrap:anywhere}', mobile)

    def test_engineering_scenarios_reach_the_published_demo_and_have_a_no_script_fallback(self):
        iframe, = [node for node in descendants(self.application) if 'data-application-workflow' in node['attrs']]
        self.assertEqual(iframe['tag'], 'iframe')
        source = urlsplit(iframe['attrs']['data-home-src'])
        self.assertFalse(source.scheme or source.netloc)
        self.assertTrue((ROOT / source.path).is_file())
        self.assertIn(source.path, self.public_paths)
        fallback, = [node for node in descendants(self.application) if has_class(node, 'application-workflow-fallback')]
        for name in ('Project Planning', 'Design Optimization', 'Tendering', 'BIM Modelling'):
            with self.subTest(scenario=name):
                self.assertIn(name, iframe['attrs']['title'])
                self.assertIn(name, normalised_text(fallback))
