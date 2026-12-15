import * as T from 'three';

// On software rasterisers, pushing 200k triangles through the vertex shader
// costs more than deciding once which of them can be seen from a neighbourhood.
// Keep the original indices, materials and positions. Only the walk pass uses
// this temporary index, so picking at rest, sun shadows and mirrors are intact.
type Batch = {
  bounds: Float32Array;
  source: T.BufferAttribute;
  visible: T.BufferAttribute;
  mesh: T.BufferGeometry;
};
const radius = 0.82;
const angle = (9 * Math.PI) / 180;

export function facing(model: T.Group) {
  const batches: Batch[] = [];
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3();
  const n = new T.Vector3(),
    mid = new T.Vector3();
  model.updateMatrixWorld(true);
  model.traverse((node) => {
    if (!(node instanceof T.Mesh) || node.material.side !== T.FrontSide) return;
    const geometry: T.BufferGeometry = node.geometry;
    const source = geometry.index;
    if (!source || source.count < 360 || geometry.drawRange.start !== 0) return;
    // visibleRuns can append scratch space after the full index range.
    // Never treat that mutable tail as part of a shared carving.
    const count = Math.min(source.count, geometry.drawRange.count);
    const p = geometry.attributes.position!;
    const bounds = new Float32Array((count / 3) * 7);
    const reflected = node.matrixWorld.determinant() < 0;
    for (let i = 0, j = 0; i < count; i += 3, j += 7) {
      a.fromBufferAttribute(p, source.getX(i)).applyMatrix4(node.matrixWorld);
      b.fromBufferAttribute(p, source.getX(i + 1)).applyMatrix4(node.matrixWorld);
      c.fromBufferAttribute(p, source.getX(i + 2)).applyMatrix4(node.matrixWorld);
      mid
        .copy(a)
        .add(b)
        .add(c)
        .multiplyScalar(1 / 3);
      mid.toArray(bounds, j);
      bounds[j + 3] = Math.sqrt(
        Math.max(mid.distanceToSquared(a), mid.distanceToSquared(b), mid.distanceToSquared(c)),
      );
      n.crossVectors(b.sub(a), c.sub(a)).normalize();
      if (reflected) n.negate();
      n.toArray(bounds, j + 4);
    }
    // Retained reliefs may share a geometry with the full model. Share
    // their read-only attributes, never their mutable element buffer.
    const copy = new T.BufferGeometry();
    for (const [key, attr] of Object.entries(geometry.attributes)) copy.setAttribute(key, attr);
    copy.boundingSphere = geometry.boundingSphere;
    copy.boundingBox = geometry.boundingBox;
    const visible = new T.BufferAttribute(source.array.slice(0, count), 1).setUsage(T.DynamicDrawUsage);
    copy.setIndex(visible);
    batches.push({ bounds, source, visible, mesh: copy });
    node.geometry = copy;
  });
  const eye = new T.Vector3(),
    front = new T.Vector3(),
    next = new T.Vector3();
  let oldLimit = -1;
  return (camera: T.PerspectiveCamera) => {
    const tan = Math.tan((0.5 * camera.fov * Math.PI) / 180);
    const limit = Math.atan(tan * Math.hypot(camera.aspect, 1));
    camera.getWorldDirection(next);
    if (
      limit <= oldLimit &&
      front.dot(next) >= Math.cos(angle) &&
      eye.distanceToSquared(camera.position) <= radius * radius
    )
      return;
    eye.copy(camera.position);
    front.copy(next);
    oldLimit = limit + 0.016;
    const threshold = Math.cos(oldLimit + angle);
    for (const { bounds: t, source, visible, mesh } of batches) {
      const from = source.array,
        to = visible.array;
      let k = 0;
      for (let j = 0, i = 0; j < t.length; j += 7, i += 3) {
        const x = t[j]! - eye.x,
          y = t[j + 1]! - eye.y,
          z = t[j + 2]! - eye.z;
        // If the entire eye sphere is behind the oriented triangle,
        // no direction or field of view can reveal its front.
        if (x * t[j + 4]! + y * t[j + 5]! + z * t[j + 6]! > radius + 0.001) continue;
        // Test the enclosing ball against a cone containing all four
        // corners. Allow both the eye and the triangle to move in the
        // dot product and distance terms. No screen or depth readback.
        const spare = (1 + Math.abs(threshold)) * (radius + 0.001 + t[j + 3]!);
        if (
          x * front.x + y * front.y + z * front.z + spare <
          threshold * Math.sqrt(x * x + y * y + z * z)
        )
          continue;
        to[k++] = from[i]!;
        to[k++] = from[i + 1]!;
        to[k++] = from[i + 2]!;
      }
      mesh.setDrawRange(0, k);
      if (k) {
        visible.clearUpdateRanges();
        visible.addUpdateRange(0, k);
        visible.needsUpdate = true;
      }
    }
  };
}
