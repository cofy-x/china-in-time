"""Paired west forecourt ornaments. Original interpretation of S001, plate X.

The cut corners and concave sides carry their relief in local face coordinates.
Dimensions are display metres. See docs/blender/finial.md for evidence limits.
"""

from itertools import pairwise
from math import cos, hypot, pi, sin, sqrt

from masonry import Course

# Relief beds in (height, half-width). The stone courses follow the beds
# between collars. The collars project beyond them and cover the roots.
WAIST = (
    (0.56, 0.938),
    (0.65, 0.932),
    (0.75, 0.903),
    (0.88, 0.870),
    (1.04, 0.842),
    (1.20, 0.824),
    (1.35, 0.818),
    (1.48, 0.825),
    (1.56, 0.848),
)
CUP = (
    (1.873, 0.562),
    (1.928, 0.544),
    (2.022, 0.491),
    (2.152, 0.458),
    (2.253, 0.464),
    (2.326, 0.493),
    (2.392, 0.526),
    (2.485, 0.541),
    (2.755, 0.617),
    (3.026, 0.675),
    (3.123, 0.687),
    (3.195, 0.653),
)
LID = (
    (3.221, 0.677),
    (3.289, 0.630),
    (3.347, 0.561),
    (3.419, 0.507),
    (3.52, 0.449),
    (3.738, 0.319),
    (3.827, 0.273),
    (3.871, 0.265),
)


def moulding(c, cut, bands):
    """One continuous clipped-square profile. Change stone at shared edges."""
    start = len(c.polygon_data)
    rows = []
    strips = []
    for material, profile in bands:
        if material not in c.slots:
            c.slots.append(material)
        for z, a in profile:
            b = a * cut
            rows.append(
                [
                    (-b, -a, z),
                    (b, -a, z),
                    (a, -b, z),
                    (a, b, z),
                    (b, a, z),
                    (-b, a, z),
                    (-a, b, z),
                    (-a, -b, z),
                ]
            )
            if len(rows) > 1:
                strips.extend([(c.slots.index(material), False)] * 8)
    c.stack(rows, bands[0][0])
    # Course.stack writes one quad per side at each step, followed by both caps.
    assert len(c.polygon_data) - start == len(strips) + 2
    c.polygon_data[start : start + len(strips)] = strips
    c.polygon_data[-1] = (c.slots.index(bands[-1][0]), False)


def blade(c, angle, u, profile):
    """A freestanding leaf. Each section gives height, projection and half-width."""
    x, y = cos(angle), sin(angle)
    rings = []
    for z, d, w in profile:
        ring = [(u - w, d), (u, d + 0.75 * w), (u + w, d), (u, d - 0.39 * w)]
        rings.append([(x * a + y * b, y * a - x * b, z) for a, b in ring])
    c.stack(rings, "trim", True)


class Carving(Course):
    """Set normals only on the relief. The square courses keep their sharp corners."""

    def __init__(self, *args):
        super().__init__(*args)
        self.honed = {}

    def relief(self, vertices, faces, material, normals):
        self.honed.update(enumerate(normals, len(self.v)))
        self.add(vertices, faces, material, True)

    def object(self):
        obj = super().object()
        mesh = obj.data
        normals = [
            self.honed.get(loop.vertex_index, norm.vector[:])
            for loop, norm in zip(mesh.loops, mesh.corner_normals)
        ]
        mesh.normals_split_custom_set(normals)
        return obj


