"""Drop wholly embedded polygons in a disposable, already lit export.

Compare only pieces in the same pickable object. Hiding a neighbour
during the architectural study must never expose a newly opened face.
"""

import bmesh
import numpy as np


def index(mesh):
    vertices = np.empty((len(mesh.vertices), 3), dtype=np.float32)
    mesh.vertices.foreach_get("co", vertices.ravel())
    parent = list(range(len(vertices)))

    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for i, j in mesh.edge_keys:
        parent[root(i)] = root(j)
    pieces = np.array([root(i) for i in range(len(vertices))], dtype=int)
    # Each triangle carries its polygon and the connected component it belongs to.
    mesh.calc_loop_triangles()
    tris = mesh.loop_triangles
    ids = np.empty((len(tris), 3), dtype=np.int32)
    tris.foreach_get("vertices", ids.ravel())
    parents = np.empty(len(tris), dtype=np.int32)
    tris.foreach_get("polygon_index", parents)
    return vertices, ids, pieces[ids[:, 0]], parents


def buried(mesh, padding=0.009):
    pts, tri, owner, polys = index(mesh)
    v = pts[tri]
    lo, hi = v.min(axis=1), v.max(axis=1)
    order = np.argsort(owner, kind="stable")
    sets = np.split(order, np.flatnonzero(np.diff(owner[order])) + 1)
    # Sort by lower coordinate along the longest axis.
    k = np.argmax(np.ptp(pts, axis=0))
    line = np.argsort(lo[:, k])
    cuts = lo[line, k]
    inside = np.zeros(len(v), dtype=bool)
    for ids in sets:
        # Only use small closed mouldings and blocks as occluders.
        if len(ids) > 300:
            continue
        a, b = lo[ids].min(axis=0) + padding, hi[ids].max(axis=0) - padding
        if (a >= b).any():
            continue
        candidates = line[np.searchsorted(cuts, a[k]) : np.searchsorted(cuts, b[k])]
        mask = (owner[candidates] != owner[ids[0]]) & ~inside[candidates]
        if not mask.any():
            continue
        candidates = candidates[mask]
        select = candidates[((lo[candidates] > a) & (hi[candidates] < b)).all(axis=1)]
        if len(select) == 0:
            continue
        # All edge directions cancel in a consistently wound closed solid.
        # A point in every inward half-space lies in the kernel, even for
        # non-convex carvings. An open sheet cannot act as an occluder.
        f = tri[ids]
        edges = np.stack((f.ravel(), np.roll(f, -1, axis=1).ravel()), axis=1)
        key = edges[:, 0].astype(np.int64) * len(pts) + edges[:, 1]
        back = edges[:, 1].astype(np.int64) * len(pts) + edges[:, 0]
        if not np.array_equal(np.sort(key), np.sort(back)):
            continue
        a, b, c = v[ids].transpose(1, 0, 2)
        directions = np.cross(b - a, c - a)
        length = np.linalg.norm(directions, axis=1)
        if length.min() < 1e-10:
            continue
        normal = directions / length[:, None]
        bound = (normal * a).sum(axis=1) - padding
        inside[select] = ((v[select] @ normal.T < bound).all(axis=2)).all(axis=1)
    ok = np.ones(len(mesh.polygons), dtype=bool)
    ok[polys[~inside]] = False
    return ok


def trim(obj):
    key = obj.name
    if key not in ("ground", "stairs", "facade", "facade.roof", "facade.door"):
        return
    mesh = obj.data
    ok = buried(mesh)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.faces.ensure_lookup_table()
    # The bottom of the paving and subfloor is never shown, even
    # when the eye is reflected in the pool. Keep the vertical joints.
    selected = [
        face
        for face in bm.faces
        if ok[face.index]
        or (key == "ground" and face.normal.z < -0.99 and face.calc_center_median().z < -0.05)
    ]
    print("Discard", key, sum(len(f.verts) - 2 for f in selected), flush=True)
    bmesh.ops.delete(bm, geom=selected, context="FACES")
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    assert not mesh.validate()
