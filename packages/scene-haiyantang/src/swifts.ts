import * as T from 'three';

// C039. A pair of imagined swifts in the open sky, independent of any
// historical identification. Local coordinates are millimetres, +Z aft.
const { sin, cos, PI } = Math;
const smooth = T.MathUtils.smoothstep;
const tau = PI * 2;

type Part = 'body' | 'wing' | 'tail';

function form() {
  const vertices: Array<[number, number, number, Part]> = [];
  const tones: number[] = [];
  const triangles: number[] = [];
  function v(x: number, y: number, z: number, part: Part, tone: number) {
    tones.push(tone, tone * 0.831, tone * 0.746);
    return vertices.push([x, y, z, part]) - 1;
  }
  function face(a: number, b: number, c: number, flip = false) {
    triangles.push(a, flip ? c : b, flip ? b : c);
  }
  function ring(k: number, n: number, flip = false) {
    for (let i = 0; i < n; i++) {
      const a = k + i,
        b = k + ((i + 1) % n);
      face(a, b, b + n, flip);
      face(a, b + n, a + n, flip);
    }
  }
  const bill = v(0, 2, -70, 'body', 0.007);
  for (const [z, lift, r, h] of [
    [-59, 3, 7, 6],
    [-45, 5, 16, 15],
    [-24, 0, 21, 22],
    [9, -2, 20, 21],
    [41, 0, 14, 12],
  ] as const) {
    const k = vertices.length;
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6;
      const throat = z === -45 && i >= 4;
      v(r * cos(a), lift + h * sin(a), z, 'body', throat ? 0.069 : 0.014 + 0.004 * sin(a));
    }
    if (k > 1) ring(k - 6, 6);
  }
  const rump = v(0, 2, 68, 'body', 0.013);
  for (let i = 0; i < 6; i++) {
    face(bill, 1 + ((i + 1) % 6), 1 + i);
    face(rump, rump - 6 + i, rump - 6 + ((i + 1) % 6));
  }
  for (const side of [-1, 1]) {
    const flip = side < 0;
    // Two short tail lobes. The opening changes as the bird banks.
    const k = v(0, 0, 30, 'tail', 0.014);
    v(16 * side, 0, 55, 'tail', 0.019);
    v(27 * side, 2, 107, 'tail', 0.041);
    v(0, 1, 78, 'tail', 0.024);
    v(11 * side, 6, 63, 'tail', 0.022);
    face(k, k + 1, k + 2, flip);
    face(k, k + 2, k + 3, flip);
    for (let i = 0; i < 4; i++) face(k + 4, k + ((i + 1) % 4), k + i, flip);
    // A closed, cambered wing. Sweep the hand back into a sickle.
    const start = vertices.length;
    for (const [x, lead, trail, h] of [
      [11, -29, 28, 9],
      [35, -36, 22, 8],
      [58, -38, 18, 6],
      [86, -36, 21, 5],
      [114, -29, 22, 4],
      [143, -16, 31, 3],
      [173, 6, 38, 2],
      [193, 29, 49, 1],
    ] as const) {
      const tint = x / 207;
      const row = v(x * side, 0, lead, 'wing', 0.01 + 0.011 * tint);
      v(x * side, h, lead + (trail - lead) * 0.38, 'wing', 0.021 + 0.012 * tint);
      v(x * side, -1, trail, 'wing', 0.018 + 0.049 * tint);
      if (row > start) ring(row - 3, 3, flip);
    }
    const tip = v(207 * side, -1, 56, 'wing', 0.02);
    face(start, start + 2, start + 1, flip);
    for (let i = 0; i < 3; i++) face(tip, tip - 3 + i, tip - 3 + ((i + 1) % 3), flip);
  }
  return { vertices, triangles, tones };
}

// An arcing dive in Three.js metres. The two paths differ in distance,
// phase, angle of approach and frequency. Reverse successive passes.
function path(t: number, id: number, pass: number, p: T.Vector3) {
  const direction = pass % 2 ? -1 : 1;
  const s = sin(pass * 2.39);
  const turn = 6.18 + 0.7 * id + 0.38 * s;
  const square = t * t;
  // The nearer bird banks over the west path. The follower drops from
  // higher up. Both climb back above the trees without a corner in pitch.
  const d = Math.sqrt(square + 0.025) - 1.011;
  const ramp = 0.5 * (d + Math.sqrt(d * d + 0.055));
  const curve = ((2.38 * id - 0.94) * square) / (1 + square);
  const dive = id ? (3.57 * square * square) / (1 + square * square) : 0;
  const climb = 3.27 * (Math.sqrt(1 + 0.33 * square) - 1) + 4.46 * ramp;
  return p.set(
    direction * (5.86 * t + (3.07 + 0.33 * id) * Math.tanh(t) + s * 1.6),
    7.397 + 0.71 * id + climb + curve + dive + 0.06 * t,
    23.24 - 3.5 * id + 0.32 * s - turn * (Math.sqrt(1 + square) - 1) - 0.38 * t,
  );
}

