import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { retained } from '../packages/scene-haiyantang/src/motion-detail.ts';
import { planePacked, packCourt } from '../packages/scene-haiyantang/scripts/pack-court.ts';
import { Journey, type Axes } from '../packages/scene-haiyantang/src/journey.ts';
import {
  commonStation,
  countFor,
  floorAt,
  move,
  radians,
  route,
  stations,
  sharedView,
  type Phase,
  type Point,
} from '../packages/scene-haiyantang/src/route.ts';
import { pairs, portraitAt } from '../packages/scene-haiyantang/src/zodiac-plate.ts';
import { readInk, engrave } from '../packages/scene-haiyantang/src/etching.ts';
import { defaultLight, readLight } from '../packages/scene-haiyantang/src/lighting.ts';
import {
  activePaths,
  flight,
  splashContact,
  waterPaths,
  zodiacJet,
} from '../packages/scene-haiyantang/src/fountains.ts';
import { dialView, hours } from '../packages/scene-haiyantang/src/dial-views.ts';
import {
  basins,
  falls,
  feeds,
  feedStrip,
  lionFeeds,
  localPoint,
  returns,
  returnStrip,
  spillPoint,
  spillSteps,
} from '../packages/scene-haiyantang/src/channels.ts';
import { diffuseBands, makeEnvironment } from '../packages/scene-haiyantang/src/sky.ts';
import {
  animals,
  observedHead,
  headGuide,
  study,
  topicOf,
  evidence,
  type Category,
} from '../packages/scene-haiyantang/src/evidence.ts';
import { annotation, between, chapters } from '../packages/scene-haiyantang/src/interface.ts';
import plan from '../packages/scene-haiyantang/src/layout.json' with { type: 'json' };
import outlets from '../packages/scene-haiyantang/src/assets/outlets.json' with { type: 'json' };
import record from '../packages/scene-haiyantang/records.json' with { type: 'json' };

const phases: Phase[] = ['qing', 'photo', 'site'];
const idle: Axes = { walk: 0, strafe: 0, turn: 0, tilt: 0 };
const asPoint = ({ x, y }: Point) => ({ x, y });

test('The software sky approximation follows direct integration of the court panorama', () => {
  for (const phase of ['qing', 'site'] as const) {
    const sky = makeEnvironment(phase);
    const coeff = diffuseBands(sky).elements;
    const { width, height, data } = sky.image;
    assert(data);
    // Compare the projected bands with a full cosine-weighted hemisphere,
    // including the angular coverage of each equirectangular texel.
    for (const up of [-1, -0.7, 0, 0.55, 1]) {
      const normalX = Math.sqrt(1 - up * up);
      const expected = [0, 0, 0];
      for (let j = 0; j < height; j++) {
        const a = (j / height - 0.5) * Math.PI;
        const row = Math.cos(a);
        for (let i = 0; i < width; i++) {
          const dot = normalX * row * Math.cos((2 * Math.PI * i) / width) + up * Math.sin(a);
          const weight = (Math.max(0, dot) * 2 * Math.PI * row) / (width * height * 255);
          for (let c = 0; c < 3; c++)
            expected[c] = expected[c]! + weight * data[4 * (width * j + i) + c]!;
        }
      }
      for (const [k, target] of expected.entries()) {
        const approx = coeff[k]! + coeff[k + 3]! * up + coeff[k + 6]! * (1.5 * up * up - 0.5);
        assert(Math.abs(approx - target) < 0.02, phase + ' hemisphere at ' + up);
      }
    }
    sky.dispose();
  }
});

test('Both stairs connect the public walk to the upper terrace without crossing the basin', () => {
  for (const sign of [1, -1]) {
    const path = route.map(({ x, y }) => ({ x: x * sign, y }));
    const point = { ...path[0]! };
    for (const next of path.slice(1)) {
      move('qing', point, next.x - point.x, next.y - point.y);
      assert.ok(Math.hypot(point.x - next.x, point.y - next.y) < 1e-6, JSON.stringify(next));
    }
    assert.equal(floorAt('qing', point), plan.deck);
    for (const next of path.toReversed().slice(1)) {
      move('qing', point, next.x - point.x, next.y - point.y);
      assert.ok(Math.hypot(point.x - next.x, point.y - next.y) < 1e-6, JSON.stringify(next));
    }
    assert.equal(floorAt('qing', point), 0);
    for (const [x, y, z] of plan.stair as [number, number, number][]) {
      assert.ok(Math.abs(floorAt('qing', { x: x * sign, y })! - z) < 1e-8);
      assert.equal(floorAt('site', { x: x * sign, y }), undefined);
      assert.equal(floorAt('photo', { x: x * sign, y }), undefined);
    }
  }
  for (const phase of phases) {
    const point = asPoint(stations[0]!);
    move(phase, point, 0, 40);
    assert.ok(point.y <= -18.95 && point.y > -19.05);
    assert.equal(floorAt(phase, { x: 0, y: -12 }), undefined);
  }
});

