import * as T from 'three';

// Three front windows face the same direction. Look from the visitor
// reflected behind the wall through a common rectangular opening.
// Its corners define an off-axis frustum and a map in facade coordinates.
export function windows(renderer: T.WebGLRenderer, low: boolean, fallback: T.Texture) {
  const width = low ? 372 : 672;
  const target = new T.WebGLRenderTarget(width, width / 3, {
    type:
      !low && renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  });
  const eye = new T.PerspectiveCamera();
  eye.rotation.y = Math.PI;
  const map = { value: fallback },
    amount = { value: 0 };
  const pf = new T.Frustum(),
    matrix = new T.Matrix4();
  const front = new T.Box3(new T.Vector3(-5.18, 6.53, -20.27), new T.Vector3(5.18, 9.58, -20.14));
  let calls = 0,
    triangles = 0;
  const last = new T.Vector3();
  let owner = '';
  function invalidate() {
    if (owner) target.dispose();
    owner = '';
    clear();
  }
  function clear() {
    calls = triangles = 0;
    map.value = fallback;
    amount.value = 0;
  }
  function render(scene: T.Scene, camera: T.PerspectiveCamera, flow: T.Group) {
    const { x, y, z } = camera.position;
    const d = z + 20.2;
    if (d < 0.45 || scene.userData.light === 'moon') return invalidate();
    const span = (3.06 * camera.projectionMatrix.elements[5]!) / (2 * d);
    const weight = T.MathUtils.smoothstep(span, 0.19, 0.32);
    if (!weight) return invalidate();
    pf.setFromProjectionMatrix(
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    if (!pf.intersectsBox(front)) return invalidate();
    if (owner === scene.uuid && last.equals(camera.position) && !renderer.shadowMap.needsUpdate) {
      amount.value = weight;
      map.value = target.texture;
      return;
    }
    // Keep the depth test just in front of the glazing. Hidden sash backs
    // must not be reflected into the room.
    const dx = 5.73,
      dy = 1.91;
    eye.position.set(x, y, -20.2 - d);
    eye.updateMatrixWorld();
    const near = d + 0.26,
      s = near / d;
    eye.projectionMatrix.makePerspective(
      (x - dx) * s,
      (x + dx) * s,
      (8.06 + dy - y) * s,
      (8.06 - dy - y) * s,
      near,
      200,
    );
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    const dest = renderer.getRenderTarget();
    const visible = flow.visible;
    const before = { ...renderer.info.render };
    try {
      flow.visible = false;
      renderer.setRenderTarget(target);
      renderer.render(scene, eye);
      owner = scene.uuid;
      last.copy(camera.position);
      calls = renderer.info.render.calls - before.calls;
      triangles = renderer.info.render.triangles - before.triangles;
      amount.value = weight;
      map.value = target.texture;
    } finally {
      renderer.setRenderTarget(dest);
      flow.visible = visible;
    }
  }
  return {
    render,
    clear,
    invalidate,
    uniforms: { uGlassMap: map, uGlassWeight: amount },
    stats: () => ({ calls, triangles }),
    dispose: () => target.dispose(),
  };
}
