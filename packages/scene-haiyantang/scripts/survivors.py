"""Studies of six surviving bronze heads. See docs/blender/survivors.md.

Dimensions are modelling controls, not measurements of the objects. Work in
millimetres at the neck joint, then convert to the metre scale of sculpture.head.
Negative Y points towards the muzzle. Preserve the court's water outlet.
"""

import itertools
from math import atan2, cos, exp, pi, sin, sqrt

from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import delaunay_2d_cdt
from sculpture import OUTLETS, Carving, circle, spline

# (1) half-width, depth, centre height, half-height, rear depth.
# (2) jaw half-width, setback, lower and upper opening, chin depth, lip rise.
# (3) sagittal profile from upper lip to forehead. Each control gives the
# cheek angle in degrees, forward reach, height and lateral extent in mm.
SHAPES = {
    "rat": (
        (114, 149, 165, 133, 144),
        (56, 38, -4, 16, 28, -0.5),
        [
            (63, 233, 124, 62),
            (71, 228, 139, 67),
            (84, 204, 167, 83),
            (101, 169, 204, 99),
            (127, 121, 252, 112),
            (150, 78, 286, 113),
        ],
    ),
    "rabbit": (
        (135, 141, 187, 151, 140),
        (82, 20, 2, 17, 20, 13),
        [
            (63, 191, 149, 84),
            (74, 190, 169, 98),
            (86, 174, 193, 106),
            (107, 139, 241, 112),
            (132, 111, 291, 125),
            (152, 69, 320, 129),
        ],
    ),
    "ox": (
        (148, 167, 198, 163, 163),
        (94, 9, 17, 19, 35, -3),
        [
            (63, 215, 132, 108),
            (72, 218, 151, 119),
            (84, 215, 178, 112),
            (99, 174, 229, 109),
            (123, 144, 296, 130),
            (150, 93, 336, 132),
        ],
    ),
    "pig": (
        (145, 130, 198, 145, 149),
        (79, -3, 19, 20, 29, 8),
        [
            (63, 236, 139, 89),
            (71, 216, 163, 91),
            (81, 201, 207, 94),
            (92, 164, 228, 91),
            (111, 132, 251, 103),
            (131, 83, 290, 116),
            (151, 36, 326, 127),
        ],
    ),
    "monkey": (
        (162, 142, 228, 173, 173),
        (86, 6, 15, 18, 36, -3),
        [
            (63, 164, 135, 102),
            (72, 159, 158, 110),
            (83, 147, 186, 113),
            (102, 136, 247, 121),
            (124, 132, 301, 139),
            (149, 94, 362, 146),
        ],
    ),
    "tiger": (
        (163, 166, 214, 147, 160),
        (92, 2, 23, 29, 41, 1),
        [
            (63, 202, 156, 117),
            (72, 210, 181, 118),
            (81, 207, 211, 106),
            (101, 176, 247, 118),
            (120, 157, 294, 139),
            (149, 97, 338, 155),
        ],
    ),
}


def bell(x):
    return exp(-x * x)


def crown(animal):
    """Use a shared profile to turn the lower lip back into the open mouth."""
    (width, _, level, height, _), jaw, crest = SHAPES[animal]
    tip, h = OUTLETS[animal]
    tip *= 1000
    h *= 1000
    reach, recess, lower, upper, chin, _ = jaw
    j = tip - recess
    controls = [
        (0, 0, level - height, width),
        (14, tip * 0.46, h - lower - chin + 0.004 * tip, reach + 16),
        (29, j - 23, h - lower - chin, reach + 7),
        (37, j - 5, h - lower - chin * 0.76, reach + 3),
        (43, j, h - lower - chin * 0.32, reach),
        (46, j - 3, h - lower, reach),
        (48, j - 17, h - lower + 1, reach),
        (50, min(j - 31, tip - 43), h - lower * 0.76, reach),
        (52, min(j - 34, tip - 47), h + 1, reach),
        (54, min(j - 29, tip - 40), h + upper * 0.69, reach),
        (56, tip - 17, h + upper * 0.81, reach),
        (58, tip - 3, h + upper, reach),
        (60, tip + 2, h + upper + 4, reach + 1),
        *crest,
        (180, 0, level + height, width),
    ]
    path = spline(controls, 3)[:39] + spline(controls, 7)[91:]
    return [(deg * pi / 180, f, z, spread) for deg, f, z, spread in path]


def orbital(x, z, xc, zc, scale):
    a = (x - xc) / scale
    b = (z - zc) / scale
    socket = bell(a) * bell(b)
    brow = bell(a * 0.83) * bell((b - 1.09 + 0.33 * a * a) * 1.39)
    return 0.35 * brow - 0.42 * socket


# Half span, level, yaw in radians, globe radius, inner and outer reach, tilt.
EYES = {
    "rat": (62, 191, 0.65, 12.2, 1.01, 1.03, 0.16),
    "rabbit": (66, 216, 0.59, 16.8, 1.04, 1.04, 0.11),
    "ox": (78, 237, 0.50, 17.3, 1.41, 1.32, -0.13),
    "tiger": (71, 268, 0.41, 15, 1.56, 1.69, -0.14),
    "monkey": (51, 249, 0.20, 13.5, 1.64, 1.83, -0.016),
    "pig": (113, 233, 1.08, 12.8, 1.71, 1.49, 0.036),
}