test('All guided starts, in motion and with reduced motion, stay inside the walk', () => {
  for (const phase of phases)
    for (const reduced of [false, true])
      for (let i = 0; i < countFor(phase); i++) {
        const trip = new Journey(phase, i);
        trip.tour(reduced);
        const expected = i === countFor(phase) - 1 ? 0 : i;
        assert.equal(trip.station, expected);
        const seen = new Set<number>();
        for (let frame = 0; frame < 60 * 180; frame++) {
          const previous = { ...trip.view };
          trip.step(1 / 60, idle);
          const v = trip.view;
          assert.ok(Object.values(v).every(Number.isFinite));
          assert.notEqual(floorAt(phase, v), undefined, JSON.stringify(v));
          if (reduced) assert.deepEqual(v, stations[trip.station]);
          else assert.ok(Math.hypot(v.x - previous.x, v.y - previous.y, v.z - previous.z) < 0.1);
          seen.add(trip.station);
          if (trip.state === 'idle') break;
        }
        assert.equal(trip.state, 'idle');
        assert.equal(trip.station, countFor(phase) - 1);
        assert.equal(seen.size, countFor(phase) - expected);
      }
});

test('The north landing reveals the basins in the guided walk, without a change of foot position', () => {
  const j = new Journey('qing', 0);
  j.tour(false);
  const hz = 240,
    passages = new Set<string>();
  let hold = 0,
    start = -1,
    left = 0;
  for (let i = 0; i < hz * 180 && j.state === 'tour'; i++) {
    const p = { ...j.view };
    j.step(1 / hz, idle);
    const v = j.view;
    const height = floorAt('qing', v);
    assert.notEqual(height, undefined);
    assert((hz * Math.abs(v.yaw - p.yaw)) / radians < 28);
    assert(hz * Math.abs(v.fov - p.fov) < 7);
    assert(hz * Math.hypot(v.x - p.x, v.y - p.y) < 1.62);
    if (j.passage) {
      const copy = between[j.passage];
      assert(copy.title.every(Boolean) && copy.note.every(Boolean));
      passages.add(j.passage);
      if (j.passage === 'north' || j.passage === 'terrace') {
        assert(Math.abs(v.z - height! - plan.eye) < 0.016);
      }
    }
    if (j.passage === 'basins') {
      assert.equal(j.station, 3);
      assert.deepEqual(asPoint(v), asPoint(stations[3]!));
      if (Math.abs(v.yaw / radians - 138) < 0.0001) hold++;
      if (start < 0) {
        start = i;
        j.pause();
        j.step(0.16, idle);
        assert.deepEqual(j.view, v);
        assert.equal(j.passage, 'basins');
        j.tour(false);
      }
    }
    left = i;
  }
  assert.deepEqual([...passages], ['north', 'basins', 'terrace', 'atDoor', 'return']);
  assert(hold / hz >= 5.8);
  assert.equal(j.state, 'idle');
  assert(left / hz > 142 && left / hz < 143);
  const fixed = new Journey('qing', 3);
  fixed.tour(true);
  for (let i = 0; i < 200; i++) {
    fixed.step(0.16, idle, true);
    assert(!fixed.passage);
    assert.deepEqual(fixed.view, stations[fixed.station]);
  }
  assert.equal(fixed.station, 5);
});

test('Looking around pauses the guide and returns to its saved gaze before the next step', () => {
  const j = new Journey('qing', 2);
  j.tour(false);
  const inspected = new Set<string>();
  for (let i = 0; i < 60 * 150 && j.state !== 'idle'; i++) {
    j.step(1 / 60, idle);
    const passage = j.passage;
    if (!passage || inspected.has(passage)) continue;
    inspected.add(passage);
    const pose = { ...j.view };
    if (passage === 'basins') j.pause();
    j.look(Math.PI * 4 + 0.35, -0.19, 0.72);
    assert.equal(j.state, 'paused');
    assert.equal(j.passage, passage);
    assert.equal(annotation(j), between[passage]);
    j.step(0.125, { ...idle, turn: -1 });
    j.tour(false);
    j.step(0.05, idle);
    j.look(-0.24, 0.27);
    j.tour(false);
    let restored = false;
    for (let step = 0; step < 120; step++) {
      const before = j.view.yaw;
      j.step(1 / 60, idle);
      assert.deepEqual(asPoint(j.view), asPoint(pose));
      const delta = j.view.yaw - before;
      assert(Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) < 0.03);
      if (pose.yaw === j.view.yaw && pose.pitch === j.view.pitch) {
        assert.deepEqual(j.view, pose);
        restored = true;
        break;
      }
    }
    assert(restored);
  }
  assert.equal(inspected.size, 5);
  assert.equal(j.station, 5);
  assert.equal(j.state, 'idle');
});

