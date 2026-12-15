import { runnels } from './runoff.ts';
import { visibleRuns } from './batches.ts';
import { waterLight } from './rippling-light.ts';
import { rills } from './rills.ts';
import { overflow } from './cup.ts';
import * as T from 'three';
import plan from './layout.json' with { type: 'json' };
import { type WaterState, activePaths, impacts, spray, waterPaths, zodiacJet } from './fountains.ts';
import { poolLight, shoreDistance, waterSurface } from './water-optics.ts';

// Reflect the eye and the basis in the horizontal pool. Replace the near
// plane with the surface so underwater stones cannot appear above it.
function reflection(camera: T.PerspectiveCamera, mirror: T.PerspectiveCamera) {
  mirror.position.copy(camera.position);
  mirror.position.y = 2 * plan.water - camera.position.y;
  const mirrorDir = camera.getWorldDirection(new T.Vector3());
  mirrorDir.y = -mirrorDir.y;
  mirror.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
  mirror.up.y *= -1;
  mirror.lookAt(mirrorDir.add(mirror.position));
  mirror.updateMatrixWorld();
  const projection = mirror.projectionMatrix.copy(camera.projectionMatrix);
  projection.elements[0] *= 0.88;
  projection.elements[5] *= 0.88;
  const plane = new T.Plane(new T.Vector3(0, 1, 0), -plan.water + 0.018);
  plane.applyMatrix4(mirror.matrixWorldInverse);
  const clip = new T.Vector4(...plane.normal.toArray(), plane.constant);
  const corner = new T.Vector4(Math.sign(clip.x), Math.sign(clip.y), 1, 1);
  corner.applyMatrix4(mirror.projectionMatrixInverse.copy(projection).invert());
  clip.multiplyScalar(2 / clip.dot(corner));
  const e = projection.elements;
  e[2] = clip.x;
  e[6] = clip.y;
  e[10] = clip.z + 1;
  e[14] = clip.w;
  mirror.projectionMatrixInverse.copy(projection).invert();
}

