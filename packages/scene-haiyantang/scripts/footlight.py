"""Diffuse visibility at floor level in a fresh copy of a single Blender period.

The removable, non-shadowing receivers carry the UVs. None of the actual
objects need a UV set or a new border. Run via assets.mjs after modelling.
"""

import struct
import sys
import zlib
from pathlib import Path

import bpy
import numpy as np
from mathutils.bvhtree import BVHTree


def stair_height(height, polygon):
    """Overlay horizontal faces of the actual stepped flights, keeping the highest."""
    z = polygon[0].z
    if z < 0.025 or any(abs(p.z - z) > 0.0001 for p in polygon):
        return
    factor = len(height) / 40
    corners = np.array([((p.x + 20) * factor, (p.y + 20) * factor) for p in polygon])
    x0, y0 = np.floor(corners.min(axis=0)).astype(int)
    x1, y1 = np.ceil(corners.max(axis=0)).astype(int)
    area = height[y0:y1, x0:x1]
    x = np.arange(x0, x1) + 0.5
    y = np.arange(y0, y1)[:, None] + 0.5
    sign = [
        (x - b[0]) * (a[1] - b[1]) - (y - b[1]) * (a[0] - b[0])
        for a, b in zip(corners, np.roll(corners, -1, axis=0))
    ]
    inside = np.logical_or(np.min(sign, axis=0) >= 0, np.max(sign, axis=0) <= 0)
    area[inside] = np.maximum(area[inside], z)


def receivers(group, phase, size):
    """One +Z receiver per run of equal pixel height, clear of the paving by 8 mm."""
    axis = np.arange(size, dtype=float) * (40 / size) + 20 / size - 20
    x = abs(axis)
    y = axis[:, None]
    height = np.zeros((size, size), np.float32)
    if phase != "site":
        height[(y > 0) & (x < 4.31)] = 5.2
        height[(y > 15) & (x < 6.83)] = 5.2
        for obj in group.all_objects:
            if obj.name.startswith("Flight ") and obj.get("subject") == "stairs":
                for face in obj.data.polygons:
                    if face.normal.z > 0.9999:
                        stair_height(
                            height,
                            [obj.matrix_world @ obj.data.vertices[i].co for i in face.vertices],
                        )
    vertices, faces, coords = [], [], []
    for i, row in enumerate(height):
        a = 0
        for b in [*(np.flatnonzero(row[:-1] != row[1:]) + 1), size]:
            z = float(row[a]) + 0.008
            start = len(vertices)
            for u, v in [(a, i), (b, i), (b, i + 1), (a, i + 1)]:
                coords.extend([u / size, v / size])
                vertices.append((40 * u / size - 20, 40 * v / size - 20, z))
            faces.append(tuple(range(start, start + 4)))
            a = b
    mesh = bpy.data.meshes.new("Projection")
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    uv = mesh.uv_layers.new()
    uv.data.foreach_set("uv", np.asarray(coords, dtype=np.float32))
    obj = bpy.data.objects.new("Near-ground receivers", mesh)
    bpy.context.collection.objects.link(obj)
    obj.visible_shadow = False
    return obj, height


def smooth(ao, height):
    # A three-pixel shoulder across the receiver. Do not blur contact tones
    # across a change of step or down the outside face of the parapet.
    for axis in (0, 1):
        weight = np.full_like(ao, 6.0)
        total = ao * 6
        for offset in (-2, -1, 1, 2):
            equal = height == np.roll(height, offset, axis=axis)
            w = (4 if abs(offset) == 1 else 1) * equal
            total += w * np.roll(ao, offset, axis=axis)
            weight += w
        ao = total / weight
    return ao


