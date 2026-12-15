// Particle study of the water below the shell in world metres (Y up).
// Run in Node after the final geometry has been packed.
import { Ray, Vector3, Triangle, Box3 } from 'three';
import { waterPaths, flight, splashContact } from '../src/fountains.ts';
import plan from '../src/layout.json' with { type: 'json' };
import { readScene } from './geometry.mjs';
import { interval as step, decode, resample } from '../src/rill-path.ts';
import assert from 'node:assert/strict';
import { parseArgs } from 'node:util';
import { readFileSync, writeFileSync } from 'node:fs';

const cell = (i, j, k) => i + j * 512 + k * 512 * 512;
const hash = (v, size) => cell(Math.floor(v.x / size), Math.floor(v.y / size), Math.floor(v.z / size));
const ball = 0.0065;
const bin = 0.049,
  support = 3.5 * ball;

async function stone(file) {
  const scene = await readScene(file);
  scene.updateMatrixWorld(true);
  const bins = new Map();
  scene.traverse((o) => {
    if (!o.isMesh || o.material.name !== 'rock') return;
    const g = o.geometry;
    const p = (i) =>
      new Vector3()
        .fromBufferAttribute(g.attributes.position, g.index.getX(i))
        .applyMatrix4(o.matrixWorld);
    for (let i = 0; i < g.index.count; i += 3) {
      const t = new Triangle(p(i), p(i + 1), p(i + 2));
      t.n = t.getNormal(new Vector3());
      if (t.n.lengthSq() < 0.5) continue;
      const { min: a, max: b } = new Box3().setFromPoints([t.a, t.b, t.c]).expandByScalar(0.028);
      if (b.y < plan.water || a.y > 1.25 || b.z < 1.35 || a.z > 4.12 || a.x > 2.25 || b.x < -2.25)
        continue;
      a.divideScalar(bin).floor();
      b.divideScalar(bin).floor();
      for (let i = a.x; i <= b.x; i++)
        for (let j = a.y; j <= b.y; j++)
          for (let k = a.z; k <= b.z; k++) {
            const id = cell(i, j, k);
            if (!bins.has(id)) bins.set(id, []);
            bins.get(id).push(t);
          }
    }
  });
  // Nearest oriented face. When outside an edge or a vertex, use the
  // shortest vector, independent of which of the tied faces was visited.
  const near = new Vector3(),
    best = new Vector3();
  const clearance = (p, normal) => {
    const tris = bins.get(hash(p, bin));
    if (!tris) return 1;
    let min = 0.023 ** 2,
      hit;
    for (const t of tris) {
      t.closestPointToPoint(p, near);
      const d = near.distanceToSquared(p);
      if (d < min) {
        min = d;
        hit = t;
        best.copy(near);
      }
    }
    if (!hit) return 1;
    normal.copy(p).sub(best);
    // A particle moving at 6 m/s travels 13 mm per tick. Ignore a
    // backwards normal more than 9 mm inside a fold. The final admission
    // test independently rejects tracks which ever cross a polygon.
    const sign = normal.dot(hit.n) < 0 && min < 0.009 ** 2 ? -1 : 1;
    const d = Math.sqrt(min);
    if (d < 1e-8) normal.copy(hit.n);
    else normal.multiplyScalar(sign / d);
    return sign * d;
  };
  // Test actual segments, including the cuts made by lookup on the GPU.
  // Each midpoint is at most 20 mm from either end of its segment.
  const ray = new Ray(),
    centre = new Vector3();
  function crosses(path) {
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i];
      const length = a.distanceTo(b);
      const steps = Math.ceil(length / 0.04);
      ray.set(a, ray.direction.subVectors(b, a).normalize());
      for (let k = 0; k < steps; k++) {
        const id = hash(centre.lerpVectors(a, b, (k + 0.5) / steps), bin);
        const faces = bins.get(id);
        if (!faces) continue;
        for (const tri of faces) {
          const hit = ray.intersectTriangle(tri.a, tri.b, tri.c, false, near);
          if (hit && hit.distanceTo(a) <= length) return true;
        }
      }
    }
    return false;
  }
  return { clearance, crosses };
}

function tap(side) {
  const arcs = waterPaths().filter((a) => a.ribbon === side + 2);
  const points = arcs.map((a) => {
    const u = splashContact(a) - 0.017;
    const duration = Math.sqrt((2 * a.lift) / 9.81);
    const position = flight(a, u);
    const velocity = flight(a, u + 0.0001)
      .sub(flight(a, u - 0.0001))
      .divideScalar(duration * 0.0002);
    return { position, velocity };
  });
  return (q) => {
    const f = q * (points.length - 1);
    const i = Math.floor(f),
      a = points[i],
      b = points[i + 1];
    const p = a.position.clone().lerp(b.position, f - i);
    const v = a.velocity.clone().lerp(b.velocity, f - i);
    return { p, v };
  };
}
const adjacent = [0];
for (let i = -1; i <= 1; i++)
  for (let j = -1; j <= 1; j++)
    for (let k = -1; k <= 1; k++) if (i || j || k) adjacent.push(cell(i, j, k));

