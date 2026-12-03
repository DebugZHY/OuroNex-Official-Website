"""SIDA early access is a real link with a clearly announced release status."""

import json
import unittest
from pathlib import Path

from test_home_content import descendants, find_by_id, has_class, normalised_text, parse

ROOT = Path(__file__).resolve().parents[3]


class HomeEarlyAccessLinksTests(unittest.TestCase):
    def test_home_hero_and_features_route_to_the_live_application(self):
        home = parse((ROOT / 'index.html').read_text(encoding='utf-8'))
        for section_id in ('home', 'sida'):
            with self.subTest(section=section_id):
                section = find_by_id(home, section_id)
                link, = [node for node in descendants(section) if has_class(node, 'early-access')]
                self.assertEqual(link['tag'], 'a')
                self.assertEqual(link['attrs']['href'], '/early-access.html')
                self.assertEqual(link['attrs']['target'], '_blank')
                self.assertIn('noopener', link['attrs']['rel'].split())
        entries = json.loads((ROOT / 'package-manifest.json').read_text(encoding='utf-8'))['files']
        self.assertIn('early-access.html', {entry['path'] for entry in entries})
        self.assertTrue((ROOT / 'early-access.html').is_file())

    def test_features_announce_a_later_release_without_unavailable_downloads(self):
        home = parse((ROOT / 'index.html').read_text(encoding='utf-8'))
        section = find_by_id(home, 'sida')
        group, = [node for node in descendants(section) if has_class(node, 'download-actions')]
        note, = [node for node in descendants(group) if has_class(node, 'release-note')]
        self.assertEqual(normalised_text(note), 'Public release coming later')
        self.assertFalse(any('data-download' in node['attrs'] for node in descendants(group)))
        translations = json.loads((ROOT / 'assets/i18n/home.json').read_text(encoding='utf-8'))
        self.assertEqual(translations['home.public-release']['en'], normalised_text(note))
        self.assertTrue(translations['home.public-release']['zh-CN'])
        self.assertTrue(translations['home.public-release']['zh-TW'])