def contour(animal, x, f, z):
    """Secondary volumes turn the light along cheek, temple and bridge."""
    eye, level, _, r, *_ = EYES[animal]
    f += r * orbital(x, z, eye, level, r * 1.67)
    if animal == "rabbit":
        f += 25 * bell((x - 41) / 25) * bell((z - 155) / 24) - 3 * bell(x / 8.0) * bell(
            (z - 149) / 17
        )
        f += 5 * bell(x / 23) * bell((z - 189) / 45)
        z -= 6 * bell((x - 42) / 16) * bell((z - 148) / 13)
    if animal == "ox":
        f += 9 * bell(x / 49) * bell((z - 228) / 67) + 13 * bell((x - 84) / 32) * bell(
            (z - 137) / 61
        )
    if animal == "pig":
        t = (z - 222) / 94
        if 0 < t < 1:
            for i, (origin, span) in enumerate([(9, 5), (24, 18), (40, 34), (57, 38)]):
                c = origin + t * span + 1.8 * sin(5 * t + i * 4.0)
                weight = sin(pi * t) ** (1.65 + 0.27 * i) * (0.49 - 0.05 * i)
                relief = weight * (2.7 * bell((x - c + 6) / 6) - 3.5 * bell((x - c) / 4.2))
                f += 0.83 * relief
                z += 0.60 * relief
    if animal == "monkey":
        r = sqrt(((x - 55 + 0.33 * max(0, 243 - z)) / 79) ** 2 + (max(0, z - 239) / 98) ** 2)
        k = exp(-(max(0, 150 - z) ** 2) / 560)
        f += k * (14 * bell((r - 0.78) * 3.8) - 11 * bell((r - 1.02) * 10.0))
        f -= 4 * bell((x - 53) / 38) * bell((z - 244) / 36)
        f += 18 * bell((x - 58) / 33) * bell((z - 164) / 55)
        f += 19 * bell(x / 29) * bell((z - 212) / 63)
        f += 4.3 * bell((x - 26 + 0.31 * (z - 181)) / 5.4) * bell((z - 185) / 14)
    if animal == "tiger":
        if z > 296:
            for i in range(3):
                line = 304 + 12 * i + 6 * sin(x * 0.052 + i * 0.63) - 0.0005 * x * x
                extent = (0.57 + 0.43 * sin(0.12 * x + i)) * bell((x - 36) / 39)
                f += extent * (4.4 * bell((z - line) / 4.3) - 2.2 * bell((z - line + 4) / 4.1))
            f += 3.1 * bell((x - 6) / 4) * bell((z - 319) / 18)
        f += 25 * bell((x - 55) / 38) * bell((z - 177) / 37)
        f += 26 * bell(x / 39) * bell((z - 238) / 53) + 10 * bell((x - 93) / 39) * bell(
            (z - 224) / 38
        )
        f += 29 * bell((x - 76) / 50) * bell((z - 291 + 0.008 * (x - 68) ** 2) / 18)
    return f, z


def pin(head, index):
    # Near a pole the closing ring is only millimetres across. Join the
    # radial facets explicitly, so moving the casting away from the world
    # origin cannot collapse the narrow rim triangles chosen for an n-gon.
    ring = head.faces[index]
    hub = len(head.verts)
    head.verts.append(sum((Vector(head.verts[k]) for k in ring), Vector()) / len(ring))
    faces = [(ring[i - 1], u, hub) for i, u in enumerate(ring)]
    head.faces[index] = faces[0]
    head.surfaces[index] = (head.material, True)
    head.faces.extend(faces[1:])
    head.surfaces.extend([(head.material, True)] * (len(faces) - 1))


def visage(head, animal):
    width, depth, level, height, back = SHAPES[animal][0]
    rise = SHAPES[animal][1][-1]
    profile = crown(animal)
    rings = []
    for i in range(117):
        a = (58 - i) * pi / 116.5
        c = cos(a)
        x = width * sin(a)
        row = []
        for angle, front, h, spread in profile:
            shape = angle
            if animal in ("rat", "rabbit"):
                shape += 0.34 * bell((angle - 0.76) / 0.56)
            elif animal in ("pig", "ox", "tiger", "monkey"):
                shape += (0.15 if animal == "monkey" else 0.21) * bell((angle - 0.75) / 0.59)
            base = depth * sin(shape)
            level0 = level - height * cos(shape)
            u = abs(x) / spread
            power = 2.15 + 1.85 * bell((angle - 0.80) / 0.61)
            amount = (max(0.0, 1 - u**power)) ** 1.37
            f = c * base + amount * (front - base)
            f -= 20.0 * bell((angle - 0.905) / 0.061) * amount
            z = level + c * (level0 - level) + amount * (h - level0)
            z += rise * u * u * amount * 2.56 * bell((angle - 0.91) / 0.29)
            edge = min(1.0, amount * 2.6) * (1 - 0.71 * bell(x / 27.0))
            f += edge * (3.6 * bell((angle - 1.034) / 0.034) + 1.9 * bell((angle - 0.781) / 0.036))
            z += edge * (1.1 * bell((angle - 0.802) / 0.035) - 1.1 * bell((angle - 1.014) / 0.043))
            if 0.45 < angle < 2.95:
                f, z = contour(animal, abs(x), f, z)
            cheek = (
                1 + 0.13 * bell((z - 124) / 75) * abs(x / width) ** 1.45
                if animal in ("monkey", "ox")
                else 1
            )
            row.append((x * cheek, -f, z))
        for j in range(1, 24):
            t = j * pi / 24
            z = level + c * height * cos(t)
            cheek = (
                1 + 0.13 * bell((z - 124) / 75) * abs(x / width) ** 1.45
                if animal in ("monkey", "ox")
                else 1
            )
            row.append((x * cheek, c * back * sin(t), z))
        rings.append(row)
    head.strip(rings)
    ends = len(head.faces)
    pin(head, ends - 2)
    pin(head, ends - 1)
    neckline(head, rings)
    return BVHTree.FromPolygons(head.verts, head.faces), rings


