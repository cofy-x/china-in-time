import * as T from 'three';

// Conservative coverage grid for the static court on software renderers.
// Each cell stores a depth guaranteed to be behind a complete opaque cover.
// Uncertain cells leave the original triangles for WebGL to resolve.
const nx = 384,
  ny = 240;

// These are the static indexed meshes of the court GLB. The garden,
// water, figures on the turntable and replacement carvings have their
// own transforms and rendering paths.
function solid(o: T.Mesh) {
  const m = o.material;
  return (
    !(o instanceof T.InstancedMesh) &&
    !(o instanceof T.SkinnedMesh) &&
    !o.morphTargetInfluences &&
    m instanceof T.MeshStandardMaterial &&
    m.side === T.DoubleSide &&
    !m.alphaTest &&
    !m.alphaHash &&
    !m.transparent &&
    m.opacity === 1 &&
    m.depthWrite &&
    m.depthTest &&
    !m.polygonOffset &&
    !m.wireframe
  );
}

export function occlusion(root: T.Group) {
  const occluders: Array<{ o: T.Mesh; points: Float32Array }> = [],
    a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    normal = new T.Vector3();
  root.traverse((o) => {
    if (
      !(o instanceof T.Mesh) ||
      !solid(o) ||
      !o.geometry.index ||
      o.geometry.drawRange.start !== 0 ||
      o.geometry.drawRange.count < o.geometry.index.count ||
      o.geometry.groups.length
    )
      return;
    const ix = o.geometry.index.array,
      xyz = o.geometry.attributes.position,
      points: number[] = [];
    for (let i = 0; i < ix.length; i += 3) {
      const pa = ix[i]!,
        pb = ix[i + 1]!,
        pc = ix[i + 2]!;
      a.fromBufferAttribute(xyz, pa).applyMatrix4(o.matrixWorld);
      b.fromBufferAttribute(xyz, pb).applyMatrix4(o.matrixWorld).sub(a);
      c.fromBufferAttribute(xyz, pc).applyMatrix4(o.matrixWorld).sub(a);
      // Tiny ornaments are still drawn, but make poor blockers. Only
      // retain the static opaque triangles above 0.015 square metres.
      normal.crossVectors(b, c);
      if (normal.lengthSq() < 0.0009) continue;
      points.push(a.x, a.y, a.z, a.x + b.x, a.y + b.y, a.z + b.z, a.x + c.x, a.y + c.y, a.z + c.z);
    }
    if (points.length) occluders.push({ o, points: new Float32Array(points) });
  });
  const field = new Float32Array(nx * ny),
    matrix = new T.Matrix4(),
    frustum = new T.Frustum();
  let frame = -1,
    pixel = 0;
  // The same barycentric bounds give an inner approximation of blockers
  // and an outer approximation of candidates. Interpolated NDC depth is
  // affine across the screen, so the extrema occur at the cell corners.
  function raster(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number,
    test = false,
  ) {
    // Most details are visible. One uncertain interior point is enough
    // to keep a triangle, before even computing its bounding rectangle.
    if (test) {
      const x = Math.floor((ax + bx + cx + 3) * (nx / 6));
      const y = Math.floor((ay + by + cy + 3) * (ny / 6));
      if (x >= 0 && y >= 0 && x < nx && y < ny && field[y * nx + x]! >= (az + bz + cz) / 3 - 0.00003)
        return false;
    }
    ax = (ax + 1) * (0.5 * nx);
    bx = (bx + 1) * (0.5 * nx);
    cx = (cx + 1) * (0.5 * nx);
    ay = (ay + 1) * (0.5 * ny);
    by = (by + 1) * (0.5 * ny);
    cy = (cy + 1) * (0.5 * ny);
    const left = Math.max(Math.floor(Math.min(ax, bx, cx) - 0.1), 0),
      right = Math.min(Math.ceil(Math.max(ax, bx, cx) + 0.1), nx),
      bottom = Math.max(Math.floor(Math.min(ay, by, cy) - 0.1), 0),
      top = Math.min(Math.ceil(Math.max(ay, by, cy) + 0.1), ny);
    if (left >= right || bottom >= top) return false;
    const area = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(area) < (test ? 1e-6 : 4)) return false;
    // Keep subpixel slivers. Rounding screen vertices on a sample grid
    // can move the depth of a nearly edge-on surface by many pixel pitches.
    if (
      test &&
      Math.abs(area) <
        0.13 *
          pixel *
          Math.max(Math.abs(ax - bx), Math.abs(ax - cx), Math.abs(ay - by), Math.abs(ay - cy))
    )
      return false;

    const dxa = (by - cy) / area,
      dya = (cx - bx) / area;
    const dxb = (cy - ay) / area,
      dyb = (ax - cx) / area;
    // Require coverage for all four corners and a fractional cell margin.
    const h = test ? -0.66 : 0.66;
    const A = (Math.abs(dxa) + Math.abs(dya)) * h + 1e-6;
    const B = (Math.abs(dxb) + Math.abs(dyb)) * h + 1e-6;
    const C = 1 - (Math.abs(dxa + dxb) + Math.abs(dya + dyb)) * h - 1e-6;
    const dxz = dxa * (az - cz) + dxb * (bz - cz),
      dyz = dya * (az - cz) + dyb * (bz - cz);
    // Widen the query by a further 1.5 physical pixels in depth, plus
    // an absolute NDC margin for quantisation and projection rounding.
    const slope = (Math.abs(dxz) + Math.abs(dyz)) * (test ? h - pixel : h) - (test ? 0.00003 : 0);
    let sampled = false;
    for (let y = bottom; y < top; y++) {
      const q = y + 0.5 - cy;
      let u = dxa * (left + 0.5 - cx) + dya * q,
        v = dxb * (left + 0.5 - cx) + dyb * q;
      for (let x = left, i = y * nx + left; x < right; x++, i++, u += dxa, v += dxb) {
        if (u < A || v < B || u + v > C) continue;
        sampled = true;
        const depth = u * (az - cz) + v * (bz - cz) + cz + slope;
        if (test) {
          if (depth <= field[i]!) return false;
        } else if (depth < field[i]!) field[i] = depth;
      }
    }
    return test && sampled;
  }

  function update(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera) {
    if (frame === renderer.info.render.frame) return;
    frame = renderer.info.render.frame;
    field.fill(Infinity);
    pixel = 1.5 * Math.max(nx / renderer.domElement.width, ny / renderer.domElement.height);
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(matrix);
    // Layer switches, period changes and the display of a finer carving
    // can hide a blocker without changing the camera pose.
    for (const { o, points } of occluders) {
      let p: T.Object3D | null = o;
      while (p && p.visible) p = p.parent;
      if (
        p ||
        Array.isArray(o.material) ||
        !o.material.visible ||
        !o.layers.test(camera.layers) ||
        !frustum.intersectsObject(o)
      )
        continue;
      for (let j = 0; j < points.length; j += 9) {
        a.fromArray(points, j).applyMatrix4(matrix);
        b.fromArray(points, j + 3).applyMatrix4(matrix);
        c.fromArray(points, j + 6).applyMatrix4(matrix);
        // A perspective point behind the eye also projects to z > 1.
        // Never approximate a blocker crossing either depth clip plane.
        if (Math.min(a.z, b.z, c.z) < -0.999 || Math.max(a.z, b.z, c.z) > 1) continue;
        raster(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      }
    }
  }
  // One scratch allocation for the largest submitted mesh. The caller's
  // element buffer already has room for the result after the source range.
  let tx = new Float32Array(),
    ty = new Float32Array(),
    tz = new Float32Array(),
    region = new Uint8Array();
  const transform = new T.Matrix4();
  function trim(
    renderer: T.WebGLRenderer,
    camera: T.PerspectiveCamera,
    o: T.Mesh,
    pair: Uint16Array | Uint32Array,
    length: number,
  ) {
    const p: T.BufferAttribute | T.InterleavedBufferAttribute = o.geometry.attributes.position!;
    if (p.normalized && !(p.array instanceof Uint16Array)) return length;
    update(renderer, camera);
    const e = transform.multiplyMatrices(matrix, o.matrixWorld).elements;
    const array = p.array;
    const offset = p instanceof T.InterleavedBufferAttribute ? p.offset : 0;
    const step = p instanceof T.InterleavedBufferAttribute ? p.data.stride : p.itemSize;
    if (tx.length < p.count) {
      tx = new Float32Array(p.count);
      ty = new Float32Array(p.count);
      tz = new Float32Array(p.count);
      region = new Uint8Array(p.count);
    }
    const q = p.normalized ? 1 / 65535 : 1;
    // Homogeneous outcodes allow a trivial reject even when a triangle
    // crosses the eye. Only attempt the grid test inside both z planes.
    for (let v = 0, i = offset; v < p.count; v++, i += step) {
      const x = array[i]! * q,
        y = array[i + 1]! * q,
        z = array[i + 2]! * q;
      const r = e[0] * x + e[4] * y + e[8] * z + e[12],
        u = e[1] * x + e[5] * y + e[9] * z + e[13];
      const d = e[2] * x + e[6] * y + e[10] * z + e[14],
        w = e[3] * x + e[7] * y + e[11] * z + e[15];
      const limit = w + 0.0001 * Math.max(1, w);
      region[v] =
        +(r < -limit) |
        (+(r > limit) << 1) |
        (+(u < -limit) << 2) |
        (+(u > limit) << 3) |
        (+(d < -limit) << 4) |
        (+(d > limit) << 5);
      tz[v] = d / w;
      tx[v] = r / w;
      ty[v] = u / w;
    }
    let n = length;
    for (let i = 0; i < length; i += 3) {
      const a = pair[i]!,
        b = pair[i + 1]!,
        c = pair[i + 2]!;
      if (region[a]! & region[b]! & region[c]!) continue;
      if (
        ((region[a]! | region[b]! | region[c]!) & 0x30) === 0 &&
        raster(tx[a]!, ty[a]!, tz[a]!, tx[b]!, ty[b]!, tz[b]!, tx[c]!, ty[c]!, tz[c]!, true)
      )
        continue;
      pair[n++] = a;
      pair[n++] = b;
      pair[n++] = c;
    }
    return n - length;
  }

  return (o: T.Mesh) => (solid(o) ? trim : undefined);
}