test('The free walk follows both banks and both stairs, independently of the last stop', () => {
  for (const side of [-1, 1]) {
    const j = new Journey('qing', 2);
    j.view.x = side * Math.abs(j.view.x);
    j.view.yaw = -side * stations[2]!.yaw;
    for (let i = 0; i < 60; i++) j.step(1 / 60, { ...idle, walk: 1 });
    assert(j.view.y < -16.25, 'The rail prevents walking directly into the pool');
    assert(annotation(j).note[1].includes(side < 0 ? 'Ox' : 'Rat'));
    j.jump(2);
    j.view.x = side * Math.abs(j.view.x);
    j.view.yaw = -side * stations[2]!.yaw;
    for (let i = 0; i < 80; i++) j.step(1 / 60, { ...idle, walk: 1, strafe: 1.38 * side });
    assert.equal(j.station, 3);
    assert.equal(annotation(j).title[1], side < 0 ? 'North stair' : 'South stair');
    assert.equal(annotation(j).about, 'stairs');
    const shared = commonStation(j.view);
    j.change('photo');
    assert.equal(j.side, undefined);
    assert.equal(j.station, shared);
    assert.deepEqual(annotation(j), chapters.photo[shared]);
  }
  const walking = new Journey('qing', 2);
  walking.tour(false);
  for (let i = 0; i < 185; i++) walking.step(0.1, idle);
  walking.look(0.02, 0);
  assert.equal(walking.passage, 'north');
  walking.step(0.1, { ...idle, walk: 1 });
  assert.equal(walking.state, 'idle');
  assert.equal(walking.passage, undefined);
  assert.equal(annotation(walking).about, 'stairs');
});

test('Releasing a movement key settles an elevated view, looking alone does not', () => {
  for (const [phase, i] of [
    ['qing', 5],
    ['qing', 0],
    ['photo', 0],
    ['site', 0],
  ] as const) {
    for (const hz of [18, 30, 60]) {
      const trip = new Journey(phase, i);
      trip.look(0.03, 0);
      trip.step(1 / hz, idle);
      assert.equal(trip.view.z, stations[i]!.z);
      trip.step(1 / hz, { ...idle, walk: 1 });
      for (let n = 0; n < 3 * hz; n++) trip.step(1 / hz, idle);
      assert.equal(trip.view.z, floorAt(phase, trip.view)! + plan.eye);
      assert.ok(trip.view.pitch > stations[i]!.pitch);
      trip.jump(i);
      trip.step(1 / hz, idle);
      assert.deepEqual(trip.view, stations[i]);
    }
  }
});

test('Periods preserve common poses and relocate the upper walk to a safe station', () => {
  for (const [i, v] of stations.entries()) {
    const trip = new Journey('qing', i);
    trip.look(radians * 8, -0.04, 0.82);
    const before = { ...trip.view };
    const shifted = trip.change('photo');
    assert.equal(shifted, i >= 3);
    assert.deepEqual(trip.view, shifted ? stations[commonStation(v)] : before);
    assert.equal(trip.change('site'), false);
    assert.equal(trip.change('qing'), false);
    assert.notEqual(floorAt('site', trip.view), undefined);
  }
});

test('The temporary comparison uses an axial close view of the west door', () => {
  for (const [index, view] of stations.entries()) {
    const pair = sharedView(view);
    assert.notEqual(floorAt('site', pair), undefined);
    if (index < 3) assert.equal(pair, view);
    if (index === 4) {
      assert.equal(pair.x, 0);
      assert.equal(pair.yaw, 0);
      assert.ok(pair.fov < 20 && pair.pitch > 0);
    }
  }
});

test('Twelve independently named GLB outlets and the gutter runs feed the fountain study', () => {
  const paths = waterPaths();
  assert.deepEqual(Object.keys(outlets).sort(), Object.keys(animals).sort());
  assert.equal(paths.filter((a) => a.key.startsWith('zodiac.')).length, 12);
  assert.equal(paths.length, 124);
  assert.equal(paths.filter((a) => a.key === 'gutter').length, basins.length);
  assert.equal(paths.filter((a) => a.key === 'gutter.lion').length, 2);
  for (const [i, name] of Object.keys(animals).entries()) {
    const [x, y, z] = outlets[name as keyof typeof outlets] as [number, number, number];
    const arc = paths.find((a) => a.key === 'zodiac.' + name)!;
    assert.deepEqual(arc.from.toArray(), [x, z, -y]);
    assert.equal(Math.sign(x), i % 2 ? -1 : 1);
    assert.equal(arc.to.y, plan.water);
  }
  for (const p of paths) {
    assert.ok(flight(p, 0).distanceTo(p.from) < 1e-6);
    assert.ok(flight(p, 1).distanceTo(p.to) < 1e-6);
    assert.ok(flight(p, 0.5).y > (p.from.y + p.to.y) / 2);
  }
});