export function createWater(
  scene: T.Scene,
  renderer: T.WebGLRenderer,
  low: boolean,
  field: T.Texture,
  software: boolean,
  reflectPaving: boolean,
  model: T.Group,
) {
  const arcs = waterPaths();
  const time = { value: 0 };
  const running = { value: 1 };
  const baseline = activePaths(arcs, 'horse');
  const shore = shoreDistance();
  const light = poolLight(scene),
    runoff = runnels(time, light, low, field);
  const landing = impacts(arcs, shore, runoff.targets),
    horse = impacts(baseline, shore, runoff.targets);
  const locations = { value: landing };
  const target = new T.WebGLRenderTarget(low ? 320 : 768, low ? 208 : 512, {
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
    type:
      !low && renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType,
  });
  const pass = { value: false };
  const useMirror = { value: false };
  const historyWeight = { value: 0 };
  const eye = new T.Vector3();
  const matrix = new T.Matrix4();
  const mirror = new T.PerspectiveCamera();
  const rim = [
    ...plan.basin,
    ...plan.basin
      .slice(1, -1)
      .reverse()
      .map(([x, y]) => [-x!, y!]),
  ];
  const path = new T.Shape(rim.map(([x, y]) => new T.Vector2(x, y)));
  const shape = new T.ShapeGeometry(path);
  shape.rotateX(-Math.PI / 2);
  shape.translate(0, plan.water, 0);

  const surface = waterSurface(light, {
    useMirror,
    historyWeight,
    seconds: time,
    flowing: running,
    uWaves: { value: field },
    uLanding: locations,
    uMirror: { value: target.texture },
    reflectedCamera: { value: matrix },
  });
  const pool = new T.Mesh(shape, surface);
  pool.userData.subject = 'pool';
  pool.onBeforeRender = light.bind;
  const jets = spray(baseline, time, low, field, light);
  const extraArcs = arcs.filter((a) => !baseline.includes(a));
  const others = spray(extraArcs, time, low, field, light);
  const node = new T.Group();
  const detailed = software ? new T.Group() : node;
  if (software) node.add(detailed);
  const sheen = low || scene.userData.light === 'moon' ? undefined : waterLight(model, light, surface);
  if (sheen) detailed.add(sheen);
  const sheet = overflow(baseline, time, field, light, low);
  const channels = rills(baseline, time, field, light, low);
  detailed.add(pool, sheet, jets, others, channels, runoff.node);
  // Under a few pixels wide, round jets can use a triangular section.
  // Keep every outlet and trajectory, including the cups in the distance.
  const quick = software
    ? ([
        spray(baseline, time, true, field, light, true),
        spray(extraArcs, time, true, field, light, true),
      ] as const)
    : undefined;
  if (quick) node.add(...quick);
  scene.add(node);
  const bounds = new T.Box3().setFromObject(pool).expandByPoint(new T.Vector3(0, 6, 1));
  const flightBounds = new T.Box3().setFromObject(jets).expandByScalar(0.28);
  const flags = new T.Box3(new T.Vector3(-18.1, -0.02, -2), new T.Vector3(18.1, 0.02, 36.92));
  const frustum = new T.Frustum();
  const current = new T.Matrix4();
  const previous = new T.Matrix4();
  let fresh = false;
  let prepared = false;
  let stationary = false;
  let extra = { calls: 0, triangles: 0 };
  let previousMode: WaterState | undefined;
  let selected: T.Group | undefined;
  let desk: T.Group | undefined;
  function release(group: T.Group) {
    group.removeFromParent();
    group.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Points) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
  }
  // Keep the ordinary tour unchanged. On opening the hour dial, share a
  // curtain and pool impact map. All twelve mouths land in the cup, so
  // only the jets above the pool need replacing on a change of hour.
  function select(mode: WaterState) {
    if (selected) {
      release(selected);
      selected = undefined;
    }
    if (mode === 'horse' || mode === 'all' || mode === 'still') {
      if (desk) {
        release(desk);
        locations.value.dispose();
      }
      desk = undefined;
      locations.value = mode === 'all' ? landing : horse;
      return;
    }
    const active = activePaths(arcs, mode);
    if (!desk) {
      const fixed = active.filter((a) => !zodiacJet(a));
      desk = spray(fixed, time, low, field, light);
      locations.value = impacts(fixed, shore, runoff.targets);
      detailed.add(desk);
    }
    selected = spray(active.filter(zodiacJet), time, low, field, light);
    detailed.add(selected);
  }
  function update(camera: T.PerspectiveCamera, t: number, mode: WaterState, fast: boolean) {
    // A walk frame also uses the full model when shadows are being rebuilt.
    stationary = software && !fast && !renderer.shadowMap.needsUpdate;
    if (software && !prepared) {
      // Static views only. Mirror, walking and picking keep the full index
      // range. Even at maximum sway the spray moves less than 26 mm along
      // any axis, within the 40 mm margin of visibleRuns. Leave the freely
      // moving points, swifts and travel models outside this optimization.
      visibleRuns(detailed, camera);
      detailed.traverse((o) => {
        if (!(o instanceof T.Mesh) || o.onBeforeRender === light.bind) return;
        const clip = o.onBeforeRender;
        o.onBeforeRender = (...args) => {
          light.bind();
          if (stationary) clip.apply(o, args);
        };
      });
      prepared = true;
    }
    time.value = mode === 'still' ? 0 : t;
    extra = { calls: 0, triangles: 0 };
    useMirror.value = false;
    historyWeight.value = 0;
    if (!node.visible) return false;
    if (previousMode !== mode) {
      previousMode = mode;
      running.value = mode === 'still' ? 0 : 1;
      select(mode);
      fresh = false;
    }
    if (sheen) sheen.visible = !fast && mode !== 'still';
    runoff.node.visible = channels.visible = sheet.visible = mode !== 'still';
    jets.visible = !(quick && fast) && mode !== 'still' && !selected;
    others.visible = !(quick && fast) && mode === 'all';
    if (quick) {
      quick[0].visible = fast && mode !== 'still' && !selected;
      quick[1].visible = fast && mode === 'all';
    }
    current.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(current);
    const basin = frustum.intersectsBox(bounds);
    const active = basin || (mode !== 'still' && frustum.intersectsBox(flightBounds));
    // Reflections can outlive the view of the water when looking back at
    // the western grove. The paving alone never schedules an animation.
    if (!basin && !(reflectPaving && frustum.intersectsBox(flags))) return active;
    if (fast) {
      historyWeight.value = fresh
        ? 1 - T.MathUtils.smoothstep(eye.distanceTo(camera.position), 0.4, 7)
        : 0;
      return active;
    }
    useMirror.value = true;
    if (fresh && current.equals(previous)) return active;
    reflection(camera, mirror);
    matrix.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
    pool.visible = false;
    if (sheen) sheen.visible = false;
    const before = renderer.getRenderTarget();
    try {
      pass.value = true;
      renderer.setRenderTarget(target);
      renderer.render(scene, mirror);
      const { calls, triangles } = renderer.info.render;
      extra = { calls, triangles };
      previous.copy(current);
      eye.copy(camera.position);
      fresh = true;
    } finally {
      pass.value = false;
      pool.visible = true;
      if (sheen) sheen.visible = mode !== 'still';
      renderer.setRenderTarget(before);
    }
    return active;
  }
  return {
    node,
    update,
    // Wet paving shares this period's aligned mirror. A surface visible in
    // the mirror must bind a different texture for the duration of its pass.
    reflectionMap: target.texture,
    reflectionMatrix: matrix,
    pass,
    useMirror,
    historyWeight,
    invalidate() {
      fresh = false;
      useMirror.value = false;
      historyWeight.value = 0;
    },
    stats: () => extra,
    dispose() {
      select('still');
      landing.dispose();
      horse.dispose();
      runoff.dispose();
      target.dispose();
    },
  };
}
