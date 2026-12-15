/** Recalculate splash origins on the two exported rockeries. Read-only. */
import assert from 'node:assert/strict';
import { Raycaster, Vector3 } from 'three';
import { readScene } from './geometry.mjs';
import { flight, splashContact, waterPaths } from '../src/fountains.ts';

const curtains = waterPaths().filter((arc) => arc.ribbon > 1);
const n = 96;

async function crossings(asset) {
  const file = new URL('../src/assets/' + asset + '.glb', import.meta.url);
  const scene = await readScene(
    file,
    asset.endsWith('-walk') ? new URL('../src/assets/qing.glb', import.meta.url) : undefined,
  );
  scene.updateMatrixWorld(true);
  const rocks = [];
  scene.traverse((object) => {
    if (!object.isMesh) return;
    let owner = object;
    while (owner && !owner.userData.subject) owner = owner.parent;
    if (owner?.userData.subject === 'rockery') rocks.push(object);
  });
  assert(rocks.length, asset + ' has no labelled rockery');
  const cast = new Raycaster(),
    direction = new Vector3();
  return curtains.map((arc) => {
    // The independent Blender check verifies which surface receives each jet.
    // Here we only need the first entry on the descending half of a curtain.
    for (let i = n / 2; i < n; i++) {
      const a = flight(arc, i / n),
        b = flight(arc, (i + 1) / n);
      cast.far = a.distanceTo(b);
      cast.set(a, direction.subVectors(b, a).normalize());
      const hit = cast.intersectObjects(rocks, false)[0];
      if (hit) return (i + hit.distance / cast.far) / n;
    }
    assert.fail(asset + ' curtain misses rock at x=' + arc.from.x);
  });
}

assert(curtains.length);
const full = await crossings('qing');
const walk = await crossings('qing-walk');
const times = [[], []];
let stale = false;
console.log('lip_x_m\tqing_u\twalk_u\tmean_u\tused_u\tmax_gap_mm');
for (const [i, arc] of curtains.entries()) {
  const u = Number(((full[i] + walk[i]) * 0.5).toFixed(3));
  times[arc.ribbon - 2].push(u);
  const used = splashContact(arc);
  const start = flight(arc, used);
  const gap = Math.max(...[full[i], walk[i]].map((t) => start.distanceTo(flight(arc, t))));
  console.log(
    [
      arc.from.x.toFixed(3),
      full[i].toFixed(6),
      walk[i].toFixed(6),
      u.toFixed(3),
      used.toFixed(3),
      (gap * 1000).toFixed(1),
    ].join('\t'),
  );
  stale ||= u !== used;
}

console.log('const rockContact = [');
for (const row of times) console.log('  [' + row.join(', ') + '],');
console.log('] as const;');
if (stale) {
  console.warn('Review the new contacts and update rockContact in src/fountains.ts.');
  if (process.argv.includes('--check')) process.exitCode = 1;
}
