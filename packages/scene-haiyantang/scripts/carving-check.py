"""Audit the mesh islands in all four editable collections after reopening.

Run with Blender in background using --python-exit-code 1 -P scripts/carving-check.py.
Check only self-crossing within each connected solid. Shoulders, folds and
inlays are assembled from separate closed pieces which intentionally meet.
"""

import sys
from collections import Counter
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).resolve().parent))
from carving_topology import examine
from distances import court_casting, prepare_stone, protect_folds
from drapery import prepare_robe


def verify_folds(group):
    """Measure nearest surface distances in the local, unscaled frame."""
    robes = [obj for obj in group.all_objects if obj.name.endswith(".robe")]
    assert len(robes) == 12
    for obj in robes:
        assert list(obj.scale) == [1, 1, 1]
        prepare_robe(obj)
    deps = bpy.context.evaluated_depsgraph_get()
    for obj in robes:
        baked = obj.evaluated_get(deps)
        reduced = baked.to_mesh()
        try:
            triangles, _, crosses, edges = examine(reduced)
            assert not (crosses or edges), (obj.name, crosses, edges)
            tree = BVHTree.FromPolygons(
                [v.co for v in reduced.vertices],
                [t.vertices for t in reduced.loop_triangles],
                all_triangles=True,
            )
            d = np.array([tree.find_nearest(v.co)[3] for v in obj.data.vertices]) * 1000
            p99, peak = np.quantile(d, 0.99), d.max()
            assert p99 < 3 and peak < 7, (obj.name, p99, peak)
            print(obj.name, triangles, f"triangles | p99 {p99:.3f} peak {peak:.3f} mm")
        finally:
            baked.to_mesh_clear()


def samples(a, b):
    # Query triangle centres and vertices from both directions, in metres.
    # Sampling gives a regression bound for these checks, not a Hausdorff norm.
    tree = BVHTree.FromPolygons(
        [v.co for v in b.vertices],
        [t.vertices for t in b.loop_triangles],
        all_triangles=True,
    )
    d = (
        np.array(
            [tree.find_nearest(v.co)[3] for v in a.vertices]
            + [tree.find_nearest(t.center)[3] for t in a.loop_triangles]
        )
        * 1000
    )
    return np.array((np.quantile(d, 0.99), np.max(d)))


def verify_reductions(group):
    """Test the temporary pre-bake cuts. Never write these into the master."""
    outlines = {
        o["outlet"]: o.matrix_world.translation.copy() for o in group.all_objects if "outlet" in o
    }
    casts = []
    fixed = []
    for obj in group.all_objects:
        if obj.type != "MESH":
            continue
        if obj.name.endswith(".head"):
            if court_casting(obj, outlines[obj["subject"].split(".")[1]]):
                casts.append(obj)
        elif prepare_stone(obj):
            fixed.append(obj)
    assert len(casts) == 12 and len(fixed) >= 6
    protect_folds(casts)
    deps = bpy.context.evaluated_depsgraph_get()
    for obj in casts + fixed:
        assert all(abs(scale - 1) < 1e-6 for scale in obj.scale)
        ob = obj.evaluated_get(deps)
        mesh = ob.to_mesh()
        try:
            base = examine(obj.data)
            result = examine(mesh)
            assert base[1:] == result[1:] and result[2:] == (0, 0), (
                obj.name,
                base,
                result,
            )
            p99, peak = np.maximum(samples(obj.data, mesh), samples(mesh, obj.data))
            print(
                f"{obj.name} {base[0]} → {result[0]} | p99 {p99:.3f} peak {peak:.3f} mm",
                flush=True,
            )
            assert p99 < 3.5 and peak < 8, (obj.name, p99, peak)
        finally:
            ob.to_mesh_clear()


