import * as T from 'three';
import type { Lighting } from './lighting.ts';
import { directionFor } from './sky.ts';
import { stream, columns, foliage, barkTexture, throughLeaf } from './leaves.ts';
import type { Phase } from './route.ts';
import plan from './layout.json' with { type: 'json' };

// Grade C planting. Species, exact positions and seasonal colour are interpretive.
// All site positions below are in Blender metres (south, east, up).
type Habit = 'broad' | 'pine' | 'cedar' | 'bare';
type Detail = 0 | 1 | 2;
const { sin, cos, PI } = Math;
const tau = 2 * PI;
const V = T.Vector3;
const ground = (x: number, y: number, h = -0.07) => new V(x, h, -y);
const drift = (yaw: number, reach: number, rise: number) =>
  new V(cos(yaw) * reach, rise, sin(yaw) * reach);

// A small number of indexed meshes. Each leaf spray grows out from its twig
// in world space and retains its orientation when seen from above or behind.
class Batch {
  p: number[] = [];
  n: number[] = [];
  color: number[] = [];
  uv: number[] = [];
  index: number[] = [];
  vertex(p: T.Vector3, n: T.Vector3, u: number, v: number, color: T.Color, gain: number) {
    this.p.push(p.x, p.y, p.z);
    this.n.push(Math.round(n.x * 127), Math.round(n.y * 127), Math.round(n.z * 127));
    const k = 255 * gain;
    this.color.push(
      Math.min(255, Math.round(color.r * k)),
      Math.min(255, Math.round(color.g * k)),
      Math.min(255, Math.round(color.b * k)),
    );
    this.uv.push(u, v);
  }
  quad(a: number, b: number, c: number, d: number) {
    this.index.push(a, b, c, c, d, a);
  }
  spray(
    cell: number,
    base: T.Vector3,
    axis: T.Vector3,
    w: number,
    yaw: number,
    color: T.Color,
    gain = 1,
    curve = false,
    tilt = 0,
  ) {
    const i = this.p.length / 3;
    const top = base.clone().add(axis);
    const direction = axis.clone().normalize();
    // A little roll keeps spreading winter shoots visible at eye level.
    const side = drift(yaw, 1, tilt).projectOnPlane(direction).normalize();
    const normal = new V().crossVectors(side, direction);
    for (let v = 0; v <= 1; v++) {
      for (const u of curve ? [-1, 0, 1] : [-1, 1]) {
        const p = (v ? top : base).clone().addScaledVector(side, w * 0.5 * u);
        if (curve && u) p.addScaledVector(normal, -w * (v ? 0.17 : 0.08) * (cell < 2 ? 1 : 0.75));
        if (cell < 4) p.addScaledVector(normal, w * (v ? 0.095 : -0.06) * u * sin(yaw * 2.4));
        const n = normal
          .clone()
          .addScaledVector(side, 0.61 * u)
          .addScaledVector(direction, v - 0.35)
          .normalize();
        this.vertex(
          p,
          n,
          ((cell % columns) + 0.5 + 0.496 * u * (sin(2 * yaw) < 0 ? -1 : 1)) / columns,
          (1 - Math.floor(cell / columns) + 0.005 + 0.99 * v) * 0.5,
          color,
          gain * (v ? 1.2 : cell >= 6 ? 0.31 : 0.65),
        );
      }
    }
    if (curve) {
      this.quad(i, i + 1, i + 4, i + 3);
      this.quad(i + 1, i + 2, i + 5, i + 4);
    } else this.quad(i, i + 1, i + 3, i + 2);
  }
  // Low fronds arc toward the ground along the midrib. Longitudinal folds
  // stay legible when walking past the bed at the foot of the wall.
  frond(base: T.Vector3, axis: T.Vector3, width: number, yaw: number, color: T.Color, gain: number) {
    const i = this.p.length / 3;
    const side = drift(yaw + PI * 0.5, 1, 0);
    for (let k = 0; k < 3; k++) {
      const t = k * 0.5;
      const point = base.clone().addScaledVector(axis, t);
      point.y += axis.y * t * (1 - t) * 1.65;
      const tangent = axis.clone();
      tangent.y += axis.y * (1 - 2 * t) * 1.65;
      const normal = new V().crossVectors(side, tangent).normalize();
      for (const u of [-1, 1]) {
        const n = normal
          .clone()
          .addScaledVector(side, u * 0.45)
          .normalize();
        const p = point.clone().addScaledVector(side, u * width * 0.5);
        this.vertex(
          p,
          n,
          (4.5 + 0.496 * u) / columns,
          (0.005 + 0.99 * t) * 0.5,
          color,
          gain * (0.28 + t * 0.94),
        );
      }
    }
    this.quad(i, i + 1, i + 3, i + 2);
    this.quad(i + 2, i + 3, i + 5, i + 4);
  }
  stem(path: T.Vector3[], radius: number, tip: number, sides: number, tone: T.Color, trunk = false) {
    let radial = new V(1, 0, 0);
    let h = 0;
    const count = path.length - 1;
    for (let k = 0; k <= count; k++) {
      const prev = path[Math.max(k - 1, 0)]!;
      const here = path[k]!;
      const tangent = path[Math.min(k + 1, count)]!.clone().sub(prev).normalize();
      if (Math.abs(tangent.dot(radial)) > 0.97) radial.set(0, 1, 0);
      radial.projectOnPlane(tangent).normalize();
      const around = new V().crossVectors(tangent, radial);
      h += here.distanceTo(prev);
      const r =
        (tip + (radius - tip) * (1 - k / count) ** 0.82) * (trunk ? 1 + 0.65 * Math.exp(-2.7 * h) : 1);
      const i = this.p.length / 3;
      for (let j = 0; j <= sides; j++) {
        const a = (j * tau) / sides;
        const normal = radial.clone().multiplyScalar(cos(a)).addScaledVector(around, sin(a));
        const knots = 0.075 * sin(3 * a + here.x * 0.76 + here.z) + 0.047 * cos(5 * a + h * 1.84);
        const p = here.clone().addScaledVector(normal, r * (1 + knots));
        const variation =
          0.78 + (0.24 * k) / count + 0.16 * sin(4 * a + h + here.z) + 0.084 * cos(a * 3 + h * 3.5);
        this.vertex(
          p,
          normal,
          j / sides,
          h * 0.64,
          tone,
          variation * (trunk ? 1 - 0.41 * Math.exp(-2 * h) : 1),
        );
        if (j && k) this.quad(i + j - sides - 2, i + j - sides - 1, i + j, i + j - 1);
      }
    }
  }
  // Software travel swaps the Lambert material for a textured basic one.
  // Approximate the facing and the directional tint once, in linear RGB.
  // This is a visual match only and never reaches the static shadow pass.
  tintTravel(sun: T.Vector3, light: Lighting, tissue: boolean, gain = 1) {
    const rain = light === 'rain',
      moon = light === 'moon';
    for (let i = 0; i < this.color.length; i += 3) {
      const d = (this.n[i]! * sun.x + this.n[i + 1]! * sun.y + this.n[i + 2]! * sun.z) / 127;
      const sky = T.MathUtils.clamp(this.p[i + 1]! * 0.14, 0, 1);
      const face = tissue ? Math.abs(d) : Math.max(0, d);
      const beam = gain * face * (0.37 + 0.63 * sky);
      const fill = gain * (0.38 + 0.15 * sky);
      const r = fill * 0.89 + beam * (moon ? 0.68 : rain ? 1.65 : 1.17);
      const g = fill + beam * (moon ? 0.94 : 0.97);
      const b = fill * 1.18 + beam * (moon ? 1.39 : rain ? 0.51 : 0.84);
      this.color[i] = Math.min(255, Math.round(this.color[i]! * r));
      this.color[i + 1] = Math.min(255, Math.round(this.color[i + 1]! * g));
      this.color[i + 2] = Math.min(255, Math.round(this.color[i + 2]! * b));
    }
  }
  finish(
    group: T.Group,
    name: string,
    map: T.Texture,
    alphaTest: number,
    shadows: boolean,
    light?: Lighting,
  ) {
    if (!this.index.length) return;
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    geometry.setAttribute('normal', new T.Int8BufferAttribute(this.n, 3, true));
    geometry.setAttribute('color', new T.Uint8BufferAttribute(this.color, 3, true));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    geometry.setIndex(this.index);
    const material = new T.MeshLambertMaterial({
      map,
      vertexColors: true,
      side: alphaTest ? T.DoubleSide : T.FrontSide,
      alphaTest,
      emissive: 0x040605,
      alphaToCoverage: Boolean(alphaTest) && (name !== 'twigs' || group.name === 'garden.photo'),
    });
    if (light) {
      material.customProgramCacheKey = () => 'haiyantang-leaf-' + light;
      material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <lights_lambert_pars_fragment>', throughLeaf(light))
          .replace(
            '#include <opaque_fragment>',
            'outgoingLight += reflectedLight.directSpecular;\n#include <opaque_fragment>',
          );
      };
    }
    const mesh = new T.Mesh(geometry, material);
    mesh.name = 'garden.' + name;
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows || name === 'undergrowth';
    group.add(mesh);
  }
}

