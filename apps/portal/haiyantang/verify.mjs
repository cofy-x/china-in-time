// Run after the portal, offline catalog, portable study and device test build.
// Standard output is a checksum list suitable for sha256sum --check at the root.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { globSync, readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { directCourt, planePacked } from '../../../packages/scene-haiyantang/scripts/pack-court.ts';
import { unpackCourt } from '../../../packages/scene-haiyantang/src/unpack-court.ts';
import { verifyViews } from '../../../packages/scene-haiyantang/scripts/geometry.mjs';

const root = resolve(import.meta.dirname, '../../..');
const portal = 'apps/portal/dist';
const study = 'packages/scene-haiyantang';
const portable = study + '/dist';
const read = (file) => readFileSync(resolve(root, file));
const files = (pattern) => globSync(pattern, { cwd: root }).sort();
const records = JSON.parse(read(study + '/records.json'));
const source = read(portable + '/001-Haiyantang.html').toString();
const test = read(portable + '/001-Haiyantang-Test.html').toString();
const entry = read(portal + '/haiyantang/index.html').toString();
const licenses = read('apps/portal/haiyantang/licenses.txt');
const scripts = files(portal + '/assets/*.js')
  .map((file) => read(file).toString())
  .join('\n');

assert(test.startsWith(source.slice(0, source.lastIndexOf('</body>'))));
assert(!source.includes('id="device-check"') && test.includes('id="device-check"'));
const css = files(portal + '/assets/*.css')
  .map((file) => read(file).toString())
  .join('\n');

// A very small font can be inlined by the portal. The license and larger
// files must be linked from the corresponding HTML, script or stylesheet.
function contains(name, owner, data = read(study + '/src/assets/' + name)) {
  const encoded = ';base64,' + data.toString('base64');
  assert(source.includes(encoded), 'Missing or stale offline asset ' + name);
  if (owner.includes(encoded)) return;
  const index = name.lastIndexOf('.');
  const paths = files(portal + '/assets/' + name.slice(0, index) + '-*' + name.slice(index));
  assert.equal(paths.length, 1, name);
  assert(owner.includes(basename(paths[0])), 'Missing link ' + name);
  assert(read(paths[0]).equals(data), 'Stale asset ' + name);
}

contains('licenses.txt', entry, licenses);
for (const bundle of [source, scripts]) {
  for (const item of records.sources) assert(bundle.includes(item.locator), item.id);
  for (const item of records.claims) assert(bundle.includes(item.id), item.id);
  for (const item of records.assets)
    if (item.file.startsWith('docs/')) assert(!bundle.includes(item.file), item.file);
}
for (const name of ['index.html', 'China-in-Time.html']) {
  const catalog = read(portal + '/' + name).toString();
  assert(!/three-(?:core|webgl)-|\.glb-|viewer-[\w-]+\.js/.test(catalog), 'Scene loaded in catalog');
}

const periods = ['qing', 'photo', 'site'];
const models = [
  ...periods,
  ...periods.map((name) => name + '-walk'),
  'heads-1',
  'heads-2',
  'heads-3',
  'carvings',
  'dragon-study',
];
assert.equal(files(portal + '/assets/*.glb-*.gz').length, models.length);
for (const model of models) {
  const name = model + '.glb';
  const paths = files(portal + '/assets/' + name + '-*.gz');
  assert.equal(paths.length, 1, name);
  const data = read(paths[0]);
  assert(scripts.includes(basename(paths[0])), 'No loader URL for ' + name);
  const original = read(study + '/src/assets/' + name);
  const expected = planePacked(name) ? await directCourt(original) : original;
  assert.equal(paths[0].includes('-hyt2-'), planePacked(name));
  const decoded = unpackCourt(new Uint8Array(gunzipSync(data)).buffer);
  assert(expected.equals(new Uint8Array(decoded)), name);
  if (planePacked(name)) await verifyViews(new Uint8Array(original).buffer, decoded);
  assert(source.includes('data:application/octet-stream;base64,' + data.toString('base64')), name);
}
for (const phase of periods) {
  contains(phase + '-west.webp', css);
  contains(phase + '-floor.png', scripts);
}
for (const name of ['clouds.webp', 'mineral.webp', 'finish.webp']) contains(name, scripts);
for (const name of ['frontispiece.webp', 'inscription.woff2', 'headings.woff2']) contains(name, css);

for (const folder of [portal, portable]) {
  // Local film, review stills and frame buffers are independent of the two HTML builds.
  for (const file of files(folder + (folder === portable ? '/*.html' : '/**/*.*'))) {
    console.log(createHash('sha256').update(read(file)).digest('hex') + '  ' + file);
  }
}
