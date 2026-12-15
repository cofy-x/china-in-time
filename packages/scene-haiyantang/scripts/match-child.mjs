// Child no.205. Fit a study view to a fixed architectural *model*.
// Units, clipping and the portrait correction are those of registration.ts.
// This does not locate a historic tripod or reconstruct a lens.
import assert from 'node:assert/strict';
import { images, project } from '../src/registration.ts';

const image = images.photo.find((v) => v.source === 'S063');
assert.deepEqual(image.size, [2520, 1995]);

// Horizontal and vertical readings in the SI crop. Dimensions and axes
// are hypotheses. An eroded edge has no single precise correspondence.
const readings = [
  ['crest', 0, 16.89, 13.705, 1218, 408],
  ['left base', -2.35, 17.7, 5.4, 972, 1185],
  ['right base', 2.35, 17.7, 5.4, 1432, 1159],
  ['left arch', -4.63, 19.642, 13.6, 816, 448],
  ['right arch', 4.63, 19.642, 13.6, 1632, 417],
  ['edge', 0, -0.15, 4.06, 824, 1448],
  ['dish', 0, -0.52, 3.65, 808, 1488],
];
const checks = [
  ['south mark', 5.881, 3.951, 5.123, 1681, 1299],
  ['left tip', -6.571, 19.93, 14.073, 706, 397],
  ['right tip', 6.571, 19.93, 14.204, 1867, 347],
];
function residual(pose, points) {
  return points.flatMap(([, x, y, z, u, v]) => {
    const [a, b] = project({ ...image, pose }, [x, y, z]);
    return [a - u, b - v];
  });
}
const dot = (v, w) => v.reduce((a, x, i) => a + x * w[i], 0);
const cost = (v) => dot(v, v);

function solve(rows) {
  const n = rows.length;
  for (let k = 0; k < n; k++) {
    let pivot = k;
    for (let i = k + 1; i < n; i++) if (Math.abs(rows[i][k]) > Math.abs(rows[pivot][k])) pivot = i;
    [rows[pivot], rows[k]] = [rows[k], rows[pivot]];
    const d = rows[k][k];
    assert(Math.abs(d) > 1e-10);
    for (let i = k; i <= n; i++) rows[k][i] /= d;
    for (let j = 0; j < n; j++)
      if (j !== k) {
        const f = rows[j][k];
        for (let i = k; i <= n; i++) rows[j][i] -= f * rows[k][i];
      }
  }
  return rows.map((r) => r[n]);
}

function fit(points) {
  let p = [7, -27, 5, -8, -3, 21],
    damping = 0.0001;
  for (let i = 0; i < 65; i++) {
    const y = residual(p, points);
    const jac = p.map((_, j) => {
      const q = p.slice();
      const h = 0.00001;
      q[j] += h;
      return residual(q, points).map((a, k) => (a - y[k]) / h);
    });
    const change = solve(
      jac.map((a, j) => [...jac.map((b, k) => dot(a, b) * (j === k ? 1 + damping : 1)), -dot(a, y)]),
    );
    if (cost(change) < 1e-17) break;
    const q = p.map((v, j) => v + change[j]);
    if (cost(residual(q, points)) < cost(y)) {
      p = q;
      damping = Math.max(1e-11, 0.23 * damping);
    } else damping *= 10;
  }
  return p;
}

function report(label, p) {
  console.log(
    label,
    p.map((x) => x.toFixed(3)).join(' '),
    'RMS (px)',
    Math.sqrt(cost(residual(p, readings)) / readings.length).toFixed(2),
    'South mark (px)',
    residual(p, checks.slice(0, 1))
      .map((x) => x.toFixed(2))
      .join(' '),
  );
}

const p = fit(readings);
report('Fit', p);
report('Viewer', image.pose);
for (const [i, v] of p.entries()) assert(Math.abs(v - image.pose[i]) < 0.001);
for (const point of [...readings, ...checks])
  console.log(point[0], ...residual(image.pose, [point]).map((x) => x.toFixed(2)));
report('Add the worn tips', fit([...readings, ...checks.slice(1)]));
for (const dx of [-5, 5]) {
  const moved = readings.map((r, i) => r.map((v, j) => (i === 5 && j === 4 ? v + dx : v)));
  report('Edge ' + dx + ' px', fit(moved));
}