def neckline(head, rings):
    # Open the scaffold under the jaw. Extend the same vertices to the
    # shoulder, leaving one continuous surface from crown to collar rim.
    n = len(rings[0])
    low, high = 20, len(rings) - 21
    first, last = -11, 4

    def point(i, j):
        return n * i + j % n

    remove = {point(i, j) for i in range(low, high) for j in range(first, last)}
    head.faces = [face for i, face in enumerate(head.faces) if i not in remove]
    head.surfaces = [mat for i, mat in enumerate(head.surfaces) if i not in remove]
    rim = (
        [point(low, j) for j in range(first, last)]
        + [point(i, last) for i in range(low, high)]
        + [point(high, j) for j in range(last, first, -1)]
        + [point(i, first) for i in range(high, low, -1)]
    )
    prev = rim
    loose = set()
    for j in range(first - 4, last + 4):
        for i in range(low - 5, high + 6):
            loose.add(point(i, j))
    for i in range(1, 14):
        t = i / 13.0
        row = []
        for index in rim:
            x, y, z = head.verts[index]
            a = atan2(x, 44 - y)
            b = bell((t - 0.54) / 0.29)
            w = 109 - 8 * b
            d = 113 - 6 * b
            target = (w * sin(a), 46 - d * cos(a), -23.0)
            row.append(Vector((x, y, z)).lerp(Vector(target), t))
        ids = list(range(len(head.verts), len(head.verts) + len(row)))
        head.verts.extend(row)
        for j in range(len(row)):
            head.faces.append((prev[j - 1], prev[j], ids[j], ids[j - 1]))
            head.surfaces.append((head.material, True))
        if i <= 8:
            loose.update(ids)
        prev = ids
    head.faces.append(tuple(prev))
    head.surfaces.append((head.material, False))

    adjacent = {}
    for face in head.faces:
        for i, k in enumerate(face):
            if k in loose:
                adjacent.setdefault(k, set()).update((face[i - 1], face[(i + 1) % len(face)]))
    for _ in range(14):
        relaxation = {}
        for i, neighbours in adjacent.items():
            average = sum((Vector(head.verts[j]) for j in neighbours), Vector()) / len(neighbours)
            relaxation[i] = Vector(head.verts[i]).lerp(average, 0.49)
        for i, p in relaxation.items():
            head.verts[i] = p
    cleanup(head)


def cleanup(head):
    used = sorted({i for face in head.faces for i in face})
    remap = {v: i for i, v in enumerate(used)}
    head.verts = [head.verts[i] for i in used]
    head.faces = [tuple(remap[i] for i in face) for face in head.faces]


class Plane:
    """Cast onto the cheek along the mean normal of a small modelling patch."""

    def __init__(self, face, origin, n, u, v, side=1):
        self.face = face
        self.center = origin
        self.n, self.u, self.v = n, u, v
        self.side = side

    @classmethod
    def frontal(cls, face, x, z, turn=0.0, side=1):
        center = face.ray_cast(Vector((side * x, -630, z)), Vector((0, 1, 0)))[0]
        n = Vector((side * sin(turn), -cos(turn), 0))
        u = Vector((side * cos(turn), sin(turn), 0))
        return cls(face, center, n, u, Vector((0, 0, 1)), side)

    def at(self, x, z):
        p = self.center + x * self.u + z * self.v
        hit = self.face.ray_cast(p + 310 * self.n, -self.n)[0]
        if hit is None:
            raise ValueError(f"Patch exceeds silhouette at {x:.1f}, {z:.1f}, {self.center}")
        return hit

    def inlay(self, head, rings, radii, limit):
        return self.insets(head, [rings], radii, limit)[0]

    def insets(self, head, groups, radii, limit, slab=None):
        """Stitch a family of reliefs into one continuous patch of the casting."""
        width, height = radii[:2]
        shift = radii[2] if len(radii) > 2 else 0.0
        depth = slab or max(width, height)
        remove = set()

        def uv(p):
            vec = Vector(p) - self.center
            return Vector((vec.dot(self.u), vec.dot(self.v)))

        for i in range(limit):
            p = Vector(head.verts[i]) - self.center
            if abs(p.dot(self.n)) > depth:
                continue
            if (p.dot(self.u) / width) ** 2 + ((p.dot(self.v) - shift) / height) ** 2 < 1.0:
                remove.add(i)
        edge = {}
        keep = []
        for index, verts in enumerate(head.faces):
            if remove.isdisjoint(verts):
                keep.append(index)
                continue
            for i, b in enumerate(verts):
                a = verts[i - 1]
                if (b, a) in edge:
                    del edge[b, a]
                else:
                    edge[a, b] = 1
        head.faces = [head.faces[i] for i in keep]
        head.surfaces = [head.surfaces[i] for i in keep]
        rim = sorted({v for ab in edge for v in ab})
        lut = {k: i for i, k in enumerate(rim)}
        ids = list(rim)
        points = [uv(head.verts[i]) for i in rim]
        segments = [(lut[a], lut[b]) for a, b in edge]
        island = [-1] * len(rim)
        starts = []
        for group, rings in enumerate(groups):
            base = len(ids)
            n = len(rings[0])
            points.extend(uv(p) for p in rings[0])
            ids.extend(range(len(head.verts), len(head.verts) + n))
            island.extend([group] * n)
            segments.extend((base + i, base + (i + 1) % n) for i in range(n))
            starts.append(len(head.faces))
            head.strip(rings, cap=False)
            head.faces.append(tuple(range(len(head.verts) - n, len(head.verts))))
            head.surfaces.append((head.material, True))
        _, _, triangles, source, _, _ = delaunay_2d_cdt(points, segments, [], 1, 1e-5, True)
        if any(len(i) != 1 for i in source):
            raise ValueError(f"Relief boundaries cross at {self.center}")
        count = 0
        for triangle in triangles:
            keys = [source[i][0] for i in triangle[:: self.side]]
            patches = {island[i] for i in keys}
            if -1 not in patches and len(patches) == 1:
                continue
            head.faces.append(tuple(ids[i] for i in keys))
            head.surfaces.append((head.material, True))
            count += 1
        if count != len(ids) + 2 * len(groups) - 2:
            raise ValueError(f"Relief projection folded at {self.center}")
        return starts


