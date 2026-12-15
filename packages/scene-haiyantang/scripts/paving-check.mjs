// Look straight down on the three courses at the west edge of the pool.
// The tiles stop at the coping. A large patch of visible subfloor 5 cm
// below grade indicates a missing flag, even if the front scroll hides it.
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { readScene } from './geometry.mjs';

const width = 2200,
  height = 400;
const masks = new Set(['pool', 'ground', 'stairs', 'plinth']);
const eps = 1e-4;

async function check(name) {
  const asset = (key) => new URL('../src/assets/' + key + '.glb', import.meta.url);
  const scene = await readScene(
    asset(name),
    name.endsWith('-walk') ? asset(name.slice(0, -5)) : undefined,
  );
  scene.updateMatrixWorld(true);
  const top = new Float32Array(width * height).fill(-Infinity);
  const ground = new Uint8Array(width * height);
  scene.traverse((node) => {
    if (!node.isMesh) return;
    let root = node;
    while (root && !root.userData.subject) root = root.parent;
    const key = root?.userData.subject;
    if (!masks.has(key)) return;
    const geometry = node.geometry;
    const position = geometry.getAttribute('position');
    const vertices = Array.from({ length: position.count }, (_, i) => {
      const p = new Vector3().fromBufferAttribute(position, i).applyMatrix4(node.matrixWorld);
      // The centres of the cells are 1 cm apart, Y increases towards the hall.
      return { x: (11 + p.x) * 100 - 0.5, y: (19 - p.z) * 100 - 0.5, z: p.y };
    });
    const ids = geometry.index.array;
    for (let i = 0; i < ids.length; i += 3) {
      const a = vertices[ids[i]],
        b = vertices[ids[i + 1]],
        c = vertices[ids[i + 2]];
      const det = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
      if (Math.abs(det) < eps) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x))),
        x1 = Math.min(width - 1, Math.floor(Math.max(a.x, b.x, c.x))),
        y0 = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y))),
        y1 = Math.min(height - 1, Math.floor(Math.max(a.y, b.y, c.y)));
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const q = y * width + x;
          const u = ((x - a.x) * (c.y - a.y) - (y - a.y) * (c.x - a.x)) / det;
          const v = ((y - a.y) * (b.x - a.x) - (x - a.x) * (b.y - a.y)) / det;
          if (u < -eps || v < -eps || u + v > 1 + eps) continue;
          const h = a.z + (b.z - a.z) * u + (c.z - a.z) * v;
          if (h > top[q]) {
            top[q] = h;
            ground[q] = +(key === 'ground');
          }
        }
    }
  });
  const exposed = (q) => ground[q] && top[q] > -0.054 && top[q] < -0.044;
  // Ignore narrow joints. Require exposed ground on both neighbouring
  // rows 4 cm away and at least nine consecutive centimetres in X.
  const gap = (q) => exposed(q) && exposed(q + 4 * width) && exposed(q - 4 * width);
  let area = 0,
    widest = 0,
    flags = 0;
  for (let y = 80; y < 335; y++) {
    for (let x = 0; x < width; x++) {
      const q = y * width + x;
      assert(Number.isFinite(top[q]), name + ' missing subfloor');
      if (ground[q] && Math.abs(top[q]) < 0.01) flags++;
      if (!gap(q)) continue;
      const start = x;
      while (x < width && gap(y * width + x)) x++;
      if (x - start > 8) {
        area += x - start;
        widest = Math.max(widest, x - start);
      }
    }
  }
  console.log(name, 'exposed patches', area / 10000, 'm², widest', widest, 'cm');
  assert(flags > 20 * 10000, name + ' no paved approach');
  return area;
}

let total = 0;
for (const file of ['qing', 'photo', 'qing-walk', 'photo-walk']) total += await check(file);
assert.equal(total, 0, 'An unpaved patch remains at the west lip');
