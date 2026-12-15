import type { Animal } from './fountains.ts';
import { clamp, radians, type View } from './route.ts';
import taps from './assets/outlets.json' with { type: 'json' };
import plan from './layout.json' with { type: 'json' };

// S009, S065. A two-hour interval and the instant of noon are distinct.
// Last two numbers tune the portrait angle and height to the ears or horns.
const table: [string, Animal, number, number][] = [
  ['子', 'rat', -7, 0.69],
  ['丑', 'ox', -5, 0.83],
  ['寅', 'tiger', 1, 0.78],
  ['卯', 'rabbit', 2, 0.86],
  ['辰', 'dragon', 8, 0.85],
  ['巳', 'snake', 9, 0.78],
  ['午', 'horse', 15, 0.81],
  ['未', 'goat', 17, 0.86],
  ['申', 'monkey', 20, 0.78],
  ['酉', 'rooster', 21, 0.84],
  ['戌', 'dog', 24, 0.75],
  ['亥', 'pig', 25, 0.78],
];
const hour = (i: number) => String(i % 24).padStart(2, '0') + ':00';
export const hours = table.map(([branch, animal, angle, height], i) => ({
  branch,
  animal,
  angle,
  height,
  time: hour(i * 2 + 23) + '–' + hour(i * 2 + 25),
}));

// Compose within the part of the frame left clear by the face of the dial.
// A shifted lens keeps the geometry of arches and the axis undistorted.
export function dialView(
  index: number,
  wide: boolean,
  w: number,
  h: number,
  pane: { x: number; y: number; width: number; height: number },
  turn = 0,
) {
  const aspect = w / h;
  const sx = 0.5 - (pane.x + pane.width / 2) / w,
    sy = 0.5 - (pane.y + pane.height / 2) / h;
  const field = (height: number, width: number, distance: number) =>
    (2 * Math.atan(Math.max((width * h) / pane.width, (height * h) / pane.height) / (2 * distance))) /
    radians /
    Math.pow(1.6 / Math.min(1.6, aspect), 0.43);
  if (wide) {
    const angle = clamp(turn, -36, 36) * radians;
    const radius = 17.1;
    const view: View = {
      x: -radius * Math.sin(angle),
      y: -8.7 - radius * Math.cos(angle),
      z: 7.18,
      yaw: angle,
      pitch: -17.6 * radians,
      fov: field(8.2, 22.4, radius),
    };
    return { view, distance: 16.37, aperture: 0.137, sx, sy };
  }
  if (index === 12) {
    const angle = clamp(turn, -39, 39) * radians;
    const radius = 6.58;
    const view: View = {
      x: -radius * Math.sin(angle),
      y: plan.fountain[1]! - radius * Math.cos(angle),
      z: 3.16,
      yaw: angle,
      pitch: -12.85 * radians,
      fov: field(3.05, 3.63, radius),
    };
    return { view, distance: 6.33, aperture: 1.2, sx, sy };
  }
  const { animal, angle, height } = hours[index]!;
  const [x, y, z] = taps[animal] as [number, number, number];
  const row = plan.seats[Math.floor(index / 2)]!;
  const sign = Math.sign(x);
  const tx = (x + 0.96 * sign * row[0]!) / 1.96;
  const ty = (y + 0.96 * row[1]!) / 1.96;
  const tz = z + (animal === 'rabbit' || animal === 'rooster' ? 0.085 : 0.033);
  const yaw = (angle * sign + clamp(turn, -29, 29)) * radians;
  const pitch = -6.7 * radians;
  const range = 2.53;
  const view: View = {
    x: tx - range * Math.sin(yaw),
    y: ty - range * Math.cos(yaw),
    z: tz - range * Math.tan(pitch),
    yaw,
    pitch,
    fov: field(height * 0.864, 0.91, range),
  };
  return { view, distance: range / Math.cos(pitch), aperture: 1.56, sx, sy };
}