def verify_recess(group):
    # Keep the dark mark a shallow recess only in the photo study. The
    # three ground views and the registered H view should see the back.
    stone = group.all_objects["Broken • south opening"]
    deps = bpy.context.evaluated_depsgraph_get()
    matrix = stone.matrix_world.copy()
    offsets = [(0, 0), (0, 0.063), (0, -0.063)]
    for sign in (-1, 1):
        offsets.extend([(sign * 0.05, 0), (sign * 0.055, 0.052), (sign * 0.055, -0.052)])
    origins = [
        (8.031, -34.426, 6.992),
        (16.67, -17.23, 1.62),
        (0, -34.5, 6.49),
        (16, -18, 1.62),
        (15, -18.5, 1.62),
        (16.45, -21.5, 1.62),
    ]

    def depth(origin, direction):
        hit, point, _, _, obj, _ = bpy.context.scene.ray_cast(deps, origin, direction)
        assert hit and obj == stone, obj
        return (matrix.inverted() @ point).y

    d = [
        depth(matrix @ Vector((x, -0.005, z)), matrix.to_3x3() @ Vector((0, 1, 0)))
        for x, z in offsets
    ]
    assert 0.27 < min(d) and max(d) < 0.32, d
    for origin in map(Vector, origins):
        assert depth(origin, stone.location - origin) > 0.04
    print(f"photo | 9 rays into recess {min(d):.4f}–{max(d):.4f} m | {len(origins)} views")


def audit(group):
    totals = Counter()
    for obj in group.all_objects:
        key = obj.get("subject", "")
        if obj.type != "MESH":
            continue
        source = obj.data
        # Full tiles are sheets laid over a solid backing. The broken
        # courses in the photographic study have exposed, closed cuts.
        sheet = obj.name.startswith("qing.west.roof.")
        native = examine(source, sheet)
        assert native[2] == 0 and (sheet or native[3] == 0), (
            obj.name,
            "source",
            native,
        )
        if sheet:
            totals["tile_boundary_edges"] += native[3]
        stats = native
        if obj.modifiers:
            evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
            mesh = evaluated.to_mesh()
            try:
                stats = examine(mesh)
                assert stats[2:] == (0, 0), (obj.name, "evaluated", stats)
                if key == "rockery":
                    assert not mesh.validate(verbose=True), (
                        obj.name,
                        "invalid after decimation",
                    )
                    fixed = {
                        v.co[:] for v in source.vertices if v.co.z >= -0.26 and v.co.y <= -0.16
                    }
                    assert fixed <= {v.co[:] for v in mesh.vertices}, "Visible rockery changed"
                    totals["fixed"] += len(fixed)
            finally:
                evaluated.to_mesh_clear()
        totals[key.split(".")[0]] += stats[0]
        totals["mesh"] += 1
        totals["parts"] += stats[1]
    if group.name == "Study • S053":
        assert totals["zodiac"] and totals["mesh"] == 1
    elif group.name == "Detail • water":
        assert totals["gutter"] and totals["mesh"] >= 2
    else:
        assert totals["shell"] and totals["rockery"]
        assert bool(totals["zodiac"]) == (group.name == "qing")
        assert bool(totals["water"]) == (group.name == "qing")
        assert bool(totals["gutter"]) == (group.name != "site")
    print(
        group.name,
        dict(totals),
        "within-piece crossings 0, open solid edges 0",
        flush=True,
    )


if __name__ == "__main__":
    default = Path(__file__).resolve().parents[1] / "docs/blender/forecourt.blend"
    file = Path(sys.argv[sys.argv.index("--") + 1]) if "--" in sys.argv else default
    bpy.ops.wm.open_mainfile(filepath=str(file.resolve()), load_ui=False)
    for phase in ("qing", "photo", "site", "Study • S053", "Detail • water"):
        collection = bpy.data.collections[phase]
        collection.hide_viewport = False
        bpy.context.view_layer.update()
        audit(collection)
        if phase == "qing":
            verify_folds(collection)
            verify_reductions(collection)
        elif phase == "photo":
            verify_recess(collection)
        collection.hide_viewport = True