// Start with a curtain of 18 samples across each lip. 235 steps of
// warm-up before collecting complete passes to the receiving pool.
function simulate(side, check) {
  const feed = tap(side);
  let seed = 1785 + side;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const normal = new Vector3(),
    sep = new Vector3(),
    delta = new Vector3();
  const mobile = new Map();
  let cloud = [];
  const paths = [];
  let contacts = 0;

  for (let tick = 0; tick < 909; tick++) {
    for (let j = 0; j < 18; j++) {
      const { p, v } = feed((j + 0.32 + 0.36 * random()) / 18);
      p.z += 0.0024 * (random() - 0.5) + 0.003 * Math.sin(tick * 0.076 + j * 0.31);
      v.z += 0.22 * (random() - 0.5);
      v.x += 0.16 * (random() - 0.5);
      cloud.push({
        p,
        v,
        tick,
        j,
        chain: null,
        adj: [],
        shift: new Vector3(),
        next: new Vector3(),
        n: new Vector3(),
        cd: 1,
        prev: new Vector3(),
        samples: tick >= 235 && tick < 481 ? [] : null,
      });
    }
    mobile.clear();
    for (const a of cloud) {
      a.v.y -= 9.81 * step;
      a.prev.copy(a.p);
      a.p.addScaledVector(a.v, step);
      a.adj.length = 0;
      a.shift.setScalar(0);
      a.n.setScalar(0);
      a.cd = 1;
      const c = hash(a.p, support);

      for (const d of adjacent) {
        for (let b = mobile.get(c + d); b; b = b.chain) {
          if (a.p.distanceToSquared(b.p) < support * support) {
            a.adj.push(b);
          }
        }
      }
      a.chain = mobile.get(c);
      mobile.set(c, a);
    }
    // Finite free stream. Short range separation, weak cohesion at the
    // edge of the kernel. Integrate contact against the packed surface.
    for (let i = 0; i < 3; i++) {
      for (const a of cloud) {
        for (const b of a.adj) {
          sep.subVectors(a.p, b.p);
          const r = sep.length() || 1e-8;
          const dr = 2 * ball - r;
          const stretch = Math.max(0, Math.min(-dr, support - r));
          const value = dr > 0 ? 0.343 * dr : -0.0032 * stretch;
          sep.multiplyScalar(value / r);
          a.shift.add(sep);
          b.shift.sub(sep);
        }
      }
      for (const a of cloud) {
        a.p.add(a.shift);
        a.shift.setScalar(0);
        if (i > 0 && a.cd > 0.02) continue;
        const h = check(a.p, normal);
        a.cd = h;
        if (h < ball) {
          contacts++;
          a.n.copy(normal);
          a.p.addScaledVector(normal, ball - h);
        }
      }
    }
    for (const a of cloud) {
      a.next.subVectors(a.p, a.prev).multiplyScalar(1 / step);
      if (a.n.lengthSq()) {
        const arrive = a.v.dot(a.n);
        const out = a.next.dot(a.n);
        if (arrive < 0 && out < -arrive * 0.04) a.next.addScaledVector(a.n, -arrive * 0.04 - out);
        a.next.multiplyScalar(0.993);
        if (arrive < -3.3) {
          // Frontal impact disrupts the sheet.
          const u = (a.j - 8.5) / 8.5;
          const swirl = (random() - 0.5) * 1.84;
          a.next.x += (side ? 1 : -1) * u * 1.65 + swirl;
          a.next.z += (random() - 0.52) * 1.29;
          a.next.multiplyScalar(0.74);
        }
      }
      // Aerated flow immediately after impact loses momentum. The two
      // slopes and the small variations in drag are artistic choices.
      if (tick - a.tick < 44 && a.next.y > -3.35) {
        const mist = 1 - (tick - a.tick) / 44;
        const loss = 0.5 + 0.5 * Math.sin(tick * 0.046);
        const drag = (side ? 0.06 : 0.043) * mist * mist * (0.67 + 1.16 * loss);
        a.next.multiplyScalar(1 - drag * (0.99 + 0.43 * Math.sin(0.05 * tick + 0.461 * a.j)));
      }
      a.v.copy(a.next);
    }
    for (const a of cloud)
      for (const b of a.adj) {
        const s = Math.max(0, 1 - a.p.distanceTo(b.p) / support);
        if (!s) continue;
        delta.subVectors(b.next, a.next).multiplyScalar(0.06 * s);
        a.v.add(delta);
        b.v.sub(delta);
      }
    cloud = cloud.filter((a) => {
      const t = tick - a.tick;
      if (a.samples && (t < 14 || t % 4 === 0 || a.p.y <= plan.water)) {
        a.samples.push({ t, p: a.p.clone() });
      }
      if (a.p.y <= plan.water) {
        if (a.samples && a.p.z < 4.36 && a.p.z > 1.75 && Math.abs(a.p.x) < 2.1) paths.push(a.samples);
        return false;
      }
      return tick - a.tick < 630;
    });
  }
  console.log({ side, contacts, completed: paths.length });
  return paths;
}

