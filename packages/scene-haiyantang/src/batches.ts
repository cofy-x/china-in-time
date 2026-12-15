import * as T from 'three';
import { occlusion } from './occlusion.ts';
import { retained } from './motion-detail.ts';

// The GLBs merge far-apart details under a single subject. Short runs of
// indices are still local. Frustum-test these runs, preserving their order
// and every vertex. Draw the whole object for shadows, portrait copies,
// reflections, hit testing and any camera other than the visitor's.
const block = 64 * 3;
export function visibleRuns(root: T.Group, camera: T.PerspectiveCamera, software = false) {
  const local = new T.Box3(),
    vertex = new T.Vector3(),
    frustum = new T.Frustum();
  const projection = new T.Matrix4(),
    last = new T.Matrix4();
  let version = 0;
  root.updateMatrixWorld(true);
  const mask = software ? occlusion(root) : undefined;
  const modified = new Set<T.BufferGeometry>();
  root.traverse((o) => {
    if (!(o instanceof T.Mesh) || Array.isArray(o.material)) return;
    const g: T.BufferGeometry = o.geometry;
    const source = g.index;
    if (!source || source.count < block * 8 || g.groups.length || modified.has(g)) return;
    // The walk borrows the full index range on these subjects. Its clones
    // inherit the geometry, but never the still mesh's render callbacks.
    let shared = false;
    for (let p: T.Object3D | null = o; p; p = p.parent) {
      const name: string | undefined = p.userData.subject;
      if (name && (retained(p.userData.phase).includes(name) || name.startsWith('zodiac.')))
        shared = true;
    }
    const trim = mask?.(o);
    if (shared && !trim) return;
    modified.add(g);
    const indices = source.array;
    if (!(indices instanceof Uint16Array || indices instanceof Uint32Array)) return;
    const length = indices.length;
    const p = g.attributes.position!;
    const cells = shared ? 0 : Math.ceil(length / block);
    const bounds = new Float32Array(cells * 6);
    const included = new Uint8Array(cells).fill(2);
    for (let i = 0, j = 0; j < bounds.length; i += block, j += 6) {
      local.makeEmpty();
      for (let n = i, end = Math.min(i + block, length); n < end; n++)
        local.expandByPoint(vertex.fromBufferAttribute(p, indices[n]!));
      local.applyMatrix4(o.matrixWorld).expandByScalar(0.04);
      local.min.toArray(bounds, j);
      local.max.toArray(bounds, j + 3);
    }
    // Keep the source on the GPU, followed by space for a visible subset.
    // A change of view only uploads the tail of an affected buffer. The
    // geometry owns both ranges and Three can dispose them together.
    const pair =
      indices instanceof Uint16Array ? new Uint16Array(length * 2) : new Uint32Array(length * 2);
    pair.set(indices);
    const index = new T.BufferAttribute(pair, 1).setUsage(T.DynamicDrawUsage);
    g.setIndex(index);
    g.setDrawRange(0, length);
    let tested = -1,
      count = length;
    function update() {
      let changed = false,
        number = 0;
      for (let i = 0, j = 0; i < cells; i++, j += 6) {
        local.min.fromArray(bounds, j);
        local.max.fromArray(bounds, j + 3);
        const hit = +frustum.intersectsBox(local);
        number += hit;
        if (hit !== included[i]) {
          included[i] = hit;
          changed = true;
        }
      }
      if (!changed) return;
      if (number === cells) {
        count = length;
        return;
      }
      count = 0;
      for (let i = 0; i < cells; ) {
        if (!included[i++]) continue;
        const from = (i - 1) * block;
        while (i < cells && included[i]) i++;
        const to = Math.min(length, i * block);
        pair.copyWithin(length + count, from, to);
        count += to - from;
      }
      upload();
    }
    function upload() {
      index.clearUpdateRanges();
      if (count) {
        index.addUpdateRange(length, count);
        index.needsUpdate = true;
      }
    }
    o.onBeforeRender = (renderer, _s, c, _g, material) => {
      if (c !== camera) return;
      // The normal, depth, shadow and mirror passes have different coverage.
      // Mask only the original material on the visitor's colour buffer.
      if (trim && renderer.getRenderTarget() === null && material === o.material) {
        count = trim(renderer, camera, o, pair, length);
        // The mask overwrote the tail used by the frustum pass.
        tested = -1;
        included.fill(2);
        if (count !== length) {
          upload();
          g.setDrawRange(length, count);
        }
        return;
      }
      if (shared) return;
      projection.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
      if (!last.equals(projection)) {
        frustum.setFromProjectionMatrix(projection);
        last.copy(projection);
        version++;
      }
      if (tested !== version) {
        update();
        tested = version;
      }
      if (count !== length) g.setDrawRange(length, count);
    };
    o.onAfterRender = () => {
      g.setDrawRange(0, length);
    };
  });
}
