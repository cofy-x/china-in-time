"""Mesh tools for the forecourt. Local footprints in XY, heights in metres."""

from math import cos, pi, sin, tau

import bmesh
import bpy
from mathutils import Matrix, Vector
from workshop import mat

UP = Vector((0, 0, 1))


def xyz(p, z):
    return (p[0], p[1], z)


def arc(origin, radius, a, b, n):
    return [
        Vector((origin[0] + radius * cos(t), origin[1] + radius * sin(t)))
        for i in range(n + 1)
        for t in [a + (b - a) * i / n]
    ]


def offset(path, d):
    """Offset a polyline with mitred joins. Positive is left of travel."""
    normals = [Vector((a.y - b.y, b.x - a.x)).normalized() for a, b in zip(path, path[1:])]
    result = []
    for i, p in enumerate(path):
        a, b = normals[max(i - 1, 0)], normals[min(i, len(normals) - 1)]
        result.append(p + (a + b) * (d / max(1 + a.dot(b), 0.2)))
    return result


def rounded(path, divisions=3):
    """Interpolate the surveyed turns without replacing the measured end points."""
    result = []
    for i, (p, q) in enumerate(zip(path, path[1:])):
        a = (q - path[max(0, i - 1)]) * 0.5 if i else q - p
        b = (path[i + 2] - p) * 0.5 if i + 2 < len(path) else q - p
        for j in range(divisions):
            t = j / divisions
            result.append(
                p + (q - p) * (3 - 2 * t) * t * t + a * t * (1 - t) ** 2 + b * t * t * (t - 1)
            )
    return result + [path[-1]]


