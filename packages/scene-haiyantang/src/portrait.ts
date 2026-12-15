import * as T from 'three';

// Screen support of the *current* casting. A sphere leaves much of the field
// empty when the long muzzle turns towards the viewer. Measure both axes in
// perspective so that the far ear and horns still fit beside the notes.
export function portrait(display: T.Group) {
  const bounds = new T.Box3();
  const coordinates: number[] = [];
  const p = new T.Vector3();
  display.updateMatrixWorld(true);
  display.traverseVisible((node) => {
    if (!(node instanceof T.Mesh) || !/^bronze/.test(node.material.name)) return;
    const xyz = node.geometry.getAttribute('position');
    for (let i = 0; i < xyz.count; i++) {
      p.fromBufferAttribute(xyz, i).applyMatrix4(node.matrixWorld);
      bounds.expandByPoint(p);
      coordinates.push(p.x, p.y, p.z);
    }
  });
  const center = bounds.getCenter(new T.Vector3());
  center.y += (bounds.max.y - bounds.min.y) * 0.055;
  const points = new Float32Array(coordinates);
  for (let i = 0; i < points.length; i += 3) {
    points[i] = points[i]! - center.x;
    points[i + 1] = points[i + 1]! - center.y;
    points[i + 2] = points[i + 2]! - center.z;
  }
  function fit(turn: number, tilt: number, xLimit: number, yLimit: number, zoom: number) {
    const s = Math.sin(turn),
      c = Math.cos(turn),
      up = Math.cos(tilt),
      dy = Math.sin(tilt);
    let full = 0,
      nearest = 0;
    for (let i = 0; i < points.length; i += 3) {
      const x = points[i]!,
        y = points[i + 1]!,
        z = points[i + 2]!;
      const along = s * x + c * z;
      const depth = up * along + dy * y;
      const side = Math.abs(c * x - s * z) / xLimit;
      const height = Math.abs(up * y - dy * along) / yLimit;
      full = Math.max(full, depth + side, depth + height);
      nearest = Math.max(nearest, depth);
    }
    return Math.max(nearest + 0.086, full * zoom);
  }
  return { center, fit };
}
