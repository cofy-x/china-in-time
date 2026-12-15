"""Sample the browser walk against the saved Blender geometry, without saving.

blender --background --factory-startup --python-exit-code 1 -P scripts/clearance.py
See docs/blender/clearance.md for coverage, tolerances and limitations.
"""

import json
import subprocess
import sys
from math import radians
from pathlib import Path

import bpy
import numpy as np
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[1]
BLEND = ROOT / "docs/blender/forecourt.blend"
PHASES = ("qing", "photo", "site")
KINDS = ("grid", "edge", "route", "station")
MIN_GAP = 0.20
MAX_RISE = 0.20
MAX_DROP = 0.06
HEIGHT = 1.90

# Run the actual TypeScript floor function under the project's Node runtime.
# Transfer x, y, expected floor, eye and sample kind over stdout in one batch.
SAMPLE = r"""
import {floorAt, route, stations, countFor} from './route.ts';
import plan from './layout.json' with {type:'json'};
const phase = process.argv[2];
const values = [];
const floor = (x,y) => floorAt(phase, {x,y});
function point(x,y,kind,eye) {
  const z = floor(x,y);
  if (!Number.isFinite(z)) throw Error(phase + ' outside walk at ' + [x,y]);
  values.push(x,y,z,eye ?? z+plan.eye,kind);
}
function edge(i,j,di,dj,inside) {
  // Bisect in centimetres so both endpoints retain the grid's exact rounding.
  let a = inside ? 0 : 1, b = 1-a;
  for (let n=0; n<10; n++) {
    const t = (a+b)/2;
    if (floor((i+di*t)/100,(j+dj*t)/100) === undefined) b=t;
    else a=t;
  }
  point((i+di*a)/100,(j+dj*a)/100,1);
}
const previous = [];
for (let i=-1800; i<=1800; i++) {
  let below = false;
  for (let j=-3600; j<=2000; j++) {
    const x=i/100, y=j/100, k=j+3600;
    const inside = floor(x,y) !== undefined;
    if (inside) {
      if (Math.abs(i)===1800 || j===-3600 || j===2000)
        throw Error('Extend clearance scan around ' + [x,y]);
      const step = y < -19.5 ? 20 : 4;
      if (!(i%step || j%step)) point(x,y,0);
    }
    if (i>-1800 && previous[k]!==inside) edge(i,j,-1,0,inside);
    if (j>-3600 && below!==inside) edge(i,j,0,-1,inside);
    previous[k]=below=inside;
  }
}
const stops = stations.slice(0,countFor(phase));
for (const v of stops) point(v.x,v.y,3,v.z);
const last = stops.at(-1);
const end = phase==='qing' ? route.length-1 :
  route.findIndex(p => p.x===last.x && p.y===last.y);
if (end<1) throw Error('Check the shared end of route for ' + phase);
for (let i=1; i<=end; i++) {
  const a=route[i-1], b=route[i];
  const n=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/.02);
  for (let j=0; j<=n; j++) {
    const t=j/(n||1), x=a.x+(b.x-a.x)*t, y=a.y+(b.y-a.y)*t;
    point(x,y,2);
    if (phase==='qing') point(-x,y,2);
  }
}
process.stdout.write(Buffer.from(new Float64Array(values).buffer));
"""


def samples(phase):
    result = subprocess.run(
        ["node", "--input-type=module", "-", phase],
        cwd=ROOT / "src",
        input=SAMPLE.encode(),
        stdout=subprocess.PIPE,
        check=True,
    )
    points = np.frombuffer(result.stdout, dtype=np.float64).reshape((-1, 5))
    if not np.isfinite(points).all() or set(points[:, 4]) != set(range(len(KINDS))):
        raise ValueError(f"{phase} missing or invalid walk samples")
    return points


def supports_walk(obj):
    """Separate floors and risers from nearby walls, railings and columns."""
    return (
        obj.get("subject") == "ground"
        or obj.name.endswith(".west.landing")
        or (
            obj.get("subject") == "stairs"
            and obj.name.startswith(("Flight ", "Inner string course", "Upper terrace"))
        )
    )


