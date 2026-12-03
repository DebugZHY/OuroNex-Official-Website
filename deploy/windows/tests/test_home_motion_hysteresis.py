"""Scene clocks keep an active transition stable across rapid scroll reversals."""

import unittest

from test_home_section_motion import assert_node


class HomeMotionHysteresisTests(unittest.TestCase):
    def test_rapid_target_change_does_not_reverse_an_active_entry(self):
        assert_node(self, """
          import assert from 'node:assert/strict';
          import { create } from './assets/home-scene-clock.js';
          const clock = create({count: 2, lead: 40, enterDuration: 100, exitDuration: 60});
          clock.setTarget([true, true]);
          assert.equal(clock.tick(0).activePart, 0);
          assert.equal(clock.tick(30).parts[0].enter, 0);
          assert.equal(clock.tick(90).parts[0].enter, .5);
          clock.setTarget([false, false]);
          assert.equal(clock.tick(120).parts[0].phase, 'entering');
          const exit = clock.tick(140);
          assert.deepEqual(exit.parts[0], {enter: 1, exit: 0, phase: 'exiting'});
          assert.equal(exit.parts[1].phase, 'hidden');
          assert.equal(clock.tick(200).running, false);
        """)

    def test_hidden_document_pause_does_not_spend_the_remaining_transition(self):
        assert_node(self, """
          import assert from 'node:assert/strict';
          import { create } from './assets/home-scene-clock.js';
          const clock = create({count: 1, lead: 0, enterDuration: 100});
          clock.setTarget([true]);
          clock.tick(0);
          clock.pause(25);
          assert.equal(clock.tick(5000).parts[0].enter, .25);
          clock.resume(5000);
          assert.equal(clock.tick(5025).parts[0].enter, .5);
          assert.equal(clock.tick(5075).parts[0].phase, 'visible');
        """)
