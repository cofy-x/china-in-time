import plan from './layout.json' with { type: 'json' };
import channels from './assets/channels.json' with { type: 'json' };

// Metres, Blender Z up. Each edited stone has an origin on the waterline.
// The direction flag converts the carver's local X to downstream.
type Seat = [
  x: number,
  y: number,
  z: number,
  yaw: number,
  direction: number,
  length: number,
  width: number,
  depth: number,
  spill: number,
];
export const basins = Object.entries(channels).map(([key, values]) => {
  const [x, y, z, yaw, direction, length, width, depth, spill] = values as Seat;
  const fore = key.startsWith('zodiac');
  const side: 'zodiac' | 'outside' = fore ? 'zodiac' : 'outside';
  const reach = fore ? 0.152 : 0.17;
  const dx = direction * Math.cos(yaw),
    dy = direction * Math.sin(yaw);
  const landing = [x + reach * dx, y + reach * dy, z + depth - 0.011] as const;
  const lift = 3.51 + 0.49 * Math.sin(3.1 * Math.abs(x) + y);
  return {
    key,
    x,
    y,
    z,
    dx,
    dy,
    side,
    length,
    width,
    depth,
    landing,
    reach,
    lift,
    spill: spill === 1,
    outlet: spill === 2,
  };
});

type Basin = (typeof basins)[number];

// Keep the ledge level until it clears the lowered notch. The longitudinal
// seam between the top and the falling strip is shared by both surfaces.
export const extent = (s: Basin) => 0.94 * (0.5 * s.length + 0.008);
export const falls = basins
  .filter((s) => s.spill)
  .map((from) => {
    const [row, n] = from.key.split('.');
    const next = Number(n) + (from.side === 'zodiac' ? 1 : -1);
    const to = basins.find((s) => s.key === row + '.' + next);
    if (!to || to.z >= from.z) throw new Error('Missing lower trough for ' + from.key);
    const start = from.length * 0.5 + 0.014;
    const end = -to.length * 0.5 + Math.min(0.26, 0.18 * to.length + 0.051);
    const drop = from.z - to.z;
    return { from, to, start, end, drop, seconds: Math.sqrt((2 * drop) / 9.81) };
  });

type Fall = (typeof falls)[number];

export function localPoint(s: Basin, along: number, across: number) {
  return [s.x + s.dx * along - s.dy * across, s.y + s.dy * along + s.dx * across, s.z] as const;
}

// Negative t covers the short, flat supply to the crest. t from 0 to 1
// is elapsed flight time normalised by the local drop. lane from -1 to 1.
export function spillPoint(f: Fall, t: number, lane: number) {
  const { from, to, start, end, drop } = f;
  if (t < 0) return localPoint(from, start + t * (start - extent(from)), lane * 0.059);
  const half = 0.059 - 0.023 * t;
  const a = localPoint(from, start, half * lane);
  const b = localPoint(to, end, half * lane);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, from.z - drop * t * t] as const;
}
export const spillSteps = { full: 14, low: 8 } as const;

// The fish mouths share an alignment with a carved open channel on each
// side of the panel. From its edge the sheet falls freely into the first pot.
const crest = plan.headrace as [number, number, number][];
export const feeds = basins
  .filter((b) => /^zodiac[NS]\.0$/.test(b.key))
  .map((to) => {
    const sign = Math.sign(to.x);
    const end = -0.167;
    const last = crest.at(-1)!;
    const drop = last[2] - to.z;
    return { to, sign, drop, end, seconds: Math.sqrt((2 * drop) / 9.81) };
  });

type Feed = (typeof feeds)[number];
export function feedStrip(f: Feed, steps: number, lane: number) {
  const rim = crest.at(-1)!;
  const width = 0.052;
  const rows = crest.map(([x, y, z]) => ({
    point: [f.sign * x, y + f.sign * lane * width, z] as const,
    t: (x - rim[0]) * 1.36,
  }));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const half = width - 0.013 * t;
    const a = [rim[0] * f.sign, rim[1] + f.sign * lane * half] as const;
    const b = localPoint(f.to, f.end, half * lane);
    rows.push({
      point: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, rim[2] - f.drop * t * t],
      t,
    });
  }
  return rows;
}