test('Traditional hours and noon select different paths into the raised cup', () => {
  assert.deepEqual(
    hours.map((h) => h.animal),
    Object.keys(animals),
  );
  assert.equal(hours.map((h) => h.branch).join(''), '子丑寅卯辰巳午未申酉戌亥');
  assert.equal(hours[0]!.time, '23:00–01:00');
  assert.equal(hours[6]!.time, '11:00–13:00');
  const arcs = waterPaths();
  const all = activePaths(arcs, 'noon');
  assert.equal(all.filter(zodiacJet).length, 12);
  assert.equal(all.filter((a) => a.key === 'water.basin' && a.to.y > 0).length, 0);
  for (const [i, { animal, time }] of hours.entries()) {
    assert.equal(time.slice(-5), hours[(i + 1) % 12]!.time.slice(0, 5));
    const single = activePaths(arcs, `dial.${animal}`);
    assert.equal(single.length, all.length - 11);
    const [jet] = single.filter(zodiacJet);
    assert(jet);
    assert.equal(jet.key, 'zodiac.' + animal);
    assert.deepEqual(
      jet,
      all.find((a) => a.key === jet.key),
    );
    const u = splashContact(jet);
    const hit = flight(jet, u);
    assert(u > 0.9 && u < 1);
    assert(Math.abs(hit.y - plan.fountainSurface) < 1e-6);
    const r = Math.hypot(hit.x - plan.fountain[0]!, hit.z + plan.fountain[1]!);
    assert(r > 0.39 && r < 0.74);
  }
  for (let i = 0; i <= 12; i++)
    for (const wide of [true, false]) {
      const { view, distance } = dialView(i, wide, 390, 844, { x: 18, y: 52, width: 354, height: 318 });
      assert(Object.values(view).every(Number.isFinite));
      assert(distance > 2 && distance < 18);
    }
  assert.deepEqual(activePaths(arcs, 'still'), []);
  assert.deepEqual(activePaths(arcs, 'all'), waterPaths());
  assert.equal(activePaths(arcs, 'horse').filter(zodiacJet).length, 1);
});

test('The carved water steps and their animated spillways use one exported waterline', () => {
  assert.equal(basins.length, 50);
  assert.deepEqual(plan.cupsPerBay, [5, 0, 5]);
  assert.deepEqual(
    ['zodiac', 'inside', 'outside'].map((side) => basins.filter((s) => s.side === side).length),
    [20, 0, 30],
  );
  assert.equal(falls.length, 40);
  assert.equal(returns.length, 20);
  assert.equal(feeds.length, 2);
  assert.equal(lionFeeds.length, 2);
  const jets = waterPaths().filter((a) => a.key === 'gutter');
  for (const [i, b] of basins.entries()) {
    assert.ok(Math.abs(Math.hypot(b.dx, b.dy) - 1) < 1e-6);
    const [x, y, z] = b.landing;
    assert.deepEqual(jets[i]!.to.toArray(), [x, z, -y]);
    assert.equal(falls.filter((f) => f.from === b).length, Number(b.spill));
    assert.equal(returns.filter((f) => f.from === b.key).length, Number(b.outlet));
    assert.notEqual(b.outlet, b.spill);
  }
  for (const f of falls) {
    assert.ok(f.drop > 0 && f.from.side === f.to.side && Math.sign(f.from.x) === Math.sign(f.to.x));
    assert.ok(Math.abs(4.905 * f.seconds * f.seconds - f.drop) < 1e-7);
    for (const lane of [-1, 0, 1]) {
      const a = spillPoint(f, 0, lane),
        b = spillPoint(f, 1, lane);
      assert.equal(a[2], f.from.z);
      assert.ok(Math.abs(b[2] - f.to.z) < 1e-7);
      assert.ok(f.start > f.from.length * 0.5 && Math.abs(f.end) < f.to.length * 0.5);
    }
  }
  for (const feed of feeds) {
    for (const steps of Object.values(spillSteps)) {
      const rows = feedStrip(feed, steps, 0);
      assert.equal(rows.length, plan.headrace.length + steps);
      for (const [i, [x, y, z]] of plan.headrace.entries()) {
        assert.deepEqual(rows[i]!.point, [x! * feed.sign, y, z]);
      }
      assert.deepEqual(rows.at(-1)!.point, localPoint(feed.to, feed.end, 0));
    }
  }
  const lions = waterPaths().filter((a) => a.key === 'gutter.lion');
  for (const [i, f] of lionFeeds.entries()) {
    const [x, y, z] = localPoint(f.to, f.end, 0);
    assert.equal(f.to.side, 'outside');
    assert.ok(Math.abs(f.end) < f.to.length * 0.5);
    assert.deepEqual(lions[i]!.from.toArray(), [f.from[0], f.from[2], -f.from[1]]);
    assert.deepEqual(lions[i]!.to.toArray(), [x, z, -y]);
  }
});