// Attach laterals to the actual sampled centreline, including at reduced detail.
function onPath(path: T.Vector3[], t: number) {
  const u = (path.length - 1) * t;
  const i = Math.min(path.length - 2, Math.floor(u));
  return path[i]!.clone().lerp(path[i + 1]!, u - i);
}
function smooth(path: T.Vector3[]) {
  return new T.CatmullRomCurve3(path, false, 'catmullrom', 0.42).getPoints(2 * (path.length - 1));
}

// S002 H and Child no. 205 (S063) look through different parts of the
// same screen. Sketch the leaders in metres and grow the whorls on them.
// The photographs establish projected overlap. Each plant is a grade C study.
function winterPair(wood: Batch, twigs: Batch, crown: Batch, low: boolean, travel: boolean) {
  const bare = new T.Color(0xf3f4ef),
    ash = new T.Color(0x9fa3a1);
  const bark = new T.Color(0x726960),
    needles = new T.Color(0x5f725a);
  // Fraction along leader, tip X Y Z, base radius.
  type Limbs = [number, number, number, number, number][];
  const open = [
    ground(-3.43, -8.87, -0.68),
    ground(-3.41, -8.72, 1.43),
    ground(-3.47, -8.41, 3.71),
    ground(-3.39, -8.08, 4.9),
    ground(-3.13, -7.66, 6.24),
    ground(-2.91, -7.6, 7.8),
    ground(-2.98, -7.26, 8.84),
    ground(-2.95, -7.31, 9.91),
    ground(-2.82, -7.04, 11.42),
    ground(-2.75, -6.91, 12.59),
  ];
  const whorls: Limbs = [
    [0.224, -4.92, -8.2, 6.14, 0.038],
    [0.291, -2.85, -7.37, 5.68, 0.026],
    [0.36, -4.57, -9.34, 7.31, 0.041],
    [0.39, -1.32, -6.36, 6.4, 0.033],
    [0.457, -3.36, -5.1, 7.99, 0.032],
    [0.485, -4.85, -7.8, 8.96, 0.036],
    [0.506, -1.31, -6.48, 7.98, 0.029],
    [0.53, -1.35, -7.52, 9.38, 0.028],
    [0.56, -2.81, -9.11, 10.54, 0.033],
    [0.59, -4.75, -6.5, 10.84, 0.031],
    [0.63, -0.82, -6.11, 9.4, 0.034],
    [0.656, -2.93, -5.66, 11.03, 0.025],
    [0.691, -4.12, -9.31, 10.98, 0.026],
    [0.727, -1.01, -6.94, 11.44, 0.025],
    [0.776, -4.05, -6.69, 11.88, 0.019],
    [0.826, -2.06, -7.92, 12.5, 0.017],
    [0.88, -3.36, -7.5, 12.62, 0.016],
    [0.92, -2.03, -6.6, 12.86, 0.013],
    [0.595, -1.12, -5.98, 9.48, 0.022],
    [0.692, -1.09, -6.41, 10.19, 0.02],
    [0.778, -0.43, -5.83, 10.88, 0.019],
    [0.658, -4.81, -6.68, 9.84, 0.024],
  ];
  const screen = [
    ground(8.59, -11.79, -0.08),
    ground(8.62, -11.76, 1.2),
    ground(8.41, -11.66, 2.8),
    ground(8.61, -11.54, 4.18),
    ground(8.58, -11.72, 5.49),
    ground(8.38, -11.61, 6.67),
    ground(8.81, -11.24, 7.77),
    ground(9.29, -11.58, 8.74),
    ground(9.46, -11.82, 10.04),
    ground(9.94, -11.36, 11.53),
  ];
  const fans: Limbs = [
    [0.26, 9.67, -12.36, 3.59, 0.036],
    [0.346, 9.64, -10.06, 5.07, 0.031],
    [0.39, 10.42, -10.16, 5.93, 0.041],
    [0.46, 8.47, -13.11, 6.88, 0.043],
    [0.494, 7.21, -11.93, 7.16, 0.048],
    [0.523, 6.62, -10.15, 7.18, 0.042],
    [0.521, 9.62, -9.2, 7.19, 0.037],
    [0.56, 10.91, -11.68, 7.48, 0.044],
    [0.588, 9.31, -12.06, 7.92, 0.037],
    [0.628, 7.73, -11.55, 8.13, 0.04],
    [0.661, 8.18, -10.12, 8.38, 0.036],
    [0.707, 10.93, -9.65, 8.57, 0.033],
    [0.733, 8.71, -12.31, 9.32, 0.03],
    [0.777, 8.68, -10.21, 9.78, 0.023],
    [0.81, 11.03, -10.84, 10.13, 0.027],
    [0.851, 9.22, -11.78, 10.83, 0.024],
    [0.899, 8.59, -9.85, 10.71, 0.015],
    [0.96, 10.43, -10.71, 11.45, 0.01],
    [1, 10.61, -10.45, 11.61, 0.011],
    [0.705, 11.26, -12.58, 8.6, 0.026],
  ];
  for (const pine of [false, true]) {
    const trunk = pine ? screen : open,
      limbs = pine ? fans : whorls;
    const color = pine ? bark : bare;
    const sprays = travel ? (pine ? 2 : 1) : low ? 2 : 3;
    const leader = travel ? trunk : smooth(trunk);
    wood.stem(leader, pine ? 0.085 : 0.119, 0.006, travel ? 4 : low ? 7 : 10, color, true);
    for (const [index, [t, x, y, z, r]] of limbs.entries()) {
      const shape = stream(26075 + index * 455);
      const base = onPath(leader, t),
        tip = ground(x, y, z);
      const yaw = Math.atan2(tip.z - base.z, tip.x - base.x);
      const arm = [base];
      for (let i = 1; i <= 3; i++) {
        const u = 0.25 * i;
        const bend = Math.sin(PI * u);
        const p = base.clone().lerp(tip, u);
        p.add(
          drift(
            yaw + PI * 0.5,
            shape(-0.19, 0.19) * bend,
            -bend * (pine ? 0.18 : 0.09) + shape(-0.073, 0.073),
          ),
        );
        arm.push(p);
      }
      arm.push(tip);
      const centre = travel ? [base, arm[2]!, tip] : low ? arm : smooth(arm);
      wood.stem(centre, r, 0.004, travel ? 3 : low ? 4 : 5, color);
      const n = pine ? 6 : index % 3 ? 8 : 11;
      for (let i = 0; i < n; i++) {
        if (travel && i % 2 && i !== n - 1) continue;
        const rand = stream(23753 + 3181 * index + 193 * i);
        const root = onPath(centre, i === n - 1 ? 1 : 0.19 + (0.76 * (i + rand(0, 0.65))) / (n - 1));
        const a = yaw + (i % 2 ? 1 : -1) * rand(0.16, pine ? 1.52 : 1.06);
        const len = rand(0.28, 1.16) * (1 - (0.46 * i) / n);
        const end = root
          .clone()
          .add(
            drift(a, len * (pine ? 0.67 : 0.78), len * (pine ? rand(0.045, 0.24) : rand(0.08, 0.84))),
          );
        const mid = root
          .clone()
          .lerp(end, 0.45)
          .add(drift(a + 1.47, rand(-0.061, 0.059), -0.049));
        if (!travel)
          wood.stem(
            low ? [root, end] : [root, mid, end],
            r * rand(0.18, 0.44),
            0.0026,
            3,
            pine ? bark : ash,
          );
        const node = low ? root.clone().lerp(end, 0.51) : mid;
        for (let k = 0; k < sprays; k++) {
          const phi = a + k * 2.4 + rand(-0.75, 0.75);
          const span = rand(0.41, pine ? 1.16 : 1.48) * (travel ? 1.19 : 1);
          const dir = drift(
            pine ? phi : yaw + rand(-1.31, 1.31),
            span * (pine ? 0.78 : 0.63),
            span * (pine ? rand(0.09, 0.39) : rand(0.08, 0.54)),
          );
          const origin = travel ? root : k === 1 ? node : end;
          if (travel) dir.add(end).sub(root);
          const batch = pine ? crown : twigs;
          batch.spray(
            (pine ? 2 : 4) + ((i + k) % 2),
            origin,
            dir,
            span * (pine ? 1.07 : 0.72),
            rand(0, tau),
            pine ? needles : ash,
            rand(0.69, 1.15),
            pine && !low,
            (k % 2 ? 1 : -1) * (pine ? 0.43 : 1.28),
          );
        }
      }
    }
  }
}