// The two crouching figures are visible only in the first period.
export const lionFeeds = basins
  .filter((b) => /^outside[NS]\.14$/.test(b.key))
  .map((to) => {
    const [x, y, z] = plan.lionSpout as [number, number, number];
    return { to, from: [Math.sign(to.x) * x, y, z] as const, end: -0.649 };
  });

// A course includes its approach in the open channel and one fall.
// Width is measured normal to the plan direction. Keep one section
// across both sides of the seam even when the next course turns.
type Point = readonly [number, number, number];
type Section = { centre: Point; x: number; y: number };
type Reach = {
  from: string;
  to: string;
  side: 'zodiac' | 'inside' | 'outside';
  seat: Basin;
  approach: Section[];
  level: number[];
  target: Section;
  seconds: number;
  end?: number;
};

const span = (p: Point, q: Point) => Math.hypot(p[0] - q[0], p[1] - q[1]);
function section(centre: Point, along: Point, half: number) {
  const scale = half / span(centre, along);
  return { centre, x: (centre[1] - along[1]) * scale, y: (along[0] - centre[0]) * scale };
}
function track(points: Point[], half: number): Section[] {
  return points.map((p, i) => {
    if (!i) return section(p, points[1]!, half);
    const a = section(p, points[i - 1]!, -half);
    if (i === points.length - 1) return a;
    const b = section(p, points[i + 1]!, half);
    const m = 1 + (a.x * b.x + a.y * b.y) / (half * half);
    return { centre: p, x: (a.x + b.x) / m, y: (a.y + b.y) / m };
  });
}
function outlet(s: Basin): Section[] {
  return [extent(s), s.length * 0.5 + 0.014].map((t) => ({
    centre: localPoint(s, t, 0),
    x: -0.059 * s.dy,
    y: 0.059 * s.dx,
  }));
}
function race(steps: Point[], sign: number) {
  const seats = track(
    steps.map(([x, y, z]) => [sign * x, y, z]),
    0.088,
  );
  seats[seats.length - 1] = narrow(seats.at(-1)!, 0.072);
  return seats;
}
// The falling band contracts. It spreads only after touching the bed.
// Reuse the same narrow section for both edges of the join.
function narrow(start: Section, width: number) {
  const scale = width / Math.hypot(start.x, start.y);
  return { centre: start.centre, x: start.x * scale, y: start.y * scale };
}
function intake(sections: Section[], width: number) {
  const start = narrow(sections[0]!, width);
  sections[0] = start;
  return start;
}
function join(name: string, from: Basin, to: Basin, z: number, long: boolean) {
  // S066. No jets on the flat sections between the reaches. The long
  // trough follows the same sagitta as the curved stone in channels.py.
  const [x, y] = localPoint(from, from.length / 2, 0);
  const [u, v] = localPoint(to, -to.length / 2, 0);
  const length = Math.hypot(u - x, v - y);
  const height = z + (long ? 0.649 : 0.884);
  const count = long ? 12 : 6;
  const points: Point[] = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const h = long ? -0.069 * Math.sign(x) * (1 - (2 * t - 1) ** 2) : 0;
    const a = i === 0 ? 0.139 / length : t;
    points.push([
      x + (u - x) * a - (h * (v - y)) / length,
      y + (v - y) * a + (h * (u - x)) / length,
      height - t * (long ? 0.015 : 0.042),
    ]);
  }
  const bank = track(points, long ? 0.174 : 0.123);
  bank[count] = narrow(bank[count]!, long ? 0.115 : 0.101);
  const end = -to.length * 0.5 + Math.min(0.368, 0.19 * to.length + 0.063);
  const receiving = { centre: localPoint(to, end, 0), x: -0.063 * to.dy, y: 0.063 * to.dx };
  return [
    reach(from.key, name, from.side, from, outlet(from), intake(bank, 0.043)),
    reach(name, to.key, to.side, to, bank, receiving, end),
  ];
}
function reach(
  from: string,
  to: string,
  side: Reach['side'],
  seat: Basin,
  approach: Section[],
  target: Section,
  end?: number,
): Reach {
  const drop = approach.at(-1)!.centre[2] - target.centre[2];
  if (!(drop > 0)) throw Error('Invalid connecting drop from ' + from);
  const seconds = Math.sqrt((2 * drop) / 9.81);
  // Use the flow time of the sheet as its texture coordinate. Match
  // phases at the crest without setting a historical flow rate.
  const level = approach.map(() => 0);
  for (let i = level.length - 2; i >= 0; i--) {
    level[i] = level[i + 1]! - span(approach[i]!.centre, approach[i + 1]!.centre) / (1.32 * seconds);
  }
  return { from, to, side, seat, approach, level, target, seconds, end };
}

