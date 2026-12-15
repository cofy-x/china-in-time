"""Run via node scripts/water-check.mjs. All points use the Blender metre frame."""

import itertools
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).resolve().parent))
from carving_topology import audit_carvings
from check_mouths import measure


def source(group):
    deps = bpy.context.evaluated_depsgraph_get()
    for obj in group.all_objects:
        if obj.type not in ("MESH", "CURVE"):
            continue
        ob = obj.evaluated_get(deps)
        mesh = ob.to_mesh()
        try:
            mesh.calc_loop_triangles()
            vertices = np.empty(len(mesh.vertices) * 3, dtype=np.float32)
            indices = np.empty(len(mesh.loop_triangles) * 3, dtype=np.int32)
            mesh.vertices.foreach_get("co", vertices)
            mesh.loop_triangles.foreach_get("vertices", indices)
            matrix = np.asarray(ob.matrix_world)
            world = vertices.reshape(-1, 3) @ matrix[:3, :3].T + matrix[:3, 3]
            yield obj["subject"], world, indices.reshape(-1, 3)
        finally:
            ob.to_mesh_clear()


def delivery(file, blocks):
    with file.open("rb") as stream:
        for subject, positions, indices in blocks:
            points = np.fromfile(stream, np.float32, positions).reshape(-1, 3)
            faces = np.fromfile(stream, np.uint32, indices).reshape(-1, 3)
            yield subject, points, faces


def build_trees(parts):
    surfaces = defaultdict(list)
    for subject, vertices, faces in parts:
        if len(faces):
            surfaces[subject].append((vertices, faces))
    trees = {}
    for subject, blocks in surfaces.items():
        vertices, faces, offset = [], [], 0
        for points, indices in blocks:
            vertices.append(points)
            faces.append(indices + offset)
            offset += len(points)
        points = np.concatenate(vertices)
        tree = BVHTree.FromPolygons(
            points.tolist(), np.concatenate(faces).tolist(), all_triangles=True
        )
        trees[subject] = (tree, points.min(axis=0), points.max(axis=0))
    return trees


def intersections(trees, points):
    # A water sheet can cross both faces of a rolled lip within one sample.
    # Keep casting along the same segment after each hit.
    bounds = np.asarray(points)
    low, high = bounds.min(axis=0), bounds.max(axis=0)
    hits = []
    for subject, (tree, lo, hi) in trees.items():
        if (low > hi).any() or (high < lo).any():
            continue
        for i, (a, b) in enumerate(itertools.pairwise(points)):
            direction = (b - a).normalized()
            length = (b - a).length
            distance = 0
            while distance < length:
                p, n, _, d = tree.ray_cast(a + direction * distance, direction, length - distance)
                if p is None:
                    break
                distance += d
                u = (i + distance / length) / (len(points) - 1)
                hits.append((u, subject, direction.dot(n) > 0, p))
                distance += 0.0001
    return sorted(hits, key=lambda h: h[0])


def inside(p, polygon):
    # Parity test against the same mirrored footprint as water.ts.
    return (
        sum(
            (a[1] > p.y) != (b[1] > p.y)
            and p.x < a[0] + (p.y - a[1]) * (b[0] - a[0]) / (b[1] - a[1])
            for a, b in zip(polygon, polygon[1:] + polygon[:1])
        )
        % 2
        == 1
    )


def route(path, water):
    """Group, required departure surface, required impact surface."""
    key = path["key"]
    if key.startswith("zodiac."):
        if path["points"][-1][2] > 0:
            return "chime", None, "water.basin"
        return "mouth", None, None
    if key == "water.basin":
        if abs(path["points"][-1][2] - water) < 0.00001:
            return "spill", key, None
        return "plume", key, key
    if key == "shell.screen":
        return "mask", key, key
    if key == "shell" and path["ribbon"] == 1:
        return "upper", "shell.screen", key
    if key == "shell" and path["ribbon"] in (2, 3):
        return "lower", key, "rockery"
    if key == "gutter.lion":
        return "lion", key, None
    if key == "gutter":
        return "cups", key, key
    raise ValueError(f"Unclassified water path {key}")