// In S002 H dark brush breaks up the light stone near the bank.
// These are staged clumps, with independent streams for each stem.
// Reserve lower gaps looking from the two stations on the north side.
function winterBrush(wood: Batch, twigs: Batch, grass: Batch, low: boolean, travel: boolean) {
  // x, y, soil level, height, spread
  const clumps = [
    [-12.94, -14.14, 0, 4.42, 1.39],
    [-9.13, -10.75, 0, 4.63, 1.31],
    [-6.79, -13.76, -0.61, 1.89, 1.1],
    [-5.68, -14.37, -0.61, 3.64, 1.14],
    [-4.66, -10.94, -0.61, 3.7, 1.09],
    [-1.59, -14.03, -0.61, 2.91, 1.31],
    [-0.63, -15.65, -0.61, 2.21, 1.05],
    [0.95, -12.61, -0.61, 3.09, 1.07],
    [1.41, -14.7, -0.61, 2.6, 1.13],
    [2.77, -12.72, -0.61, 3.87, 1.63],
    [4.05, -9.56, -0.61, 4.59, 1.49],
    [4.61, -14.1, -0.61, 2.99, 1.28],
    [6.53, -12.38, -0.61, 3.47, 1.11],
    [6.39, -14.13, -0.61, 3.47, 1.4],
    [7.16, -10.45, -0.61, 4.56, 1.12],
    [9.17, -10.82, 0, 2.83, 1.04],
    [9.36, -13.43, 0, 3.51, 1.04],
    [12.77, -14.31, 0, 2.52, 1.11],
    [-5.38, -15.48, -0.61, 2.12, 0.96],
    [-2.39, -16.61, -0.61, 2.37, 0.79],
    [-1.82, -16.87, -0.61, 1.46, 0.68],
    [-0.52, -16.95, -0.61, 1.68, 0.87],
    [0.76, -16.71, -0.61, 1.91, 0.63],
    [2.32, -16.52, -0.61, 2.22, 1.11],
    [4.32, -15.25, -0.61, 1.8, 0.84],
    [5.48, -15.34, -0.61, 2.23, 0.92],
    [-2.11, -11.41, -0.61, 1.71, 0.79],
    [-8.21, -14.16, 0, 1.48, 0.74],
    [-4.94, -16.4, 0, 1.12, 0.42],
    [-0.54, -18.19, 0, 0.91, 0.46],
    [4.27, -16.57, 0, 1.25, 0.6],
    [6.58, -16.14, 0, 0.68, 0.51],
    [-8.05, -9.86, -0.61, 2.76, 0.94],
    [-4.12, -11.18, -0.61, 3.08, 0.74],
    [-1.04, -10.2, -0.61, 2.84, 1.21],
    [1.89, -10.05, -0.61, 3.14, 1.02],
    [3.1, -9.47, -0.61, 5.16, 1.25],
    [6.99, -10.77, -0.61, 4.69, 1.29],
    [8.69, -13.74, 0, 3.09, 1.12],
  ] as const;
  const bark = new T.Color(0x595559),
    tip = new T.Color(0x6d6863);
  const silver = new T.Color(0x7b8185),
    dormant = new T.Color(0x46524e);
  for (const [i, [x, y, z, h, w]] of clumps.entries()) {
    const base = ground(x, y, z - 0.083);
    const shape = stream(39567 + i * 733);
    const tint = tip
      .clone()
      .lerp(i % 4 ? silver : dormant, shape(0.27, 0.96))
      .multiplyScalar(shape(0.66, 0.96));
    const spread = shape(0.37, 1.32);
    const tilt = shape(-PI, PI);
    const lean = drift(tilt, w * shape(0.03, 0.45), 0);
    const tall = h > 2.5;
    const stems = travel ? 3 : low ? 4 : tall ? 6 : 4;
    for (let j = 0; j < stems; j++) {
      const brush = stream(18731 + i * 121 + j * 1013);
      const angle = tilt + j * 2.4 + brush(-0.37, 0.37);
      const length = h * (j === 0 ? 1 : brush(0.51, 1.09));
      const out = w * (j === 0 ? 0.21 : brush(0.21, 0.84)) * spread;
      const offset = brush(-0.78, 0.78);
      const colour = tint.clone().multiplyScalar(brush(0.62, 1.18));
      const root = base.clone().add(drift(angle, brush(0.01, 0.16) * w, 0));
      const path = [root];
      for (let k = 1; k <= 4; k++) {
        const t = k * 0.25;
        const reach = out * (0.48 + 0.52 * t) * t;
        const axis = drift(
          angle + (1 - t) * offset + brush(-0.11, 0.11),
          reach,
          length * t * (0.79 + 0.034 * sin(t * 4.79)),
        );
        path.push(root.clone().add(axis).addScaledVector(lean, t));
      }
      // Darker pockets of scrub interrupt the winter stalks.
      const briar = tall && i % 3 !== 2 && j % 2 === 0 && i !== 1;
      if (briar) {
        const d = brush(0.43, 0.74);
        const plume = path[4]!.clone().sub(root).multiplyScalar(d);
        plume.add(drift(angle, w * 0.23, length * 0.19));
        const scrub = new T.Color(i % 2 ? 0x566d69 : 0x657869);
        grass.spray(j % 4 ? 8 : 9, root, plume, w * 1.29, angle + 0.6, scrub, 0.91);
        if (!low && j % 4)
          grass.spray(9, path[1]!, plume.multiplyScalar(0.7), w * 1.13, angle + 2.55, scrub);
      }
      // A short woody spine keeps the fine sprays attached when walking past.
      const core = travel ? [root, path[4]!] : low ? [root, path[2]!, path[4]!] : path;
      wood.stem(core, 0.007 * length, 0.0027, 3, bark);
      const count = (tall ? 8 : 6) - (travel ? 3 : 0);
      for (let k = 0; k < count; k++) {
        const t = k === 0 ? 1 : brush(0.13, 0.91);
        const origin = onPath(core, t);
        const a = angle + brush(-1.71, 1.71);
        const axis = drift(a, w * brush(0.18, 0.77), length * brush(0.21, 0.53));
        const width = w * brush(0.68, 1.47),
          yaw = brush(0, tau),
          gain = brush(0.75, 1.17);
        if (low && k % 2) continue;
        const cell = 4 + ((low ? k / 2 : k) % 2);
        twigs.spray(cell, origin, axis, width, yaw, colour, travel ? 1.95 * gain : gain);
      }
    }
  }

  // An open fork crosses the shell in H. The oblique study leaves it to
  // the left, giving the lip and the stepped edge above it a clear outline.
  const runners = [
    [
      ground(0.78, -11.92, -0.68),
      ground(0.58, -11.97, 1.46),
      ground(0.32, -11.93, 2.45),
      ground(0.17, -11.74, 3.02),
      ground(0.46, -11.58, 3.88),
      ground(0.18, -11.51, 4.37),
      ground(-0.01, -11.48, 4.88),
    ],
    [
      ground(0.32, -11.93, 2.45),
      ground(0.14, -12.17, 2.78),
      ground(-0.19, -12.53, 3.17),
      ground(-0.31, -12.49, 3.54),
      ground(-0.73, -12.41, 4.14),
    ],
    [
      ground(0.17, -11.74, 3.02),
      ground(0.61, -11.39, 3.39),
      ground(0.66, -11.41, 3.79),
      ground(0.93, -11.49, 4.21),
    ],
    [
      ground(0.46, -11.58, 3.88),
      ground(0.09, -11.54, 4.01),
      ground(-0.17, -11.58, 4.1),
      ground(-0.47, -11.71, 4.31),
    ],
  ];
  for (const [i, path] of runners.entries()) {
    const stem = low ? path : smooth(path);
    wood.stem(stem, i === 0 ? 0.033 : 0.013, 0.003, low ? 3 : 5, bark);
    const n = i === 0 ? 12 : 6;
    for (let j = 0; j < n; j++) {
      if (travel && j % 2) continue;
      const r = stream(21708 + i * 751 + j * 137);
      const root = onPath(stem, i === 0 ? 0.31 + (0.68 * j) / n : j / n);
      const len = r(0.48, 0.83);
      const yaw = j * 2.4 + i * 0.97;
      const shoot = drift(yaw, len * r(0.32, 0.67), len * r(0.1, 0.5));
      const mid = root.clone().add(shoot);
      if (!travel) wood.stem([root, mid], 0.006, 0.002, 3, bark);
      for (let k = 0; k < (travel ? 1 : low ? 2 : 3); k++) {
        const a = yaw + k * 2.39 + r(-0.38, 0.38);
        const tip = drift(a, r(0.08, 0.52), r(0.23, 0.65));
        twigs.spray(
          4 + ((j + k) % 2),
          travel ? root : mid,
          travel ? tip.add(shoot) : tip,
          len * r(0.52, 1.13),
          a,
          dormant,
          r(0.88, 1.23),
        );
      }
    }
  }

  // Dry stalks growing from the apron seams, outside the walking strip.
  const stalk = new T.Color(0x918574);
  const tufts = [
    [-6.49, -16.41, 0.31],
    [-5.12, -16.43, 0.62],
    [-3.53, -17.35, 0.39],
    [-2.55, -17.92, 0.47],
    [-2.1, -18.04, 0.41],
    [-1.42, -18.11, 0.33],
    [-0.57, -18.24, 0.57],
    [1.88, -18.01, 0.39],
    [2.21, -18.03, 0.39],
    [3.74, -17.26, 0.41],
    [4.31, -16.67, 0.78],
    [6.13, -16.4, 0.56],
    [6.57, -16.29, 0.38],
    [9.44, -13.53, 0.69],
    [12.42, -14.57, 0.61],
    [-12.53, -14.35, 0.58],
  ] as const;
  for (const [i, [x, y, h]] of tufts.entries()) {
    const weed = stream(13361 + 53 * i);
    for (let j = 0; j < (travel ? 5 : low ? 8 : 14); j++) {
      const size = h * weed(0.36, 1.3);
      const base = ground(x + weed(-0.24, 0.25), y + weed(-0.092, 0.1), -0.067);
      // Keep the same roots when a lighter preset drops the last cards.
      for (let k = 0; k < 3; k++) {
        const a = weed(0, tau);
        const axis = drift(a, size * weed(0.13, 0.62), size * weed(0.82, 1.18));
        const width = size * weed(0.87, 1.27);
        const gain = weed(0.62, 1.26);
        if (k >= (travel ? 1 : low ? 2 : 3)) continue;
        const twig = (j + k) % 3 === 1;
        grass.spray((twig ? 4 : 6) + (j % 2), base, axis, width, a, twig ? tip : stalk, gain);
      }
    }
  }
}

