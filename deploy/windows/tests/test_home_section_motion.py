"""Homepage scene structure and progress for the scroll-driven runtime."""

import shutil
import subprocess
import unittest
from pathlib import Path

from test_home_content import descendants, find_by_id, parse

ROOT = Path(__file__).resolve().parents[3]
NODE = shutil.which('node')


def assert_node(test, source):
    if NODE is None:
        test.skipTest('Node.js is required to exercise the ES modules')
    result = subprocess.run([NODE, '--input-type=module', '-e', source], cwd=ROOT,
                            capture_output=True, text=True, encoding='utf-8', timeout=15)
    test.assertEqual(result.returncode, 0, result.stderr)


class HomeSceneStructureTests(unittest.TestCase):
    def test_scenes_and_stage_counts_match_the_homepage(self):
        page = parse((ROOT / 'index.html').read_text(encoding='utf-8'))
        main = find_by_id(page, 'main')
        scenes = [node for node in descendants(main) if 'data-home-section' in node['attrs']]
        self.assertEqual([node['attrs']['id'] for node in scenes],
                         ['home', 'sida', 'application', 'pricing', 'business', 'about'])
        for node in scenes:
            attrs = node['attrs']
            self.assertEqual(node['tag'], 'section')
            self.assertNotIn('inert', attrs)
            self.assertEqual(attrs['data-scene-parts'], '1')
            self.assertEqual(attrs.get('data-scene-hold-stages', '1'),
                             '4' if attrs['id'] in ('sida', 'application') else '1')

    def test_motion_mount_is_scoped_to_a_homepage_with_scenes(self):
        assert_node(self, """
          import assert from 'node:assert/strict';
          import { initSectionMotion } from './assets/pages/home/scene-controller.js';
          assert.equal(initSectionMotion(null, {}), null);
          assert.equal(initSectionMotion({ querySelector: () => null }, {}), null);
          const mounted = {};
          const doc = { body: {}, querySelector: () => ({ __ouroTheatre: mounted }) };
          assert.equal(initSectionMotion(doc, {}), mounted);
        """)

    def test_progress_reveals_content_when_pan_reaches_it_and_keeps_final_scene_visible(self):
        assert_node(self, """
          import assert from 'node:assert/strict';
          import { sceneItemProgressFor, sceneStaggerFor, sceneIndexFor } from './assets/pages/home/scene-metrics.js';
          assert.equal(sceneIndexFor(100, [0, 100, 300]), 1);
          assert.equal(sceneIndexFor(300, [0, 100, 300]), 2);
          assert(sceneStaggerFor(.4, 0, 3) > sceneStaggerFor(.4, 2, 3));
          assert.equal(sceneStaggerFor(1, 2, 3), 1);
          const item = {viewportHeight: 600, overflow: 400, top: 700, bottom: 800, last: true};
          assert.deepEqual(sceneItemProgressFor({...item, window: {enter: 1, exit: 0, pan: 0}}), {enter: 0, exit: 0});
          assert.deepEqual(sceneItemProgressFor({...item, window: {enter: 1, exit: 1, pan: 250}}), {enter: 1, exit: 0});
        """)