export function swifts() {
  const { vertices, triangles, tones } = form();
  const n = vertices.length;
  const geometry = new T.BufferGeometry();
  const points = new T.BufferAttribute(new Float32Array(6 * n), 3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', points);
  geometry.setAttribute('color', new T.Float32BufferAttribute([...tones, ...tones], 3));
  geometry.setIndex([...triangles, ...triangles.map((i) => i + n)]);
  const material = new T.MeshBasicMaterial({ vertexColors: true, depthWrite: false, transparent: true });
  const mesh = new T.Mesh(geometry, material);
  mesh.name = 'Swifts';
  mesh.visible = false;
  mesh.raycast = () => {};
  const p = new T.Vector3(),
    q = new T.Vector3(),
    r = new T.Vector3();
  const forward = new T.Vector3(),
    right = new T.Vector3(),
    up = new T.Vector3();
  const world = new T.Vector3();
  const bounds = new T.Sphere();
  geometry.boundingSphere = bounds;
  const dt = 0.025;
  function pose(t: number, id: number, pass: number) {
    path(t, id, pass, p);
    path(t - dt, id, pass, q);
    path(t + dt, id, pass, r);
    // Align the spine to the tangent. Lift balances gravity and the
    // acceleration normal to the flight path, giving a coordinated bank.
    forward.subVectors(r, q).normalize();
    up.addVectors(r, q)
      .addScaledVector(p, -2)
      .multiplyScalar(1 / (dt * dt));
    up.y += 9.81;
    right.crossVectors(forward, up).normalize();
    up.crossVectors(right, forward);
    // Alternate short bursts and glides. The long outer feathers lag the
    // shoulder and sweep aft on the upstroke.
    const beat = tau * ((8.24 + 0.32 * id) * t + 0.067 * sin(4.1 * t)) + pass + id;
    const active = smooth(0.5 + 0.5 * sin(t * 4.7 + id * 2.8 + 5.34 + pass), 0.59, 0.97);
    const stroke = sin(beat) * active;
    const arm = 0.076 + 0.66 * stroke;
    const hand = -0.075 + 0.89 * sin(beat - 0.28) * active;
    const sweep = 0.052 + 0.28 * active * (0.5 + 0.5 * cos(beat));
    const spread = 0.55 + 0.37 * Math.abs(up.z) + 0.09 * sin(t * 3.1 + id);
    const pitch = 0.036 + 0.031 * stroke + 0.07 * sin(2.7 * t + id);
    const twist = 0.12 * active * cos(beat);
    const armX = cos(arm),
      armY = sin(arm);
    const tipX = cos(hand) * cos(sweep),
      tipY = sin(hand),
      tipZ = cos(hand) * sin(sweep);
    const size = id ? 0.000953 : 0.001;
    for (let j = 0; j < n; j++) {
      let [x, y, z, part] = vertices[j]!;
      if (part === 'wing') {
        const side = Math.sign(x),
          d = Math.abs(x) - 11;
        const root = Math.min(47, d),
          tip = Math.max(0, d - root);
        x = side * (11 + root * armX + tip * tipX);
        y += root * armY + tip * tipY + twist * (z - 5);
        z += tip * tipZ + 0.018 * d * stroke;
      } else if (part === 'tail') {
        x *= spread;
        y += (z - 30) * pitch;
      }
      world
        .copy(p)
        .addScaledVector(right, x * size)
        .addScaledVector(up, (y - 2.3 * stroke) * size)
        .addScaledVector(forward, -z * size);
      points.setXYZ(j + n * id, world.x, world.y, world.z);
    }
    // Vertex positions include flight in world space. Keep the shared
    // mesh transform fixed and update its frustum bound with the poses.
    if (!id) bounds.center.copy(p);
    else {
      bounds.center.lerp(p, 0.5);
      bounds.radius = bounds.center.distanceTo(p) + 0.27;
    }
  }
  function update(seconds: number) {
    // A pure function of scene time. No extra clock, timers or queued frames.
    const pass = Math.floor((seconds + 10) / 43);
    const t = seconds - 4.9 - pass * 43 - 4 * sin(pass * 2.98);
    mesh.visible = Math.abs(t) < 6.72;
    if (!mesh.visible) return;
    material.opacity = 1 - smooth(Math.abs(t), 5.06, 6.72);
    pose(t, 0, pass);
    pose(t - 0.67 - 0.11 * sin(pass * 1.57), 1, pass);
    points.needsUpdate = true;
  }
  return { mesh, update };
}