// Low, broken runs at the edge of the grass, keeping the paved forecourt
// and the threshold open. The warm flecks are awns catching the slant light.
function fringeBeds(grass: Batch, low: boolean, travel: boolean, summer: boolean, avenue: boolean) {
  const fern = new T.Color(0x73965c),
    sprout = new T.Color(summer ? 0x9baf60 : 0x8e794e);
  const reed = new T.Color(summer ? 0xc8ae72 : 0xb89e78);
  const cool = new T.Color(summer ? 0x52765c : 0x867459);
  const density = travel ? 1 : low ? 2 : 5;
  function bed(seed: number, x: number, y: number, r: number, h: number, edge = false) {
    const rand = stream(seed);
    const tint = rand(0.73, 1.08);
    for (let j = 0; j < density; j++) {
      const t = rand(0, tau);
      const span = r * Math.sqrt(rand());
      const py = y + sin(t) * span * (edge ? 1.7 : 0.67);
      const px = x + cos(t) * span * (edge ? 0.58 : 1.16);
      const size = h * rand(0.56, 1.24);
      const base = ground(px, py, -0.07 - 0.043 * size);
      const frond = summer && rand() < 0.31;
      const seedHead = !frond && rand() < 0.17;
      const tile = frond ? 10 : seedHead ? 7 : rand() < 0.46 ? 6 : 7;
      const color = frond ? fern : seedHead ? reed : rand() < 0.6 ? sprout : cool;
      const reach = size * (frond ? 1.12 : 0.53);
      const count = travel ? 1 : low ? 2 : 3;
      for (let k = 0; k < count; k++) {
        const a = rand(-0.35, 0.35) + k * 2.4 + j * 2.11;
        const height = size * rand(0.53, 1.07) * (seedHead ? 1.32 : 1);
        const axis = drift(a, reach * rand(0.25, 1), height);
        const yaw = a + PI * 0.5 + rand(-1, 1);
        const width = size * rand(0.93, 1.32) * (travel ? 1.62 : 1);
        const gain = tint * rand(0.81, 1.29);
        if (frond && !low) grass.frond(base, axis, width * 0.88, a, color, gain);
        else grass.spray(tile, base, axis, width, yaw, color, gain);
      }
    }
  }
  const rand = stream(63041);
  // The turf through the west opening is visible from the upper terrace.
  for (let i = 0; i < (summer ? 78 : 32); i++) {
    const x = rand(-6.3, 6.3);
    const d = rand(0.52, 4.92);
    const group = 0.72 + 0.28 * sin(x * 2.6 - d * 1.16);
    const h = rand(0.21, 0.67) * group * (0.58 + 0.18 * d);
    bed(840811 + 97 * i, avenue ? Math.sign(x) * (2.63 + Math.abs(x)) : x, -37 - d, 0.58, h);
  }
  if (avenue) {
    const bank = stream(22032);
    for (const sign of [-1, 1])
      for (let j = 0; j < 88; j++) {
        const u = bank();
        const y = u < 0.49 ? -bank(37.25, 44.9) : -bank(37.42, 38.67);
        const x = u < 0.49 ? bank(2.15, 3.18) : bank(3.19, 18.1);
        const h = (summer ? 0.41 : 0.21) * bank(0.38, 1.28) * (1 + 0.39 * sin(x * 1.45 - y * 1.61));
        bed(7361 + 17 * j + sign, sign * x, y, u < 0.49 ? 0.32 : 0.59, h, u < 0.49);
      }
  }
  if (!summer) return;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 53; i++) {
      const y = rand(-35.4, 8);
      const x = rand(18.48, 20.22);
      const size = rand(0.27, 0.68) * (0.74 + 0.26 * sin(y * 1.27 + x * 1.56));
      bed(97063 + s * 6019 + 223 * i, s * x, y, 0.65, size, true);
    }
    // A few detached leaves at the joint of paving and turf. No litter
    // crosses the forecourt or the walk.
    if (!low) {
      const wind = stream(17639 + 117 * s);
      const ochre = new T.Color(0xcb9456),
        olive = new T.Color(0x9ca653);
      for (const y of [-32.1, -28.4, -24.6, -20.1, -8.3]) {
        for (let j = 0; j < 7; j++) {
          const p = ground(s * wind(18.21, 19.06), y + wind(-0.72, 0.72), -0.06);
          const a = wind(0, tau),
            len = wind(0.081, 0.15);
          grass.spray(
            11,
            p,
            drift(a, len, 0.004),
            len * 0.93,
            a + 1.57,
            j % 3 ? olive : ochre,
            wind(0.9, 1.58),
            true,
          );
        }
      }
    }
    // Break the long seam at the wall return without covering the plinth.
    const wall = stream(60109 + 701 * s);
    for (let j = 0; j < 14; j++) {
      const x = s * wall(19.2, 25.84),
        y = wall(-35.72, -32.87);
      bed(37931 + s * 277 + j * 163, x, y, 0.45, wall(0.22, 0.52));
    }
    for (let i = 0; i < 36; i++) {
      const x = s * wall(22.8, 25.83);
      const y = wall(-35.95, 10);
      const h = wall(0.36, 1.32) * (0.78 + 0.22 * cos(y * 0.62));
      const p = ground(x, y, -0.09);
      const tone = wall() < 0.55 ? fern : cool;
      for (let k = 0; k < (travel ? 1 : low ? 2 : 4); k++) {
        const a = k * 2.4 + x * 0.73 + y;
        const axis = drift(a, h * wall(0.25, 0.68), h * wall(0.56, 1.28));
        grass.spray(k % 2 ? 9 : 8, p, axis, h * 1.21, a + 1.6, tone, wall(0.64, 1.12));
      }
    }
  }
}

// S024 and S050 leave the western axis open. Beyond the paved length,
// stagger low plants, evergreen sprays and winter twigs in front of the
// distant crowns. No other court or cross-wall is implied.
function westVerge(belt: Batch, summer: boolean, low: boolean, travel: boolean) {
  const fringe = stream(52031);
  const shrub = new T.Color(summer ? 0x567557 : 0x6b695e);
  const turf = new T.Color(summer ? 0x96a372 : 0x9e8866);
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 20; j++) {
      const x = sign * (j * 0.91 + 0.57),
        h = fringe(2.7, 5.1);
      const pos = ground(x, -fringe(59.2, 61.1), -0.41);
      const yaw = fringe(-0.45, 0.45);
      belt.spray(
        8,
        pos,
        drift(yaw, h * fringe(-0.29, 0.29), h),
        h * 1.43,
        yaw,
        shrub,
        fringe(0.76, 1.22),
      );
    }
    for (let j = 0; j < 124; j++) {
      const outside = j < 67,
        far = j >= 103;
      const d = far ? fringe(51.4, 60.5) : fringe(40.2, 56.5);
      const x = sign * (far ? fringe(1.96, 6.87) : outside ? fringe(2.7, 7.8) : fringe(1.53, 3.51));
      const h =
        fringe(0.32, 1.1) * (outside ? 1.44 : far ? 2.35 : 0.67) * (1 + 0.34 * sin(x * 1.1 + d * 1.62));
      const pos = ground(x, -d, -0.08);
      const base = outside || far ? (summer ? 0 : 4) : j % 2 ? 6 : 8;
      for (let k = 0; k < 3; k++) {
        const yaw = fringe(0, tau) + k * 2;
        const axis = drift(yaw, h * fringe(0.1, 0.59), h * fringe(0.82, 1.2));
        const gain = fringe(0.65, 1.42);
        if (k < (travel ? j % 2 : 2))
          belt.spray(
            base + ((j + k) % 2),
            pos,
            axis,
            1.42 * h,
            yaw + PI / 2,
            base === 6 ? turf : shrub,
            gain,
          );
      }
    }
  }

  // Advance the same streams at each level of detail.
  const toss = stream(26081);
  for (let j = 0; j < 74; j++) {
    const x = toss(-5.75, 5.75);
    const height = toss(0.45, 1.87) * (0.91 + 0.33 * sin(x * 1.67));
    const pos = ground(x, -toss(summer ? 56.81 : 53.68, 60.56), -0.12);
    const needle = j % 5 === 1;
    const base = needle ? 2 : summer ? 0 : 4;
    const tone = new T.Color(needle ? 0x445d4c : summer ? 0x597457 : 0x816857);
    for (let k = 0; k < 4; k++) {
      const yaw = toss(-0.59, 0.59) + k * 0.71;
      const axis = drift(yaw, toss(-0.36, 0.37) * height, toss(0.7, 1.3) * height);
      if (k < (travel ? j % 2 : low ? 2 : 3))
        belt.spray(base + ((j + k) % 2), pos, axis, 1.42 * height, yaw, tone);
    }
  }
}

