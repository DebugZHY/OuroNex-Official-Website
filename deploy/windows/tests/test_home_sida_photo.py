"""The feature directory pairs accessible tabs with publishable SIDA previews."""

import json
import unittest
from pathlib import Path
from urllib.parse import urlsplit

from test_home_content import descendants, find_by_id, normalised_text, parse

ROOT = Path(__file__).resolve().parents[3]
FEATURES = {
    'tab-engineering': ('Information Management', 'ewm-information.html'),
    'tab-workflow': ('Complex Workflow', 'ewm-workflow.html'),
    'tab-free': ('Professional Tools', 'ewm-installed.html'),
    'tab-experts': ('Multidisciplinary Experts', 'ewm-experts.html'),
}


class FeaturePreviewTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.section = find_by_id(parse((ROOT / 'index.html').read_text(encoding='utf-8')), 'sida')
        cls.tabs = [node for node in descendants(cls.section) if node['attrs'].get('role') == 'tab']
        cls.public = {entry['path'] for entry in json.loads((ROOT / 'package-manifest.json').read_text(encoding='utf-8'))['files']}

    def test_tab_order_selection_and_panel_relationships(self):
        self.assertEqual([node['attrs']['id'] for node in self.tabs], list(FEATURES))
        panels = [node for node in descendants(self.section) if node['attrs'].get('role') == 'tabpanel']
        self.assertEqual([tab['attrs']['aria-controls'] for tab in self.tabs], [panel['attrs']['id'] for panel in panels])
        for index, (tab, panel) in enumerate(zip(self.tabs, panels)):
            with self.subTest(tab=tab['attrs']['id']):
                self.assertEqual(tab['tag'], 'button')
                self.assertEqual(panel['attrs']['aria-labelledby'], tab['attrs']['id'])
                self.assertEqual(tab['attrs']['aria-selected'], 'true' if not index else 'false')
                self.assertEqual(tab['attrs'].get('tabindex'), '-1' if index else None)
                self.assertEqual('hidden' in panel['attrs'], bool(index))

    def test_feature_preview_sources_exist_and_are_packaged(self):
        for tab in self.tabs:
            with self.subTest(tab=tab['attrs']['id']):
                label, source_file = FEATURES[tab['attrs']['id']]
                self.assertEqual(normalised_text(tab), label)
                panel = find_by_id(self.section, tab['attrs']['aria-controls'])
                frame, = [node for node in descendants(panel) if node['tag'] == 'iframe']
                self.assertTrue(frame['attrs']['title'].strip())
                self.assertNotIn('src', frame['attrs'])
                source = urlsplit(frame['attrs']['data-home-src'])
                self.assertFalse(source.netloc or source.scheme)
                self.assertEqual(source.path, f'workflow-stages/features/{source_file}')
                self.assertIn(source.path, self.public)
                self.assertTrue((ROOT / source.path).is_file())
