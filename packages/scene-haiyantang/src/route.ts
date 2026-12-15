import plan from './layout.json' with { type: 'json' };

export type Phase = 'qing' | 'photo' | 'site';
export type Point = { x: number; y: number };
export type View = Point & { z: number; yaw: number; pitch: number; fov: number };
export const radians = Math.PI / 180;

// All simulation coordinates stay in the same eastward local frame as Blender.
const path = plan.stair as [number, number, number][];
const width = plan.stairWidth / 2 - 0.62;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// Match the mitres of scripts/masonry.py so that the ramp is continuous
// even where the inner edge changes from one stair segment to the next.
const tangents = path.slice(1).map(([x, y], i) => {
  const [ax, ay] = path[i]!,
    length = Math.hypot(x - ax, y - ay);
  return { x: (x - ax) / length, y: (y - ay) / length };
});
const joins = path.map((_, i) => {
  const a = tangents[Math.max(0, i - 1)]!,
    b = tangents[Math.min(tangents.length - 1, i)]!;
  const scale = 1 + a.x * b.x + a.y * b.y;
  return { x: (a.x + b.x) / scale, y: (a.y + b.y) / scale };
});
function stepLevel(x: number, y: number) {
  for (let i = 0; i < tangents.length; i++) {
    const [ax, ay, az] = path[i]!,
      [bx, by, bz] = path[i + 1]!;
    const tangent = tangents[i]!,
      p = joins[i]!,
      q = joins[i + 1]!;
    if (Math.abs((y - ay) * tangent.x - (x - ax) * tangent.y) > width) continue;
    const a = (x - ax) * p.x + (y - ay) * p.y,
      b = (bx - x) * q.x + (by - y) * q.y;
    if (a >= 0 && b >= 0) return az + ((bz - az) * a) / (a + b);
    if (i === 0 && a < 0 && (x - ax) ** 2 + (y - ay) ** 2 <= width ** 2) return az;
  }
}

export function floorAt(phase: Phase, point: Point) {
  const x = Math.abs(point.x),
    y = point.y;
  // Keep the shared walk just outside the modern fence and the projecting lip.
  if (x <= 17 && y >= -35) {
    if (y <= -18.95) return 0;
    if (x >= 1.6 && y <= Math.min(-17.15, -19.55 + x * 0.4)) return 0;
    if (x >= 7.2 && x <= 10.8 && y <= Math.min(-15.32, -17.2 + (x - 7.2) * 0.93)) return 0;
  }
  if (phase !== 'qing') return;
  if (x >= 9.42 && x <= 11.2 && y >= -15.75 && y <= -13.35 - (x - 10.25) * 0.88) return 0;
  if (x < 3.72 && y >= 0.68 && y <= 16.42) return plan.deck;
  if (x < 4.45 && Math.abs(y - 6.48) <= width) return plan.deck;
  if (x <= 1.34 && y >= 16.4 && y <= 19) return plan.deck;
  return stepLevel(x, y);
}

export function move(phase: Phase, p: Point, dx: number, dy: number) {
  // Subdivide even unusually long steps so they cannot jump gaps or rails.
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.085));
  for (let i = 0; i < n; i++) {
    const x = p.x + dx / n,
      y = p.y + dy / n;
    if (floorAt(phase, { x, y }) !== undefined) {
      p.x = x;
      p.y = y;
    } else if (floorAt(phase, { x, y: p.y }) !== undefined) p.x = x;
    else if (floorAt(phase, { x: p.x, y }) !== undefined) p.y = y;
  }
}

export const route: Point[] = [
  { x: 0, y: -28.2 },
  ...plan.views.slice(1, 3).map(({ x, y }) => ({ x, y })),
  { x: -9.9, y: -15.43 },
  ...path.map(([x, y]) => ({ x: -x, y })),
  { x: 0, y: 6.48 },
  { x: 0, y: 12 },
  { x: 0, y: 18.1 },
  { x: 0, y: 13 },
  { x: 2.22, y: 0.86 },
];

// Vertical field and stored angles are in degrees at the 16:10 reference
// aspect. Yaw 0 looks east. The first three stations are open in every period.
export const stations: View[] = plan.views.map(({ x, y, z, yaw, pitch, fov }) => ({
  x,
  y,
  z,
  yaw: yaw * radians,
  pitch: pitch * radians,
  fov,
}));
export const countFor = (phase: Phase) => (phase === 'qing' ? stations.length : 3);

export function commonStation(p: Point) {
  const distance = (q: Point) => Math.hypot(q.x - p.x, q.y - p.y);
  return [0, 1, 2].reduce((i, j) => (distance(stations[j]!) < distance(stations[i]!) ? j : i));
}

// The door is outside the field of the nearest waterside station. A tighter
// axial view brings its arch and crest into both sides of the comparison.
export function sharedView(v: View): View {
  if (floorAt('photo', v) !== undefined) return v;
  if (Math.abs(v.x) < 4.5 && v.y >= 6) return { ...stations[0]!, pitch: radians * 4.71, fov: 17.15 };
  if (Math.abs(v.x) < 4.5 && v.y >= 0) return stations[0]!;
  return stations[commonStation(v)]!;
}

export function verticalField(fov: number, aspect: number) {
  return clamp(fov * Math.pow(1.6 / Math.min(1.6, aspect), 0.43), 12, 87);
}