test('Each fish and lion supplies an uninterrupted sequence of carved runs', () => {
  const links = new Map(falls.map((f) => [f.from.key, f.to.key]));
  for (const f of returns) {
    assert.ok(!links.has(f.from));
    links.set(f.from, f.to);
    const join = returns.find((r) => r.from === f.to);
    for (const steps of Object.values(spillSteps)) {
      for (const lane of [-1, 0, 1]) {
        const rows = returnStrip(f, steps, lane);
        assert.equal(rows.length, f.approach.length + steps);
        const crest = rows[f.approach.length - 1]!;
        assert.equal(crest.t, 0);
        for (const [i, { point, t }] of rows.entries()) {
          if (i) {
            assert.ok(t > rows[i - 1]!.t);
            assert.ok(point[2] <= rows[i - 1]!.point[2]);
          }
          if (t > 0) {
            const drop = 4.905 * (t * f.seconds) ** 2;
            assert.ok(Math.abs(crest.point[2] - point[2] - drop) < 1e-7);
          }
        }
        const end = rows.at(-1)!.point;
        if (join) {
          const start = returnStrip(join, steps, lane)[0]!.point;
          assert.ok(end.every((x, j) => Math.abs(x - start[j]!) < 1e-7));
        } else if (f.to === 'pool') {
          assert.equal(end[2], plan.water);
        } else if (f.end !== undefined) {
          assert.equal(f.to, f.seat.key);
          assert.ok(Math.abs(f.end) < f.seat.length / 2);
        } else {
          assert.ok(f.to.startsWith('foot'));
          assert.equal(end[2], plan.outerFoot[2]);
        }
      }
    }
  }
  const walk = (start: string, expected: string[]) => {
    let key = start;
    for (const next of expected) {
      assert.equal(links.get(key), next);
      links.delete(key);
      key = next;
    }
    assert.ok(!links.has(key));
  };
  for (const side of ['N', 'S']) {
    const inner = (i: number) => 'zodiac' + side + '.' + i;
    const outer = (i: number) => 'outside' + side + '.' + i;
    assert.ok(feeds.some((f) => f.to.key === inner(0)));
    assert.ok(lionFeeds.some((f) => f.to.key === outer(14)));
    walk(inner(0), [
      ...[1, 2, 3, 4].map(inner),
      'long' + side,
      ...[5, 6, 7, 8, 9].map(inner),
      'turn' + side,
      'cross' + side,
      'pool',
    ]);
    walk(outer(14), [
      ...[13, 12, 11, 10, 9].map(outer),
      'upper' + side,
      ...[8, 7, 6, 5].map(outer),
      'lower' + side,
      ...[4, 3, 2, 1, 0].map(outer),
      'foot' + side,
    ]);
  }
  assert.equal(links.size, 0);
});

test('Each scene claim is readable in both languages and each stop opens a relevant subject', () => {
  const found = new Set<string>();
  for (const phase of phases) {
    assert.equal(chapters[phase].length, countFor(phase));
    for (const stop of chapters[phase]) assert.ok(study[phase][stop.about]);
    for (const topic of Object.keys(study[phase]) as Category[]) {
      const zh = evidence(phase, topic, 'zh'),
        en = evidence(phase, topic, 'en');
      assert.ok(zh.length);
      assert.equal(zh.length, en.length);
      for (const [i, claim] of zh.entries()) {
        const english = en[i]!;
        assert.equal(claim.id, english.id);
        assert.equal(claim.grade, english.grade);
        assert.ok(claim.period && english.period && claim.period !== english.period);
        assert.ok(claim.note && english.note && claim.note !== english.note);
        assert.deepEqual(
          claim.links.map((l) => l.key),
          english.links.map((l) => l.key),
        );
        for (const link of [...claim.links, ...english.links]) assert.ok(link.title && link.href);
        found.add(claim.id);
      }
    }
  }
  assert.deepEqual(found, new Set(record.claims.map((c) => c.id)));
});