def check_path(path, trees, data, anchors):
    kind, start, end = route(path, data["water"])
    points = list(map(Vector, path["points"]))
    first, last = points[0], points[-1]
    departure, arrival = [], []
    errors = []
    gap = None
    for u, subject, outward, p in intersections(trees, points):
        if u < 0.5 and subject == start and (p - first).length <= 0.10:
            if outward:
                departure.append((p - first).length)
                continue
            if kind == "cups" and not departure:
                # Overlapping layers of a cup can start with an inward hit.
                continue
        if (
            not outward
            and u > 0.5
            and subject == end
            and (p - last).length <= (0.36 if end == "rockery" else 0.10)
        ):
            arrival.append((p - last).length)
            continue
        errors.append(f"{subject} crossing at u={u:.4f}, XYZ={tuple(round(v, 3) for v in p)}")

    if start is None:
        key = path["key"]
        if (first - anchors[key]).length > 0.00001:
            errors.append("mouth differs from the saved Jet anchor")
        distance = trees[key][0].find_nearest(first)[3]
        if distance > 0.03:
            errors.append(f"mouth surface {distance * 1000:.1f} mm away")
        departure.append(distance)
    elif not departure:
        errors.append(f"missing exit from {start}")
    if kind == "lion":
        if not any((Vector(p) - last).length < 0.001 for p in data["lionEnds"]):
            errors.append("misses the top trough")
    elif end is None:
        if abs(last.z - data["water"]) > 0.00001 or not inside(last, data["basin"]):
            errors.append("misses the pool")
    elif not arrival:
        errors.append(f"missing impact on {end}")
    if kind == "cups":
        screen = trees["shell.screen"][0]
        # The two upper jets pass close to the scrolls. Subdivide their
        # line segments once more to resolve the minimum distance there.
        close = list(points)
        for a, b in itertools.pairwise(points):
            close.extend(a.lerp(b, i / 8) for i in range(1, 8))
        gap = min(screen.find_nearest(p)[3] for p in close)
        if gap < path["radius"]:
            errors.append(
                f"screen distance {gap * 1000:.1f} mm < {path['radius'] * 1000:.1f} mm radius"
            )
    return errors, max(departure, default=0), max(arrival, default=0), gap


def check_sheets(name, trees, paths):
    """Probe the actual triangle strips between the two edges of each lane.

    The diagonal runs from the current point on the first arc to the next
    point on the second arc. Include it so the rays follow the mean mesh,
    even at 12 segments. This excludes the small, animated shader offset.
    """
    probes = failures = 0
    for left, right in itertools.pairwise(paths):
        if not left["ribbon"] or left["ribbon"] != right["ribbon"]:
            continue
        a = list(map(Vector, left["points"]))
        b = list(map(Vector, right["points"]))
        start, end = ("shell.screen", "shell") if left["ribbon"] == 1 else ("shell", "rockery")
        for lane in range(1, 24):
            f = lane / 24
            points = [a[0].lerp(b[0], f)]
            for i in range(1, len(a)):
                points.extend((a[i - 1].lerp(b[i], f), a[i].lerp(b[i], f)))
            hits = intersections(trees, points)
            probes += 1
            if (
                len(hits) == 2
                and hits[0][1:3] == (start, True)
                and hits[1][1:3] == (end, False)
                and (hits[0][3] - points[0]).length <= 0.10
                and (hits[1][3] - points[-1]).length <= (0.36 if end == "rockery" else 0.10)
            ):
                continue
            if failures < 2:
                print(f"{name} | strip at {a[0].x:.3f} + {lane}/24 | {hits}")
            failures += 1
    assert probes == 20 * 23
    print(f"{name} | {probes} sheet lines | {failures} failed")
    return failures


def check_lions(name, trees, edges):
    errors = 0
    distances = []
    for row in edges:
        points = [Vector(p) for p in row["points"]]
        hits = intersections(trees, points)
        if len(hits) == 1:
            _, key, out, p = hits[0]
            d = (p - points[0]).length
            if key == "gutter.lion" and out and d < 0.065:
                distances.append(d * 1000)
                continue
        if errors < 4:
            print(f"{name} | {row['mode']} lion {row['index']} edge {row['j']} | {hits}")
        errors += 1
    print(
        f"{name} | {len(edges)} lion walls | {errors} failed | exits "
        f"{min(distances, default=0):.1f}–{max(distances, default=0):.1f} mm"
    )
    return errors