def trim(group, ao, height):
    """Remove inaccessible texels without guessing the shape of a basin.

    Only upward faces within +/- 9 cm of a flat receiver can read a value.
    Keep the actual step heights untouched and leave a margin for bilinear
    filtering and the lower resolution walking mesh.
    """
    points, faces = [], []
    offset = 0
    for obj in group.all_objects:
        if obj.type != "MESH":
            continue
        verts = np.empty((len(obj.data.vertices), 3), np.float32)
        obj.data.vertices.foreach_get("co", verts.ravel())
        matrix = np.asarray(obj.matrix_world)
        xyz = verts @ matrix[:3, :3].T + matrix[:3, 3]
        z = xyz[:, 2]
        if z.min() > 5.3 or z.max() < -0.096 or z.min() > 0.096 and z.max() < 5.1:
            continue
        tris = np.empty((len(obj.data.loop_triangles), 3), np.int32)
        obj.data.loop_triangles.foreach_get("vertices", tris.ravel())
        a, b, c = xyz[tris].transpose(1, 0, 2)
        lo, hi = z[tris].min(axis=1), z[tris].max(axis=1)
        near = ((lo < 0.096) & (hi > -0.096)) | ((lo < 5.296) & (hi > 5.104))
        use = tris[near & (np.cross(b - a, c - a)[:, 2] > 0)]
        if not len(use):
            continue
        points.extend(xyz.tolist())
        faces.extend((use + offset).tolist())
        offset += len(xyz)
    bvh = BVHTree.FromPolygons(points, faces, all_triangles=True)
    size = len(height)
    blank = np.zeros_like(height, dtype=bool)
    scale = 40 / size
    select = ((height == 0) | (height == np.float32(5.2))) & (ao < 0.997)
    for j, i in zip(*np.nonzero(select)):
        p = ((i + 0.5) * scale - 20, (j + 0.5) * scale - 20, float(height[j, i]) + 0.10)
        blank[j, i] = bvh.ray_cast(p, (0, 0, -1), 0.2)[0] is None
    valid = select & ~blank
    for axis in (0, 1):
        valid = np.logical_or.reduce([np.roll(valid, k, axis) for k in range(-3, 4)])
    print("Elided", np.count_nonzero(blank & ~valid), "samples")
    return np.where(blank & ~valid, 1, ao)


def write(path, ao, height):
    """An untagged RGB8 PNG, red visibility and green height rounded to 25 mm."""

    def pack(n):
        return struct.pack(">I", n)

    def chunk(t, data):
        return pack(len(data)) + t + data + pack(zlib.crc32(t + data))

    size = len(height)
    plane = np.zeros((size, size, 3), np.uint8)
    plane[:, :, 0] = np.round(np.clip(ao, 0, 1) * 21) * 12
    plane[:, :, 1] = np.round(np.clip(height, 0, 6) * 40)
    # PNG Sub filter. Row 0 is the western end as in the bake.
    plane[:, 1:, :] = plane[:, 1:, :] - plane[:, :-1, :]
    data = b"".join(b"\1" + line.tobytes() for line in plane)
    path.write_bytes(
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", pack(size) + pack(size) + bytes([8, 2, 0, 0, 0]))
        + chunk(b"IDAT", zlib.compress(data, 9))
        + chunk(b"IEND", b"")
    )


def bake(phase, path, samples, size):
    scene = bpy.context.scene
    for group in scene.collection.children:
        group.hide_render = group.hide_viewport = group.name != phase
    bpy.context.view_layer.update()
    obj, height = receivers(bpy.data.collections[phase], phase, size)
    print("Receivers", len(obj.data.polygons), "on", len(np.unique(height)), "levels")
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.seed = 1786
    scene.world.light_settings.distance = 0.92
    image = bpy.data.images.new("Visibility", width=size, height=size, float_buffer=True)
    image.colorspace_settings.name = "Non-Color"
    m = bpy.data.materials.new("Visibility")
    texture = m.node_tree.nodes.new("ShaderNodeTexImage")
    texture.image = image
    m.node_tree.nodes.active = texture
    obj.data.materials.append(m)
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.bake(type="AO", target="IMAGE_TEXTURES", margin=0, use_clear=True)
    values = np.empty(size * size * 4, np.float32)
    image.pixels.foreach_get(values)
    ao = values.reshape((size, size, 4))[:, :, 0]
    assert np.isfinite(ao).all()
    print("Range", np.percentile(ao, [0, 1, 5, 25, 50, 75, 99, 100]))
    assert np.mean(ao < 0.9) > 0.01 and np.mean(ao > 0.96) > 0.1
    write(path, trim(bpy.data.collections[phase], smooth(ao, height), height), height)


if __name__ == "__main__":
    phase, filename, count, resolution = sys.argv[sys.argv.index("--") + 1 :]
    bake(phase, Path(filename), int(count), int(resolution))
