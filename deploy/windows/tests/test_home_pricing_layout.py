"""Responsive and keyboard presentation of the homepage licence selector."""

import unittest

from test_home_styles import find_rule, find_rules, media_block, squash

SHEET = 'home-pricing.css'
GRID = '#pricing .pricing-list'


class HomePricingLayoutTests(unittest.TestCase):
    def test_licence_cards_stack_without_a_horizontal_scroll_strip(self):
        columns = 'grid-template-columns:'
        desktop = find_rules(SHEET, GRID)[0]
        self.assertEqual(desktop['display'], 'grid')
        self.assertEqual(squash(desktop['grid-template-columns']), 'repeat(3,minmax(0,1fr))')
        self.assertNotIn(desktop.get('overflow-x'), ('scroll', 'auto'))
        for breakpoint, expected in ((1120, 'repeat(2,minmax(0,1fr))'), (760, 'minmax(0,1fr)')):
            with self.subTest(breakpoint=breakpoint):
                css = squash(media_block(SHEET, f'(max-width: {breakpoint}px)'))
                self.assertIn(f'#pricing.pricing-list{{{columns}{expected}', css)

    def test_billing_and_currency_controls_stack_at_phone_width(self):
        phone = squash(media_block(SHEET, '(max-width: 520px)'))
        self.assertIn('#pricing.pricing-controls{display:grid;grid-template-columns:minmax(0,1fr)', phone)
        self.assertIn('#pricing.currency-switch{width:100%', phone)
        self.assertIn('#pricing.currency-switchlabel{flex:110', phone)

    def test_keyboard_focus_and_selection_are_visually_distinct(self):
        currency_focus = find_rule(SHEET, '#pricing .currency-switch input:focus-visible + span')
        licence_focus = find_rule(SHEET, '#pricing .tier-identity input[type="radio"]:focus-visible')
        selected = find_rule(SHEET, '#pricing .pricing-tier.is-selected')
        self.assertTrue(currency_focus.get('outline') or currency_focus.get('box-shadow'))
        self.assertTrue(licence_focus.get('outline') or licence_focus.get('box-shadow'))
        self.assertIn('border-color', selected)