# Radius and vertical offset of each oval brow patch in eye radii.
BROWS = {"ox": (2.69, 2.55, 0.47), "tiger": (3.38, 2.67, 0.615), "pig": (3.05, 2.91, 0.81)}


def arch(animal, x, z):
    if animal == "pig":
        lift = 0.0
        for j in range(3):
            level = 17.4 + j * 7.4 - 0.018 * (x + 1.3 * j) ** 2 + 0.6 * sin(0.21 * x + j * 0.6)
            width = 2.7 + 0.29 * j
            ring = (z - level) / width
            lift += 6.2 * bell(ring) - 1.48 * bell((ring - 1.14) * 1.24)
        return lift * bell((x / 26) ** 2)
    if animal == "ox":
        level = 30 - 0.020 * x * x - 0.05 * x
        return 7.9 * bell((z - level) / 8.0) * bell((x / 27) ** 2)
    if animal == "tiger":
        level = 25 - 0.012 * (x + 5.0) ** 2 - 2.1 * bell((x + 26) / 10.0)
        weight = bell(((x + 4) / 36) ** 2)
        return weight * (9.0 * bell((z - level) / 9.0) - 1.82 * bell((z - level + 11.0) / 4.6))
    return 0.0


def eyes(head, face, animal):
    x, z, turn, r, inner, outer, lean = EYES[animal]
    limit = len(head.verts)
    # Radial distance of the lid, blend to the rounded globe, height of
    # the casting, influence of the upper fold. Positive angles look up.
    profile = [
        (1.55, 0, 0.004, 0.26),
        (1.39, 0, 0.036, 0.59),
        (1.28, 0, 0.075, 0.79),
        (1.21, 0, 0.127, 0.86),
        (1.15, 0, 0.154, 0.78),
        (1.09, 0, 0.153, 0.53),
        (1.047, 0, 0.125, 0.23),
        (1.026, 0, 0.084, 0.12),
        (1.0, 0, 0.026, 0.009),
        (0.99, 0.04, 0.011, 0),
        (0.985, 0.38, 0.023, 0),
        (0.979, 0.84, 0.037, 0),
        (0.968, 1, 0.057, 0),
        (0.948, 1, 0.123, 0),
        (0.901, 1, 0.218, 0),
        (0.817, 1, 0.329, 0),
        (0.71, 1, 0.441, 0),
        (0.571, 1, 0.539, 0),
        (0.38, 1, 0.623, 0),
        (0.211, 1, 0.668, 0),
        (0.057, 1, 0.682, 0),
    ]
    opening = {"pig": 0.67, "ox": 0.91, "monkey": 0.98, "tiger": 0.95}.get(animal, 1.02)
    brow = {"pig": 0.19, "ox": 0.34, "monkey": 0.12, "tiger": 0.42}.get(animal, 0.065)
    extra = 17 if animal in BROWS else 0
    width, height, shift = BROWS.get(animal, (2.18, 1.76, 0.0))
    for side in (-1, 1):
        skin = Plane.frontal(face, x, z, turn, side)
        rims = [[] for _ in range(extra)]
        rings = [[] for _ in profile]
        slope_x = (skin.at(r, 0) - skin.at(-r, 0)).dot(skin.n) / (2 * r)
        slope_z = (skin.at(0, r) - skin.at(0, -r)).dot(skin.n) / (2 * r)
        for angle in circle(80 if extra else 60)[::side]:
            a, b = cos(angle), sin(angle)
            duct = inner if a < 0 else outer
            wedge = abs(a) ** ({"ox": 7, "monkey": 38}.get(animal, 19))
            drop = 0.0
            if animal in ("rabbit", "rat") and a < 0 and b < 0:
                drop = (0.39 if animal == "rabbit" else 0.23) * bell((angle - 3.9) / 0.18)
            lx = a * (1.073 + (duct - 1.073) * wedge + drop)
            lz = b * (opening * (1.0 - 0.19 * wedge) + drop) + a * lean
            gx, gz = 0.928 * a, b * opening * 0.872 + 0.51 * lean * a
            if animal == "ox":
                lz += 0.13 * max(b, 0) - 0.14 * a * a
                gz += 0.113
            if animal == "tiger":
                lz -= 0.19 * a * a
                gz -= 0.072
            if animal == "monkey":
                lz -= 0.09 * a * a
                gz -= 0.035
            if animal == "pig":
                lz -= 0.08
                gz -= 0.08
            for k in range(extra):
                t = 1.0 - k / extra
                dx = r * ((1 - t) * 2.18 + t * width) * a
                dz = r * (((1 - t) * 1.76 + t * height) * b + t * shift)
                on_skin = skin.at(dx, dz)
                broad = (0.004 + 0.26 * brow * max(0.0, b) ** 1.71) * r * (1 - t) ** 2
                carved = (1.0 - t**6) * arch(animal, dx, dz)
                rims[k].append(on_skin + skin.n * (carved + broad))
            for k, (scale, blend, h, fold) in enumerate(profile):
                broaden = 1.0 - 0.66 * wedge * max(0.0, scale - 1.0) / scale
                dx = r * scale * (lx * (1 - blend) * broaden + gx * blend)
                dz = r * scale * (lz * (1 - blend) + gz * blend)
                if k == 0:
                    dx, dz = 2.18 * r * a, 1.76 * r * b
                elif k == 1:
                    dx = 0.42 * dx + 0.58 * 2.12 * r * a
                    dz = 0.42 * dz + 0.58 * 1.55 * r * b
                p = skin.at(dx, dz)
                depth = (p - skin.center).dot(skin.n)
                plane = slope_x * dx + slope_z * dz
                lift = h * (1.0 - 0.31 * max(0.0, -b) * (1 - blend))
                lift += brow * fold * max(b, 0.0) ** 1.71
                lift += 0.22 * blend * (1 - scale**2) * (plane - depth) / r
                carved = arch(animal, dx, dz) * max(0.0, 1 - (k / 6.0) ** 2)
                rings[k].append(p + skin.n * (r * lift + carved))
        rings = rims + rings
        cut = (1.05 * width * r, 1.05 * height * r, shift * r)
        start = skin.inlay(head, rings, cut, limit)
        for j in range(start, start + (len(rings) - 1) * len(rings[0])):
            idx = 4 - extra + (j - start) // len(rings[0])
            if idx in (13, 14):
                head.surfaces[j] = ("dark", True)
            elif idx in (16, 17):
                head.surfaces[j] = ("bronze", True)


