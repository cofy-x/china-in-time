/** Blender is needed only when editing or rebuilding the three museum layers. */
import { retained } from '../src/motion-detail.ts';
import { compare, inspect } from './geometry.mjs';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir, availableParallelism } from 'node:os';
import { resolve } from 'node:path';
import { strict as assert } from 'node:assert';

const root = resolve(import.meta.dirname, '..');
const output = resolve(root, 'src/assets');
const source = resolve(root, 'docs/blender/forecourt.blend');
const draft = mkdtempSync(resolve(tmpdir(), 'haiyantang-'));
const rebuild = process.argv.includes('--rebuild');
const samples = 80;

function run(executable, args) {
  const result = spawnSync(executable, args, {
    cwd: root,
    env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error(result.stdout.slice(-2500) + '\n' + result.stderr.slice(-2500));
}
function blender(...args) {
  run(process.env.BLENDER || 'blender', [
    '--background',
    '--factory-startup',
    '--threads',
    String(Math.min(availableParallelism(), 24)),
    '--python-exit-code',
    '1',
    ...args,
  ]);
}
function header(file) {
  const b = readFileSync(file);
  assert.equal(b.readUInt32LE(8), b.length);
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
}
async function verify(phase, original, file, reference, walk = false, study = false) {
  const stone = file.endsWith('carvings.glb');
  const before = header(original);
  const after = header(file);
  assert(after.extensionsRequired.includes('EXT_meshopt_compression'));
  const ids = (gltf) =>
    gltf.nodes
      .map((n) => n.extras?.subject)
      .filter(Boolean)
      .sort();
  const expected = ids(before).filter((key) => !walk || !retained(phase).includes(key));
  assert.deepEqual(expected, ids(after));
  if (stone) {
    assert.deepEqual(ids(after), ['gutter.lion', 'pool.lotus', 'pool.pendant', 'water.basin']);
  } else if (study) {
    assert.equal(ids(after).length, file.endsWith('dragon-study.glb') ? 1 : 4);
    assert(ids(after).every((key) => key.startsWith('zodiac.')));
  } else assert(ids(after).includes('shell'));
  const count = (m) =>
    m.meshes.flatMap((s) => s.primitives).reduce((t, p) => t + m.accessors[p.indices].count / 3, 0);
  const ratio = count(after) / count(before);
  assert(ratio >= (walk ? 0.1 : 0.82) && ratio <= 1.001);
  if (study || stone) assert(ratio > 0.995);
  const decoded = await inspect(file);
  const bare = walk
    ? {
        ...reference,
        bounds: new Map([...reference.bounds].filter(([k]) => !retained(phase).includes(k))),
      }
    : reference;
  const distance = compare(bare, decoded);
  assert(decoded.normalError < 0.01);
  assert(
    distance < (walk ? 0.18 : stone ? 0.00022 : study ? 0.000025 : 0.006),
    'Bounds changed unexpectedly after export',
  );
  if (walk) {
    const ready = await inspect(file, resolve(draft, 'packed-' + phase + '.glb'));
    console.log('  Complete walk, including reused geometry', ready.triangles, 'triangles');
    assert(compare(reference, ready) < 0.062);
  }
  assert.equal(decoded.triangles, count(after));
  for (const node of after.nodes.filter((n) => n.extras?.subject))
    assert.equal(node.extras.phase, phase);
  for (const p of after.meshes.flatMap((s) => s.primitives)) {
    for (const a of ['POSITION', 'NORMAL', 'COLOR_0']) assert(a in p.attributes);
  }
  console.log(
    phase + (walk ? ' walk' : stone ? ' close-up' : study ? ' study' : ''),
    ids(after).length,
    'subjects,',
    count(before),
    '→',
    count(after),
    'triangles,',
    statSync(file).size,
    'bytes',
  );
}

try {
  mkdirSync(output, { recursive: true });
  const cleanSource = resolve(draft, 'forecourt.blend');
  if (rebuild) blender('--python', 'scripts/assemble.py', '--', cleanSource);
  else copyFileSync(source, cleanSource);
  // Reopen from a clean folder. Never save conversion, join or bake operations.
  const files = [];
  const studyOnly = process.argv.includes('--portraits');
  assert(!(studyOnly && rebuild), 'Rebuild all layers before changing the source');
  if (!studyOnly) files.push('outlets.json', 'channels.json');
  for (const phase of studyOnly ? [] : ['qing', 'photo', 'site']) {
    const temp = resolve(draft, phase + '.glb');
    const name = phase + '.glb';
    const glb = resolve(draft, 'packed-' + name);
    blender(
      cleanSource,
      '--python',
      'scripts/export.py',
      '--',
      phase,
      draft,
      String(samples),
      ...retained(phase),
    );
    run(process.platform === 'win32' ? 'gltfpack.cmd' : 'gltfpack', [
      '-i',
      temp,
      '-o',
      glb,
      '-kn',
      '-km',
      '-ke',
      '-cc',
      '-ce',
      'ext',
      '-vp',
      '16',
      '-vn',
      '8',
      '-vc',
      phase === 'qing' ? '4' : '6',
      '-si',
      phase === 'qing' ? '0.77' : '0.85',
      '-se',
      phase === 'qing' ? '0.000145' : '0.000075',
      '-sp',
      '-slb',
    ]);
    const raw = await inspect(temp);
    console.log(phase, 'original decoded', raw.bytes, 'bytes');
    await verify(phase, temp, glb, raw);
    files.push(name);
    const lite = phase + '-walk.glb';
    const lod = resolve(draft, 'packed-' + lite);
    run(process.platform === 'win32' ? 'gltfpack.cmd' : 'gltfpack', [
      '-i',
      resolve(draft, phase + '-travel.glb'),
      '-o',
      lod,
      '-kn',
      '-km',
      '-ke',
      '-cc',
      '-ce',
      'ext',
      '-vp',
      '15',
      '-vn',
      '8',
      '-vc',
      phase === 'qing' ? '4' : '5',
      '-si',
      '0.12',
      '-se',
      phase === 'qing' ? '0.00137' : phase === 'photo' ? '0.00174' : '0.00115',
      '-sp',
      '-slb',
    ]);
    await verify(phase, temp, lod, raw, true);
    if (phase === 'qing')
      run(process.execPath, [
        'scripts/nozzles.mjs',
        '--plan',
        resolve(draft, 'channels.json'),
        glb,
        lod,
      ]);
    files.push(lite);
    const sheet = phase + '-floor.png';
    blender(
      cleanSource,
      '--python',
      'scripts/footlight.py',
      '--',
      phase,
      resolve(draft, sheet),
      '128',
      phase === 'qing' ? '1280' : '1024',
    );
    files.push(sheet);
  }
  // Reopen the same master at sculpting density for the optional studio.
  blender(cleanSource, '--python', 'scripts/portrait-export.py', '--', draft, '128');
  const heads = new Set();
  for (const name of ['heads-1.glb', 'heads-2.glb', 'heads-3.glb', 'dragon-study.glb']) {
    const temp = resolve(draft, name),
      glb = resolve(draft, 'packed-' + name);
    run(process.platform === 'win32' ? 'gltfpack.cmd' : 'gltfpack', [
      '-i',
      temp,
      '-o',
      glb,
      '-kn',
      '-km',
      '-ke',
      '-cc',
      '-ce',
      'ext',
      '-vp',
      '16',
      '-vn',
      '12',
      '-vc',
      '7',
    ]);
    const source = await inspect(temp);
    await verify('qing', temp, glb, source, false, true);
    if (name === 'dragon-study.glb') assert.deepEqual([...source.bounds.keys()], ['zodiac.dragon']);
    for (const key of source.bounds.keys()) heads.add(key);
    files.push(name);
  }
  assert.equal(heads.size, 12);
  if (!studyOnly) {
    const name = 'carvings.glb';
    const raw = resolve(draft, name);
    const glb = resolve(draft, 'packed-' + name);
    blender(cleanSource, '--python', 'scripts/export.py', '--', 'carvings', draft, '128');
    run(process.platform === 'win32' ? 'gltfpack.cmd' : 'gltfpack', [
      '-i',
      raw,
      '-o',
      glb,
      '-kn',
      '-km',
      '-ke',
      '-cc',
      '-ce',
      'ext',
      '-vp',
      '16',
      '-vn',
      '10',
      '-vc',
      '6',
      '-sp',
      '-slb',
    ]);
    await verify('qing', raw, glb, await inspect(raw));
    files.push(name);
    // Trace against the exact packed rock faces. A change in the
    // simplifier can redirect the water even with the same Blender file.
    run(process.execPath, [
      'scripts/runoff.mjs',
      '--bake',
      '--input',
      resolve(draft, 'packed-qing.glb'),
      '--output',
      resolve(draft, 'runoff.json'),
    ]);
    files.push('runoff.json');
  }
  for (const name of files) {
    const inFile = name.endsWith('.glb') ? 'packed-' + name : name;
    copyFileSync(resolve(draft, inFile), resolve(output, name));
  }
  if (rebuild) copyFileSync(cleanSource, source);
} finally {
  rmSync(draft, { recursive: true, force: true });
}