class Course:
    """Accumulate one editable component and keep its mouldings in local space."""

    def __init__(self, subject, name, origin=(0, 0, 0), angle=0):
        self.subject = subject
        self.name = name
        self.origin = origin
        self.angle = angle
        self.v, self.f, self.slots, self.polygon_data = [], [], [], []

    def add(self, vertices, faces, material, smooth=False):
        first = len(self.v)
        self.v.extend(vertices)
        if material not in self.slots:
            self.slots.append(material)
        index = self.slots.index(material)
        for face in faces:
            self.f.append(tuple(first + i for i in face))
            self.polygon_data.append((index, smooth))

    def stack(self, rings, material, smooth=False, closed=True):
        n = len(rings[0])
        faces = [
            (i, i - (j == n - 1) * n + 1, i - (j == n - 1) * n + 1 + n, i + n)
            for k in range(len(rings) - 1)
            for j in range(n)
            for i in [k * n + j]
        ]
        if closed:
            faces.extend(
                [tuple(reversed(range(n))), tuple(range((len(rings) - 1) * n, len(rings) * n))]
            )
        self.add((v for ring in rings for v in ring), faces, material, smooth)

    def slab(self, polygon, base, top, material="stone", bevel=0):
        p = list(map(Vector, polygon))
        if not bevel or top - base <= 2 * bevel:
            self.stack([[xyz(v, z) for v in p] for z in [base, top]], material)
            return
        center = sum(p[1:], p[0].copy()) / len(p)
        inset = [v + (center - v).normalized() * bevel * 1.5 for v in p]
        self.stack(
            [[xyz(v, z) for v in ring] for ring, z in [(p, base), (p, top - bevel), (inset, top)]],
            material,
        )

    def box(self, x, y, b, w, d, h, material="stone", bevel=0, angle=0):
        c = Vector((x, y))
        u = Vector((cos(angle), sin(angle))) * (w / 2)
        v = Vector((-sin(angle), cos(angle))) * (d / 2)
        self.slab([c - u - v, c + u - v, c + u + v, c - u + v], b, b + h, material, bevel)

    def turned(self, center, profile, material="stone", sides=12, smooth=True, rot=0, flutes=0):
        # profile = [(height, radius), ...] in local metres
        a = [rot + tau * i / sides for i in range(sides)]
        self.stack(
            [
                [
                    (center[0] + r * cos(t), center[1] + r * sin(t), center[2] + h)
                    for t in a
                    for r in [radius * (1 + 0.065 * cos(flutes * t) if flutes else 1)]
                ]
                for h, radius in profile
            ],
            material,
            smooth,
        )

    def ball(self, center, sizes, material="stone", n=8, rings=5, rotation=None):
        verts = []
        for i in range(rings + 1):
            lat = (i / rings - 0.5) * (pi - 0.055)
            ring = []
            for j in range(n):
                lon = tau * j / n
                p = Vector(
                    (
                        sizes[0] * cos(lat) * cos(lon),
                        sizes[1] * cos(lat) * sin(lon),
                        sizes[2] * sin(lat),
                    )
                )
                ring.append(Vector(center) + (rotation @ p if rotation else p))
            verts.append(ring)
        self.stack(verts, material, True)

    def pipe(self, points, radius, material="marble", n=6):
        points = list(map(Vector, points))
        rings = []
        for i, p in enumerate(points):
            tangent = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
            if i == 0:
                ref = UP if abs(tangent.z) < 0.9 else Vector((0, 1, 0))
            u = tangent.cross(ref).normalized()
            ref = u.cross(tangent).normalized()
            r = radius[i] if isinstance(radius, list) else radius
            rings.append(
                [p + u * (r * cos(a)) + ref * (r * sin(a)) for j in range(n) for a in [tau * j / n]]
            )
        self.stack(rings, material, True)

    def scroll(self, x, y, z, r, side, material="marble", flip=1, thickness=0.20):
        # An open spiral terminating in a bud. Local face is -Y.
        steps = 15
        pts, widths = [], []
        for i in range(steps + 1):
            t = i / steps
            a = (0.52 + 2.24 * t) * pi
            rad = r * (1 - 0.91 * t)
            pts.append((x + side * cos(a) * rad, y - 0.032 * sin(pi * t), z + flip * sin(a) * rad))
            widths.append(r * thickness * (1.12 - 0.65 * t))
        self.pipe(pts, widths, material)
        self.ball(pts[-1], (r * 0.185, r * 0.16, r * 0.185), material, n=6, rings=3)

    def leaf(self, x, y, z, w, h, material="trim", axis=0):
        # Folded leaves with a raised central vein.
        r = Matrix.Rotation(axis, 3, "Y")
        p = Vector((x, y, z))
        data = [(0, 0.04), (0.24, 0.7), (0.61, 1), (0.82, 0.68), (1, 0.018)]
        rings = [
            [
                p + r @ Vector((du * w * k, dv * w * k - 0.11 * w * t, h * t))
                for du, dv in [(-0.5, 0.02), (0, -0.39), (0.5, 0.02), (0, 0.1)]
            ]
            for t, k in data
        ]
        self.stack(rings, material)

    def rosette(self, x, y, z, r, material="marble", count=7):
        for i in range(count):
            self.leaf(x, y, z, r * 0.64, r, material, tau * i / count)
        self.ball((x, y - r * 0.16, z), (r * 0.32, r * 0.26, r * 0.32), "trim", n=7, rings=3)

    def object(self, bevel=0, mirror=False):
        if not self.v:
            return None
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.v, [], self.f)
        for slot in self.slots:
            mesh.materials.append(mat(slot))
        for face, (index, smooth) in zip(mesh.polygons, self.polygon_data):
            face.material_index = index
            face.use_smooth = smooth
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        o = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(o)
        o.location = self.origin
        o.rotation_euler.z = self.angle
        o["subject"] = self.subject
        if bevel:
            b = o.modifiers.new("Honed edges", "BEVEL")
            b.width = bevel
            b.segments = 1
            b.angle_limit = 0.50
            b.harden_normals = True
        if mirror:
            o.modifiers.new("Paired sides", "MIRROR")
        return o