class Face:
    """Coordinates in the broad face or the narrower chamfer at the corner."""

    def __init__(self, course, angle, profile, corner_cut=None):
        self.c = course
        self.x, self.y = cos(angle), sin(angle)
        self.profile = profile
        self.factor = 1 if corner_cut is None else (1 + corner_cut) / sqrt(2)

    def section(self, z):
        for (a, r), (b, s) in pairwise(self.profile):
            if a <= z <= b:
                slope = (s - r) / (b - a)
                return self.factor * (r + slope * (z - a)), self.factor * slope
        raise ValueError(f"Relief at {z} m falls outside {self.profile}")

    def at(self, u, z, depth):
        d = self.section(z)[0] + depth
        return self.x * u + self.y * d, self.y * u - self.x * d, z

    def normal(self, z, du, dz, depth):
        # Transform a normal back from the sheared face into local space.
        dz -= self.section(z)[1] * depth
        n = 1 / sqrt(du * du + dz * dz + depth * depth)
        return (self.x * du + self.y * depth) * n, (self.y * du - self.x * depth) * n, dz * n

    def cord(self, points, width, height, material="marble", offset=0):
        """The bed of each bead sits inside the shaft. Roll the highlights off its spine."""
        verts, normals, faces = [], [], [(0, 2, 1)]
        for i, (u, z) in enumerate(points):
            x, y = points[max(i - 1, 0)]
            a, b = points[min(i + 1, len(points) - 1)]
            scale = 1 / hypot(a - x, b - y)
            du, dz = (y - b) * scale, (a - x) * scale
            w = width[i] if isinstance(width, list) else width
            h = height[i] if isinstance(height, list) else height
            for k in (-1, 0, 1):
                rise = z + dz * w * k
                verts.append(self.at(u + du * w * k, rise, offset + (-0.009 if k else h)))
                normals.append(self.normal(rise, du * k, dz * k, 0.24 if k else 1))
            if i:
                j = (i - 1) * 3
                faces.extend(
                    (j + k, j + (k + 1) % 3, j + (k + 1) % 3 + 3, j + k + 3) for k in range(3)
                )
        last = len(verts) - 3
        faces.append((last, last + 1, last + 2))
        self.c.relief(verts, faces, material, normals)

    def boss(self, u, z, w, h, relief, material="marble", count=6, offset=0, rounded=False):
        """A small stone bead or cuff. Tuck the rim below the surrounding surface."""
        verts, normals, faces = [], [], []
        rings = [(1, -0.008, 0.36)]
        if rounded:
            # An oval seen at arm's length needs a shoulder to retain its silhouette.
            rings.append((0.797, 0.72 * relief, 0.86))
        for scale, depth, tilt in rings:
            for i in range(count):
                angle = 2 * pi * i / count
                a, b = cos(angle), sin(angle)
                rise = z + scale * h * b
                verts.append(self.at(u + scale * w * a, rise, offset + depth))
                normals.append(self.normal(rise, a, b, tilt))
        shoulder = len(verts) - count
        for i in range(count):
            j = (i + 1) % count
            if rounded:
                faces.append((i, j, j + count, i + count))
            faces.append((len(verts), i + shoulder, j + shoulder))
        faces.append(tuple(reversed(range(count))))
        verts.append(self.at(u, z, offset + relief))
        normals.append(self.normal(z, 0, 0, 1))
        self.c.relief(verts, faces, material, normals)

    def petal(self, u, z, x, y, width, height, material="trim", bend=0, offset=0):
        """Closed leaf, curved stem and full shoulders narrowing toward the tip."""
        r = 1 / hypot(x - u, y - z)
        dx, dy = (x - u) * r, (y - z) * r
        verts, normals = [], []

        def point(t, k, d, side, tip, out):
            a = width * (k + 4 * t * (1 - t) * bend)
            rise = z + t * (y - z) + a * dx
            verts.append(self.at(u + t * (x - u) - a * dy, rise, offset + d))
            normals.append(self.normal(rise, -side * dy + tip * dx, side * dx + tip * dy, out))

        point(0, 0, -0.009, 0, -1, 0.48)
        point(0.29, 0.65, 0.003, 1, -0.31, 0.25)
        point(0.59, 1, 0.005, 1, 0.03, 0.24)
        if width > 0.039:
            point(0.83, 0.62, 0.009, 1, 0.32, 0.22)
        point(1, 0, 0.013, 0, 1, 0.41)
        if width > 0.039:
            point(0.83, -0.62, 0.009, -1, 0.32, 0.22)
        point(0.59, -1, 0.005, -1, 0.03, 0.24)
        point(0.29, -0.65, 0.003, -1, -0.31, 0.25)
        n = len(verts)
        point(0.54, -0.07, height, 0, -0.033, 1)
        point(0.46, 0, -0.033, 0, 0, -1)
        faces = []
        for i in range(n):
            j = (i + 1) % n
            faces.extend([(n, i, j), (n + 1, j, i)])
        self.c.relief(verts, faces, material, normals)

    def flower(self, u, z, size, turn, petals=6, offset=0):
        """Interleaved folds around a single low boss."""
        n = 4 * petals
        verts, normals, faces = [], [], []
        for j in range(n):
            fold = j % 4
            a = turn + 2 * pi * (j // 4 + (0.0, 0.197, 0.5, 0.803)[fold]) / petals
            radius = size * (0.477, 0.88, 1, 0.88)[fold]
            d = size * (0.117, 0.284, 0.353, 0.284)[fold]
            wing = (0, -1, 0, 1)[fold]
            x, y = cos(a), sin(a)
            verts.append(self.at(u + x * radius, z + y * radius, offset + d))
            normals.append(
                self.normal(
                    z + y * radius,
                    x - y * wing * 1.553,
                    y + x * wing * 1.553,
                    0.41 if fold else 0.36,
                )
            )
            faces.append((n + 1, (j + 1) % n, j))
        verts.extend([self.at(u, z, offset + size * 0.506), self.at(u, z, offset - 0.049)])
        normals.extend([self.normal(z, 0, 0, 1), self.normal(z, 0, 0, -1)])
        # Keep one ridge per petal. The central boss covers the inner junction.
        for j in range(petals):
            a = turn + 2 * pi * (j + 0.538) / petals
            x, y = cos(a), sin(a)
            rise = z + size * y * 0.62
            spine = len(verts)
            verts.append(self.at(u + size * x * 0.62, rise, offset + size * 0.689))
            normals.append(self.normal(rise, x * 0.14, y * 0.14, 1))
            loop = [n, *((j * 4 + k) % n for k in range(5)), n]
            faces.extend((spine, p, q) for p, q in pairwise(loop))
        self.c.relief(verts, faces, "marble", normals)
        self.boss(u, z, size * 0.365, size * 0.373, size * 0.485, "trim", 6, offset + size * 0.455)


def pedestal(c):
    moulding(
        c,
        0.76,
        [
            ("limestone", [(-0.14, 1.045), (0.327, 1.045), (0.352, 1.018)]),
            ("stone", [(0.358, 1.029), (0.416, 1.029), (0.438, 1.003)]),
            ("marble", [(0.472, 0.954), (0.505, 0.948), (0.524, 0.985), (0.545, 0.985)]),
            (
                "stone",
                [
                    (0.554, 0.963),
                    (0.579, 0.945),
                    (0.594, 0.973),
                    (0.613, 0.970),
                    *WAIST[1:-1],
                    (1.505, 0.832),
                ],
            ),
            (
                "marble",
                [(1.528, 0.898), (1.549, 0.909), (1.573, 0.905), (1.602, 0.854), (1.631, 0.886)],
            ),
            ("limestone", [(1.668, 0.976), (1.683, 0.980), (1.717, 0.973)]),
            (
                "marble",
                [
                    (1.752, 1.02),
                    (1.781, 1.024),
                    (1.786, 0.992),
                    (1.825, 1.041),
                    (1.888, 1.05),
                    (1.908, 1.031),
                ],
            ),
        ],
    )


def borders(c, angle):
    for z, d, step, w, h, relief in [
        (0.388, 1.029, 0.142, 0.074, 0.033, 0.027),
        (1.856, 1.046, 0.133, 0.063, 0.039, 0.033),
    ]:
        border = Face(c, angle, [(z - 0.06, d), (z + 0.06, d)])
        n = int(d * 0.726 / step)
        for i in range(-n, n + 1):
            border.boss(step * i, z, w, h, relief, "trim", 4, -0.001)


def cartouche(face, corner):
    # The side returns tighten towards the garland. The centre of the sill
    # rises above a small pendant on plate X.
    rail = [
        (0, 0.810),
        (0.031, 0.805),
        (0.068, 0.783),
        (0.181, 0.772),
        (0.38, 0.773),
        (0.357, 0.851),
        (0.324, 0.974),
        (0.299, 1.102),
        (0.29, 1.275),
    ]
    face.cord([(-u, z) for u, z in reversed(rail[1:])] + rail, 0.017, 0.024)

    for side in (-1, 1):

        def path(points, side=side):
            return [(side * u, z) for u, z in points]

        # Low scroll and leaves returning into the corner.
        face.cord(
            path(
                [
                    (0.343, 0.778),
                    (0.301, 0.791),
                    (0.261, 0.819),
                    (0.213, 0.856),
                    (0.168, 0.875),
                    (0.129, 0.872),
                    (0.102, 0.855),
                    (0.099, 0.835),
                    (0.115, 0.82),
                    (0.139, 0.826),
                ]
            ),
            [0.021, 0.018, 0.014, 0.014, 0.013, 0.013, 0.014, 0.014, 0.016, 0.011],
            [0.024, 0.025, 0.025, 0.021, 0.019, 0.021, 0.024, 0.028, 0.028, 0.016],
        )
        face.cord(
            path([(0.199, 0.863), (0.23, 0.928), (0.256, 0.955), (0.29, 0.966), (0.31, 1.003)]),
            0.011,
            0.022,
        )
        face.petal(0.221 * side, 0.832, 0.171 * side, 0.939, 0.021, 0.034, bend=-0.59 * side)
        face.petal(0.328 * side, 0.75, 0.427 * side, 0.844, 0.039, 0.04, bend=0.56 * side)
        face.petal(0.359 * side, 0.788, 0.453 * side, 0.722, 0.035, 0.033, bend=0.29 * side)
        face.petal(0.011 * side, 0.794, 0.082 * side, 0.737, 0.023, 0.035, bend=0.52 * side)
        # The top cushion opens out into a pair of opposed volutes.
        face.cord(
            path(
                [
                    (0.0, 1.307),
                    (0.059, 1.325),
                    (0.094, 1.365),
                    (0.099, 1.420),
                    (0.085, 1.469),
                    (0.057, 1.497),
                    (0.027, 1.498),
                    (0.013, 1.470),
                    (0.029, 1.453),
                ]
            ),
            [0.014, 0.015, 0.018, 0.025, 0.020, 0.019, 0.016, 0.011, 0.013],
            [0.031, 0.032, 0.038, 0.048, 0.045, 0.039, 0.034, 0.025, 0.021],
            "trim",
        )
        face.petal(0.072 * side, 1.455, 0.166 * side, 1.414, 0.032, 0.048, bend=-0.55 * side)
        # Leaves spring from the tethers at varying angles and intervals.
        face.cord(
            path(
                [
                    (0.003, 1.312),
                    (0.068, 1.292),
                    (0.147, 1.260),
                    (0.210, 1.258),
                    (0.268, 1.281),
                    (0.342, 1.318),
                ]
            ),
            [0.019, 0.022, 0.016, 0.013, 0.017, 0.011],
            [0.039, 0.042, 0.038, 0.034, 0.038, 0.021],
        )
        for x, z, x1, z1, w, d, turn in [
            (0.031, 1.294, 0.126, 1.216, 0.031, 0.054, -0.4),
            (0.092, 1.279, 0.191, 1.243, 0.029, 0.042, -0.57),
            (0.180, 1.263, 0.271, 1.325, 0.021, 0.039, 0.32),
            (0.219, 1.269, 0.27, 1.172, 0.03, 0.04, -0.37),
            (0.256, 1.266, 0.34, 1.198, 0.031, 0.049, 0.57),
            (0.263, 1.262, 0.321, 1.328, 0.033, 0.052, 0.38),
        ]:
            face.petal(x * side, z, x1 * side, z1, w, d, bend=side * turn)
        for i, (z, x, w) in enumerate(
            [(1.304, 0.074, 0.045), (1.211, 0.091, 0.032), (1.106, 0.079, 0.031)]
        ):
            face.petal(
                0, z, x * side, z - 0.117, w, 0.046 - 0.008 * i, "marble", side * (-0.33 - i * 0.15)
            )
        corner.cord(
            [
                (side * x, z)
                for x, z in [(0.116, 0.647), (0.092, 1.04), (0.089, 1.35), (0.092, 1.515)]
            ],
            0.011,
            0.018,
        )
    face.boss(0, 1.399, 0.081, 0.093, 0.054, "marble", 10, rounded=True)
    face.boss(0, 1.299, 0.036, 0.031, 0.073, "trim", 6)
    face.petal(0, 1.276, 0, 0.944, 0.031, 0.051)
    face.petal(0, 0.981, 0, 0.791, 0.031, 0.039)
    face.petal(0, 0.796, 0, 0.704, 0.031, 0.046)
    for i in range(5):
        corner.boss(0, 0.731 + 0.175 * i, 0.051, 0.098, 0.029, "marble", 4)


def vessel(c):
    moulding(
        c,
        0.56,
        [
            ("marble", [(1.888, 0.566), (1.92, 0.609), (1.951, 0.601), (1.982, 0.534)]),
            ("limestone", CUP[2:5]),
            ("marble", [(2.33, 0.52), (2.358, 0.529), (2.375, 0.493)]),
            ("limestone", CUP[6:10]),
            (
                "marble",
                [(3.082, 0.717), (3.136, 0.739), (3.192, 0.695), (3.224, 0.669), (3.248, 0.684)],
            ),
            ("stone", LID[1:-2]),
            ("marble", [(3.778, 0.342), (3.818, 0.335), (3.837, 0.301)]),
        ],
    )


def body_relief(face, corner, lid, seam):
    # A ring of low oval panels, framed by narrower shoulders.
    oval = [
        (0.016, 1.978),
        (0.05, 2.012),
        (0.081, 2.048),
        (0.095, 2.101),
        (0.094, 2.167),
        (0.083, 2.211),
        (0.05, 2.242),
        (0.0, 2.252),
    ]
    face.cord(oval[:-1] + [(-u, z) for u, z in reversed(oval)], 0.014, 0.038, "trim")
    face.boss(0, 2.123, 0.087, 0.123, 0.041, "marble", 10, rounded=True)
    for s in (-1, 1):
        face.cord(
            [
                (s * u, z)
                for u, z in [
                    (0.089, 2.192),
                    (0.133, 2.204),
                    (0.161, 2.24),
                    (0.156, 2.276),
                    (0.111, 2.309),
                    (0.0, 2.317),
                ]
            ],
            0.019,
            0.049,
        )
        face.petal(0.176 * s, 2.284, 0.244 * s, 1.962, 0.042, 0.061, "marble", s * 0.78)
        corner.cord(
            [
                (s * u, z)
                for u, z in [
                    (0.125, 1.943),
                    (0.091, 2.016),
                    (0.055, 2.127),
                    (0.049, 2.208),
                    (0.083, 2.281),
                    (0.145, 2.336),
                ]
            ],
            [0.041, 0.038, 0.031, 0.044, 0.048, 0.046],
            [0.048, 0.067, 0.086, 0.089, 0.069, 0.060],
        )
        seam.cord([(s * 0.131, 3.312), (s * 0.085, 3.495), (s * 0.059, 3.758)], 0.016, 0.033)
    corner.boss(0, 2.273, 0.056, 0.076, 0.072, "marble", 6)
    # Interpret the printed garland as three rosettes and four upright leaves.
    # The stem runs behind the flowers and joins the stone at both ends.
    face.cord(
        [(u, 2.655 + 2.14 * u * u) for u in (-0.307, -0.241, -0.139, 0, 0.139, 0.241, 0.307)],
        [0.018, 0.037, 0.052, 0.044, 0.052, 0.037, 0.018],
        [0.055, 0.086, 0.055, 0.052, 0.055, 0.086, 0.055],
    )
    for s in (-1, 1):
        for u, z, x, y, w, d, turn in [
            (0.112, 2.676, 0.063, 2.492, 0.047, 0.083, -0.35),
            (0.156, 2.683, 0.214, 2.523, 0.042, 0.087, -0.66),
            (0.17, 2.677, 0.094, 2.786, 0.046, 0.114, 0.54),
            (0.238, 2.760, 0.341, 2.670, 0.044, 0.09, 0.32),
            (0.306, 2.829, 0.387, 2.832, 0.032, 0.115, 0.47),
        ]:
            face.petal(s * u, z, s * x, y, w, d, bend=s * turn, offset=0.003)
        face.flower(s * 0.217, 2.777, 0.116, 0.615 * s, 5, 0.036)
        corner.cord([(s * 0.125, 2.447), (s * 0.155, 2.755), (s * 0.18, 3.044)], 0.019, 0.031)
        corner.petal(0, 2.552, s * 0.088, 2.755, 0.047, 0.046, "marble", s * 0.55)
        # The inner blade is shorter, closer to the viewer and folded inwards.
        for x, k, h, spread in [(0.029, 1, 0.417, 0.062), (-0.042, -0.74, 0.288, 0.131)]:
            rings = []
            for t, d, r in [
                (0, 0.572, 0.027),
                (0.27, 0.703, 0.052),
                (0.52, 0.771, 0.067),
                (0.75, 0.791, 0.048),
                (1, 0.791, 0.004),
            ]:
                u = s * (0.214 + x + spread * t * k + (-0.007 if k < 0 else -0.027) * sin(pi * t))
                w = r * (1.1 - 0.19 * t)
                b = d + (0.027 if k < 0 else -0.009)
                ring = [(u - w, b), (u - 0.18 * w, b + 0.61 * w), (u + w, b), (u, b - 0.39 * w)]
                rings.append(
                    [
                        (face.x * p + face.y * q, face.y * p - face.x * q, 2.823 + h * t)
                        for p, q in ring
                    ]
                )
            face.c.stack(rings, "trim", True)
    face.flower(0, 2.652, 0.137, 0.236, 6, 0.046)
    corner.flower(0, 2.847, 0.109, 0.27, 5)
    # Arched ring above the foliage, with a drop hanging below it.
    arc = [
        (0.170, 3.355),
        (0.201, 3.329),
        (0.249, 3.350),
        (0.264, 3.404),
        (0.231, 3.460),
        (0.164, 3.499),
        (0.091, 3.517),
        (0, 3.522),
    ]
    lid.cord(arc[:-1] + [(-x, z) for x, z in reversed(arc)], 0.022, 0.057)
    lid.flower(0, 3.393, 0.114, 0.41, 5, 0.009)
    for i in range(3):
        z = 3.75 - i * 0.108
        seam.petal(0, z, 0, z - 0.143, 0.068 + i * 0.009, 0.052, "marble")
    lid.petal(0, 3.774, 0, 3.594, 0.084, 0.056)


def crown(c):
    # A little tuft rises from the collar of an openwork crown. The paired
    # recurving shoulders are visible on the southern example in plate X.
    c.turned(
        (0, 0, 0),
        [
            (3.804, 0.265),
            (3.857, 0.248),
            (3.947, 0.145),
            (4.031, 0.101),
            (4.148, 0.083),
            (4.255, 0.108),
            (4.29, 0.17),
            (4.321, 0.18),
            (4.34, 0.142),
            (4.376, 0.161),
            (4.415, 0.153),
            (4.452, 0.130),
            (4.478, 0.104),
        ],
        "stone",
        10,
    )
    c.turned(
        (0, 0, 0),
        [
            (4.442, 0.095),
            (4.496, 0.122),
            (4.566, 0.102),
            (4.639, 0.061),
            (4.691, 0.011),
        ],
        "marble",
        12,
        True,
        flutes=6,
    )
    for k in range(4):
        a = pi * 0.5 * k
        x, y = cos(a), sin(a)

        def at(u, d, z, x=x, y=y):
            return (x * u + y * d, y * u - x * d, z)

        blade(
            c,
            a,
            0,
            [
                (4.437, 0.081, 0.022),
                (4.481, 0.096, 0.053),
                (4.526, 0.099, 0.054),
                (4.574, 0.092, 0.038),
                (4.608, 0.057, 0.005),
            ],
        )
        for s in (-1, 1):
            curve = [
                (0.019, 0.274, 3.806, 0.048),
                (0.041, 0.311, 3.858, 0.047),
                (0.089, 0.334, 3.899, 0.038),
                (0.130, 0.339, 3.985, 0.032),
                (0.154, 0.32, 4.058, 0.029),
                (0.188, 0.305, 4.103, 0.03),
                (0.224, 0.299, 4.113, 0.032),
                (0.252, 0.303, 4.093, 0.028),
                (0.254, 0.315, 4.061, 0.02),
                (0.24, 0.325, 4.045, 0.013),
            ]
            c.pipe([at(s * u, d, z) for u, d, z, _ in curve], [r for *_, r in curve], "marble", 4)
            c.pipe(
                [
                    at(s * u, d, z)
                    for u, d, z in [
                        (0.054, 0.097, 4.322),
                        (0.061, 0.163, 4.26),
                        (0.086, 0.242, 4.205),
                        (0.127, 0.297, 4.177),
                        (0.183, 0.33, 4.183),
                        (0.224, 0.344, 4.224),
                    ]
                ],
                [0.036, 0.040, 0.044, 0.037, 0.037, 0.019],
                "trim",
                4,
            )


def build():
    for side in (-1, 1):
        c = Carving("pool", f"Water ornament • {side}", (13.65 * side, -15.41, 0), side * 0.29)
        pedestal(c)
        vessel(c)
        for i in range(4):
            a, b = pi * 0.5 * i, pi * 0.5 * i + pi * 0.25
            borders(c, a)
            cartouche(Face(c, a, WAIST), Face(c, b, WAIST, 0.76))
            body_relief(
                Face(c, a, CUP), Face(c, b, CUP, 0.56), Face(c, a, LID), Face(c, b, LID, 0.56)
            )
        crown(c)
        c.object()
