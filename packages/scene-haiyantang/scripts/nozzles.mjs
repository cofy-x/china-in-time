import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { strict as assert } from 'node:assert';
const specified = process.argv[2] === '--plan';
const layout = specified ? process.argv[3] : new URL('../src/assets/channels.json', import.meta.url);
const expected = Object.values(JSON.parse(readFileSync(layout))).map(
  ([x, y, z, , , , , depth]) => new Vector3(x, z + depth, -y),
);
assert.equal(expected.length, 50);
// Audit geometric adjacency after merging local vertex splits at a
// material boundary. A passing centre line can still hide a crushed ring.
const files = process.argv.slice(specified ? 4 : 2);
if (!files.length)
  for (const f of ['qing', 'qing-walk'])
    files.push(new URL('../src/assets/' + f + '.glb', import.meta.url));
for (const file of files) {
  const b = readFileSync(file);
  const { scene } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '');
  scene.updateMatrixWorld(true);
  let rings = expected.map((base) => ({
    base,
    mesh: new Set(),
    edges: new Map(),
    cap: 0,
    side: 0,
    v: 0,
    span: [Infinity, -Infinity],
  }));
  const index = (p) => p.toArray().join(',');
  scene.traverse((o) => {
    if (!o.isMesh || !['stone', 'stoneCup'].includes(o.material.name)) return;
    let root = o;
    while (root && !root.userData.subject) root = root.parent;
    if (root.userData.subject !== 'gutter') return;
    const g = o.geometry,
      idx = g.index;
    const pos = (i) =>
      new Vector3().fromBufferAttribute(g.attributes.position, idx.getX(i)).applyMatrix4(o.matrixWorld);
    for (let i = 0; i < idx.count; i += 3) {
      const points = [pos(i), pos(i + 1), pos(i + 2)];
      const hit = rings.find((r) => points.every((p) => p.distanceTo(r.base) < 0.112));
      if (!hit) {
        assert.equal(o.material.name, 'stone');
        continue;
      }
      for (let j = 0; j < 3; j++) {
        const a = points[j],
          b = points[(j + 1) % 3];
        const va = index(a),
          vb = index(b);
        assert.notEqual(va, vb);
        hit.mesh.add(va);
        hit.span = [Math.min(hit.span[0], a.y), Math.max(hit.span[1], a.y)];
        const k = [va, vb].sort().join('|');
        if (!hit.edges.has(k)) hit.edges.set(k, []);
        hit.edges.get(k).push(va < vb ? 1 : -1);
      }
      hit[
        Math.abs(Math.max(...points.map((p) => p.y)) - Math.min(...points.map((p) => p.y))) < 0.000001
          ? 'cap'
          : 'side'
      ]++;
      const [a, b, c] = points.map((p) => p.sub(hit.base));
      hit.v += a.dot(b.cross(c)) / 6;
    }
  });
  for (const r of rings) {
    assert.equal(r.cap, 12);
    assert.equal(r.side, 32);
    assert.equal(r.mesh.size, 24);
    assert.equal(r.edges.size, 66);
    assert(r.v > 0);
    for (const edge of r.edges.values()) assert.deepEqual(edge.sort(), [-1, 1]);
  }
  const delta = [];
  for (const r of rings) {
    let n = 0;
    const points = [...r.mesh].map((k) => new Vector3(...k.split(',').map(Number)));
    for (const [height, radius] of [
      [0, 0.046],
      [0.085, 0.047],
      [0.105, 0.023],
    ])
      for (let j = 0; j < 8; j++) {
        const a = (2 * Math.PI * j) / 8,
          ideal = r.base.clone().add(new Vector3(radius * Math.cos(a), height, -radius * Math.sin(a)));
        const dist = Math.min(...points.map((p) => p.distanceTo(ideal)));
        delta.push(1000 * dist);
        n++;
      }
    assert.equal(n, 24);
  }
  assert(Math.max(...delta) < 3.3, 'Check quantized positions at the nozzles');
  const vol = rings.map((r) => r.v * 1e6);
  const height = rings.map((r) => 1000 * (r.span[1] - r.span[0]));
  console.log(
    file,
    'maxDelta mm',
    Math.max(...delta).toFixed(3),
    rings.length + ' nozzles closed',
    'vol cm3',
    Math.min(...vol).toFixed(2),
    Math.max(...vol).toFixed(2),
    'height mm',
    Math.min(...height).toFixed(2),
    Math.max(...height).toFixed(2),
  );
}