def surfaces(group, floor):
    deps = bpy.context.evaluated_depsgraph_get()
    vertices, faces, names = [], [], []
    for obj in group.all_objects:
        if obj.type not in {"MESH", "CURVE"} or obj.hide_render or supports_walk(obj) != floor:
            continue
        evaluated = obj.evaluated_get(deps)
        mesh = evaluated.to_mesh()
        mesh.calc_loop_triangles()
        start = len(vertices)
        vertices.extend(evaluated.matrix_world @ v.co for v in mesh.vertices)
        faces.extend(tuple(start + i for i in f.vertices) for f in mesh.loop_triangles)
        names.extend([obj.name] * len(mesh.loop_triangles))
        evaluated.to_mesh_clear()
    if not faces:
        raise ValueError(f"Empty geometry in {group.name}, floor={floor}")
    return BVHTree.FromPolygons(vertices, faces, all_triangles=True), names


def check(phase):
    points = samples(phase)
    group = bpy.data.collections[phase]
    group.hide_viewport = False
    bpy.context.view_layer.update()
    floor, floor_names = surfaces(group, True)
    obstacles, names = surfaces(group, False)
    down = (0, 0, -1)
    heights = tuple(0.02 + i * 0.10 for i in range(19))
    low, high, gap = float("inf"), -float("inf"), 0.25
    nearest = ">=0.25 m"
    failures = {}

    def issue(reason, detail):
        if reason not in failures:
            failures[reason] = [0, f"{KINDS[int(kind)]} {x:.4f}, {y:.4f}, {z:.4f} | {detail}"]
        failures[reason][0] += 1

    for x, y, z, eye, kind in points.tolist():
        head = (x, y, z + HEIGHT)
        hit, _, i, _ = floor.ray_cast(head, down, HEIGHT + 1)
        if hit is None:
            issue("missing floor", "no support within 1 m below walk")
        else:
            delta = hit.z - z
            low, high = min(low, delta), max(high, delta)
            if not -MAX_DROP <= delta <= MAX_RISE:
                issue("floor height", f"{floor_names[i]} {delta:+.4f} m")
        hit, _, i, _ = obstacles.ray_cast(head, down, HEIGHT)
        if hit is not None:
            issue("obstruction", f"{names[i]} at z={hit.z:.4f}")
        # Use closer vertical spacing along boundaries, routes and at stations.
        distance = 0.25
        for h in (heights if kind else (0.10, 0.46, 0.86, 1.16)) + (eye - z,):
            _, _, i, d = obstacles.find_nearest((x, y, z + h), distance)
            if i is not None:
                distance, name, height = d, names[i], h
        if distance < gap:
            gap = distance
            nearest = f"{gap:.4f} m to {name} at {x:.4f}, {y:.4f}, {z + height:.4f}"
        if distance < MIN_GAP:
            issue("clearance", f"{name} {distance:.4f} m at z={z + height:.4f}")

    totals = " ".join(f"{k}={np.sum(points[:, 4] == i)}" for i, k in enumerate(KINDS))
    print(f"{phase} | {totals} | floor {low:+.4f}..{high:+.4f} m | gap {nearest}", flush=True)
    for reason, (count, detail) in failures.items():
        print(f"  {reason} x{count} | first {detail}", flush=True)
    return len(failures)


def compare_cameras():
    """A UI composition change can also invalidate a saved review camera."""
    plan = json.loads((ROOT / "src/layout.json").read_text(encoding="utf-8"))
    for view in plan["views"]:
        camera = bpy.data.objects.get(view["name"])
        assert camera and camera.type == "CAMERA", view["name"]
        assert camera.data.sensor_fit == "VERTICAL"
        expected = [
            view["x"],
            view["y"],
            view["z"],
            radians(90 + view["pitch"]),
            0,
            -radians(view["yaw"]),
            radians(view["fov"]),
        ]
        actual = [*camera.location, *camera.rotation_euler, camera.data.angle_y]
        if not np.allclose(actual, expected, atol=0.00001, rtol=0):
            raise RuntimeError(f"Rebuild camera {camera.name}. Expected {expected}, found {actual}")
    print(f"Blender | {len(plan['views'])} matched cameras", flush=True)


if __name__ == "__main__":
    bpy.ops.wm.open_mainfile(filepath=str(BLEND), load_ui=False, use_scripts=False)
    compare_cameras()
    if sum(check(phase) for phase in PHASES):
        raise RuntimeError("Walk clearance failed. See the coordinates above.")
    sys.path.insert(0, str(ROOT / "scripts"))
    from close_stone import installed

    with installed():
        print("Detail carvings")
        if check("qing"):
            raise RuntimeError("Walk clearance failed with detail carvings")
