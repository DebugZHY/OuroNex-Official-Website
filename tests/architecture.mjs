import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sceneHoldStageStart, sceneIndexFor, sceneWindowFor, shouldUseNativeScroll } from '../assets/pages/home/scene-metrics.js';
import { create } from '../assets/home-scene-clock.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const manifest = JSON.parse(readFileSync(resolve(root, 'package-manifest.json'), 'utf8'));
const publicFiles = new Set(manifest.files.map(({ path }) => path));
const entries = ['assets/site.js', 'assets/home.js', 'assets/auth-bg.js'];
const shared = 'assets/shared/';
const home = 'assets/pages/home/';
const pure = new Set([`${home}scene-metrics.js`, 'assets/home-scene-clock.js']);
const visited = new Set();
const visiting = new Set();

function visit(file) {
  assert(!visiting.has(file), `Circular dependency at ${file}`);
  if (visited.has(file)) return;
  assert(publicFiles.has(file), `Missing module from the public manifest: ${file}`);
  visiting.add(file);
  const source = readFileSync(resolve(root, file), 'utf8');
  assert.match(source, /^\/\/ [^\n]+/, `Missing purpose comment: ${file}`);
  assert(source.trimEnd().split('\n').length <= 565, `Module exceeds the scene controller’s size budget: ${file}`);
  const code = source.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/[^\n]*/gm, '');
  const imports = [...code.matchAll(/^\s*import\s+(?:[^'"\n]+\s+from\s+)?['"]([^'"]+)['"]/gm)];
  if (pure.has(file)) {
    assert.equal(imports.length, 0, `${file} must be portable to Node`);
    assert(!/\b(?:(?<!\.)document|(?<!\.)window|localStorage)\b|\b(?:fetch|import)\s*\(/.test(code), `${file} depends on the browser`);
  }
  for (const [, reference] of imports) {
    assert(reference.startsWith('.'), `Use an allowlisted relative module in ${file}`);
    const target = relative(root, resolve(root, dirname(file), reference)).replaceAll('\\', '/');
    assert(target.startsWith(shared) || target.startsWith(home) || pure.has(target), `${file} imports outside the runtime layers: ${target}`);
    if (file.startsWith(shared) || file === 'assets/site.js' || file === 'assets/auth-bg.js') {
      assert(target.startsWith(shared), `${file} depends on a page module: ${target}`);
    }
    visit(target);
  }
  visiting.delete(file);
  visited.add(file);
}

entries.forEach(visit);
for (const directory of [shared, home]) {
  for (const file of readdirSync(resolve(root, directory), { recursive: true })) {
    if (file.endsWith('.js') && file !== 'font-preload.js') {
      assert(visited.has(directory + file.replaceAll('\\', '/')), `Module has no runtime entry: ${directory}${file}`);
    }
  }
}
const fontPreload = `${shared}font-preload.js`;
assert(publicFiles.has(fontPreload));
const fonts = [...readFileSync(resolve(root, fontPreload), 'utf8').matchAll(/['"]\/(assets\/fonts\/[^'"]+\.woff2)['"]/g)];
assert.equal(fonts.length, 2);
for (const [, path] of fonts) {
  assert(publicFiles.has(path), `Missing preloaded font from the public manifest: ${path}`);
}
assert(publicFiles.has('assets/pages/auth/forms.css'));
assert(!publicFiles.has('arena.html'));
assert(!publicFiles.has('assets/i18n/arena.js'));

assert.equal(sceneIndexFor(120, [0, 120, 320]), 1);
assert.equal(shouldUseNativeScroll({ deltaY: 10, viewportHeight: 100, sectionHeight: 220, scrollTop: 120 }), false);
assert.equal(sceneWindowFor({ first: true, viewport: 800, scrollTop: 0 }).pan, 0);
const solutions = { viewportHeight: 800, overflow: 900, holdStageCount: 4, casePan: 600 };
const { holdStageSpan, holdStageLead, holdSpan } = sceneWindowFor(solutions);
const holdStart = 250;
assert.equal(sceneWindowFor({ ...solutions, scrollTop: holdStart + 300 }).pan, 200);
for (const index of [1, 2, 3]) {
  const boundary = holdStart + sceneHoldStageStart(index, holdStageSpan, holdStageLead);
  const before = sceneWindowFor({ ...solutions, scrollTop: boundary - 1 });
  const after = sceneWindowFor({ ...solutions, scrollTop: boundary });
  assert.deepEqual([before.holdStageIndex, after.holdStageIndex], [index - 1, index]);
  assert.equal(before.pan, solutions.casePan);
  assert.equal(after.pan, before.pan);
}
assert.equal(sceneWindowFor({ ...solutions, scrollTop: holdStart + holdSpan - 1 }).pan, 898);
const clock = create({ count: 1, enterDuration: 100, lead: 0 });
clock.setTarget([true]);
clock.tick(0);
assert.deepEqual(clock.tick(50).parts, [{ enter: 0.5, exit: 0, phase: 'entering' }]);
assert.deepEqual(clock.tick(100).parts, [{ enter: 1, exit: 0, phase: 'visible' }]);
console.log(`Verified ${visited.size} reachable JavaScript modules and the independent scene clock`);
