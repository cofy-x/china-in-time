/** Inspect the delivered geometry with the loader and decoder used in the gallery. */
import { completeWalk } from '../src/motion-detail.ts';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Box3, Matrix3, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export async function readScene(file, full) {
  const data = await readFile(file);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await loader.parseAsync(
    data.buffer.slice(data.byteOffset, data.byteOffset + data.length),
    '',
  );
  if (full) completeWalk(await readScene(full), scene);
  return scene;
}

export async function inspect(file, full) {
  const scene = await readScene(file, full);
  const buffers = new Set();
  const bounds = new Map();
  let triangles = 0,
    normalError = 0;
  const normal = new Vector3();
  const point = new Vector3();
  const matrix = new Matrix3();
  scene.updateMatrixWorld(true);
  scene.traverse((node) => {
    if (!node.isMesh) return;
    let parent = node;
    while (parent && !parent.userData.subject) parent = parent.parent;
    assert(parent, 'Mesh without a research subject');
    const key = parent.userData.subject;
    if (!bounds.has(key)) bounds.set(key, new Box3());
    const box = bounds.get(key);
    const geometry = node.geometry;
    const attrs = geometry.attributes;
    assert(attrs.position && attrs.color && attrs.normal);
    assert(!attrs.uv, 'No source UV map is used by this scene');
    const count = attrs.position.count;
    assert.equal(count, attrs.color.count);
    assert.equal(count, attrs.normal.count);
    for (const attr of [...Object.values(attrs), geometry.index]) buffers.add(attr.array.buffer);
    triangles += geometry.index.count / 3;
    matrix.getNormalMatrix(node.matrixWorld);
    for (let i = 0; i < count; i++) {
      box.expandByPoint(point.fromBufferAttribute(attrs.position, i).applyMatrix4(node.matrixWorld));
      normal.fromBufferAttribute(attrs.normal, i);
      normalError = Math.max(normalError, Math.abs(normal.length() - 1));
      normal.applyNormalMatrix(matrix);
      assert(Number.isFinite(normal.x + normal.y + normal.z) && normal.lengthSq() > 0.99);
      const ao = attrs.color.getX(i);
      assert(ao >= 0 && ao <= 1);
    }
    geometry.dispose();
    node.material.dispose();
  });
  for (const b of bounds.values()) assert(Number.isFinite(b.min.length() + b.max.length()));
  const bytes = [...buffers].reduce((total, b) => total + b.byteLength, 0);
  return { triangles, normalError, bytes, bounds };
}

export function compare(source, target, excluded = []) {
  assert.deepEqual(new Set(source.bounds.keys()), new Set(target.bounds.keys()));
  let deviation = 0,
    subject = '';
  for (const [key, box] of source.bounds) {
    if (excluded.includes(key)) continue;
    const result = target.bounds.get(key);
    for (const corner of ['min', 'max']) {
      const distance = box[corner].distanceTo(result[corner]);
      if (distance > deviation) {
        deviation = distance;
        subject = key;
      }
    }
  }
  console.log(
    '  Decoded buffers',
    target.bytes,
    'bytes. Largest subject bounds change',
    (deviation * 1000).toFixed(2),
    'mm at',
    subject,
    '| max normal length error',
    target.normalError.toFixed(5),
  );
  return deviation;
}
// Pass exact ArrayBuffers. Byte offsets and compression may change, but
// glTF metadata and every decoded attribute/index byte must be identical.
export async function verifyViews(source, delivered) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const a = (await loader.parseAsync(source, '')).parser;
  const b = (await loader.parseAsync(delivered, '')).parser;
  function description({ buffers, bufferViews, ...rest }) {
    return {
      ...rest,
      views: bufferViews.map(({ buffer, byteOffset, extensions, ...shape }) => shape),
    };
  }
  assert.deepEqual(description(a.json), description(b.json));
  for (let i = 0; i < a.json.bufferViews.length; i++) {
    const before = await a.getDependency('bufferView', i);
    const after = await b.getDependency('bufferView', i);
    assert(Buffer.from(before).equals(Buffer.from(after)), 'Changed decoded view ' + i);
  }
}