type Primitive = { indices: number; attributes: Record<string, number> };
type GLB = {
  nodes: { extras?: { subject: string; phase: string; study?: string } }[];
  accessors: { count: number }[];
  meshes: { primitives: Primitive[] }[];
  extensionsRequired: string[];
};

function asset(name: string) {
  const buffer = readFileSync('packages/scene-haiyantang/src/assets/' + name + '.glb');
  assert.equal(buffer.toString('ascii', 0, 4), 'glTF');
  assert.equal(buffer.readUInt32LE(4), 2);
  assert.equal(buffer.readUInt32LE(8), buffer.byteLength);
  const glb = JSON.parse(buffer.toString('utf8', 20, 20 + buffer.readUInt32LE(12))) as GLB;
  assert.ok(glb.extensionsRequired.includes('EXT_meshopt_compression'));
  return { glb, bytes: gzipSync(buffer).byteLength, buffer };
}

async function packet(name: string, buffer: Buffer) {
  const packed = planePacked(name + '.glb') ? await packCourt(buffer) : buffer;
  return gzipSync(packed, { level: 9 }).byteLength;
}

test('The travel supplement reuses only documented full subjects and stays within the transfer budget', async () => {
  for (const phase of phases) {
    let expected: string[] = [];
    let full = 0,
      bytes = 0,
      transfer = 0;
    for (const suffix of ['', '-walk']) {
      const { glb, bytes: size, buffer } = asset(phase + suffix);
      transfer += await packet(phase + suffix, buffer);
      bytes += size;
      assert(!glb.nodes.some((n) => n.extras?.study));
      const keys = glb.nodes
        .flatMap((n) => (n.extras?.subject ? [n.extras] : []))
        .map(({ subject, phase: tag }) => {
          assert.equal(phase, tag);
          assert.ok(study[phase][topicOf(subject)], subject);
          return subject;
        })
        .sort();
      if (suffix)
        assert.deepEqual(
          keys,
          expected.filter((key) => !retained(phase).includes(key)),
        );
      else expected = keys;
      assert.equal(keys.length, new Set(keys).size);
      assert.ok(keys.includes('shell'));
      assert.equal(keys.filter((k) => k.startsWith('zodiac.')).length, phase === 'qing' ? 12 : 0);
      let triangles = 0;
      for (const { indices, attributes } of glb.meshes.flatMap((g) => g.primitives)) {
        for (const name of ['POSITION', 'COLOR_0', 'NORMAL']) assert.ok(name in attributes);
        triangles += glb.accessors[indices]!.count / 3;
      }
      if (suffix) assert.ok(triangles < full * 0.55);
      else full = triangles;
    }
    // Reserve the rest of the first load for the viewer, plants and water.
    assert.ok(bytes < 5.5 * 1024 ** 2);
    assert.ok(transfer < 4.3 * 1024 ** 2);
    assert.ok(full < 625_000);
  }
});

test('The optional stone studies replace matching court pieces and keep their evidence', async () => {
  const { glb: detail, buffer } = asset('carvings');
  const bytes = await packet('carvings', buffer);
  const pieces = detail.nodes.flatMap((n) => (n.extras?.subject ? [n.extras] : []));
  const subjects = pieces.map((n) => n.subject!).sort();
  assert.deepEqual(subjects, ['gutter.lion', 'pool.lotus', 'pool.pendant', 'water.basin']);
  assert(pieces.every((n) => n.phase === 'qing' && !n.study));
  assert(bytes < 2 * 1024 ** 2);
  for (const { attributes, indices } of detail.meshes.flatMap((m) => m.primitives)) {
    assert(detail.accessors[indices]!.count > 0);
    for (const key of ['POSITION', 'NORMAL', 'COLOR_0']) assert(key in attributes);
  }
  for (const file of ['qing', 'qing-walk', 'photo', 'photo-walk', 'site', 'site-walk']) {
    const { glb } = asset(file);
    const found = glb.nodes
      .map((n) => n.extras?.subject)
      .filter((n) => n && subjects.includes(n))
      .sort();
    assert.deepEqual(
      found,
      file.startsWith('qing')
        ? subjects.filter((k) => !file.endsWith('-walk') || !retained('qing').includes(k))
        : [],
    );
  }
  for (const lang of ['zh', 'en'] as const) {
    const flower = evidence('qing', 'pool', lang, 'pool.lotus');
    const lion = evidence('qing', 'stairs', lang, 'gutter.lion');
    assert.deepEqual(
      flower.slice(0, 3).map((c) => [c.id, c.grade]),
      [
        ['C123', 'A'],
        ['C127', 'A'],
        ['C124', 'C'],
      ],
    );
    assert.deepEqual(
      lion.slice(0, 3).map((c) => c.grade),
      ['A', 'B', 'C'],
    );
  }
});