// Keep the first impact, changes of direction and the last contact.
// Quantise only after reducing the curves in position *and* time.
function knots(p) {
  const indices = [0];
  const impact = p.findIndex((v) => check(v.p, new Vector3()) < 0.0073);
  if (impact <= 0 || impact > 13) return;
  const m = p.length - 1;
  if (p[m].p.y > plan.water || p[m].p.z < 2.46 || p[m].t > 473) return;
  function reduce(i, j) {
    let gap = 0.002,
      best = 0;
    const a = p[i],
      b = p[j];
    for (let k = i + 1; k < j; k++) {
      const d = a.p
        .clone()
        .lerp(b.p, (p[k].t - a.t) / (b.t - a.t))
        .distanceTo(p[k].p);
      if (d > gap) {
        gap = d;
        best = k;
      }
    }
    if (best) {
      reduce(i, best);
      reduce(best, j);
    } else indices.push(j);
  }
  indices.push(impact);
  reduce(impact, m);
  let last = [0, 0, 0, 0];
  const row = [];
  for (const i of indices) {
    const { p: v, t } = p[i];
    const mm = [t, ...v.toArray().map((n) => Math.round(1000 * n))];
    row.push(...mm.map((a, i) => a - last[i]));
    last = mm;
  }
  return row;
}
function pack(all, count) {
  let seed = 1748;
  const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const output = [];
  for (const paths of all) {
    // Preserve the dense groups but allow some sparse offshoots.
    const mix = new Map();
    const shuffled = paths.map((a) => [rng(), a]).sort(([a], [b]) => a - b);
    const valid = [];
    for (const [, a] of shuffled) {
      const row = knots(a);
      if (!row || measure(row) === undefined) continue;
      const { x, z } = a.at(-1).p;
      const key = Math.floor(x * 12) + Math.floor(z * 12) * 512;
      const n = mix.get(key) || 0;
      mix.set(key, n + 1);
      valid.push({ row, n });
    }
    console.log('candidate count', valid.length);
    const chosen = valid
      .map((o) => [o.row, (0.38 + Math.sqrt(o.n + 1) * 0.35) * rng()])
      .sort((a, b) => a[1] - b[1])
      .slice(0, count);
    output.push(...chosen.map(([r]) => r));
  }
  return output;
}

const { values: args } = parseArgs({
  options: {
    input: { type: 'string', default: 'src/assets/qing.glb' },
    output: { type: 'string', default: 'src/assets/runoff.json' },
    bake: { type: 'boolean' },
  },
});
const { clearance: check, crosses } = await stone(args.input);
const count = 116;
function measure(row) {
  const path = decode(row);
  const p = path.map((c) => c.p);
  const first = p[1],
    last = p[p.length - 1];
  if (last.y > plan.water + 0.0001 || last.y < plan.water - 0.012) return;
  const h = check(first, new Vector3());
  if (!(h > 0.004 && h < 0.008)) return;
  const source = p[0];
  if (Math.abs(source.x) < 0.52 || Math.abs(source.x) > 0.84 || source.z < 2.318 || source.z > 2.41)
    return;
  if (path[1].t > 13 * step || first.distanceTo(source) > 0.107) return;
  if (crosses(p) || crosses(resample(path))) return;
  return h;
}
let rows;
if (args.bake) {
  rows = pack(
    [0, 1].map((side) => simulate(side, check)),
    count,
  );
} else {
  rows = JSON.parse(readFileSync(args.output));
}
assert.equal(rows.length, count * 2);
let worst = 0,
  keys = 0;
for (const [i, row] of rows.entries()) {
  const result = measure(row);
  assert.notEqual(result, undefined, 'Rock crossing or stale landing at path ' + i);
  assert.equal(row.length % 4, 0);
  assert(row.every(Number.isSafeInteger));
  assert.equal(decode(row)[0].p.x < 0, i < count);
  worst = Math.max(worst, result);
  keys += row.length / 4;
}
console.log(
  'Verified',
  rows.length,
  'tracks,',
  keys,
  'film keys. First contact at most',
  (worst * 1000).toFixed(3),
  'mm above rock.',
);
if (args.bake) {
  const { format } = await import('prettier');
  writeFileSync(args.output, await format(JSON.stringify(rows), { parser: 'json', printWidth: 105 }));
}