// Low foliage behind the avenue and a distant, uneven
// canopy beyond both returns. Keep the eastern sightline unchanged.
function outerGrove(belt: Batch, summer: boolean, low: boolean, travel: boolean, avenue: boolean) {
  const rnd = stream(73717);
  const canopy = new T.Color(summer ? 0x758c7a : 0x787766);
  const shrub = new T.Color(summer ? 0x546e52 : 0x79765d);
  // The west belt runs north to south. The other two stop short of the rear grove.
  for (const side of [-1, 0, 1]) {
    const count = side ? 18 : 25;
    for (let i = 0; i < count; i++) {
      const along = -54 + 4.53 * i + rnd(-1.3, 1.3);
      const depth = rnd(46, 53);
      const beyond = avenue && !side && Math.abs(along) < 9.5;
      const x = side ? side * depth : along,
        y = side ? along : -depth - (beyond ? 18 : 6);
      const size = rnd(6.5, 11.8) + 1.1 * sin(along * 0.33 + side * 2.8);
      const base = ground(x, y, beyond ? -3.45 : -0.3);
      const yaw = (side ? PI / 2 : 0) + rnd(-0.54, 0.54);
      const axis = drift(yaw, rnd(-1.3, 1.3), size);
      const tone = canopy.clone().multiplyScalar(rnd(0.81, 1.45));
      belt.spray(8, base, axis, size * rnd(0.93, 1.18), yaw, tone);
      // Advance the original three-fork stream for every tier so thinning the
      // distant crowns during movement does not move any of the roots.
      const forks = travel ? (i % 2 === 0 ? 1 : 0) : low ? 1 : 2;
      for (let j = 0; j < 3; j++) {
        const crown = base.clone().addScaledVector(axis, rnd(0.32, 0.61));
        const branch = drift(
          yaw + j * 0.97,
          rnd(1.22, 3.51) * (j === 1 ? -1 : 1),
          size * rnd(0.54, 0.88),
        );
        const face = yaw + rnd(-0.77, 0.77);
        const width = rnd(0.58, 0.9) * size;
        if (j < forks) {
          const cell = !summer && j === 1 ? 4 : 9;
          belt.spray(cell, crown, branch, width, face, tone, 1.26);
        }
      }
    }
  }
  // Scatter a lower, denser line beyond the west opening and at both
  // returns. Keep every blade clear of the masonry and the public walk.
  const edge = stream(73737);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 66; i++) {
      const west = i < 24,
        corner = i >= 24 && i < 48;
      let x: number, y: number, height: number;
      if (west) {
        x = side * (i < 14 ? i * 1.66 + 0.42 : edge(8.1, 15.4));
        y = edge(-49.6, -43.3);
        if (avenue && Math.abs(x) < 5.8) y -= 15.3;
        height = edge(1.98, 4.71);
      } else if (corner) {
        x = side * edge(28.58, 31.08);
        y = edge(-39.8, -31.8);
        height = edge(1.98, 3.72);
      } else {
        x = side * edge(23.31, 25.32);
        y = edge(-35.28, -31.39);
        height = edge(0.62, 1.96);
      }
      const color = shrub.clone().multiplyScalar(edge(0.83, 1.62));
      const width = height * edge(1.05, 1.4);
      const p = ground(x, y, -0.17);
      const yaw = west ? 0 : PI * 0.5;
      const sprays = travel ? 1 : low || west ? 2 : 3;
      for (let j = 0; j < 3; j++) {
        const a = yaw + edge(-0.23, 0.23) + j * 0.92;
        const axis = drift(a, edge(-0.36, 0.36), height * edge(0.84, 1.31));
        const w = j === 0 || west ? width : Math.min(1.24, width);
        if (j >= sprays) continue;
        const cell = j === 0 ? 8 : j === 1 ? 9 : summer ? 1 : 4;
        belt.spray(cell, p, axis, w, a, color);
      }
    }
  }
}

// The species and placements change with the period. The two painted
// atlases and bark do not. Share their canvas sources per viewer and let
// every scene release its own texture handles (including walk samplers).
export function plantSources(software: boolean) {
  const crowns = new Map<boolean, T.CanvasTexture>();
  let trunks: T.CanvasTexture | undefined;
  return {
    take(low: boolean) {
      if (!crowns.has(low)) crowns.set(low, foliage(low, software));
      trunks ??= barkTexture(software);
      return { atlas: crowns.get(low)!.clone(), bark: trunks.clone() };
    },
    dispose() {
      for (const source of crowns.values()) source.dispose();
      crowns.clear();
      trunks?.dispose();
      trunks = undefined;
    },
  };
}

