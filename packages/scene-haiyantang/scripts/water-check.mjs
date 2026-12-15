/** Compare the live trajectories with the saved model and both delivery meshes. */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { Vector3 } from 'three';
import { readScene } from './geometry.mjs';
import { activePaths, arcSteps, flight, waterPaths, zodiacJet } from '../src/fountains.ts';
import {
  backwater,
  falls,
  feeds,
  feedStrip,
  lionFeeds,
  localPoint,
  returns,
  returnStrip,
  spillSteps,
  spillPoint,
} from '../src/channels.ts';
import { mouths } from './mouths.mjs';
import plan from '../src/layout.json' with { type: 'json' };

const root = resolve(import.meta.dirname, '..');
const toBlender = (p) => [p.x, -p.z, p.y];
const base = waterPaths();
const noon = activePaths(base, 'noon').filter(zodiacJet);
const hours = noon.map(({ key }) => activePaths(base, 'dial.' + key.slice(7)).filter(zodiacJet));
assert.equal(noon.length, 12);
assert.deepEqual(
  hours,
  noon.map((arc) => [arc]),
);
const sample = (steps) =>
  [...base, ...noon].map((arc) => ({
    key: arc.key,
    ribbon: arc.ribbon,
    radius: arc.radius,
    points: Array.from({ length: steps + 1 }, (_, i) => toBlender(flight(arc, i / steps))),
  }));
const paths = sample(96);
// A stone mouth begins in the dark throat. Follow a cylinder a little
// wider than the moving jet. Each longitudinal must leave the stone once.
const lions = waterPaths().filter((a) => a.key === 'gutter.lion');
assert.equal(lions.length, 2);
const edges = Object.entries({ ...arcSteps, continuous: 96 }).flatMap(([mode, n]) =>
  lions.flatMap((a, index) => {
    const span = a.to.clone().sub(a.from);
    const u = span
      .clone()
      .cross(new Vector3(0, 1, 0))
      .normalize();
    return Array.from({ length: 32 }, (_, j) => {
      const angle = (j * Math.PI) / 16;
      const points = Array.from({ length: n + 1 }, (_, i) => {
        const t = i / n,
          v = span.clone();
        v.y += a.lift * (1 - 2 * t);
        v.normalize().cross(u);
        return toBlender(
          flight(a, t)
            .addScaledVector(u, 0.032 * Math.cos(angle))
            .addScaledVector(v, 0.032 * Math.sin(angle)),
        );
      });
      return { mode, index, j, points };
    });
  }),
);
assert.equal(falls.length, 40);
assert.equal(returns.length, 20);
assert.equal(feeds.length, 2);
const stepsDown = Object.entries({ ...spillSteps, continuous: 96 }).flatMap(([mode, n]) =>
  falls.flatMap((f) =>
    [-1, -0.5, 0, 0.5, 1].map((lane) => ({
      from: f.from.key,
      to: f.to.key,
      lane,
      mode,
      points: [
        spillPoint(f, -1, lane),
        ...Array.from({ length: n + 1 }, (_, j) => spillPoint(f, j / n, lane)),
      ],
    })),
  ),
);
for (const [mode, n] of Object.entries({ ...spillSteps, continuous: 96 }))
  for (const f of feeds)
    for (const lane of [-1, -0.5, 0, 0.5, 1])
      stepsDown.push({
        from: 'fish',
        to: f.to.key,
        lane,
        mode,
        points: feedStrip(f, n, lane).map((x) => x.point),
      });
const details = Object.fromEntries(Object.entries(arcSteps).map(([key, n]) => [key, sample(n)]));
for (const [mode, n] of Object.entries({ ...spillSteps, continuous: 96 }))
  for (const f of returns)
    for (const lane of [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1]) {
      stepsDown.push({
        from: f.from,
        to: f.to,
        lane,
        mode,
        points: returnStrip(f, n, lane).map((x) => x.point),
      });
      if (f.to === 'pool')
        stepsDown.push({ from: 'backwater', to: f.from, lane, mode, points: backwater(f, lane).points });
    }

// Same decoding path as geometry.mjs. inspect() disposes the meshes after
// measuring them. Here Blender also needs the triangles in world space.
async function decode(name) {
  const file = resolve(root, 'src/assets', name);
  const scene = await readScene(
    file,
    name.endsWith('-walk.glb') ? file.replace('-walk.glb', '.glb') : undefined,
  );
  scene.updateMatrixWorld(true);
  const blocks = [],
    data = [];
  const p = new Vector3();
  scene.traverse((node) => {
    if (!node.isMesh) return;
    let owner = node;
    while (owner && !owner.userData.subject) owner = owner.parent;
    assert(owner?.userData.phase === 'qing', 'Expected a labelled qing mesh');
    const {
      attributes: { position },
      index,
    } = node.geometry;
    const points = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(node.matrixWorld);
      points.set(toBlender(p), i * 3);
    }
    const faces = new Uint32Array(index.array);
    blocks.push([owner.userData.subject, points.length, faces.length]);
    data.push(Buffer.from(points.buffer), Buffer.from(faces.buffer));
  });
  writeFileSync(resolve(temp, name + '.bin'), Buffer.concat(data));
  return blocks;
}

const temp = mkdtempSync(resolve(tmpdir(), 'haiyantang-water-'));
try {
  const meshes = {};
  for (const name of [
    'qing.glb',
    'qing-walk.glb',
    'heads-1.glb',
    'heads-2.glb',
    'heads-3.glb',
    'dragon-study.glb',
    'carvings.glb',
  ])
    meshes[name] = await decode(name);
  const basin = [
    ...plan.basin,
    ...plan.basin
      .slice(1, -1)
      .reverse()
      .map(([x, y]) => [-x, y]),
  ];
  const cups = 50;
  const lionEnds = lionFeeds.map((f) => localPoint(f.to, f.end, 0));
  writeFileSync(
    resolve(temp, 'water.json'),
    JSON.stringify({
      paths,
      lionEnds,
      edges,
      stepsDown,
      details,
      meshes,
      basin,
      cups,
      water: plan.water,
      mouths: mouths(),
      clock: { noon: mouths([noon]), single: mouths(hours) },
    }),
  );
  const result = spawnSync(
    process.env.BLENDER || 'blender',
    [
      '--background',
      '--factory-startup',
      '--python-exit-code',
      '1',
      resolve(root, 'docs/blender/forecourt.blend'),
      '--python',
      resolve(import.meta.dirname, 'water-check.py'),
      '--',
      temp,
    ],
    { cwd: temp, stdio: 'inherit', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } },
  );
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  rmSync(temp, { recursive: true, force: true });
}
