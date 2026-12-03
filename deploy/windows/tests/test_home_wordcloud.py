"""Solution tabs preserve the selected engineering stage across lazy loading."""

import unittest

from test_home_section_motion import assert_node


class ApplicationStageTests(unittest.TestCase):
    def test_lazy_stage_connection_replays_parent_selection_and_reports_user_selection(self):
        assert_node(self, """
          import assert from 'node:assert/strict';
          import { applicationTabs } from './assets/pages/home/application-tabs.js';
          const origin = 'https://example.test';
          const frameWindow = { location: { origin } };
          let load;
          const iframe = { contentWindow: frameWindow, addEventListener(name, callback) {
            assert.equal(name, 'load'); load = callback;
          }};
          const controls = applicationTabs(iframe, 4, { location: { origin } }, { matches: false });
          const changes = [];
          controls.bind(event => changes.push(event.index));
          controls.select(2);
          controls.setReduced(true);
          assert.deepEqual(controls.snapshot(), { ready: false, selectedIndex: 2, transition: null });
          const operations = [];
          let publish;
          const api = { version: 1, count: 4, select(index, details) { operations.push([index, details.source]); },
            setReduced(flag) { operations.push(['reduced', flag]); },
            subscribe(callback) { publish = callback; return () => operations.push(['unsubscribe']); } };
          frameWindow.OuroApplicationStages = api;
          load();
          assert.equal(controls.snapshot().ready, true);
          assert.deepEqual(operations, [['reduced', true], [2, 'scroll']]);
          publish({ index: 2, source: 'scroll' });
          publish({ index: 1, source: 'click' });
          publish({ index: 4, source: 'click' });
          assert.deepEqual(changes, [1]);
          assert.equal(controls.currentIndex(), 1);
          delete frameWindow.OuroApplicationStages;
          load();
          assert.deepEqual(operations.at(-1), ['unsubscribe']);
          assert.equal(controls.snapshot().ready, false);
        """)