# The planes of the six pinnae differ sharply. Each control describes the
# central crease, half-span, bowl depth, half-thickness and outward turn.
EARS = {
    "rat": [
        (85, -14, 200, 22, 5, 10, 0.42),
        (102, -19, 218, 38, 12, 8, 0.63),
        (115, -27, 242, 42, 24, 6, 0.79),
        (118, -33, 268, 36, 22, 5, 0.84),
        (115, -36, 292, 26, 13, 4, 0.95),
        (114, -38, 306, 11, 5, 3, 0.91),
        (113, -41, 311, 1.1, 0.4, 0.9, 0.85),
    ],
    "rabbit": [
        (51, -38, 280, 32, 7, 15, 0.47),
        (70, -65, 320, 50, 22, 11, 0.53),
        (80, -90, 365, 56, 31, 8, 0.46),
        (85, -112, 401, 49, 23, 7, 0.60),
        (86, -136, 442, 39, 19, 7, 0.78),
        (89, -153, 466, 31, 13, 6, 0.91),
        (92, -161, 479, 19, 7, 5, 1.05),
        (93, -164, 486, 10, 2, 3, 1.21),
        (94, -167, 493, 1, 0, 0.7, 1.29),
    ],
    "ox": [
        (105, -27, 240, 23, 9, 11, 0.34),
        (144, -21, 247, 37, 15, 9, 0.28),
        (190, -19, 255, 40, 25, 7, 0.08),
        (234, -15, 249, 33, 25, 6, -0.12),
        (271, -6, 227, 22, 13, 5, -0.18),
        (295, 5, 207, 10, 3, 4, -0.02),
        (300, 11, 202, 1, 0, 1, 0.06),
    ],
    "pig": [
        (84, -27, 304, 14, 3, 9, 1.39),
        (116, -32, 298, 40, 9, 10, 1.52),
        (137, -35, 280, 65, 12, 11, 1.55),
        (145, -36, 252, 79, 14, 11, 1.59),
        (148, -40, 217, 85, 19, 10, 1.67),
        (149, -42, 168, 77, 25, 9, 1.73),
        (151, -47, 105, 57, 19, 8, 1.75),
        (156, -51, 62, 31, 11, 7, 1.83),
        (161, -54, 42, 12, 3, 5, 1.89),
        (163, -56, 36, 1, 0, 1, 1.9),
    ],
    "monkey": [
        (120, -18, 205, 15, 2, 7, 0.41),
        (149, -23, 234, 29, 6, 6, 0.64),
        (164, -31, 263, 39, 15, 6, 0.98),
        (164, -45, 300, 33, 20, 6, 1.31),
        (165, -48, 323, 21, 12, 5, 1.39),
        (164, -50, 334, 9, 4, 4, 1.47),
        (163, -52, 338, 1, 0, 1, 1.49),
    ],
    "tiger": [
        (90, -46, 294, 22, 3, 16, 0.55),
        (119, -67, 323, 42, 12, 11, 0.46),
        (144, -80, 345, 44, 17, 7, 0.59),
        (158, -84, 366, 32, 13, 6, 0.87),
        (166, -86, 382, 16, 4, 4, 0.95),
        (166, -87, 387, 2, 0, 1, 0.96),
    ],
}


def pinnae(head, animal):
    line = spline(EARS[animal], 4)
    path = [Vector((x, -f, z)) for x, f, z, *_ in line]
    shapes = []
    for i, point in enumerate(path):
        span, depth, w, turn = line[i][3:]
        tangent = (path[min(i + 1, len(line) - 1)] - path[max(i - 1, 0)]).normalized()
        across = Vector((sin(turn), -cos(turn), 0)).cross(tangent).normalized()
        front = tangent.cross(across)
        ring = []
        for t in circle(52):
            u, v = cos(t), sin(t)
            along = i / (len(path) - 1)
            k = bell((u + 0.57 + 0.16 * cos(4.6 * along)) * 6) * 0.29
            rim = min(1.0, (1.0 - along) * 7.0)
            cup = rim * depth * (u * u - 0.39 + k) + w * v
            curl = bell((abs(u) - 0.88) * 19)
            cup += rim * w * max(0.0, v) * (0.81 * curl - 0.42 * bell((abs(u) - 0.71) * 14))
            if animal == "pig":
                cup += w * 0.38 * sin(6.0 * u + 2.3 * along) * sin(pi * along)
            ring.append(point + u * span * across + cup * front)
        shapes.append(ring)
    for side in (-1, 1):
        head.strip([[(x * side, y, z) for x, y, z in row[::side]] for row in shapes])
        pin(head, -1)


