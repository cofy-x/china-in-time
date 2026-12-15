"""Check the three static scenes for detached parts in a clean Blender process.

blender --background --factory-startup --python-exit-code 1 -P scripts/contacts.py

The ground is the lowest mesh island tagged 'ground'. Triangle contacts and
sampled distances approximate a geometric connection to it within 1 mm.
This cannot certify structural support. The reported gap is an upper bound
sampled from a detached group's vertices to the connected surfaces.
"""

import sys
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

TOLERANCE = 0.001


@dataclass
class Piece:
    name: str
    subject: str
    points: np.ndarray
    tree: BVHTree


def islands(obj):
    """Split the evaluated triangle mesh along disconnected vertex sets."""
    mesh = obj.data
    mesh.calc_loop_triangles()
    if not mesh.loop_triangles:
        return
    vertices = np.empty(len(mesh.vertices) * 3, dtype=np.float32)
    triangles = np.empty(len(mesh.loop_triangles) * 3, dtype=np.int32)
    mesh.vertices.foreach_get("co", vertices)
    mesh.loop_triangles.foreach_get("vertices", triangles)
    matrix = np.asarray(obj.matrix_world)
    world = vertices.reshape((-1, 3)) @ matrix[:3, :3].T + matrix[:3, 3]
    triangles = triangles.reshape((-1, 3))

    # Propagate the smallest vertex index across each connected island.
    labels = np.arange(len(world), dtype=np.int32)
    while True:
        previous = labels.copy()
        minimum = labels[triangles].min(axis=1)
        for column in triangles.T:
            np.minimum.at(labels, column, minimum)
        labels = labels[labels]
        if np.array_equal(previous, labels):
            break
    keys = labels[triangles[:, 0]]
    order = keys.argsort(kind="stable")
    splits = np.flatnonzero(np.diff(keys[order])) + 1
    for group in np.split(order, splits):
        indices, local = np.unique(triangles[group].ravel(), return_inverse=True)
        points = world[indices]
        tree = BVHTree.FromPolygons(
            points.tolist(), local.reshape((-1, 3)).tolist(), all_triangles=True
        )
        yield Piece(obj.name, obj["subject"], points, tree)


def enclosed(point, tree):
    """Odd crossing parity allows a small piece completely embedded in a solid."""
    direction = Vector((0.203489, 0.377511, 0.798321)).normalized()
    for crossings in range(64):
        hit, _, _, _ = tree.ray_cast(point, direction)
        if hit is None:
            return crossings % 2 == 1
        point = hit + direction * 0.00002
    return False


def touching(a, b):
    if a.tree.overlap(b.tree):
        return True
    for item, other in ((a, b), (b, a)):
        p = item.points
        lo, hi = other.points.min(0) - TOLERANCE, other.points.max(0) + TOLERANCE
        inside = ((p >= lo) & (p <= hi)).all(axis=1)
        for v in p[inside]:
            if other.tree.find_nearest(v, TOLERANCE)[0] is not None:
                return True
        if inside.all() and enclosed(p[0], other.tree):
            return True
    return False


def groups(items, low, high):
    parent = list(range(len(items)))

    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for i, item in enumerate(items):
        # Test actual geometry only for pairs whose expanded bounds meet.
        nearby = (low[:i] <= high[i] + TOLERANCE) & (high[:i] >= low[i] - TOLERANCE)
        for j in np.flatnonzero(nearby.all(axis=1)):
            if root(i) != root(j) and touching(item, items[j]):
                parent[root(i)] = root(j)
    parts = defaultdict(list)
    for i in range(len(items)):
        parts[root(i)].append(i)
    ground = min((i for i, p in enumerate(items) if p.subject == "ground"), key=lambda i: low[i, 2])
    grounded = parts.pop(root(ground))
    return np.asarray(grounded), parts.values()


def report(items, part, grounded, low, high):
    lo, hi = low[part].min(0), high[part].max(0)
    # Visit potential supports in order of increasing box separation.
    delta = np.maximum(np.maximum(lo - high[grounded], low[grounded] - hi), 0.0)
    bounds = np.linalg.norm(delta, axis=1)
    vertices = np.concatenate([items[i].points for i in part])
    gap = float("inf")
    support = ""
    for index in np.argsort(bounds):
        if bounds[index] > gap:
            break
        other = items[grounded[index]]
        for p in vertices:
            _, _, _, d = other.tree.find_nearest(p, gap)
            if d is not None and d < gap:
                gap, support = d, other.name
    names = ", ".join(sorted({items[i].name for i in part}))
    centre = tuple(round(float(v), 3) for v in (lo + hi) / 2)
    print(f"  {names} near {centre} m | ~{gap * 1000:.1f} mm to grounded {support}", flush=True)


def check(phase, saved=False):
    import court
    import facade
    import sculpture

    if saved:
        for collection in bpy.context.scene.collection.children:
            collection.hide_viewport = collection.name != phase
        bpy.context.view_layer.update()
        objects = bpy.data.collections[phase].all_objects
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        court.build(phase)
        if phase != "site":
            facade.build(phase)
        sculpture.build(phase)
        objects = bpy.context.scene.objects
    deps = bpy.context.evaluated_depsgraph_get()
    items = []
    for obj in objects:
        if obj.type == "MESH":
            items.extend(islands(obj.evaluated_get(deps)))
    low = np.array([p.points.min(0) for p in items])
    high = np.array([p.points.max(0) for p in items])
    grounded, detached = groups(items, low, high)
    print(
        f"{phase} | grounded {len(grounded)}/{len(items)} | detached groups {len(detached)}",
        flush=True,
    )
    for part in detached:
        report(items, part, grounded, low, high)
    return len(detached)


if __name__ == "__main__":
    sys.dont_write_bytecode = True
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    saved = "--saved" in sys.argv
    if saved:
        source = Path(__file__).resolve().parents[1] / "docs/blender/forecourt.blend"
        bpy.ops.wm.open_mainfile(filepath=str(source))
    count = sum(check(phase, saved) for phase in ("qing", "photo", "site"))
    if saved:
        from close_stone import installed

        with installed():
            print("Detail carvings")
            count += check("qing", saved)
    if count:
        raise RuntimeError(f"Detached groups across three scenes: {count}")
