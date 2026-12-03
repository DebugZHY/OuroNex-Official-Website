"""Current home controls receive the right scene poses and entry order."""

import unittest

from test_home_section_motion import assert_node


class MotionVariantBehaviourTests(unittest.TestCase):
    def test_home_selectors_cover_controls_cards_and_workflow(self):
        assert_node(self, """
          import assert from 'node:assert/strict';
          import { MOTION_ITEM_SELECTOR, motionVariantFor, motionLayerFor } from './assets/pages/home/scene-elements.js';
          const selectors = MOTION_ITEM_SELECTOR.split(', ');
          for (const target of ['.hero-demo', '.feature-tab-list > button', '.feature-panels', '.application-workflow-stage',
                                '.pricing-controls', '.pricing-tier', '.business-flow', '.about-founder > .about-founder__card']) {
            assert(selectors.includes(target), target);
          }
          const values = [
            [['h1', '.hero-copy > *'], 'headline', 0],
            [['.hero-copy .hero-actions', '.hero-actions'], 'actions', 2],
            [['.hero-description', '.hero-copy > *'], 'copy', 1],
            [['.hero-demo'], 'perspective', 3],
            [['.feature-tab-list > button'], 'rail', 2],
            [['.feature-panels'], 'mask', 3],
            [['.pricing-free'], 'depth', 3],
            [['.pricing-controls'], 'actions', 3],
            [['.pricing-tier'], 'rise', 3],
            [['.footer-socials'], 'actions', 2],
            [[], 'rise', 3],
          ];
          for (const [matches, variant, layer] of values) {
            const element = { matches: selector => selector.split(', ').some(item => matches.includes(item)) };
            assert.equal(motionVariantFor(element), variant, matches.join(' '));
            assert.equal(motionLayerFor(element), layer, matches.join(' '));
          }
        """)