def forelock(head, face):
    # Chased, overlapping curls, low at the edges and higher at the poll.
    origin = face.ray_cast(Vector((0, -39, 615)), Vector((0, 0, -1)))[0]
    top = Plane(face, origin, Vector((0, 0, 1)), Vector((1, 0, 0)), Vector((0, 1, 0)))
    locks = []
    for row in range(-5, 6):
        for col in range(-5, 6):
            phase = 1.21 * row + 2.5 * col
            x = 16.4 * (col + 0.47 * (row % 2)) + 2.94 * sin(phase)
            y = 16.3 * row + 4.1 * cos(phase * 0.73)
            if (x / 81) ** 2 + (y / 87) ** 2 > 1.0:
                continue
            rotation = 1.62 + 0.75 * sin(phase * 0.63) + 0.43 * cos(phase) + 1.86 * row
            side = 1 if x > 0.3 else -1
            locks.append((x, y, rotation, side, 0.98 + 0.19 * sin(phase * 1.09)))
    rings = []
    for i in range(58):
        t = 1.0 - i / 58.0
        row = []
        for angle in circle(186):
            x = 87.0 * t * cos(angle)
            y = 94.0 * t * sin(angle)
            depth = 0.0
            for a, b, phi, side, w in locks:
                u, v = (x - a) / w, (y - b) / w
                if abs(u) > 15.0 or abs(v) > 15.0:
                    continue
                r = sqrt(u * u + v * v)
                f = (atan2(v, side * u) - phi) % (2 * pi)
                target = 10.9 - 1.22 * f
                stroke = 5.2 * bell((r - target) / 3.0) * sin(0.5 * f) ** 0.72
                depth = max(depth, stroke)
            p = top.at(x, y)
            p.z += (depth + 0.92 * sin(0.34 * x + 0.11 * y)) * (1.0 - t**5)
            row.append(p)
        rings.append(row)
    top.inlay(head, rings, (91, 98), len(head.verts))


def horns(head):
    # Long projecting tips, upturned after the second bend (S019, S021).
    path = [
        (84, -25, 305, 36),
        (121, -25, 343, 40),
        (154, -19, 370, 37),
        (190, -10, 380, 33),
        (224, 11, 370, 29),
        (253, 32, 343, 25),
        (271, 56, 326, 20),
        (282, 86, 326, 17),
        (293, 112, 339, 14),
        (300, 127, 352, 10),
        (305, 140, 366, 5),
        (305, 143, 370, 1),
    ]
    for side in (-1, 1):
        arcs = [(side * x, -f, z, r) for x, f, z, r in path]
        centers = spline(arcs, 4)
        start = len(head.verts)
        n = 44
        head.sweep(arcs, axis=(0, 1, 0), n=n, samples=4)
        for i, (x, y, z, r) in enumerate(centers):
            root = bell((i - 4) / 2.6)
            for j, angle in enumerate(circle(n)):
                k = start + n * i + j
                delta = Vector(head.verts[k]) - Vector((x, y, z))
                groove = cos(14 * angle + 0.73 * i + 0.61 * sin(4 * angle))
                depth = 3.2 * root * (0.65 + 0.61 * groove) + 0.47 * groove
                head.verts[k] += delta * (depth / max(8.0, r))


# Height, half-axes, projection, taper, then location, size and depth of
# the paired cavities. Heights and offsets are local to the nose itself.
NOSES = {
    "rat": (132, 25, 10, 8, 0.12, 13, 1, 5.5, 2.8, 4.8),
    "rabbit": (164, 27, 14, 10, 0.24, 16, 2, 5, 3.8, 6),
    "ox": (162, 78, 29, 13, 0.07, 44, 5, 13, 13, 24),
    "pig": (184, 64, 41, 11, -0.03, 27, 1, 12, 12, 24),
    "monkey": (163, 25, 12, 9, 0.25, 13, 1, 4.7, 3.5, 5),
    "tiger": (207, 45, 23, 13, 0.39, 28, 4, 7, 4.8, 6),
}


def snout(skin, n, w, h):
    # A continuous sleeve. The folded upper rim flattens on its way around
    # the underside, leaving a deeper arc across the end of the snout.
    roots = []
    for angle in circle(n):
        x = w * cos(angle)
        dz = 3 + 0.84 * h * sin(angle)
        roots.append(skin.at(x, dz))
    rows = [roots]
    for j in range(1, 33):
        t = j / 32.0
        row = []
        for i, angle in enumerate(circle(n)):
            a, b = cos(angle), sin(angle)
            load = (0.15 + 0.85 * max(0.0, 0.54 + 0.46 * b) ** 0.7) * sin(pi * t) ** 0.55
            width = (
                t * t * 2.5
                - 2.4 * sin(t * pi)
                + load * 2.01 * cos(2 * pi * (4.93 * t - 0.19 * t * t) + 0.52 * a)
            )
            dz = h * (0.85 + 0.15 * t) * b + width * b + 3.0 * (1.0 - t)
            x = (w + width) * a * (1.0 - 0.03 * b * t)
            d = roots[i].y * (1.0 - t) - (253 + 0.09 * dz) * t
            row.append(Vector((x, d, 184 + dz)))
        rows.append(row)
    return rows