def check_steps(name, trees, strips):
    failures = 0
    for row in strips:
        samples = [Vector(p) for p in row["points"]]
        hits = intersections(trees, samples)
        if row["from"] == "fish":
            exits = [
                h
                for h in hits
                if h[1] == "shell.screen" and h[2] and (h[3] - samples[0]).length <= 0.06
            ]
            if not exits and not hits:
                print(f"{name} | {row['to']} | lane {row['lane']:+.1f} | detached from fish")
                failures += 1
            hits = [h for h in hits if h not in exits]
        if hits:
            failures += 1
            u, subject, _, p = hits[0]
            print(
                f"{name} | {row['mode']} | {row['from']} → {row['to']} | lane {row['lane']:+.1f} "
                f"| {subject} crossing at u={u:.4f}, XYZ={tuple(round(v, 3) for v in p)}"
            )
    print(f"{name} | {len(strips)} channel lines | {failures} failed")
    return failures


def audit(name, parts, data, anchors):
    trees = build_trees(parts)
    samples, touches = measure(name, trees, data["mouths"])
    if name in ("dragon-study.glb", "C083"):
        # An alternative casting, never present in the court or in the dial.
        assert samples == 3 * 128
        return touches
    for mode, sections in data["clock"].items():
        count, hits = measure(f"{name} {mode}", trees, sections)
        assert count == samples
        touches += hits
    if name.startswith("heads-"):
        assert samples == 4 * 3 * 128
        return touches
    assert samples == 12 * 3 * 128
    failed = touches + check_sample(name, trees, data, anchors)
    failed += check_steps(name, trees, data["stepsDown"])
    failed += check_lions(name, trees, data["edges"])
    for mode, paths in data["details"].items():
        failed += check_sample(f"{name} {mode}", trees, {**data, "paths": paths}, anchors)
    return failed


def check_sample(name, trees, data, anchors):
    report = defaultdict(list)
    failed = 0
    for i, path in enumerate(data["paths"]):
        kind = route(path, data["water"])[0]
        errors, src, dst, gap = check_path(path, trees, data, anchors)
        report[kind].append((src, dst, gap))
        if errors:
            failed += 1
            print(f"  {name} #{i} {path['key']} {kind} | " + " | ".join(errors))
    print(f"{name} | {len(data['paths'])} paths | {failed} failed | max start / end distance (mm)")
    for kind, rows in report.items():
        src, dst, gap = zip(*rows)
        extra = f" | closest screen {min(gap) * 1000:.1f}" if kind == "cups" else ""
        print(f"  {kind:7} {len(rows):2} | {max(src) * 1000:5.1f} / {max(dst) * 1000:5.1f}{extra}")
    failed += check_sheets(name, trees, data["paths"])
    return failed


if __name__ == "__main__":
    folder = Path(sys.argv[sys.argv.index("--") + 1])
    data = json.loads((folder / "water.json").read_text())
    counts = Counter(route(a, data["water"])[0] for a in data["paths"])
    expected = Counter(
        mouth=12,
        chime=12,
        plume=18,
        spill=18,
        mask=1,
        upper=11,
        lower=12,
        cups=data["cups"],
        lion=2,
    )
    if counts != expected:
        raise ValueError(f"Unexpected path groups {counts}, expected {expected}")
    group = bpy.data.collections["qing"]
    anchors = {
        "zodiac." + ob["outlet"]: ob.matrix_world.translation.copy()
        for ob in group.all_objects
        if "outlet" in ob
    }
    keys = {p["key"] for p in data["paths"] if p["key"].startswith("zodiac.")}
    if set(anchors) != keys or len(keys) != 12:
        raise ValueError("Saved Jet anchors differ from the twelve fountain subjects")
    failed = audit("forecourt.blend", source(group), data, anchors)
    from close_stone import installed

    with installed():
        failed += audit("forecourt.blend detail", source(group), data, anchors)
    study = bpy.data.collections["Study • S053"]
    study.hide_viewport = False
    bpy.context.view_layer.update()
    failed += audit("C083", source(study), data, anchors)
    high = data["meshes"].pop("carvings.glb")
    audit_carvings(delivery(folder / "carvings.glb.bin", high))
    keys = {block[0] for block in high}
    assert "gutter.lion" in keys and keys <= {block[0] for block in data["meshes"]["qing.glb"]}
    pieces = (
        p for p in delivery(folder / "qing.glb.bin", data["meshes"]["qing.glb"]) if p[0] not in keys
    )
    failed += audit(
        "qing.glb detail",
        itertools.chain(pieces, delivery(folder / "carvings.glb.bin", high)),
        data,
        anchors,
    )
    for name, blocks in data["meshes"].items():
        failed += audit(name, delivery(folder / (name + ".bin"), blocks), data, anchors)
    if failed:
        raise RuntimeError(f"Water path or jet wall failures: {failed}")
