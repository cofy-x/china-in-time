// Store lenses and angles in the same units and axes as layout.json.
// Each take is rendered directly from editable geometry. No interpolated
// demolition, synthetic pan across an old photograph or image enlargement.
import plan from '../src/layout.json' with { type: 'json' };
import { radians, floorAt } from '../src/route.ts';

export const fps = 24;
const ease = (t) => t * t * (3 - 2 * t);
function sweep(a, b, t) {
  const u = 0.25 * t + 0.75 * ease(t);
  return a.map((v, i) => v + (b[i] - v) * u);
}
function climb(t) {
  const [x, y, yaw, pitch, fov] = sweep([-14.24, 0.47, 38, 5.5, 59], [-10.12, 5.19, 46, 10, 55], t);
  const side = Math.sin(t * Math.PI);
  const xy = { x: x - 0.63 * side, y: y + 0.26 * side };
  const h = floorAt('qing', xy);
  if (h === undefined) throw Error('The stair camera is outside the walk');
  return [xy.x, xy.y, plan.eye + h, yaw, pitch, fov];
}
function matched(t) {
  // One unbroken movement of the lens across three discrete periods.
  return [0, -34.5, 4.96, 0, -2.1 - 1.4 * t, 46 - 5 * t];
}
const takes = [
  ['west', 8, (t) => sweep([0, -34.5, 4.96, 0, 0.5, 56.8], [0, -32.7, 4.45, 0, -2.6, 40], t)],
  [
    'cup',
    4,
    (t) => sweep([-1.96, -19.93, 1.62, 16.15, -5.64, 19.6], [0.68, -19.35, 1.62, -6.23, -5, 21.3], t),
  ],
  [
    'horse',
    5,
    (t) => sweep([8.91, -16.01, 1.62, -15.8, 2.5, 18], [7.52, -17.67, 1.62, -7.33, 2.4, 12.7], t),
  ],
  ['bronze', 5, () => [7.52, -17.67, 1.62, -7.33, 2.4, 12.7]],
  ['steps', 5, climb],
  ['gate', 4, (t) => sweep([0, 7, 6.82, 0, 17.6, 55], [0, 9.9, 6.82, 0, 26.3, 57], t)],
  [
    'return',
    5,
    (t) => sweep([2.16, 1.05, 8.27, -171, -34, 63], [0.18, 0.74, 8.4, -179.25, -35.6, 59], t),
  ],
  ['qing', 4, (t) => matched(ease((4 * t) / 14))],
  ['photo', 4, (t) => matched(ease((4 + 4 * t) / 14))],
  ['site', 6, (t) => matched(ease((8 + 6 * t) / 14))],
];

export const cues = takes.map(([key, seconds, pose]) => {
  const phase = key === 'photo' || key === 'site' ? key : 'qing';
  const light = key === 'return' || key === 'gate' ? 'moon' : 'rain';
  const flow = phase !== 'qing' || key === 'bronze' ? 'still' : key === 'return' ? 'all' : 'horse';
  const views = Array.from({ length: seconds * fps }, (_, i) => {
    const [x, y, z, yaw, pitch, fov] = pose(i / (seconds * fps - 1));
    const floor = floorAt(phase, { x, y });
    if (floor === undefined || z - floor < plan.eye - 1e-5)
      throw Error('Off the walking route at ' + key + ' ' + i);
    return { x, y, z, yaw: yaw * radians, pitch: pitch * radians, fov };
  });
  return { key, seconds, phase, light, flow, views };
});