def muzzle(head, face, animal):
    z, w, h, projection, taper, offset, up, rx, rz, depth = NOSES[animal]
    skin = Plane.frontal(face, 0, z)
    n, steps = (64, 21) if animal in ("ox", "pig", "tiger") else (48, 15)
    pig = animal == "pig"
    rows = snout(skin, n, w, h) if pig else []
    for i in range(steps):
        r = 1.0 - i / (steps - 0.96)
        ring = []
        for t in circle(n):
            v = r * sin(t)
            x = r * w * cos(t) * (1 + taper * v)
            height = h * v
            p = skin.at(x, height)
            d = -p.y
            u = min(1.0, (1 - r) * 5.0)
            window = u * u * (3.0 - 2.0 * u)
            if pig:
                d = 256.0 + height * 0.09
                d += projection * (1.0 - r * r)
                if i == 0:
                    d -= 0.4
                    x *= 1.022
                    height *= 1.027
            else:
                rise = projection * (1.0 - r**3)
                if animal == "ox":
                    rise *= 0.3 + 1.7 * bell((abs(x) - 44) / 24) * bell((height - 5) / 22)
                elif animal == "tiger":
                    rise += 4 * bell((v - 0.31) * 2.7)
                else:
                    rise += 2.4 * bell((abs(x) - offset) / rx) * bell((height - up) / rz)
                d += window * rise
            dx = abs(x) - offset
            dz = height - up
            if animal in ("rat", "rabbit", "tiger", "monkey"):
                dz -= dx * 0.32
                d -= window * 2.7 * bell(x / 3.0) * bell((height / h + 0.57) * 2.3)
            q = (dx / rx) ** 2 + (dz / rz) ** 2
            rim = 0.21 * bell((q - 1.54) * 1.38)
            trough = -1.0 / (1.0 + q * q)
            d += window * depth * (trough + rim)
            ring.append((x, -d, z + height))
        rows.append(ring)
    cut = (1.18 * w, 1.13 * h) if not pig else (1.07 * w, 0.965 * h)
    skin.inlay(head, rows, cut, len(head.verts))


def nostrils(head, animal):
    # Set a smooth inner edge within each recess. The return is deliberately
    # blind. Nothing is inferred about hidden channels in a surviving casting.
    z, _, _, _, _, offset, up, rx, rz, depth = NOSES[animal]
    small = animal not in ("ox", "pig")
    face = BVHTree.FromPolygons(head.verts, head.faces)
    n = 28 if small else 40
    layers = [
        (1.0, 0.0),
        (0.88, 0.02),
        (0.79, 0.08),
        (0.72, 0.21),
        (0.64, 0.31),
        (0.57, 0.47),
        (0.41, 0.59),
        (0.22, 0.67),
        (0.07, 0.69),
    ]
    for side in (-1, 1):
        skin = Plane.frontal(face, offset, z + up, 0.0, side)
        rings = []
        for radius, drop in layers:
            row = []
            for t in circle(n)[::side]:
                x = radius * rx * cos(t)
                y = radius * rz * sin(t) + (0.32 * x if small else 0.0)
                p = skin.at(x, y)
                row.append(p - skin.n * (depth * drop))
            rings.append(row)
        cut = (1.21 * rx, 1.44 * rz)
        start = skin.insets(head, [rings], cut, len(head.verts), slab=depth * 2.0)[0]
        for j in range(start + 4 * n, start + (len(layers) - 1) * n + 1):
            head.surfaces[j] = ("dark", True)


def whisker_pits(head, face, animal):
    # Depress the bronze at the whisker roots. No wires extrapolated from
    # the remaining whisker on the extant tiger (S045).
    if animal == "tiger":
        x, z, yaw, w, h = 70, 179, 0.95, 23, 16
        marks = [
            (-17, -3, 2.7),
            (-10, 2, 2.3),
            (-6, -8, 3.1),
            (1, 1, 2.4),
            (5, -9, 2.8),
            (9, 3, 3.1),
            (15, -6, 2.5),
            (18, 1, 2.2),
            (-11, 9, 2.1),
            (-1, 9, 2.6),
            (10, 10, 2.6),
        ]
    elif animal == "rabbit":
        x, z, yaw, w, h = 50, 163, 0.99, 16, 11
        marks = [
            (-9, -2, 2.9),
            (-4, 4, 3.1),
            (-1, -5, 2.9),
            (5, 1, 2.8),
            (10, -4, 2.6),
            (10, 5, 2.4),
        ]
    elif animal == "rat":
        x, z, yaw, w, h = 38, 133, 1.06, 10, 8
        marks = [(-4, 1, 1.7), (1, -3, 1.8), (2, 4, 1.7), (7, 0, 1.6)]
    else:
        return
    profile = [
        (1.0, 0.0),
        (0.84, 0.079),
        (0.66, 0.133),
        (0.53, 0.12),
        (0.41, -0.08),
        (0.31, -0.42),
        (0.13, -0.65),
    ]
    for side in (-1, 1):
        skin = Plane.frontal(face, x, z, yaw, side)
        pits = []
        for u, v, radius in marks:
            rows = []
            for fraction, offset in profile:
                row = []
                for a in circle(14)[::side]:
                    i = u + radius * fraction * cos(a)
                    j = v + radius * fraction * sin(a)
                    row.append(skin.at(i, j) + skin.n * offset * radius)
                rows.append(row)
            pits.append(rows)
        starts = skin.insets(head, pits, (w, h), len(head.verts))
        for start in starts:
            for j in range(start + 14 * 5, start + 14 * 6 + 1):
                head.surfaces[j] = ("dark", True)


