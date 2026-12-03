"""The live feature previews use a tab strip above a responsive stage."""

import unittest
from pathlib import Path

from test_home_styles import find_rules, media_block, squash

ROOT = Path(__file__).resolve().parents[3]
SHEET = 'sida-panels.css'


class FeatureLayoutTests(unittest.TestCase):
    def test_preview_sheet_loads_after_base_home_styles(self):
        markup = (ROOT / 'index.html').read_text(encoding='utf-8')
        self.assertLess(markup.index('href="assets/home.css"'), markup.index('href="assets/sida-panels.css"'))
        stage = find_rules(SHEET, '.sida-section .feature-tabs')[0]
        self.assertEqual(squash(stage['grid-template-columns']), 'minmax(0,1fr)')
        strip = find_rules(SHEET, '.sida-section .feature-tab-list')[0]
        self.assertEqual(strip['display'], 'flex')
        self.assertEqual(strip['flex-wrap'], 'nowrap')
        self.assertEqual(strip['overflow-x'], 'auto')

    def test_tab_labels_can_wrap_and_the_strip_reflows_at_phone_width(self):
        compact = squash(media_block(SHEET, '(max-width: 900px)'))
        self.assertIn('flex-direction:column', compact)
        self.assertIn('white-space:normal', compact)
        self.assertIn('min-height:68px', compact)
        phone = squash(media_block(SHEET, '(max-width: 420px)'))
        self.assertIn('.sida-section.feature-tab-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))', phone)

    def test_preview_gutter_and_motion_respect_narrow_screens_and_preference(self):
        phone = squash(media_block(SHEET, '(max-width:760px)'))
        self.assertIn('.sida-section>.feature-layout{width:calc(100%-32px)!important', phone)
        self.assertIn('.sida-section.feature-panels:has(.feature-embed){max-width:none', phone)
        motion = media_block(SHEET, '(prefers-reduced-motion: no-preference)')
        self.assertIn('.feature-panel:not([hidden]) .feature-embed', motion)
        self.assertIn('feature-preview-enter', motion)
