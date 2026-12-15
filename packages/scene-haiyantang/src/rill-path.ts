import { Vector3 } from 'three';

// Each key is four signed differences in simulation ticks and millimetres.
// The moving drops share a uniformly sampled row in a single texture.
// Keep the full timing of the irregular keys for the connecting film.
export const interval = 0.0022;
export function decode(row: number[]) {
  const path: { p: Vector3; t: number }[] = [];
  let t = 0,
    x = 0,
    y = 0,
    z = 0;
  for (let i = 0; i < row.length; i += 4) {
    t += row[i]!;
    x += row[i + 1]!;
    y += row[i + 2]!;
    z += row[i + 3]!;
    path.push({ p: new Vector3(x * 0.001, y * 0.001, z * 0.001), t: t * interval });
  }
  return path;
}

export const width = 128;
export function resample(path: ReturnType<typeof decode>) {
  const length = path.at(-1)!.t;
  const pts: Vector3[] = [];
  let j = 1;
  for (let i = 0; i < width; i++) {
    const t = (i / (width - 1)) * length;
    while (j + 1 < path.length && path[j]!.t < t) j++;
    const a = path[j - 1]!,
      b = path[j]!;
    pts.push(a.p.clone().lerp(b.p, (t - a.t) / (b.t - a.t)));
  }
  return pts;
}