test('Source-framing views retain image pixel coordinates and link every observation to the relevant source', async () => {
  const { images } = await import('../packages/scene-haiyantang/src/registration.ts');
  for (const phase of phases) {
    for (const { pose, size, marks, source } of images[phase]) {
      const [x, y] = pose;
      assert.notEqual(floorAt(phase, { x, y }), undefined);
      assert.ok(pose.every(Number.isFinite));
      assert.ok(record.sources.some((item) => item.id === source));
      assert.equal(marks.length, { qing: 6, photo: 4, site: 3 }[phase]);
      for (const {
        claim,
        title,
        detail,
        close,
        model,
        at: [u, v],
      } of marks) {
        assert.ok(close.every(Number.isFinite));
        const [x, y, z] = close;
        assert.equal(floorAt(phase, { x, y }), 0);
        assert.equal(z, 1.62);
        assert.ok(u > 0 && u < size[0] && v > 0 && v < size[1]);
        assert.ok(record.claims.find((c) => c.id === claim)?.sources.includes(source));
        assert.ok(record.claims.find((c) => c.id === model.claim)?.sources.includes(source));
        assert.ok(model.detail[0] && model.detail[1]);
        assert.ok(title[0] && title[1] && detail[0] && detail[1]);
      }
    }
  }
});

test('The upper plumes strike water inside the cup before the stone and the spill reaches pool level', () => {
  const cup = waterPaths().filter((a) => a.key === 'water.basin');
  const jets = cup.filter((a) => a.to.y !== plan.water),
    spills = cup.filter((a) => a.to.y === plan.water);
  assert.equal(jets.length, 18);
  assert.equal(spills.length, jets.length);
  for (const [i, jet] of jets.entries()) {
    const t = splashContact(jet);
    assert(t > 0.5 && t < 1);
    const hit = flight(jet, t);
    assert(Math.abs(hit.y - plan.fountainSurface) < 1e-8);
    const r = Math.hypot(hit.x - plan.fountain[0]!, hit.z + plan.fountain[1]!);
    assert(r > 0.341 && r < 0.68);
    assert(flight(jet, t - 0.001).y > hit.y && flight(jet, t + 0.001).y < hit.y);
    const spill = spills[i]!;
    assert.equal(splashContact(spill), 1);
    assert(Math.abs(flight(spill, 1).y - plan.water) < 1e-8);
  }
  for (const lang of ['zh', 'en'] as const) {
    const notes = evidence('qing', 'water', lang, 'water.basin');
    assert.deepEqual(
      notes.slice(0, 2).map((n) => [n.id, n.grade]),
      [
        ['C045', 'A'],
        ['C087', 'C'],
      ],
    );
  }
});

test('Paving joints visible in the print are distinguished from reconstructed paving in every period', () => {
  for (const lang of ['zh', 'en'] as const) {
    for (const [phase, id, grade] of [
      ['qing', 'C088', 'A'],
      ['photo', 'C090', 'C'],
      ['site', 'C091', 'C'],
    ] as const) {
      const notes = evidence(phase, 'garden', lang, 'ground');
      assert.equal(notes[0]?.id, id);
      assert.equal(notes[0]?.grade, grade);
      assert.ok(notes.every((note) => note.note && note.period));
      assert.ok(notes[0].links.length);
      if (phase === 'qing') {
        assert.equal(notes[1]?.id, 'C089');
        assert.equal(notes[1]?.grade, 'C');
      } else {
        assert.ok(notes.every((note) => note.id !== 'C088'));
      }
    }
  }
});

test('Each of the twelve portrait positions opens its own head in the correct bank and file', () => {
  const names = Object.keys(animals);
  assert.deepEqual(pairs.map((p) => p[0]).sort(), [...names].sort());
  assert.deepEqual(names.filter(observedHead).sort(), [
    'horse',
    'monkey',
    'ox',
    'pig',
    'rabbit',
    'rat',
    'tiger',
  ]);
  for (const [i, [animal]] of pairs.entries()) {
    const y = (316 + 488 * (Math.floor(i / 2) + 0.5)) / 3504;
    const x = i % 2 ? 0.75 : 0.25;
    assert.equal(portraitAt(x, y), animal);
    assert.equal(portraitAt(0.5, y), undefined);
    assert.equal(Math.sign(outlets[animal][0]!), i % 2 ? 1 : -1);
    assert(headGuide[animal]?.every((t) => t.startsWith(observedHead(animal) ? 'B' : 'C')));
  }
  for (const y of [0, 0.05, 0.95, 0.99]) assert.equal(portraitAt(0.75, y), undefined);
  for (let i = 0; i < 3; i++) {
    const { glb, bytes } = asset('heads-' + (i + 1));
    const group = glb.nodes.flatMap((n) => (n.extras ? [n.extras.subject] : []));
    assert.deepEqual(
      group.sort(),
      names
        .slice(i * 4, i * 4 + 4)
        .map((a) => 'zodiac.' + a)
        .sort(),
    );
    assert(!glb.nodes.some((n) => n.extras?.study));
    assert(bytes < 3 * 1024 ** 2);
  }
});