export const returns = [-1, 1].flatMap((sign) => {
  const suffix = sign < 0 ? 'N' : 'S';
  const inner = 'zodiac' + suffix,
    outer = 'outside' + suffix;
  const at = (key: string, i: number) => basins.find((s) => s.key === key + '.' + i)!;
  const tail = at(inner, 9),
    last = at(outer, 0);
  const turn = race(plan.tailrace as [number, number, number][], sign);
  const side = race(plan.crossrace.slice(1) as [number, number, number][], sign);
  const [x, y, z] = plan.outerFoot as [number, number, number];
  const [u, v] = plan.poolReturn as [number, number];
  return [
    ...join('long' + suffix, at(inner, 4), at(inner, 5), plan.cascade[1]![2]!, true),
    ...join('upper' + suffix, at(outer, 9), at(outer, 8), plan.stair[9]![2]!, false),
    ...join('lower' + suffix, at(outer, 5), at(outer, 4), plan.stair[4]![2]!, false),
    reach(tail.key, 'turn' + suffix, 'inside', tail, outlet(tail), intake(turn, 0.043)),
    reach('turn' + suffix, 'cross' + suffix, 'inside', tail, turn, intake(side, 0.055)),
    reach('cross' + suffix, 'pool', 'inside', tail, side, {
      centre: [u * sign, v, plan.water],
      x: 0,
      y: -sign * 0.052,
    }),
    reach(last.key, 'foot' + suffix, 'outside', last, outlet(last), {
      centre: [(x - 0.146) * sign, y + 0.147, z],
      x: 0.053,
      y: -sign * 0.014,
    }),
  ];
});
function edge(p: Section, lane: number): Point {
  const [x, y, z] = p.centre;
  return [x + p.x * lane, y + p.y * lane, z];
}

// A small pool extends behind the last falling sheet. The side patches
// share vertices with the flight at the downstream end of the elbow.
export function backwater(f: Reach, lane: number) {
  const a = f.approach[0]!;
  const [x, y, z] = a.centre;
  const rear = (plan.crossrace[0]![0]! - 0.059) * Math.sign(x);
  const half = 0.115;
  const dy = -Math.sign(x) * half * lane;
  return {
    points: [[rear, y + dy, z], [x, y + dy, z], edge(f.approach[1]!, lane)] as [Point, Point, Point],
    t: f.level[0]! - Math.abs(x - rear) / (1.32 * f.seconds),
    share: Math.hypot(a.x, a.y) / half,
  };
}
export function returnStrip(f: Reach, steps: number, lane: number) {
  const rows = f.approach.map((p, i) => ({ point: edge(p, lane), t: f.level[i]! }));
  const [x, y, z] = rows.at(-1)!.point;
  const [a, b, c] = edge(f.target, lane);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    rows.push({
      point: i === steps ? [a, b, c] : [x + (a - x) * t, y + (b - y) * t, z + (c - z) * t * t],
      t,
    });
  }
  return rows;
}

// The spray and the acoustic field start at the same water contacts.
// Exclude the lion jets, which already have a waterPaths() particle source.
export const cascadeContacts = [
  ...falls.map((f) => ({ side: f.to.side, point: spillPoint(f, 1, 0), drop: f.drop })),
  ...feeds.map((f) => ({ side: f.to.side, point: localPoint(f.to, f.end, 0), drop: f.drop })),
  ...returns.map((f) => ({
    side: f.side,
    point: f.target.centre,
    drop: f.approach.at(-1)!.centre[2] - f.target.centre[2],
  })),
];
