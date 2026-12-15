"""Limit delivery detail where the camera cannot approach a fine carving.

Keep the editable assembly at full resolution. Verify island counts,
topology and the two sampled surface distances in carving-check.py.
"""

import bpy
from carving_topology import examine
from mathutils.kdtree import KDTree


def mouth_radius(animal):
    return 0.029 if animal == "horse" else 0.022


def court_casting(obj, outlet):
    """Reduce the head before the court bake. Keep the high master intact.

    The glTF simplifier sees the entire node, including the folds and plinth.
    Allocate detail separately on the castings first and protect the lip.
    """
    priorities = {
        "rat": 3290,
        "ox": 5250,
        "tiger": 6930,
        "rabbit": 3570,
        "dragon": 7560,
        "snake": 4140,
        "horse": 10140,
        "goat": 4374,
        "monkey": 4270,
        "rooster": 4460,
        "dog": 4200,
        "pig": 4620,
    }
    count = len(obj.data.loop_triangles)
    target = priorities[obj["subject"].split(".")[1]]
    if count <= target * 1.12:
        return False
    centre = obj.matrix_world.inverted() @ outlet
    loose = obj.vertex_groups.new(name="Away from outlet")
    radius = mouth_radius(obj["subject"].split(".")[1])
    loose.add(
        [v.index for v in obj.data.vertices if (v.co - centre).length > radius],
        1.0,
        "REPLACE",
    )
    reduction = obj.modifiers.new("Seen from the opposite bank", "DECIMATE")
    reduction.vertex_group = loose.name
    reduction.ratio = target / count
    return True


REDUCTIONS = {
    "qing.west.great_door": 0.81,
    "qing.west.column.": 0.85,
    "qing.west.central_window.": 0.79,
    "qing.west.crown": 0.91,
    "qing.shell.apron": 0.67,
}


def prepare_stone(obj):
    for name, keep in REDUCTIONS.items():
        if obj.name.startswith(name):
            modifier = obj.modifiers.new("Standoff from the bank", "DECIMATE")
            modifier.ratio = keep
            modifier.use_collapse_triangulate = False
            return True
    return False


def protect_folds(objects):
    """Guard thin folds which might cross within the same bronze casting.

    Only on the export copy. A collapse across opposed sides of the same
    crease can leave a folded triangle. Find its corners on the master and
    exempt a small neighbourhood from the next collapse pass.
    """
    lookup = {}
    for attempt in range(6):
        deps = bpy.context.evaluated_depsgraph_get()
        failed = {}
        for obj in objects:
            ob = obj.evaluated_get(deps)
            mesh = ob.to_mesh()
            try:
                corners = set()
                _, _, _, edges = examine(mesh, crossed=corners)
                assert not edges, obj.name
                # A tiny curled plate can collapse to two coincident
                # faces. Such a pair still has two neighbours per edge.
                seen = set()
                for face in mesh.polygons:
                    key = tuple(sorted(face.vertices))
                    if key in seen:
                        corners.update(key)
                    seen.add(key)
                if not corners:
                    assert not mesh.validate(verbose=True), obj.name
                    continue
                if obj not in lookup:
                    tree = KDTree(len(obj.data.vertices))
                    for v in obj.data.vertices:
                        tree.insert(v.co, v.index)
                    tree.balance()
                    lookup[obj] = tree
                tree = lookup[obj]
                keep = set()
                for index in corners:
                    p = mesh.vertices[index].co
                    radius = 0.003 * (1 + 0.55 * attempt)
                    keep.update(i for _, i, _ in tree.find_range(p, radius))
                    keep.add(tree.find(p)[1])
                failed[obj] = sorted(keep)
            finally:
                ob.to_mesh_clear()
        if not failed:
            return
        for obj, vertices in failed.items():
            obj.vertex_groups["Away from outlet"].remove(vertices)
        objects = list(failed)
    raise ValueError(f"Overlapping folds after reducing {objects}")
