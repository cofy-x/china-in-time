"""Piece topology of editable and quantized stone carvings."""

from collections import Counter, defaultdict

import bpy
import numpy as np
from mathutils.bvhtree import BVHTree


def examine(mesh, sheet=False, crossed=None):
    parent = list(range(len(mesh.vertices)))

    def root(v):
        while v != parent[v]:
            parent[v] = parent[parent[v]]
            v = parent[v]
        return v

    for a, b in mesh.edge_keys:
        parent[root(a)] = root(b)
    islands = [root(v) for v in range(len(parent))]
    incidence = Counter(e for face in mesh.polygons for e in face.edge_keys)
    if sheet:
        assert all(incidence[e] in (1, 2) for e in mesh.edge_keys), mesh.name
    non_manifold = sum(incidence[e] != 2 for e in mesh.edge_keys)
    mesh.calc_loop_triangles()
    triangles = [tuple(t.vertices) for t in mesh.loop_triangles]
    tree = BVHTree.FromPolygons([v.co for v in mesh.vertices], triangles, all_triangles=True)
    overlaps = 0
    for i, j in tree.overlap(tree):
        if i >= j:
            continue
        a, b = triangles[i], triangles[j]
        if islands[a[0]] == islands[b[0]] and set(a).isdisjoint(b):
            overlaps += 1
            if crossed is not None:
                crossed.update(a + b)
    return len(triangles), len(set(islands)), overlaps, non_manifold


def audit_carvings(parts):
    """Inspect actual world-space precision after GLB quantization.

    Flat normals, lighting and material splits duplicate positions. Rejoin
    only exact coordinate matches. A quantized crease must not seal a hole
    by snapping different points together, nor flatten a pointed leaf.
    """
    layers = defaultdict(list)
    for name, points, faces in parts:
        layers[name].append((points, faces))
    for name, blocks in layers.items():
        offset = 0
        vertices, triangles = [], []
        for points, faces in blocks:
            vertices.append(points)
            triangles.append(faces + offset)
            offset += len(points)
        p, remap = np.unique(np.concatenate(vertices), axis=0, return_inverse=True)
        f = remap.ravel()[np.concatenate(triangles)]
        body = bpy.data.meshes.new(name)
        try:
            body.from_pydata(p.tolist(), [], f.tolist())
            assert not body.validate(verbose=True), name
            count, islands, crosses, edges = examine(body)
            area = min(face.area for face in body.polygons) * 1e6
            print(
                f"carvings.glb | {name} | {count} tris · {islands} pieces |"
                f" {crosses} crossings · {edges} open edges · min {area:.5f} mm²",
                flush=True,
            )
            assert count == len(f) and not (crosses or edges) and area > 0, name
        finally:
            bpy.data.meshes.remove(body)
