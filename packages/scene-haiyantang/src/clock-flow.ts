import plan from './layout.json' with { type: 'json' };
import mouths from './assets/outlets.json' with { type: 'json' };

type Metres = readonly [number, number, number];
export type Animal = keyof typeof mouths;

// The descending root of a gravity parabola, measured in flight times.
export function meetsCup(from: number, to: number, lift: number) {
  const rise = to - from + lift;
  return (rise + Math.sqrt(rise * rise + 4 * lift * (from - plan.fountainSurface))) / (2 * lift);
}

// Shared by the clock's fountain and its stereo image. Work entirely in
// the Blender coordinate frame here so the sound graph needs no renderer.
function aim(from: Metres) {
  const [x, y, z] = from;
  const [cx, cy] = plan.fountain as [number, number];
  const a = Math.atan2(y - cy, x - cx);
  const t = (Math.abs(x) - 2.9) / 5.76;
  const to: Metres = [cx + 0.383 * Math.cos(a), cy + 0.383 * Math.sin(a), 1.12];
  const lift = 3.18 + 0.69 * t;
  const u = meetsCup(z, to[2], lift);
  const hit: Metres = [x + (to[0] - x) * u, y + (to[1] - y) * u, plan.fountainSurface];
  return { from, to, lift, hit };
}
export const clockJets = Object.fromEntries(
  Object.entries(mouths).map(([name, start]) => [name, aim(start as [number, number, number])]),
) as Record<Animal, ReturnType<typeof aim>>;