def teeth(head, animal, sections):
    # Evaluate the actual lip border section by section. Recess both rows in
    # the casting. The mouth is left open in front of the water's origin.
    if animal not in ("monkey", "tiger", "pig", "rabbit"):
        return

    def socket(x, idx):
        for a, b in itertools.pairwise(sections):
            p, q = a[idx], b[idx]
            if q[0] <= x <= p[0]:
                return Vector(p).lerp(Vector(q), (p[0] - x) / (p[0] - q[0]))
        raise ValueError("Socket falls outside lip")

    span, count, height = {
        "monkey": (65, 18, 5.5),
        "tiger": (36, 8, 6.3),
        "pig": (42, 10, 4.2),
        "rabbit": (41, 12, 3.8),
    }[animal]
    width = span / count
    for y, sign in [(17, 1), (29, -1)]:
        if y == 29 and animal != "monkey":
            break
        for i in range(count):
            x = width * (2 * i - count + 1) + 0.15 * width * sin(3.8 * i + 0.1 * y)
            rings = []
            for h, s in [
                (-1.2, 0.52),
                (-0.38, 0.94),
                (0.36, 1.0),
                (0.73, 0.91),
                (0.88, 0.75),
                (0.93, 0.44),
            ]:
                row = []
                for angle in circle(10)[::sign]:
                    dx = cos(angle) * s * width * (1 + 0.071 * cos(2.13 * i))
                    dy = sin(angle) * s * width * 1.17
                    root = socket(x + dx, y)
                    row.append(
                        root
                        + Vector(
                            (
                                0,
                                dy + 0.32 * sin(1.72 * i),
                                sign * h * height * (1 + 0.15 * sin(2.23 * i + y)),
                            )
                        )
                    )
                rings.append(row)
            head.strip(rings)

    if animal in ("tiger", "pig"):
        paths = [(53, 31, 25, 9), (42, 17, 16, 6)] if animal == "tiger" else [(49, 31, 15, 5)]
        for side in (-1, 1):
            for x, j, length, w in paths:
                base = socket(x * side, j)
                sign = 1 if j == 17 else -1
                points = []
                for t, r in [
                    (-0.5, 0.83),
                    (-0.13, 1.0),
                    (0.28, 0.83),
                    (0.68, 0.49),
                    (0.94, 0.24),
                    (1.0, 0.1),
                ]:
                    p = base + Vector((-side * 1.2 * t * t, 4 * t * t, sign * t * length))
                    points.append((*p, w * r))
                head.sweep(points, n=11)


def ruff(head):
    """Combed edge from ear to throat. The roots turn back under the jaw."""
    # Each pair marks the inner and outer shores, in x, forward and height.
    strands = spline(
        [
            (96, -13, 329, 116, -42, 335),
            (124, -30, 307, 127, -73, 312),
            (138, -40, 275, 138, -86, 269),
            (148, -34, 237, 153, -87, 230),
            (151, -32, 198, 158, -84, 185),
            (143, -21, 166, 157, -71, 142),
            (127, 10, 128, 152, -46, 105),
            (109, 35, 101, 137, -16, 74),
            (87, 54, 80, 116, 18, 53),
            (65, 65, 65, 90, 48, 31),
            (44, 66, 53, 60, 77, 16),
            (23, 68, 48, 29, 102, 10),
            (0, 72, 45, 0, 121, 9),
        ],
        20,
    )
    rows = []

    def xyz(v):
        return Vector((v[0], -v[1], v[2]))

    section = [
        (0.0, 0.0),
        (0.13, 0.30),
        (0.24, 0.65),
        (0.32, 0.82),
        (0.42, 0.97),
        (0.53, 1.0),
        (0.64, 0.94),
        (0.74, 0.81),
        (0.83, 0.63),
        (0.91, 0.44),
        (0.97, 0.265),
        (1.0, 0.11),
        (0.99, -0.06),
        (0.83, -0.18),
        (0.5, -0.27),
        (0.15, -0.19),
    ]
    for i, values in enumerate(strands):
        v = i / (len(strands) - 1)
        a, b = xyz(values[:3]), xyz(values[3:])
        prev = strands[max(0, i - 1)]
        after = strands[min(i + 1, len(strands) - 1)]
        tangent = (xyz(after[3:]) + xyz(after[:3]) - xyz(prev[3:]) - xyz(prev[:3])).normalized()
        if i == len(strands) - 1:
            tangent = Vector((-1, 0, 0))
        normal = (b - a).cross(tangent).normalized() * -1
        height = (11 + 12 * sin(pi * v) + 4 * cos(3 * pi * v)) * min(1.0, (i + 1) * 0.052)
        row = []
        for u, h in section:
            pattern = (
                2
                * pi
                * (
                    41 * v
                    + 0.14 * sin(9 * pi * v)
                    + 0.10 * sin(25 * pi * v)
                    + 0.113 * sin(2.4 * pi * u + 0.174 * i)
                )
            )
            glint = 0.5 - 0.5 * cos(pattern)
            scallop = 1.0 - 0.155 * (1.0 - glint) ** 2
            end = 1.0 - (0.084 - 0.016 * sin(160 * v)) * (1.0 - glint) * u**5
            p = a.lerp(b, u * end) + normal * (h * height * scallop)
            row.append(p)
        rows.append(row[::-1])
    for row in reversed(rows[:-1]):
        rows.append([Vector((-x, y, z)) for x, y, z in row])
    head.strip(rows)


def head(animal, center, angle, collar_z):
    """Place the editable casting and return its unchanged water origin."""
    copper = Carving("bronzeDark")
    face, rings = visage(copper, animal)
    eyes(copper, face, animal)
    cleanup(copper)
    muzzle(copper, face, animal)
    nostrils(copper, animal)
    whisker_pits(copper, face, animal)
    cleanup(copper)
    if animal == "ox":
        forelock(copper, face)
        cleanup(copper)
        horns(copper)
    pinnae(copper, animal)
    teeth(copper, animal, rings)
    if animal == "tiger":
        ruff(copper)
    copper.verts = [tuple(c * 0.001 for c in v) for v in copper.verts]
    subject = "zodiac." + animal
    x, y, z = center
    origin = x, y, z + collar_z
    copper.finish("qing." + subject + ".head", subject, origin, angle)
    tip, h = OUTLETS[animal]
    return (x + tip * sin(angle), y - tip * cos(angle), z + collar_z + h)