test('The alternative Dragon is a separate study and leads with attribution limits in both languages', () => {
  const { glb } = asset('dragon-study');
  const parts = glb.nodes.flatMap((n) => (n.extras ? [n.extras] : []));
  assert.deepEqual(
    parts.map((n) => n.subject),
    ['zodiac.dragon'],
  );
  assert.match(parts[0]!.study!, /C083.*C082/);
  for (const lang of ['zh', 'en'] as const) {
    const court = evidence('qing', 'zodiac', lang, 'zodiac.dragon');
    const alternate = evidence('qing', 'zodiac', lang, 'zodiac.dragon', true);
    assert.equal(court[0]?.id, 'C037');
    assert.deepEqual(
      alternate.slice(0, 2).map((n) => [n.id, n.grade]),
      [
        ['C083', 'C'],
        ['C082', 'D'],
      ],
    );
    assert.deepEqual(court.map((n) => n.id).sort(), alternate.map((n) => n.id).sort());
  }
});

test('An impression preserves its input, repeats with the same fibres and respects cancellation', async () => {
  assert.equal(readLight(null), defaultLight);
  assert.equal(readLight('moon'), 'moon');
  assert.equal(readInk('moon'), 'colour');
  const width = 71,
    height = 67;
  const data = Uint8ClampedArray.from({ length: width * height * 4 }, (_, i) =>
    i % 4 === 3 ? 255 : i % 239,
  );
  const frame = { width, height, data };
  const original = data.slice(),
    task = new AbortController();
  const output = await engrave(frame, 'etch', task.signal);
  assert.deepEqual(output, await engrave(frame, 'etch', task.signal));
  assert.notDeepEqual(output, await engrave(frame, 'wash', task.signal));
  assert.deepEqual(frame.data, original);
  assert.equal(output.length, original.length);
  assert(output.every((value, i) => i % 4 !== 3 || value === 255));
  task.abort();
  await assert.rejects(engrave(frame, 'etch', task.signal), { name: 'AbortError' });
});

test('The loading impression and live view have the same focal scale on desktop and mobile', async () => {
  const { frontispiece, pressField, cropHeight, cupOffset } = await import(
    '../packages/scene-haiyantang/src/frontispiece.ts'
  );
  const { verticalField } = await import('../packages/scene-haiyantang/src/route.ts');
  const a = frontispiece.width / frontispiece.height;
  const tan = (f: number, r: number) => Math.tan((verticalField(f, r) * radians) / 2);
  for (const ratio of [320 / 568, 390 / 844, 820 / 1180, 1.6, 16 / 9, 844 / 390]) {
    const h = cropHeight(ratio);
    assert(h >= 1 && h * a >= ratio);
    assert(Math.abs(tan(pressField, a) - h * tan(stations[0]!.fov, ratio)) < 1e-6);
    const y = 0.5 + cupOffset / tan(stations[0]!.fov, ratio);
    assert(y > 0.56 && y < 0.68);
  }
});

test('The comparison keeps source readings independent of projected model landmarks', async () => {
  const { images, project } = await import('../packages/scene-haiyantang/src/registration.ts');
  const checked = [];
  for (const v of Object.values(images).flat())
    for (const m of v.marks) {
      if (!m.compare) continue;
      const [u, w] = project(v, m.compare.point);
      assert(m.compare.title.every(Boolean));
      checked.push([v.source, ...m.at, Math.round(u), Math.round(w)]);
    }
  assert.deepEqual(checked, [
    ['S001', 2165, 1320, 2007, 1217],
    ['S001', 1905, 1597, 1831, 1511],
    ['S001', 1626, 1502, 1623, 1366],
    ['S001', 1127, 1210, 1292, 1147],
    ['S002', 662, 311, 662, 311],
    ['S063', 1218, 408, 1191, 395],
    ['S063', 824, 1448, 823, 1437],
    ['S063', 1681, 1299, 1678, 1266],
    ['S014', 2960, 2465, 2815, 2400],
    ['S027', 1958, 2558, 1797, 2527],
  ]);
});