export function createGarden(
  phase: Phase,
  low: boolean,
  travel = false,
  light: Lighting = 'clear',
  sources?: ReturnType<typeof plantSources>,
): T.Group {
  // Preserve the low preset's tree locations and scatter sequence during movement.
  if (travel) low = true;
  const group = new T.Group();
  group.name = 'garden.' + phase;
  const summer = phase === 'qing',
    site = phase === 'site';
  const { atlas, bark } = sources?.take(low) ?? { atlas: foliage(low), bark: barkTexture() };
  if (travel) atlas.anisotropy = 1;
  const wood = new Batch(),
    crown = new Batch(),
    twigs = new Batch(),
    remoteWood = new Batch(),
    grove = new Batch(),
    grass = new Batch();
  const scatter = stream(42117);
  const sides = travel ? [3, 3, 4] : low ? [4, 6, 7] : [4, 6, 10];
  const sprays = travel ? [1, 1, 2] : low ? [2, 2, 3] : [3, 4, 4];
  let count = 0;
  // Individually folded leaves project beyond the fine atlas silhouettes
  // at the height of the northern and southern upper flights.
  function tipLeaves(seed: number, start: T.Vector3, axis: T.Vector3, tint: T.Color, bark: T.Color) {
    const rand = stream(seed);
    const angle = Math.atan2(axis.z, axis.x);
    const end = start
      .clone()
      .addScaledVector(axis, 0.94)
      .add(drift(angle, 0.084, 0.035));
    const mid = start
      .clone()
      .lerp(end, 0.56)
      .add(drift(angle + 0.61, 0.043, -0.056));
    wood.stem([start, mid, end], 0.0066, 0.0019, 3, bark);
    for (let j = 0; j < 6; j++) {
      const t = 0.19 + j * 0.162;
      const bud = mid.clone().lerp(end, t);
      const a = angle + (j % 2 ? 1 : -1) * rand(0.48, 1.39);
      const len = rand(0.085, 0.139);
      const blade = drift(a, len, rand(-0.051, 0.054));
      crown.spray(
        11,
        bud,
        blade,
        len * rand(0.69, 1.14),
        a + PI * 0.5 + rand(-0.72, 0.72),
        tint,
        rand(0.96, 1.32),
        true,
      );
    }
  }
  function rootCover(seed: number, x: number, y: number, radius: number) {
    const rand = stream(seed);
    const fallen = new T.Color(0xd0a460),
      dark = new T.Color(0x648259);
    for (let j = 0; j < 18; j++) {
      const a = rand(0, tau),
        dist = radius * rand(1.47, 6.7);
      const near = ground(x, y, -0.089).add(drift(a, dist, 0));
      if (j % 3) {
        const h = rand(0.145, 0.45);
        grass.spray(
          j % 2 ? 7 : 10,
          near,
          drift(a, h * 0.71, h),
          h * 1.15,
          a + 1.53,
          dark,
          rand(0.81, 1.22),
        );
      } else {
        near.y = -0.06;
        const dir = rand(0, tau),
          len = rand(0.09, 0.15);
        grass.spray(
          11,
          near,
          drift(dir, len, 0.002),
          len * 0.89,
          dir + 1.56,
          j % 2 ? dark : fallen,
          rand(0.72, 1.19),
          true,
        );
      }
    }
  }
  function tree(
    x: number,
    y: number,
    h: number,
    kind: Habit,
    detail: Detail = 2,
    soil = -0.07,
    nearNorth = false,
  ) {
    const seed = 3105 + 191 * ++count;
    const rand = stream(seed);
    const pine = kind === 'pine',
      narrow = kind === 'cedar',
      bare = kind === 'bare';
    const cell = bare ? 4 : kind === 'broad' ? 0 : 2;
    const screen = nearNorth || (phase === 'photo' && Math.abs(x) < 5 && y > -18 && y < 0);
    const sprayCount = nearNorth ? 1 : bare && !travel ? (low ? 2 : 3) : sprays[detail]!;
    // Wider sprays replace lost density, except against the walls and at the
    // centre of H where the silhouette of the bare branches is most apparent.
    const confined = !site && detail === 2 && Math.abs(x) > 21.5;
    const spread = confined ? 0.79 : travel && !screen ? (summer ? 1.28 : 1.21) : 1;
    const trunk = detail || travel ? wood : remoteWood;
    const leaves = detail || travel ? (bare ? twigs : crown) : grove;
    const form = stream(seed + 60811);
    const barkColor = new T.Color(
      bare ? (nearNorth ? 0xa3a69e : 0x817e7d) : summer ? 0x958b7d : 0x897b6b,
    );
    barkColor.multiplyScalar(form(0.8, 1.3));
    const tint = new T.Color(
      bare ? (nearNorth ? 0x767e80 : 0x867f76) : pine ? 0x69926f : narrow ? 0x547d6b : 0x85ae77,
    );
    tint.lerp(
      new T.Color(bare ? 0x66574b : summer ? 0xb6ae68 : 0x727659),
      rand(0, narrow ? 0.24 : 0.52),
    );
    if (!summer && !bare) tint.multiplyScalar(0.52);
    // Broad crowns and flatter pine whorls vary in spread and lift,
    // independently of the branch streams staged for the winter photograph.
    const shape = stream(seed + 72061);
    const pad = summer && pine;
    const leafy = summer && kind === 'broad';
    const stairTree = leafy && detail === 2 && Math.abs(x) < 11;
    // The pair by the upper flights face the western sun. The facade
    // shades them from the opposite direction during the moonlit pass.
    if (stairTree && travel) tint.multiplyScalar(light === 'moon' ? 0.77 : 1.34);
    const base = ground(x, y, soil - 0.07);
    const bearing = rand(0, tau),
      driftRate = narrow ? 0.024 : rand(0.02, 0.14);
    const radius = h * rand(0.014, 0.021) * (nearNorth ? 0.61 : 1);
    const sway = rand(6, 12);
    const verge = summer && Math.abs(x) > 19 && detail === 2;
    if (verge && !travel) rootCover(seed + 5217, x, y, radius);
    const lean = confined || screen ? 0.004 : form(0.014, 0.034);
    const bend = form(0, tau);
    // A bent leader with subordinate branches thinning toward the tip.
    const spine = Array.from({ length: 11 }, (_, i) => {
      const t = i * 0.1;
      return base
        .clone()
        .add(drift(bearing, h * driftRate * t, h * t * (pine ? 0.91 : 0.94)))
        .add(drift(bearing + 1.2, h * (0.021 * sin(t * sway) + 0.0065 * sin(t * sway * 2.4)), 0))
        .add(drift(bearing - 0.48, h * lean * (sin(t * sway * 0.85 + bend) - sin(bend)), 0));
    });
    const close = detail === 2 && !low;
    const stride = travel && !screen ? (detail ? 2 : 5) : detail ? 1 : 2;
    const leader = close ? smooth(spine) : spine.filter((_, i) => i % stride === 0);
    trunk.stem(leader, radius, radius * 0.065, sides[detail]!, barkColor, true);
    // Sample the same branch pattern in every quality tier. Only the close
    // trees need separate roots running from the leader down into the turf.
    if (detail === 2 && !screen && !confined) {
      for (let j = 0; j < 5; j++) {
        const angle = bearing + (j * tau) / 5 + form(-0.37, 0.37);
        const attachment = form(0.044, 0.093),
          length = radius * form(1.91, verge ? 5.84 : 3.41);
        if (!close) continue;
        const p = onPath(leader, attachment);
        const heel = base
          .clone()
          .add(drift(angle, radius * (verge ? 1.78 : 1.45), verge ? 0.176 : 0.12));
        const end = base.clone().add(drift(angle, length, -0.08));
        const roots = [p, heel];
        if (verge)
          roots.push(
            heel
              .clone()
              .lerp(end, 0.53)
              .add(drift(angle + 0.72, 0.029, 0.031)),
          );
        roots.push(end);
        trunk.stem(roots, radius * 0.65, 0.026, 4, barkColor);
      }
    }
    const branches = nearNorth ? 13 : detail === 2 ? 15 : detail ? 11 : 7;
    const sparse = bare && !screen;
    let bottom: number;
    if (narrow) bottom = 1;
    else if (pine) bottom = pad ? Math.floor(shape(3.76, 5.63)) : 4;
    else if (sparse) bottom = Math.floor(form(2.6, 5.1));
    else bottom = rand() < 0.5 ? 2 : 3;
    let width = 1;
    if (nearNorth) width = 0.71;
    else if (pad) width = shape(1.03, 1.25);
    else if (leafy) width = shape(0.93, 1.19);
    else if (sparse && !confined) width = form(0.92, 1.24);
    const habit = sparse ? form(0.64, 1.21) : leafy ? shape(0.76, 1.34) : 1;
    for (let j = 0; j < branches; j++) {
      const variation = stream(seed + 239 * j);
      const a = bearing + j * 2.4 + variation(-0.29, 0.29);
      const node = bottom + Math.floor(((10 - bottom) * j) / branches);
      const start = onPath(leader, (node + variation(0, 0.84)) * 0.1);
      const fraction = 1 - node * 0.1;
      const reach =
        h *
        variation(0.82, 1.13) *
        width *
        (narrow ? 0.159 * fraction : pine ? 0.33 * fraction ** 0.5 : 0.29 * fraction ** 0.51);
      const rise =
        h *
        fraction *
        (pine
          ? variation(-0.018, 0.157)
          : narrow
            ? 0.07
            : sparse
              ? variation(0.32, 0.71) * habit
              : variation(0.25, 0.63) * habit);
      const elbow = start
        .clone()
        .add(
          drift(
            a + variation(-0.27, 0.27),
            reach * (screen ? 0.55 : form(0.38, 0.62)),
            rise * (screen ? 0.35 : form(0.27, 0.65)) - (pine ? 0.032 : 0) * h,
          ),
        );
      const tip = start.clone().add(drift(a, reach, rise));
      const r = radius * fraction ** 0.61 * (nearNorth ? 0.43 : bare ? 0.61 : 0.47);
      const segments = travel ? 3 : close && j < 7 ? 5 : detail ? 4 : 3;
      const dip = screen ? 0.016 : detail ? form(-0.012, 0.014) : 0;
      let arm = [start, tip];
      if (detail && !travel) {
        const shoulder = start
          .clone()
          .lerp(elbow, 0.47)
          .add(drift(a + variation(-1.5, 1.5), reach * 0.095, -h * dip));
        arm = [start, shoulder, elbow, tip];
        if (close) arm = smooth(arm);
      } else if (detail === 2) arm = [start, elbow, tip];
      if (!travel || detail) trunk.stem(arm, r, r * 0.16, segments, barkColor);
      const forks = detail === 2 ? 4 : detail ? 3 : 2;
      for (let k = 0; k < forks; k++) {
        const split = sparse ? form(0.36, 0.61) : pad || leafy ? shape(0.31, 0.72) : 2 / 3;
        const tilt = sparse ? form(0.75, 1.44) : leafy ? shape(0.72, 1.36) : 1;
        if (travel && !screen && k && k < forks - 1) continue;
        const f = stream(seed + j * 137 + k * 127);
        const angle = a + (k % 2 ? 1 : -1) * f(0.62, 1.42);
        const place = detail ? split : 0.4;
        const from =
          travel && detail === 2 && k === 0
            ? elbow
            : onPath(arm, place + ((1 - place) * k) / (forks - 1));
        const branch = from
          .clone()
          .add(drift(angle, reach * f(0.19, 0.5), h * (pine ? f(0.01, 0.056) : f(0.045, 0.146) * tilt)));
        const stem = detail && (!low || detail === 2) && (!travel || k === forks - 1 || (screen && !k));
        if (stem) {
          const mid = from
            .clone()
            .lerp(branch, 0.5)
            .add(drift(angle + 1.5, h * 0.014, -0.01 * h));
          trunk.stem(close ? [from, mid, branch] : [from, branch], r * 0.52, 0.009, 3, barkColor);
        }
        const size =
          h *
          (detail === 2 ? 0.185 : detail ? 0.245 : 0.32) *
          (narrow ? 0.39 + fraction * 0.99 : bare ? 1.13 : 1);
        for (let i = 0; i < sprayCount; i++) {
          const yaw = angle + i * 2.4 + f(-0.6, 0.6);
          const len = size * f(0.67, 1.35);
          const axis = drift(
            yaw,
            len * (pad ? f(0.44, 0.86) : pine ? f(0.34, 0.78) : sparse ? f(0.23, 0.72) : f(0.18, 0.57)),
            len * (pad ? f(0.08, 0.39) : leafy ? f(0.28, 0.91) : pine ? f(0.25, 0.56) : f(0.51, 0.95)),
          );
          // On distant trees let the textured twig reach from the leader to
          // the same tip. Near the camera, keep the elbow and terminal fork.
          const root = stem ? branch : from;
          // In winter, a lower shoot opens the outline of the fork. On the
          // tall evergreens, inner sprays also grow from the central leader.
          let origin = root;
          if (sparse && i === 1 && stem) {
            origin = from.clone().lerp(branch, 0.38);
            axis.addScaledVector(branch.clone().sub(from), 0.18);
          }
          if (sparse && i === 0) axis.y *= 0.85;
          if (narrow && (!travel || detail) && i < 2) {
            origin = i ? onPath(arm, 0.48) : start;
            axis.add(root).sub(origin);
          }
          if (travel && !detail) axis.add(root).sub(start);
          if (travel && detail === 2 && !stem) axis.add(branch).sub(from);
          if (stairTree && !low && i === 0 && k === forks - 1)
            tipLeaves(seed + 16661 + j * 79, origin, axis, tint, barkColor);
          const tile = cell + (f() < 0.5 ? 0 : 1);
          leaves.spray(
            !bare && ((!detail && len > 2.31) || (leafy && detail === 2 && i === 1)) ? 9 : tile,
            travel && !detail ? start : origin,
            axis,
            len * (nearNorth ? 0.81 : pine ? 1.16 : sparse ? 1.24 : 1.03) * spread,
            f(0, tau),
            tint,
            f(0.82, 1.36) *
              (summer ? (0.58 + node * 0.074) * (0.82 + 0.103 * k) : 0.73 + node * 0.048) *
              (sparse ? 1.26 : 1),
            close && !bare,
          );
        }
      }
    }
  }

  // The smaller trees flanking the stairs take their cue from S001.
  if (summer) {
    tree(-9.8, 12, 7.8, 'broad');
    tree(10.0, 12.3, 8.25, 'broad');
    tree(-17.6, 9.7, 8.1, 'pine');
    tree(17.7, 10.2, 8.5, 'pine');
  } else if (!site) {
    winterPair(wood, twigs, crown, low, travel);
    count += 2; // Leave downstream tree seeds unchanged.
    tree(-10.17, -9.27, 11.28, 'bare', 2, 0, true);
    tree(15.91, -10.3, 12.8, 'pine');
    tree(-17.8, 9.9, 14.42, 'pine');
    tree(17.9, 10.3, 16.58, 'pine');
  }
  const seasonal = summer ? 'broad' : 'bare';
  for (const sign of [-1, 1]) {
    tree(sign * 21, 1.5, scatter(11, 14), seasonal);
    tree(sign * 22, -9, scatter(10.7, 13), sign === 1 && summer ? 'pine' : seasonal);
    tree(sign * 21.3, -20, scatter(9, 11.5), sign === 1 ? seasonal : 'pine');
    tree(sign * 23.9, -31, scatter(11, 14), seasonal);
    tree(sign * (site ? 24.6 : 22), 12, scatter(11, 14), site ? seasonal : 'pine');
    tree(sign * 12, -42, scatter(10, 13), 'pine', 1);
    tree(sign * (site ? 5.7 : 3.26), site ? -44 : -42.2, scatter(10, 13), seasonal, 1);
    for (let i = 0; i < 11; i++) {
      const y = -43 + i * 8 + scatter(-1.5, 1.5);
      tree(sign * scatter(30, 36), y, scatter(9, 17), i % 4 === 2 ? 'cedar' : seasonal, 1);
    }
    for (let i = 0; i < 16; i++) {
      const y = -49 + i * 6.1 + scatter(-1.6, 1.6);
      tree(sign * scatter(37, 47), y, scatter(11, 21), i % 3 ? 'cedar' : seasonal, 0);
    }
  }
  for (let i = 0; i < 15; i++) {
    const x = (i - 7) * 5.8 + scatter(-1.7, 1.7);
    tree(
      x,
      scatter(-55, -48) - (!site && Math.abs(x) < 3 ? 8 : 0),
      scatter(9, 19),
      i % 4 ? 'cedar' : seasonal,
      0,
    );
    const offset = site && Math.abs(x) < 10 ? Math.sign(x) * 13 : x;
    tree(offset, scatter(site ? 37 : 44, 47), scatter(9, site ? 18 : 13), i % 4 ? seasonal : 'cedar', 0);
  }
  tree(-1.4, site ? -51 : -59, 11.5, 'cedar', 1);
  // Interpret the two rows of dots on S024 as planting. Keep their centres
  // off the line of sight, without constructing a neighbouring building.
  if (!site) {
    for (const sign of [-1, 1]) {
      tree(sign * 3.32, -39.1, 9.34 + sign * 0.53, seasonal, 2);
      tree(sign * 3.18, -45.7, 10.17 - sign * 0.47, seasonal, 1);
      tree(sign * 3.1, -49.4, 9.1 + sign * 0.51, seasonal, 1);
      tree(sign * 17.8, -40.95, 11 + sign * 1.06, sign > 0 ? 'pine' : seasonal, 1);
    }
  }
  if (site) {
    for (const s of [-1, 1]) {
      tree(s * (s < 0 ? 12.4 : 7.9), 29, s < 0 ? 10.4 : 8.4, 'cedar', 1);
      tree(s * 16.2, 6.8, scatter(12, 16), 'bare', 1);
      // S014. Taller winter branches along the two sides, behind the standing stone.
      for (let i = 0; i < 5; i++) {
        tree(s * scatter(22.7, 29.2), 17 + i * 4.6, scatter(14, 19), 'bare', 1);
      }
      tree(s * 17.6, 30, scatter(14, 16), 'bare', 1);
    }
    // Remain in front of the distant earthen platform, beyond the last column bases.
    tree(-4.7, 28.6, 10.5, 'bare', 1);
    tree(3.56, 29.7, 8.7, 'bare', 1);
    tree(0.78, 30.9, 12.4, 'bare', 1);
    tree(12.9, 32, 9.1, 'cedar', 0);
  }
  // Interleaved banks of foliage, rooted low enough to mask the horizon
  // through the open west boundary as well as behind the winter grove.
  const shelter = stream(27001);
  const belt = travel ? crown : grove;
  for (let edge = 0; edge < 4; edge++) {
    const side = edge < 2;
    const sign = edge % 2 ? 1 : -1;
    for (let i = 0; i < 48; i++) {
      const along = (i - 23.5) * 2.15 + shelter(-1.2, 1.2);
      const rear = i % 2 === 0;
      const cross = (side ? (rear ? 49 : 42) : rear ? 57 : 51) + shelter(-2, 3);
      if (site && !side && sign === 1 && Math.abs(along) < 11) continue;
      const retreat = !site && !side && sign < 0 && Math.abs(along) < 10 ? 14 : 0;
      const center = side
        ? ground(sign * cross, along, -0.95)
        : ground(along, sign * cross - retreat, retreat ? -3.2 : -0.95);
      const height = shelter(5.2, 10.3) * (rear ? 1 : 0.81);
      const shade = new T.Color(summer ? 0x647e66 : 0x626460).multiplyScalar(shelter(0.7, 1.48));
      for (let j = 0; j < 4; j++) {
        const direction = j * 2.4 + edge;
        const axis = drift(direction, height * shelter(0.08, 0.35), height * shelter(0.7, 1.09));
        const yaw = (side ? PI / 2 : 0) + shelter(-0.45, 0.45) + j * 0.87;
        const size = height * shelter(0.75, 1.14);
        if (j < (travel ? 1 : low ? 2 : 3))
          belt.spray((j % 2) + 8, center, axis, size, yaw, shade, 1, !low && !rear);
      }
    }
  }
  // Short, sporadic plants at the fringe of the deep shade.
  if (!travel) {
    const margin = stream(27071);
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 114; i++) {
        const x = sign * margin(site ? 25.8 : 30.5, 40);
        const y = margin(-42, 39);
        const height = margin(0.75, site ? 3.05 : 2.81);
        const deciduous = !summer && (Math.abs(x) < 29 || margin() < 0.82);
        const color = new T.Color(summer ? 0x547055 : deciduous ? 0x766854 : 0x627361).multiplyScalar(
          margin(0.63, 1.24),
        );
        const base = ground(x, y, -0.11);
        for (let j = 0; j < (low ? 2 : 3); j++) {
          const axis = drift(margin(0, tau), height * margin(0.09, 0.41), height * margin(0.67, 1.13));
          const cell = (deciduous ? 4 : summer ? 0 : 2) + (j % 2);
          grove.spray(cell, base, axis, height * 1.21, margin(0, tau), color);
        }
      }
    }
  }
  if (!site) westVerge(belt, summer, low, travel);
  outerGrove(belt, summer, low, travel, !site);
  fringeBeds(grass, low, travel, summer, !site);
  const turf = new T.Color(summer ? 0x96a56d : site ? 0xc7b084 : 0x8d887c);
  const brush = new T.Color(summer ? 0x6c895b : site ? 0x826d58 : 0x62645e);
  let patch = 0;
  function tuft(x: number, y: number, z: number, size: number, shrub = false, omit = false) {
    if (!site && y < -36.9 && Math.abs(x) < 3.35) x = (x < 0 ? -1 : 1) * (3.1 + Math.abs(x));
    // Draw fewer summer tufts at low detail but advance the same stream.
    const n = shrub ? (low && !summer ? 5 : 9) : low && !summer ? 2 : 3;
    const base = ground(x, y, z - size * (summer && shrub ? 0.14 : 0.055));
    // Prostrate shoots join the roots to the turf, along with the much
    // narrower tufts at each break in the canopy.
    if (summer && shrub && !travel && y >= -41) {
      for (let k = 0; k < (low ? 1 : 2); k++) {
        const a = x * 1.17 - y * 2 + k * 2.39;
        const p = ground(x, y, z - 0.008);
        grass.spray(
          k === 1 ? 10 : 9,
          p,
          drift(a, size * 0.62, size * 0.16),
          size * 0.72,
          a + PI * 0.5,
          brush,
          0.76,
        );
      }
    }
    const warm = scatter(0.69, 1.23);
    const nearPool = !summer && Math.abs(x) < 17 && y > -18 && y < 4;
    if (travel && !nearPool && !shrub) patch++;
    const keep = shrub ? (nearPool ? 3 : 2) : nearPool || patch % 4 === 0 ? 1 : 0;
    // In H spend the limited geometry on the foreground rows of bare twigs.
    let limit = travel ? keep : low && !shrub ? 2 : n;
    if (summer && shrub && !travel) limit = y < -41 ? (low ? 3 : 4) : low ? 4 : 6;
    else if (!shrub && y < -40) limit = travel || (summer && Math.abs(x) > 11) ? 0 : 1;
    else if (phase === 'photo' && !nearPool) {
      if (travel) limit = shrub || patch % 8 === 0 ? 1 : 0;
      else limit = shrub ? (low ? 3 : 6) : low ? 1 : 2;
    }
    for (let i = 0; i < n; i++) {
      const theta = i * 2.4 + scatter(-0.33, 0.33);
      const tip = drift(theta, size * scatter(0.06, shrub ? 0.69 : 0.39), size * scatter(0.62, 1.25));
      const cell = shrub ? (summer ? 0 : 4) : 6;
      const tone = shrub ? brush : turf;
      const tile = cell + (scatter() < 0.55 ? 1 : 0),
        width = size * scatter(0.85, 1.5),
        yaw = scatter(0, tau),
        gain = warm * scatter(0.76, 1.16);
      if (i >= limit || omit) continue;
      const broad = summer && shrub;
      const fold = broad && !travel && y >= -41 && i < (low ? 1 : 3);
      const turn = broad ? theta + PI * 0.5 + 0.9 * sin(yaw) : yaw;
      grass.spray(tile, base, tip, width * (travel ? 1.18 : broad ? 1.13 : 1), turn, tone, gain, fold);
    }
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 90; j++) {
      const x = scatter(18.9, 24.15),
        y = scatter(-34, 16);
      const size = scatter(0.32, summer ? 1.56 : 1.04);
      tuft(s * x, y, -0.07, summer ? size * Math.min(1, 0.54 + 0.25 * (x - 18.9)) : size, true);
      for (let i = 0; i < (summer ? 6 : low ? 4 : 10); i++)
        tuft(
          s * (x + scatter(-0.72, 0.72)),
          y + scatter(-0.78, 0.78),
          -0.07,
          scatter(0.11, 0.54),
          false,
          summer && low && i >= 3,
        );
    }
    for (let i = 0; i < (low && !summer ? 44 : 60); i++) {
      const x = scatter(0.75, 21),
        y = scatter(-49, -41.25);
      for (let j = 0; j < (low && !summer ? 3 : 7); j++)
        tuft(
          s * x + scatter(-0.6, 0.6),
          y + scatter(-0.35, 0.35),
          -0.07,
          scatter(0.17, 0.64),
          false,
          summer && low && (i >= 44 || j >= 3),
        );
    }
    for (let i = 0; i < 43; i++) {
      tuft(s * scatter(0.2, 30), scatter(-49, -41.25), -0.07, scatter(0.7, 2.4), true);
    }
    if (summer) {
      for (let j = 0; j < 11; j++) {
        const d = scatter(1.76, 4.54);
        const x = s * scatter(0.71, 6.8);
        const size = scatter(0.37, 1.1) * (0.37 + 0.15 * d);
        tuft(x, -37 - d, -0.07, size, true);
      }
    }
    if (site)
      for (let j = 0; j < 44; j++) {
        const a = scatter(12.7, 18),
          b = scatter(-16, 4);
        for (let k = 0; k < (low ? 5 : 6); k++)
          tuft(s * (a + scatter(-0.55, 0.55)), b + scatter(-0.55, 0.55), -0.05, scatter(0.12, 0.59));
      }
  }

  if (site) {
    // Follow the inner foot of the modern fence up to its last bend in scripts/court.py.
    const edge = [
      [0, -18.22],
      [2, -18.16],
      [4.25, -17.3],
      [6.6, -16.75],
      [8.01, -15.86],
      [8.81, -14.73],
      [9.26, -12.57],
      [10.9, -9.22],
      [11.5, -6.06],
      [11.38, -4],
      [10.2, -2.4],
    ] as const;
    for (const sign of [-1, 1]) {
      for (let j = 1; j < edge.length; j++) {
        const [x, y] = edge[j - 1]!,
          [u, v] = edge[j]!;
        const d = Math.hypot(u - x, v - y);
        for (let k = 0; k < (low ? 5 : 11); k++) {
          const t = scatter(),
            dist = scatter(0.15, 0.24),
            size = scatter(0.17, 0.45);
          const a = x + (u - x) * t - (dist * (v - y)) / d,
            b = y + (v - y) * t + (dist * (u - x)) / d;
          tuft(sign * a, b, -0.05, size);
        }
      }
    }
  }

  if (phase === 'photo') {
    // S002 H suggests an uneven screen of scrub. Preserve a partial sightline
    // to the shell through the central branches and keep the public walk clear.
    tree(2.75, -8.14, 4.52, 'bare', 1, -0.61);
    for (const sign of [-1, 1]) {
      tree(sign * 13.5, -13.85, sign < 0 ? 2.64 : 1.41, 'bare', 0, 0);
      tree(sign * 10.75, -8.9, sign < 0 ? 3.5 : 1.83, 'bare', 0, 0);
      for (let j = 0; j < (low ? 58 : 105); j++) {
        const x = scatter(11.8, 16.55);
        const y = scatter(-15.67, -13.9);
        const height = scatter(0.3, 1.08) * (0.88 + 0.21 * sin(x * 1.6 + y * 1.3));
        tuft(sign * x, y, 0, height, j % 6 === 0);
        if (j % 5 === 0)
          tuft(sign * scatter(10.31, 11.5), scatter(-9.04, -7.3), 0, scatter(0.4, 1.6), j % 2 === 0);
      }
      // A broken fringe near the toe of each staircase, outside floorAt's safe strip.
      for (let j = 0; j < 32; j++) {
        const h = scatter(0.13, 0.56);
        tuft(sign * scatter(9.45, 11.5), scatter(-14.49, -13.75), 0, h, j % 6 === 3);
      }
      const stair = plan.stair as [number, number, number][];
      for (let i = 0; i < 7; i++) {
        const [x, y, z] = stair[i]!,
          [u, v, h] = stair[i + 1]!;
        const norm = Math.hypot(u - x, v - y);
        // The stone steps rise three times per flight in court.py.
        const side = scatter() < 0.5 ? 1 : -1;
        const step = Math.floor(scatter(0, 3));
        for (let k = 0; k < (low ? 4 : 7); k++) {
          const t = (step + scatter(0.67, 0.94)) / 3;
          const offset = (side * scatter(0.76, 1.55)) / norm;
          const px = x + (u - x) * t + (v - y) * offset;
          const py = y + (v - y) * t - (u - x) * offset;
          tuft(sign * px, py, z + ((h - z) * (step + 1)) / 3, scatter(0.08, i < 3 ? 0.53 : 0.36));
        }
      }
    }
  }
  // Leave room for the full spread of the plants inside the coping.
  if (!summer) {
    const polygon = plan.basin as [number, number][];
    const z = site ? -0.35 : -0.61;
    for (let i = 0; i < (site ? 140 : low ? 415 : 685); i++) {
      const x = scatter(-8, 8),
        y = scatter(-17.5, -4.6);
      let width = 0,
        clearance = Infinity;
      for (let j = 1; j < polygon.length; j++) {
        const [a, b] = polygon[j - 1]!,
          [u, v] = polygon[j]!;
        if (y > b && y <= v) width = a + ((u - a) * (y - b)) / (v - b);
        const dx = u - a,
          dy = v - b;
        const proj = ((Math.abs(x) - a) * dx + (y - b) * dy) / (dx * dx + dy * dy);
        const t = T.MathUtils.clamp(proj, 0, 1);
        clearance = Math.min(clearance, Math.hypot(Math.abs(x) - a - t * dx, y - b - t * dy));
      }
      if (Math.abs(x) > width || clearance < 0.53 || Math.hypot(x, y - plan.fountain[1]!) < 1.06)
        continue;
      if (site && clearance > 1.9) continue;
      const height = site
        ? scatter(0.09, 0.24)
        : scatter(0.32, 1.26) * (0.91 + 0.47 * sin(x * 1.55 + y * 0.71));
      const room = clearance - 0.26;
      tuft(x, y, z, Math.min(height, room * 0.86));
      if (site)
        for (let j = 0; j < (low ? 4 : 8); j++)
          tuft(x + scatter(-0.16, 0.16), y + scatter(-0.18, 0.18), z, height * scatter(0.57, 1.05));
      if (!site && i % 5 === 0 && room > 1.4) {
        const h = scatter(1.15, 2.95) * (Math.abs(x) > 1.25 ? 1 : 0.61);
        tuft(x, y, z, Math.min(h, room * 0.68), true);
      }
    }
  }
  if (phase === 'photo') winterBrush(wood, twigs, grass, low, travel);
  if (travel) {
    const sun = directionFor(phase, light);
    // The summer leaf mass needs less fill than the open winter crowns.
    const gain = summer ? (light === 'rain' ? 0.53 : light === 'moon' ? 0.68 : 0.76) : 1;
    wood.tintTravel(sun, light, false, gain);
    crown.tintTravel(sun, light, true, gain);
    twigs.tintTravel(sun, light, false);
    grass.tintTravel(sun, light, true, Math.sqrt(gain));
    wood.finish(group, 'branches', bark, 0, false);
    crown.finish(group, 'crowns', atlas, summer ? 0.29 : 0.32, false);
    twigs.finish(group, 'twigs', atlas, 0.174, false);
    grass.finish(group, 'grass', atlas, 0.265, false);
    return group;
  }
  wood.finish(group, 'branches', bark, 0, true);
  crown.finish(group, 'crowns', atlas, 0.342, true, light);
  twigs.finish(group, 'twigs', atlas, phase === 'photo' ? 0.139 : 0.164, true);
  remoteWood.finish(group, 'distant-branches', bark, 0, false);
  grove.finish(group, 'distant-crowns', atlas, 0.255, false, light);
  grass.finish(group, 'undergrowth', atlas, 0.28, summer, light);
  return group;
}
