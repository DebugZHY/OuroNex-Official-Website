"""Current scene poses compose with component styling and reduced motion."""

import unittest

from test_home_styles import find_rule, media_block, squash

SHEET = 'home-scenes.css'
STAGE = 'body.home-page[data-home-theatre=on] .home-scene-stage'


class HomeMotionVariantsCssTest(unittest.TestCase):
    def test_motion_composes_with_existing_component_transforms(self):
        selector = 'body.home-page[data-home-theatre=on] .home-scene-track > .home-scene-stage [data-motion-item]'
        animated = find_rule(SHEET, selector)
        self.assertIn('--scene-enter', animated['opacity'])
        self.assertIn('--scene-exit', animated['opacity'])
        self.assertIn('--scene-from-x', animated['translate'])
        self.assertIn('--scene-to-scale', animated['scale'])
        self.assertNotIn('transform', animated)
        self.assertNotIn('animation', animated)

    def test_headlines_rails_panels_and_ctas_have_distinct_poses(self):
        for variant, axis, initial in (('headline', 'y', '88px'), ('rail', 'x', '-96px'),
                                       ('mask', 'x', '144px'), ('actions', 'y', '48px')):
            with self.subTest(variant=variant):
                rule = find_rule(SHEET, f'{STAGE} [data-motion-item][data-motion-variant={variant}]')
                self.assertEqual(rule[f'--scene-from-{axis}'], initial)

    def test_pricing_entrance_offset_shrinks_at_phone_width(self):
        phone = squash(media_block(SHEET, '(max-width: 760px)'))
        self.assertIn('.pricing-free[data-motion-item]{--scene-from-x:24px;--scene-to-x:20px', phone)
