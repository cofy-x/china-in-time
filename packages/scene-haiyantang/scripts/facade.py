"""West front of Haiyantang, looking east from the forecourt.

Run through the scene assembler. An authored form in the engraving need not be
an extant building part. See docs/blender/facade.md for evidence and limits.
Distances are metres. The front faces -Y. Z coordinates are absolute levels.
"""

from itertools import pairwise
from math import ceil, cos, hypot, pi, radians, sin, tau
from random import Random

import bpy
import doorcase
import west_relief as relief
from mathutils import Vector
from workshop import PLAN, mat

DECK = PLAN["deck"]
WALL = 20.0
PORCH = 17.70
EAVES = 11.40
FRONT = 15.0
HALF_WIDTH = 23.50
CORE = 7.0
WING = 15.0
SIDES = (-1, 1)
COLUMNS = 2.35

# The dark print supplies no colour information. Keep highlights on projecting
# stone but remove gilded/painted finishes in the damaged state.
WEATHERED = {
    "marble": "ruinLight",
    "trim": "ruinLight",
    "stone": "ruin",
    "plaster": "ruin",
    "limestone": "worn",
    "ashlar": "worn",
    "ochre": "worn",
    "gold": "worn",
    "paving": "ashlar",
    "jadeLight": "worn",
    "blue": "worn",
    "wood": "timber",
}


def bezier(points, divisions=6):
    """Cubic chain through every third point."""
    curve = [points[0]]
    for k in range(0, len(points) - 1, 3):
        a, b, c, d = points[k : k + 4]
        for i in range(1, divisions + 1):
            t = i / divisions
            u = 1.0 - t
            curve.append(
                tuple(
                    u * u * u * w + 3 * u * u * t * x + 3 * u * t * t * y + t * t * t * z
                    for w, x, y, z in zip(a, b, c, d)
                )
            )
    return curve


def ring(centre, radius, count):
    x, y, z = centre
    return [
        (x + radius * cos(tau * i / count), y + radius * sin(tau * i / count), z)
        for i in range(count)
    ]


def rectangle(x, y, z, w, d):
    return [
        (x + side * w / 2, y + end * d / 2, z) for side, end in ((-1, -1), (1, -1), (1, 1), (-1, 1))
    ]


class Part:
    """One selectable piece of the editable scene. No global Blender operators."""

    def __init__(self, hall, name, subject="facade"):
        self.hall, self.name, self.subject = hall, name, subject
        self.vertices, self.faces, self.indices = [], [], []
        self.slots = {}

    def surface(self, color, verts, faces):
        start = len(self.vertices)
        self.vertices.extend(verts)
        if self.hall.damaged:
            color = WEATHERED.get(color, color)
        index = self.slots.setdefault(color, len(self.slots))
        for f in faces:
            self.faces.append(tuple(start + i for i in f))
            self.indices.append(index)

    def loft(self, color, sections, caps=True):
        """Connect equal-resolution rings, counterclockwise toward the far end."""
        n = len(sections[0])
        verts = [p for section in sections for p in section]
        faces = []
        for j in range(0, len(verts) - n, n):
            for i in range(n):
                a, b = j + i, j + (i + 1) % n
                faces.append((a, b, b + n, a + n))
        if caps:
            faces.extend((tuple(range(n - 1, -1, -1)), tuple(range(len(verts) - n, len(verts)))))
        self.surface(color, verts, faces)

    def box(self, color, x, y, z, w, d, h, bevel=0.0):
        """Centre in plan, lower face at z. Chamfers follow the top and bottom."""
        if bevel:
            b = min(bevel, 0.47 * min(w, d, h))
            self.loft(
                color,
                [
                    rectangle(x, y, z, w - 2 * b, d - 2 * b),
                    rectangle(x, y, z + b, w, d),
                    rectangle(x, y, z + h - b, w, d),
                    rectangle(x, y, z + h, w - 2 * b, d - 2 * b),
                ],
            )
        else:
            self.loft(color, [rectangle(x, y, z, w, d), rectangle(x, y, z + h, w, d)])

    def face(self, color, x, y, z, w, depth, h, bevel=0):
        """Apply a projecting face to a wall at y."""
        self.box(color, x, y - depth / 2, z, w, depth, h, bevel)

    def lathe(self, color, x, y, z, profile, n=12):
        self.loft(color, [ring((x, y, z + h), r, n) for h, r in profile])

    def slab(self, color, y, d, xz):
        """Solid plate with a closed, possibly scalloped, silhouette."""
        area = sum(x * q - p * z for (x, z), (p, q) in zip(xz, xz[1:] + xz[:1]))
        if area < 0:
            xz = xz[::-1]
        self.loft(color, [[(x, v, z) for x, z in xz] for v in (y + d, y)])

    def rod(self, color, points, r, n=6, ref=(0, -1, 0), flat=1):
        """Beads and turned ribs. Use the same reference plane along the path."""
        path = [Vector(p) for p in points]
        rings = []
        ref = Vector(ref)
        loop = len(path) > 3 and (path[0] - path[-1]).length < 1e-5
        if loop:
            path.pop()
        for i, p in enumerate(path):
            if loop:
                delta = (p - path[i - 1]).normalized() + (
                    path[(i + 1) % len(path)] - p
                ).normalized()
            else:
                delta = path[min(len(path) - 1, i + 1)] - path[max(0, i - 1)]
            side = ref.cross(delta).normalized()
            out = delta.cross(side).normalized()
            a = r[i] if isinstance(r, list) else r
            scale = flat[i] if isinstance(flat, list) else flat
            rings.append(
                [
                    tuple(p + side * (a * cos(tau * j / n)) + out * (scale * a * sin(tau * j / n)))
                    for j in range(n)
                ]
            )
        if loop:
            relief.moulding(self, color, rings)
        else:
            self.loft(color, rings)

    def line(self, color, y, xz, r, n=6, flat=1):
        self.rod(color, [(x, y, z) for x, z in xz], r, n, flat=flat)

    def frame(self, color, x, y, z, width, height, edge, depth):
        """A mitred raised frame with a small quirk next to the inner fillet."""
        rings = []
        for inset, d in ((0, 0), (0, 0.55), (0.20, 1), (0.78, 1), (1, 0.42), (1, 0)):
            w = width / 2 - inset * edge
            lo, hi = z + inset * edge, z + height - inset * edge
            rings.append(
                [
                    (a, y - depth * d, b)
                    for a, b in ((x - w, lo), (x + w, lo), (x + w, hi), (x - w, hi))
                ]
            )
        relief.moulding(self, color, rings)

    def leaf(self, color, x, y, z, dx, dz, w, bend=0.0):
        """Folded, tapering leaf with a curving centre vein."""
        length = hypot(dx, dz)
        nx, nz = -dz / length, dx / length
        rings = []
        for u, r in ((0, 0.09), (0.3, 0.82), (0.6, 1), (0.84, 0.60), (1, 0.045)):
            s = bend * 4 * u * (1 - u)
            cx, cz = x + u * dx + nx * s, z + u * dz + nz * s
            rings.append(
                [
                    (cx + nx * p * r * w, y - q * r * w, cz + nz * p * r * w)
                    for p, q in ((1, 0), (0, 0.84), (-1, 0), (0, -0.28))
                ]
            )
        self.loft(color, rings)

    def flower(self, x, y, z, r, color="trim", n=7):
        for i in range(n):
            a = tau * i / n
            self.leaf(color, x, y, z, r * sin(a), r * cos(a), r * 0.29)
        self.rod(
            color,
            [(x, y, z), (x, y - r * 0.27, z), (x, y - r * 0.36, z)],
            [r * 0.29, r * 0.25, r * 0.11],
            8,
            (1, 0, 0),
        )

    def scroll(self, x, y, z, w, h, color, radius, steps=4):
        """Hand-set S-scroll. Signed width turns the volute toward its pair."""
        controls = [
            (0, 0),
            (0.16, 0.08),
            (0.24, 0.20),
            (0.28, 0.49),
            (0.39, 1.25),
            (0.98, 1.05),
            (1, 0.61),
            (1.01, 0.32),
            (0.63, 0.23),
            (0.60, 0.52),
            (0.57, 0.70),
            (0.77, 0.72),
            (0.80, 0.62),
        ]
        path = bezier([(x + u * w, z + v * h) for u, v in controls], steps)
        thickness = [
            radius * (0.33 + 0.67 * sin(pi * (t + 0.16) / 1.22))
            for t in (i / (len(path) - 1) for i in range(len(path)))
        ]
        widths, depth = relief.narrow_turns(path, thickness)
        self.line(color, y, path, widths, 5, flat=depth)

    def emit(self):
        if not self.vertices:
            return
        key = f"{self.hall.phase}.west.{self.name}"
        mesh = bpy.data.meshes.new(key)
        mesh.from_pydata(self.vertices, [], self.faces)
        for name in self.slots:
            mesh.materials.append(mat(name))
        mesh.polygons.foreach_set("material_index", self.indices)
        mesh.shade_smooth()
        mesh.set_sharp_from_angle(angle=radians(39))
        mesh.update()
        obj = bpy.data.objects.new(key, mesh)
        obj["subject"] = self.subject
        bpy.context.collection.objects.link(obj)


def urn(p, x, y, z, h, glaze="ochre"):
    """Knopped pedestal vase, aligned to the height of its supporting block."""
    profile = (
        (0, 0.16),
        (0.06, 0.16),
        (0.12, 0.10),
        (0.17, 0.085),
        (0.24, 0.14),
        (0.42, 0.21),
        (0.52, 0.19),
        (0.62, 0.10),
        (0.64, 0.15),
        (0.70, 0.15),
        (0.74, 0.084),
        (0.82, 0.11),
        (0.94, 0.052),
        (1, 0.018),
    )
    p.lathe(glaze, x, y, z, [(a * h, b * h) for a, b in profile], 10)
    p.lathe(
        "trim",
        x,
        y,
        z,
        [(a * h, b * h) for a, b in ((0.44, 0.21), (0.48, 0.24), (0.55, 0.22), (0.58, 0.145))],
        10,
    )


def balustrade(p, a, b, z, count, cap=False, omit=()):
    """Carved balusters between square posts. The top rail stays horizontal."""
    x, y = a
    dx, dy = b[0] - x, b[1] - y
    for j in range(count):
        # Keep the first baluster clear of the post.
        end = 0.217 / hypot(dx, dy)
        t = end + (1 - 2 * end) * (j + 0.5) / count
        if p.hall.damaged and (t < 0.25 or p.hall.rng.random() < 0.12):
            continue
        p.lathe(
            "marble",
            x + dx * t,
            y + dy * t,
            z,
            [
                (0, 0.146),
                (0.17, 0.146),
                (0.22, 0.095),
                (0.34, 0.128),
                (0.42, 0.126),
                (0.57, 0.068),
                (0.69, 0.064),
                (0.735, 0.102),
                (0.79, 0.096),
                (0.85, 0.12),
                (0.94, 0.125),
            ],
            8,
        )
    for level, w, h, color in (
        (0, 0.35, 0.16, "stone"),
        (0.145, 0.31, 0.055, "marble"),
        (0.85, 0.31, 0.11, "marble"),
        (0.94, 0.39, 0.09, "trim"),
    ):
        p.box(color, x + dx / 2, y + dy / 2, z + level, abs(dx) or w, abs(dy) or w, h, 0.018)
    for i, (u, v) in enumerate((a, b)):
        if i in omit:
            continue
        p.box("stone", u, v, z, 0.43, 0.43, 1.0, 0.03)
        p.box("trim", u, v, z + 0.98, 0.525, 0.525, 0.11, 0.023)
        if not p.hall.damaged:
            p.frame("marble", u, v - 0.212, z + 0.12, 0.35, 0.72, 0.04, 0.045)
            p.flower(u, v - 0.224, z + 0.53, 0.146, "ochre", 5)
            if cap and not i:
                urn(p, u, v, z + 1.09, 0.64)


def ledge(p, x, y, z, width, depth, height):
    """Cut stone courses. The tallest profile is the drip at the top."""
    for t0, t1, out, color in [
        (0, 0.16, 0.13, "limestone"),
        (0.16, 0.25, 0.19, "trim"),
        (0.25, 0.58, 0.115, "stone"),
        (0.58, 0.67, 0.22, "marble"),
        (0.67, 0.79, 0.26, "stone"),
        (0.79, 1, 0.36, "trim"),
    ]:
        p.box(
            color,
            x,
            y,
            z + height * t0,
            width + out * 2,
            depth + out * 2,
            height * (t1 - t0),
            0.018,
        )


def landing(hall):
    """A shared threshold at the east end of the central bridge."""
    p = Part(hall, "landing")
    cy = (WALL + FRONT) / 2
    # Keep the joint at Y=15 flush with the bridge. Profile courses broaden
    # across X, while the central face stays behind the meeting plane.
    p.box("granite", 0, cy + 0.048, -0.17, 13.336, 5.08, 0.206, 0.02)
    p.box("ashlar", 0, cy + 0.077, 0, 12.66, 5, DECK - 0.12)
    for k in range(8):
        joints = [-6.48] + [1.47 * (i + 0.5 * (k % 2)) for i in range(-4, 5 - k % 2)] + [6.48]
        for j, (a, b) in enumerate(pairwise(joints)):
            # Matching front and returns, tied into the masonry behind.
            p.box(
                "stone" if (k + 3 * j) % 5 else "limestone",
                (a + b) / 2,
                cy + 0.04,
                k * 0.55,
                b - a - 0.004,
                5.02,
                0.545,
                0.014,
            )
    for z, w, h, color in [
        (0, 13.28, 0.3, "limestone"),
        (0.30, 13.1, 0.155, "marble"),
        (4.39, 13.07, 0.125, "marble"),
        (4.515, 13.21, 0.26, "stone"),
        (4.775, 13.4, 0.27, "marble"),
        (5.045, 13.33, 0.07, "limestone"),
    ]:
        p.box(color, 0, cy + 0.055, z, w, 5.1, h, 0.024)
    for side in SIDES:
        x = 5.54 * side
        p.frame("marble", x, FRONT + 0.032, 1.1, 1.32, 2.75, 0.14, 0.14)
        p.flower(x, FRONT + 0.018, 3.08, 0.405, "marble")
    # Slightly recessed mortar makes the running joints readable at eye level.
    p.box("granite", 0, cy + 0.02, DECK - 0.096, 13.36, 5.04, 0.081)
    for row in range(5):
        joints = (
            [-6.70, -6.32] + [0.72 * j for j in range(-8 + row % 2, 9 - row % 2, 2)] + [6.32, 6.70]
        )
        for j, (a, b) in enumerate(pairwise(joints)):
            color = (
                "marble"
                if j in (0, len(joints) - 2)
                else hall.rng.choice(["stone"] * 7 + ["paving"])
            )
            p.box(
                color,
                (a + b) / 2,
                FRONT + 0.50 + row,
                DECK - 0.074,
                b - a - 0.006,
                0.994,
                0.074,
                0.008,
            )
    p.emit()
    if hall.damaged:
        return
    for side in SIDES:
        p = Part(hall, f"parapet.{side}")
        balustrade(p, (6.42 * side, 15.29), (6.42 * side, 19.58), DECK, 10)
        balustrade(p, (4.58 * side, 15.29), (6.42 * side, 15.29), DECK, 4, omit=(1,))
        p.emit()


def column(hall, side):
    """Paired porch columns. Four drums and a separately carved capital."""
    x, y = COLUMNS * side, PORCH
    p = Part(hall, f"column.{side}")
    relief.plinth(p, "limestone", x, y, DECK, 1.30, 1.30, 0.13, 0.025)
    relief.plinth(p, "marble", x, y, DECK + 0.13, 1.21, 1.21, 0.11, 0.026)
    if hall.damaged:
        p.lathe(
            "stone",
            x,
            y,
            DECK,
            [
                (0.24, 0.584),
                (0.31, 0.61),
                (0.37, 0.587),
                (0.4, 0.54),
                (0.45, 0.485),
                (0.48, 0.493),
                (0.51, 0.53),
                (0.57, 0.512),
                (0.6, 0.455),
            ],
            24,
        )
        p.lathe(
            "trim", x, y, DECK, [(0.365, 0.58), (0.382, 0.589), (0.408, 0.573), (0.425, 0.526)], 24
        )
    else:
        relief.base(p, x, y, DECK)
    bottom = DECK + 0.60
    neck = 10.00
    for k in range(3 if hall.damaged else 4):

        def shaft(i):
            t = i / 4
            return bottom + t * (neck - bottom), 0.447 - 0.080 * t + 0.025 * sin(t * pi)

        z0, r0 = shaft(k)
        z1, r1 = shaft(k + 1)
        p.lathe(
            "stone" if hall.damaged and k == 1 else "marble",
            x,
            y,
            0,
            [
                (z0 - 0.002, r0 - 0.008),
                (z0 + 0.012, r0),
                (z1 - 0.012, r1),
                (z1 + 0.002, r1 - 0.008),
            ],
            28 if hall.damaged else 40,
        )
    if not hall.damaged:
        relief.capital(p, x, y, neck)
        p.emit()
        return
    p.emit()
    doorcase.capital(side, x, y)


def wall(p, a, b, front, thickness, base, top, openings):
    """Real apertures cut through a masonry shell, including in the old view."""

    def pier(u, v, z, h):
        if v - u > 0.001 and h > 0.001:
            p.box("plaster", (u + v) / 2, front + thickness / 2, z, v - u, thickness, h)

    cursor = a
    for x, width, lo, hi in sorted(openings):
        left, right = x - width / 2, x + width / 2
        pier(cursor, left, base, top - base)
        pier(left, right, base, lo - base)
        pier(left, right, hi, top - hi)
        cursor = right
    pier(cursor, b, base, top - base)


def side_wall(p, x, y, span, top):
    """The glimpse of return beyond each wing. The back is outside the walk."""
    sign = 1 if x > 0 else -1
    p.box("plaster", x - sign * 0.253, y + span / 2, 0, 0.48, span - 0.041, top)
    for i in range(6):
        level = 0.5 + i * 0.705
        p.box("stone", x + sign * 0.014, y + span / 2, level, 0.075, span, 0.68, 0.009)
    p.box("stone", x + sign * 0.04, y + span / 2, 5.83, 0.095, span, 4.04)
    count = round(span / 0.97)
    for i in range(count):
        v = y + (i + 0.5) * span / count
        p.box("marble", x + sign * 0.07, v, 5.29, 0.235, 0.332, 5.187)
        for j in range(4):
            low = 5.47 + j * 1.135
            p.box("stone", x + sign * 0.122, v, low, 0.266, 0.291, 1.028, 0.026)
            p.box("trim", x + sign * 0.123, v, low + 1.01, 0.28, 0.382, 0.125, 0.013)
        p.box("limestone", x + sign * 0.11, v, 5.18, 0.331, 0.478, 0.253, 0.027)
        p.box("trim", x + sign * 0.116, v, 10.05, 0.367, 0.559, 0.308, 0.032)


def pilaster(hall, key, x, y, z, top, w, fluted=True):
    p = Part(hall, key)
    h = top - z
    p.face("limestone", x, y, z, min(0.648, w * 1.31), 0.5, 0.19, 0.024)
    p.face("marble", x, y, z + 0.19, min(0.644, w * 1.19), 0.45, 0.13, 0.021)
    relief.plinth(p, "stone", x, y - 0.1875, z + 0.32, w, 0.375, h - 0.8, 0.014)
    body = h - 0.93
    for i in range(4):
        lo = z + 0.34 + i * body / 4
        front = y - 0.375
        p.face("marble", x, front, lo, w - 0.038, 0.035, body / 4 - 0.016, 0.007)
        if fluted and not hall.damaged:
            p.frame(
                "stone", x, front - 0.035, lo + 0.055, w - 0.103, body / 4 - 0.106, 0.044, 0.032
            )
        if i:
            p.face("trim", x, front + 0.015, lo - 0.07, w * 1.105, 0.079, 0.122, 0.016)
    if not hall.damaged:
        p.face("marble", x, y, top - 0.55, min(0.641, 1.22 * w), 0.45, 0.41, 0.012)
        if abs(x) < CORE:
            relief.rosette(p, x, y - 0.481, top - 0.37, w * 0.333, 7, "ochre", "trim")
        else:
            p.flower(x, y - 0.473, top - 0.37, w * 0.39, "ochre", 6)
        for s in SIDES:
            p.leaf(
                "jade", x + s * 0.035, y - 0.46, top - 0.58, s * 0.36 * w, 0.31, 0.078, s * 0.066
            )
            p.scroll(x + s * 0.064, y - 0.46, top - 0.554, s * w * 0.396, 0.325, "trim", 0.042, 3)
    else:
        p.face("ruinLight", x, y, top - 0.58, min(0.642, 1.19 * w), 0.43, 0.44)
        for s in SIDES:
            if hall.rng.random() < 0.72:
                p.scroll(
                    x + s * 0.064, y - 0.441, top - 0.554, s * w * 0.396, 0.325, "ruin", 0.044, 3
                )
        for j in (0, 1, 3):
            if hall.rng.random() > 0.35:
                p.frame(
                    "ruin",
                    x,
                    y - 0.402,
                    z + 0.415 + j * body / 4,
                    w - 0.125,
                    body / 4 - 0.159,
                    0.073,
                    0.053,
                )
    p.face("stone", x, y, top - 0.175, min(0.641, w * 1.32), 0.495, 0.075, 0.012)
    p.face("trim", x, y, top - 0.10, min(0.652, w * 1.46), 0.55, 0.10, 0.015)
    p.emit()


def rustication(p, x, front, width):
    """Projecting courses on the lower-storey piers."""
    for j in range(9):
        shift = 0.045 if j % 2 else 0.105
        p.face(
            "stone" if j % 3 else "limestone",
            x,
            front,
            0.3 + 0.463 * j,
            width + shift,
            0.33 + shift,
            0.449,
            0.016,
        )


def entablature(hall, key, x, front, z, w, depth):
    p = Part(hall, key)
    cy = front + depth / 2
    p.box("limestone", x, cy, z - 0.08, w + 0.18, depth + 0.22, 0.17, 0.016)
    p.box("marble", x, cy, z + 0.08, w + 0.46, depth + 0.48, 0.095, 0.018)
    p.box("plaster", x, cy, z + 0.175, w + 0.13, depth + 0.30, 0.44)
    p.box("stone", x, cy, z + 0.615, w + 0.53, depth + 0.57, 0.095, 0.021)
    p.box("trim", x, cy, z + 0.71, w + 0.73, depth + 0.87, 0.12, 0.019)
    p.box("stone", x, cy, z + 0.83, w + 0.91, depth + 0.99, 0.115, 0.022)
    detailed = not hall.damaged and front == WALL
    count = round(w / 0.32)
    for i in range(count):
        u = x + w * ((i + 0.5) / count - 0.5)
        if hall.damaged and hall.rng.random() < 0.26:
            continue
        p.face("trim", u, front - 0.14, z + 0.47, 0.16, 0.145, 0.16, 0.009 if detailed else 0)
    for j in range(round(w / 1.36)):
        if hall.damaged and hall.rng.random() < 0.4:
            continue
        u = x + w * ((j + 0.5) / round(w / 1.36) - 0.5)
        if detailed:
            relief.bracket(p, u, front, z)
            continue
        p.face("marble", u, front - 0.14, z + 0.22, 0.26, 0.132, 0.195, 0.018)
        p.face("trim", u, front - 0.14, z + 0.4, 0.313, 0.235, 0.212, 0.023)
        for s in SIDES:
            p.rod(
                "stone",
                [
                    (u + s * 0.082, front - v, z + h)
                    for v, h in ((0.16, 0.19), (0.26, 0.28), (0.28, 0.37), (0.34, 0.46))
                ],
                0.054,
                5,
                (1, 0, 0),
            )
        p.face("marble", u, front - 0.14, z + 0.582, 0.373, 0.195, 0.08)
    p.emit()


def glazing(p, x, y, z, w, h, cols, rows):
    """The sash sits behind the deep reveal. The opaque pane reads as a room in shadow."""
    p.box("glass", x, y + 0.085, z, w, 0.075, h)
    p.frame("wood", x, y + 0.055, z, w, h, 0.097, 0.13)
    for k in range(1, cols):
        mullion = 0.080 if k * 2 == cols else 0.039
        relief.glazing_bar(p, x + (k / cols - 0.5) * w, y, z + h / 2, mullion, 0.097, h - 0.09)
    for k in range(1, rows):
        relief.glazing_bar(p, x, y + 0.009, z + h * k / rows, w - 0.08, 0.081, 0.044)
    p.frame("ochre", x, y - 0.074, z + 0.03, w - 0.06, h - 0.06, 0.018, 0.015)


def palmette(p, x, y, z, w, h, color="trim", count=9):
    """Radiating shell-shaped tympanum, folded along each rib."""
    for i in range(count):
        t = 2 * i / (count - 1) - 1
        p.leaf(
            color,
            x + t * w * 0.077,
            y,
            z,
            w * 0.42 * t,
            h * (1 - 0.38 * t * t),
            w * 0.69 / count,
            t * 0.054 * w,
        )
    for s in SIDES:
        p.scroll(x, y - w * 0.047, z + 0.025, s * w * 0.34, h * 0.29, "marble", w * 0.034, 3)


def surround(p, x, y, lo, w, hi):
    """Rectangular window opening under one of three different heads."""
    p.frame("stone", x, y + 0.02, lo - 0.245, w + 0.49, hi - lo + 0.49, 0.252, 0.206)
    p.frame("trim", x, y - 0.177, lo - 0.095, w + 0.19, hi - lo + 0.19, 0.081, 0.072)
    if not p.hall.damaged:
        p.frame("ochre", x, y - 0.194, lo - 0.174, w + 0.348, hi - lo + 0.348, 0.032, 0.033)
    p.face("stone", x, y, lo - 0.255, w + 0.68, 0.347, 0.164, 0.015)
    p.face("marble", x, y, lo - 0.125, w + 0.74, 0.418, 0.134, 0.017)
    if not p.hall.damaged:
        glazing(p, x, y + 0.21, lo, w, hi - lo, 6, max(6, round((hi - lo) * 3.3)))
    elif p.hall.rng.random() < 0.55:
        # Leftover sill masonry belongs to the interpretive fracture layer.
        p.box("worn", x + w * 0.28, y + 0.15, lo, w * 0.37, 0.43, 0.081, 0.025)
    if p.hall.damaged:
        rng = p.hall.rng
        for s in SIDES:
            for v in range(6):
                if rng.random() < 0.59:
                    p.box(
                        "worn" if v % 3 else "ruinLight",
                        x + s * (w / 2 + 0.022),
                        y + 0.156,
                        lo + 0.044 + v * (hi - lo) / 6,
                        rng.uniform(0.105, 0.157),
                        0.432,
                        rng.uniform(0.13, 0.435),
                        0.021,
                    )
        for j in range(4):
            if rng.random() < 0.47:
                p.box(
                    "brick" if j % 2 else "worn",
                    x + w * ((j + 0.5) / 4 - 0.5),
                    y + 0.193,
                    hi - 0.107,
                    w * 0.231,
                    0.428,
                    rng.uniform(0.148, 0.288),
                    0.022,
                )
        # Retained fragments interrupt the darkness behind some apertures.
        if abs(x) > 7 and rng.random() < 0.707:
            t = rng.choice(SIDES)
            p.face(
                "worn",
                x + 0.55 * t,
                y + 3.913,
                0 if lo < DECK else DECK - 0.032,
                0.51,
                0.46,
                hi - (0 if lo < DECK else DECK) + 0.25,
                0.031,
            )
            p.box("ruin", x + 0.55 * t, y + 3.536, lo - 0.217, 0.661, 0.765, 0.441, 0.023)
            p.rod(
                "timber",
                [(x + 0.518 * t, y + 3.73, hi - 0.229), (x - 0.433 * t, y + 2.04, lo - 0.251)],
                0.111,
                5,
            )


def head(p, x, y, z, w, style):
    half = w / 2 + 0.58
    if style == "flat":
        p.face("trim", x, y, z, w + 0.737, 0.32, 0.132, 0.024)
        return
    height = 0.94 if style == "arch" else 0.67
    if style == "arch":
        u = bezier(
            [
                (-half, z - 0.18),
                (-half * 0.83, z + 0.57),
                (-0.41, z + height),
                (0, z + height),
                (0.41, z + height),
                (half * 0.83, z + 0.57),
                (half, z - 0.18),
            ],
            7,
        )
        arch = [(x + dx, h) for dx, h in u]
    elif style == "pediment":
        arch = [(x - half, z + 0.035), (x, z + height), (x + half, z + 0.035)]
    else:
        arch = bezier(
            [
                (x - half, z),
                (x - 0.62, z),
                (x - 0.74, z + height),
                (x, z + height),
                (x + 0.74, z + height),
                (x + 0.62, z),
                (x + half, z),
            ],
            6 if p.hall.damaged else 11,
        )
    p.slab("stone", y - 0.12, 0.14, arch + [(x + half, z - 0.28), (x - half, z - 0.28)])
    p.line("marble", y - 0.228, arch, 0.133, 8)
    if not p.hall.damaged:
        p.line("jade", y - 0.314, [(a, b - 0.038) for a, b in arch], 0.058, 6)
        p.line("ochre", y - 0.314, [(a, b + 0.07) for a, b in arch], 0.033, 5)
        if style == "brow":
            relief.brow(p, x, y, z)
        else:
            palmette(p, x, y - 0.18, z - 0.085, 0.66, height * 0.91, "ochre", 7)
        for s in SIDES:
            if style == "brow":
                p.scroll(x + s * 0.112, y - 0.251, z - 0.091, s * 0.617, 0.244, "jade", 0.049, 8)
                p.scroll(x + s * 0.112, y - 0.292, z - 0.091, s * 0.617, 0.244, "ochre", 0.015, 8)
                p.leaf(
                    "jadeLight",
                    x + s * 0.27,
                    y - 0.172,
                    z - 0.045,
                    s * 0.315,
                    0.278,
                    0.071,
                    s * 0.048,
                )
            elif style == "pediment":
                p.scroll(x + s * 0.136, y - 0.206, z - 0.079, s * 0.651, 0.244, "jade", 0.045)
                p.leaf(
                    "jadeLight",
                    x + s * 0.339,
                    y - 0.164,
                    z + 0.018,
                    s * 0.41,
                    0.151,
                    0.061,
                    s * 0.031,
                )
            else:
                p.scroll(x + s * 0.15, y - 0.206, z - 0.03, s * 0.72, 0.29, "jade", 0.052)
                p.leaf(
                    "jadeLight", x + s * 0.37, y - 0.174, z + 0.07, s * 0.81, 0.199, 0.089, s * 0.08
                )
                p.scroll(
                    x + s * (half - 0.15), y - 0.264, z - 0.49, s * 0.30, 0.39, "marble", 0.078
                )
    else:
        p.face("worn", x, y - 0.116, z - 0.15, 0.34, 0.17, 0.28, 0.038)
        if p.hall.rng.random() < 0.81:
            palmette(p, x, y - 0.145, z - 0.086, 0.58, height * 0.728, "ruinLight", 5)
        for s in SIDES:
            if p.hall.rng.random() < 0.65:
                p.scroll(x + s * 0.087, y - 0.152, z - 0.101, s * 0.584, 0.289, "ruin", 0.056, 3)


def window(hall, key, x, y, lo, w, hi, style):
    p = Part(hall, key)
    surround(p, x, y, lo, w, hi)
    head(p, x, y, hi + 0.165, w, style)
    for s in SIDES:
        p.face("marble", x + s * (w * 0.5 + 0.11), y, hi - 0.04, 0.387, 0.295, 0.268, 0.028)
        if lo > DECK and not hall.damaged:
            p.face("trim", x + s * 0.41 * w, y, lo - 0.452, 0.165, 0.22, 0.275, 0.015)
    if lo < 1:
        p.face("limestone", x, y, 0.0, w + 0.598, 0.356, 0.14, 0.018)
    if lo > DECK + 1 and not hall.damaged:
        p.flower(x, y - 0.089, lo - 0.51, 0.24, "ochre", 6)
        for s in SIDES:
            p.scroll(x + s * 0.027, y - 0.055, lo - 0.59, s * 0.53, 0.246, "marble", 0.073)
    p.emit()


def knocker(p, x, y, z):
    # The plate, ball, lugs and hanging ring are separate solids. This is an
    # interpretation of the small round fittings, not a museum object copy.
    p.rod(
        "bronze",
        [(x, y + 0.017, z), (x, y - 0.019, z), (x, y - 0.043, z)],
        [0.134, 0.138, 0.111],
        16,
        (1, 0, 0),
    )
    relief.rosette(p, x, y - 0.047, z, 0.119)
    p.rod(
        "bronzeLight",
        [(x, y - d, z) for d in (0.098, 0.108, 0.119)],
        [0.048, 0.053, 0.046],
        16,
        (1, 0, 0),
    )
    p.rod(
        "bronze",
        [(x, y - 0.051, z), (x, y - 0.103, z), (x, y - 0.13, z)],
        [0.045, 0.050, 0.031],
        12,
        (1, 0, 0),
    )
    p.line(
        "gold",
        y - 0.106,
        [(x + 0.098 * sin(tau * i / 36), z - 0.104 + 0.115 * cos(tau * i / 36)) for i in range(37)],
        0.016,
        10,
    )


def medallion(p, x, y, z):
    """Shallow gilt metalwork seated across the lattice bars."""
    outline = []
    for i in range(65):
        a = tau * i / 64
        r = 1 - 0.066 * cos(8 * a)
        outline.append((x + 0.373 * r * sin(a), z + 0.412 * r * cos(a)))
    p.line("bronzeLight", y - 0.073, outline, 0.023, 6)
    p.line("gold", y - 0.092, outline, 0.010, 6)
    relief.inlay(p, x, y - 0.074, z)
    relief.rosette(p, x, y - 0.076, z, 0.121)
    for i in range(4):
        a = tau * i / 4
        for s in SIDES:
            path = bezier(
                [
                    (0.0, 0.089),
                    (0.137, 0.134),
                    (0.164, 0.301),
                    (0.065, 0.301),
                    (-0.019, 0.301),
                    (-0.004, 0.169),
                    (0.051, 0.212),
                ],
                8,
            )
            p.line(
                "ochre",
                y - 0.067,
                [
                    (x + s * u * cos(a) - v * sin(a), z + s * u * sin(a) + v * cos(a))
                    for u, v in path
                ],
                [0.008 + 0.009 * sin(pi * j / 19 + 0.33) for j in range(len(path))],
                7,
            )
        p.leaf("gold", x, y - 0.067, z, -sin(a) * 0.233, cos(a) * 0.233, 0.029)
    p.rod(
        "gold",
        [(x, y - 0.036, z), (x, y - 0.116, z), (x, y - 0.131, z)],
        [0.032, 0.021, 0.011],
        9,
        (1, 0, 0),
    )


def lacquer_leaf(p, side, base, width, height):
    """Twin lattice doors with recessed stiles and four moulded panels."""
    x = side * (width + 0.018) / 2
    y = WALL + 0.165
    p.box("timber", x, y + 0.067, base, width, 0.135, height)
    p.frame("lacquer", x, y + 0.003, base, width, height, 0.114, 0.139)
    p.frame("gold", x, y - 0.133, base + 0.048, width - 0.096, height - 0.096, 0.019, 0.015)
    opening = width - 0.215
    # Deep lower panels and a thin brass fillet at the face of each stile.
    for lo, h in ((0.112, 0.72), (0.856, 0.43), (height - 0.56, 0.46)):
        p.face("wood", x, y, base + lo, opening, 0.047, h)
        p.frame("lacquer", x, y - 0.038, base + lo, opening, h, 0.069, 0.084)
        p.frame("ochre", x, y - 0.043, base + lo + 0.072, opening - 0.144, h - 0.144, 0.027, 0.044)
        cz = base + lo + h / 2
        relief.rosette(p, x, y - 0.072, cz, min(0.151, h * 0.25))
        if h > 0.5:
            relief.raised_frame(
                p, "bronzeLight", x, y - 0.042, cz, opening - 0.248, h - 0.248, 0.094, 0.014, 0.026
            )
        for s in SIDES:
            p.scroll(
                x + s * 0.04, y - 0.064, cz - h * 0.11, s * 0.31, 0.23 * h, "bronzeLight", 0.021, 6
            )
            p.leaf("ochre", x + s * 0.081, y - 0.052, cz, s * 0.305, -0.025, 0.045, -0.056 * s)
    lo = base + 1.315
    hi = base + height - 0.58
    h = hi - lo
    p.face("glass", x, y, lo, opening, 0.019, h)
    p.frame("lacquer", x, y - 0.022, lo, opening, h, 0.060, 0.11)
    p.frame("bronzeLight", x, y - 0.100, lo + 0.048, opening - 0.096, h - 0.096, 0.014, 0.029)
    # Thin the bars as the lattice becomes finer. Both axes keep the light
    # area of the grille close to the old eight-by-fifteen working draft.
    for i in range(1, 12):
        u = x + (opening - 0.12) * (i / 12 - 0.5)
        relief.glazing_bar(
            p, u, y - 0.036, lo + h / 2, 0.019 if i == 6 else 0.013, 0.041, h - 0.087
        )
    for i in range(1, 22):
        v = lo + 0.06 + (h - 0.12) * i / 22
        relief.glazing_bar(p, x, y - 0.033, v, opening - 0.087, 0.035, 0.0145)
    # The engraving distinguishes a pair of roundels on each grille. Their
    # interior flower, fillets and curls are newly drawn, not legible motifs.
    for centre in (lo + h * 0.283, lo + h * 0.717):
        medallion(p, x, y, centre)
    for t in SIDES:
        p.scroll(x, y - 0.071, lo + h * 0.5, t * 0.36, t * 0.157, "gold", 0.020, 6)
    for dz, direction in ((lo + 0.087, 1), (hi - 0.087, -1)):
        for s in SIDES:
            p.scroll(x + s * 0.105, y - 0.072, dz, s * 0.304, direction * 0.144, "ochre", 0.023, 5)
    knocker(p, x - side * (width / 2 - 0.17), y - 0.096, base + 1.088)
    for shift in (0.21, 0.70, 1.31, 2.3, 3.31, height - 0.21):
        u = x + side * (width / 2 - 0.058)
        p.rod(
            "gold",
            [(u, y - 0.137, base + shift), (u, y - 0.168, base + shift)],
            [0.029, 0.017],
            10,
            (1, 0, 0),
        )


def door(hall):
    p = Part(hall, "great_door", "facade.door")
    width = 2.76
    bottom = DECK + 0.102
    top = 9.56
    p.box("stone", 0, WALL + 0.052, DECK, width + 0.32, 0.561, 0.102, 0.019)
    p.frame("stone", 0, WALL + 0.016, bottom - 0.38, width + 0.78, top - bottom + 0.76, 0.38, 0.32)
    p.frame(
        "marble", 0, WALL - 0.294, bottom - 0.229, width + 0.57, top - bottom + 0.519, 0.229, 0.132
    )
    if not hall.damaged:
        p.frame(
            "jade",
            0,
            WALL - 0.399,
            bottom - 0.105,
            width + 0.468,
            top - bottom + 0.331,
            0.105,
            0.062,
        )
        p.frame(
            "ochre",
            0,
            WALL - 0.453,
            bottom - 0.048,
            width + 0.428,
            top - bottom + 0.242,
            0.022,
            0.021,
        )
        p.frame(
            "trim",
            0,
            WALL - 0.305,
            bottom - 0.109,
            width + 0.231,
            top - bottom + 0.218,
            0.045,
            0.061,
        )
        # A backing strip closes the meeting stiles, including the axial pick ray.
        p.box("timber", 0, WALL + 0.354, bottom, 0.117, 0.142, top - bottom)
        # A narrow bead-and-reel moulding on the jambs and lintel.
        for side in SIDES:
            lacquer_leaf(p, side, bottom, (width - 0.014) / 2, top - bottom)
            for i in range(20):
                relief.reel(p, side * 1.544, WALL - 0.466, bottom + 0.294 + i * 0.196, 0, 0.196)
        for j in range(14):
            relief.reel(p, 0.188 * j - 1.316, WALL - 0.466, top + 0.155, 0.188, 0)
    p.face("trim", 0, WALL - 0.24, top + 0.30, width + 0.96, 0.24, 0.165, 0.022)
    p.face("marble", 0, WALL - 0.29, top + 0.465, width + 1.04, 0.27, 0.082, 0.018)
    for s in SIDES:
        p.face("trim", s * 1.622, WALL, top - 0.011, 0.523, 0.45, 0.32, 0.052)
        if not hall.damaged:
            relief.rosette(p, s * 1.61, WALL - 0.455, top + 0.14, 0.146, 7, "ochre", "trim")
            relief.plinth(p, "stone", s * 1.63, WALL - 0.29, DECK, 0.55, 0.58, 0.31, 0.017)
            relief.plinth(p, "trim", s * 1.63, WALL - 0.305, DECK + 0.31, 0.63, 0.61, 0.12, 0.026)
    p.emit()


def porch(hall):
    if hall.damaged:
        doorcase.fragments()
        return
    p = Part(hall, "portico", "facade.door")
    # The forward canopy is borne by the columns, with a coffered soffit.
    relief.plinth(p, "marble", 0, 18.52, 10.875, 6.12, 3.48, 0.454, 0.028)
    relief.plinth(p, "stone", 0, 18.49, 11.25, 6.38, 3.7, 0.142, 0.018)
    relief.plinth(p, "trim", 0, 18.46, 11.38, 6.58, 3.84, 0.151, 0.034)
    p.box("wood", 0, 18.28, 10.854, 3.20, 2.52, 0.045)
    for i in range(3):
        for j in range(2):
            x = (i - 1) * 1.02
            y = 17.69 + j * 1.16
            relief.soffit(p, x, y, 10.84)
    outline = bezier(
        [
            (0, 10.07),
            (0.66, 10.07),
            (1.72, 10.35),
            (1.04, 10.94),
            (0.85, 11.08),
            (0.47, 11.21),
            (0.5, 11.65),
        ],
        8,
    )
    relief.pendant(p, [(-u, v) for u, v in outline[1:][::-1]] + outline)
    for s in SIDES:
        p.frame("marble", s * COLUMNS, 16.755, 10.956, 1.025, 0.334, 0.057, 0.145)
        relief.rosette(p, s * COLUMNS, 16.717, 11.121, 0.122, 7, "ochre", "trim")
    p.emit()


def lunette_opening(p, x, y, frame):
    """Lobed upper opening with four rebates, cut through the backing plate."""
    upper = bezier(
        [
            (x - 0.767, 12.738),
            (x - 0.325, 12.738),
            (x - 0.358, 13.126),
            (x, 13.126),
            (x + 0.358, 13.126),
            (x + 0.325, 12.738),
            (x + 0.767, 12.738),
        ],
        7,
    )
    lower = bezier(
        [
            (x - 0.767, 11.956),
            (x - 0.482, 11.966),
            (x - 0.664, 11.807),
            (x - 0.374, 11.807),
            (x - 0.211, 11.807),
            (x - 0.175, 11.974),
            (x, 11.974),
            (x + 0.175, 11.974),
            (x + 0.211, 11.807),
            (x + 0.374, 11.807),
            (x + 0.664, 11.807),
            (x + 0.482, 11.966),
            (x + 0.767, 11.956),
        ],
        4,
    )
    p.slab(
        "stone",
        y + 0.003,
        0.659,
        frame
        + [(x + 1.74, 12.845), (x + 0.767, 12.845)]
        + upper[::-1]
        + [(x - 0.767, 12.845), (x - 1.74, 12.845)],
    )
    p.slab("stone", y + 0.004, 0.651, lower + [(x + 0.767, 11.686), (x - 0.767, 11.686)])
    shape = upper + lower[::-1] + [upper[0]]
    p.line("trim", y - 0.019, shape, 0.072, 7)
    if not p.hall.damaged:
        import attic

        attic.sash(p, x, y + 0.14)
        p.line("ochre", y - 0.077, shape, 0.034, 5)


def crown(hall):
    """The raised centre, with one high cartouche between two glazed lunettes."""
    p = Part(hall, "crown", "facade.roof")
    arch = bezier(
        [
            (-2.15, 13.10),
            (-1.57, 13.1),
            (-1.12, 13.66),
            (-0.694, 14.255),
            (-0.463, 14.57),
            (0.463, 14.57),
            (0.694, 14.255),
            (1.12, 13.66),
            (1.57, 13.1),
            (2.15, 13.10),
        ],
        6 if hall.damaged else 11,
    )
    if hall.damaged:
        # H shows a low, nearly level break at the centre of the coping.
        arch = [(u, min(13.55, 13.12 + 0.40 * (z - 13.1))) for u, z in arch]
    front = 16.94
    p.slab("stone", front, 0.67, arch + [(2.15, 11.48), (-2.15, 11.48)])
    p.box("limestone", 0, 18.93, 11.52, 4.12, 3.08, 1.46)
    p.line("trim", front - 0.05, arch, 0.155, 8)
    p.line("marble", front - 0.085, [(u, z - 0.25) for u, z in arch], 0.086)
    if not hall.damaged:
        p.line("ochre", front - 0.18, [(u, z - 0.04) for u, z in arch], 0.079)
        p.box("marble", 0, 17.29, 14.38, 1.27, 0.93, 0.16, 0.033)
        p.box("ochre", 0, 17.29, 14.54, 1.09, 0.80, 0.098, 0.028)
        import attic

        attic.bouquet(p, 0, 17.05, 14.62)
        attic.coping(p, front, arch)
        attic.cartouche(p, 16.60)
    for s in SIDES:
        # Side fields between the shaped centre and the corner finials.
        centre = s * 1.419
        if hall.damaged:
            p.frame("trim", centre, front + 0.011, 11.779, 1.133, 1.02, 0.128, 0.133)
        else:
            relief.raised_frame(
                p, "trim", centre, front + 0.011, 12.289, 1.133, 1.02, 0.198, 0.096, 0.133
            )
            attic.knot(p, centre + s * 0.095, front, 12.289, 0.861, wide=True)
    if hall.damaged:
        doorcase.build()
        doorcase.frieze()
    # The return between the deep central bay and the two flanking bays is
    # visible from the curved stairs. It carries a stack of moulded plinths.
    for s in SIDES:
        x = s * COLUMNS
        p.box("stone", x, 18.58, 11.49, 0.785, 3.433, 1.65)
        p.box("marble", x, 18.792, 11.58, 0.871, 2.966, 0.124, 0.024)
        p.box("trim", x, 18.781, 12.94, 0.909, 2.963, 0.165, 0.019)
        for k in range(3):
            v = 17.816 + k * 0.893
            p.box("limestone", x + s * 0.407, v, 11.799, 0.068, 0.666, 1.057, 0.019)
            p.box("marble", x + s * 0.424, v, 11.843, 0.069, 0.587, 0.969, 0.021)
            if not hall.damaged:
                relief.raised_frame(
                    p, "trim", x + s * 0.453, v, 12.327, 0.513, 0.885, 0.064, 0.038, 0.027, side=s
                )
        p.frame("marble", x, 16.91, 11.59, 0.697, 1.495, 0.075, 0.156)
        if not hall.damaged:
            attic.pier(p, x, 16.850)
        p.box("trim", x, 17.265, 13.12, 1.024, 1.106, 0.166, 0.024)
        if not hall.damaged:
            attic.finial(p, x, 17.265, 13.286, 1.722)
    p.emit()
    for s in SIDES:
        p = Part(hall, f"lunette.{s}", "facade.roof")
        x = s * 4.63
        y = 19.69
        p.box("marble", s * 4.845, 19.982, 11.37, 4.47, 0.749, 0.181, 0.015)
        p.box("stone", s * 4.845, 20.064, 11.55, 4.41, 0.75, 0.154)
        for sign in SIDES:
            p.face("stone", x + sign * 1.497, y + 0.672, 11.704, 1.462, 0.672, 1.182)
            p.frame("marble", x + sign * 1.187, y + 0.003, 11.75, 0.578, 1.06, 0.078, 0.154)
        frame = bezier(
            [
                (x - 1.74, 12.92),
                (x - 1.21, 12.92),
                (x - 1.20, 12.9),
                (x - 0.79, 13.238),
                (x - 0.375, 13.59),
                (x + 0.375, 13.59),
                (x + 0.79, 13.238),
                (x + 1.20, 12.9),
                (x + 1.21, 12.92),
                (x + 1.74, 12.92),
            ],
            5 if hall.damaged else 8,
        )
        lunette_opening(p, x, y, frame)
        p.line("trim", y - 0.048, frame, 0.107, 7)
        if not hall.damaged:
            p.line("ochre", y - 0.134, frame, 0.067)
            attic.gable(p, x, y, frame)
            for t in SIDES:
                attic.knot(p, x + t * 1.187, y, 12.286, 0.742)
        col = s * 6.571
        p.box("stone", col, y + 0.24, 11.54, 0.811, 0.834, 1.409)
        p.box("trim", col, y + 0.24, 12.941, 1.046, 1.096, 0.177, 0.031)
        p.frame("marble", col, y - 0.146, 11.602, 0.703, 1.256, 0.085, 0.148)
        if not hall.damaged:
            attic.drop(p, col, y - 0.239)
            attic.finial(p, col + s * 0.063, y + 0.041, 13.11, 1.625, outer=True)
            attic.round_vessel(p, col - s * 0.307, y + 0.502, 13.11)
        else:
            # H resolves an uneven, broad stepped silhouette on the right.
            # Branches obscure the left. Avoid reconstructing an intact vase.
            h = 0.89 if s > 0 else 0.76
            p.box("worn", col, y + 0.25, 13.10, 0.88, 0.83, 0.189, 0.028)
            profile = [
                (0, 0.336),
                (0.12, 0.414),
                (0.19, 0.414),
                (0.22, 0.353),
                (0.37, 0.342),
                (0.59, 0.271),
                (0.68, 0.243),
            ]
            profile += [(0.78, 0.18), (1, 0.126)] if s > 0 else [(1, 0.093)]
            sections = []
            for t, radius in profile:
                section = ring((col - s * 0.061 * t, y + 0.25, 13.28 + h * t), radius, 9)
                sections.append(
                    [(a, b, c + t * 0.034 * sin(4 * i + s)) for i, (a, b, c) in enumerate(section)]
                )
            p.loft("ruin", sections)
        p.emit()


def roof_face(p, a, b, top_a, top_b, rise, course_count, front):
    """Hipped roof in eave coordinates. End courses meet the hip one by one."""
    rng = p.hall.rng
    length = (b - a).length
    ridge = (top_b - top_a).length
    run = (a + b - top_a - top_b).length / 2
    v = (b - a).normalized()
    end = (a + b) / 2
    up = (top_a + top_b - a - b).normalized()
    ref = tuple(v)

    def pos(s, t):
        camber = (0.205 * abs(2 * s / length) ** 3) * (1 - t) ** 2
        z = rise * (0.70 * t + 0.30 * t * t) + camber
        return end + v * s + up * (t * run) + Vector((0, 0, z))

    def limit(s):
        return min(1.0, max(0.00024, (length - abs(2 * s)) / (length - ridge)))

    spacing = length / course_count
    for i in range(course_count):
        s = (i - (course_count - 1) / 2) * spacing
        hi = limit(s)
        # The deep central roof covers the middle eave from front to back.
        # Keep the supporting plane and omit fully buried tile strips.
        if p.name == "roof.middle" and front and abs(s) < 6.65:
            continue
        if p.hall.damaged:
            # In H the strips immediately beside the raised centre read as
            # runs of tiles. Preserve groups of courses, not isolated spikes.
            # Keep the existing random sequence for the adjacent walls.
            missing = rng.random() < 0.195
            jitter = 0.0
            if not missing:
                jitter = rng.uniform(-0.014, 0.014)
                color = rng.choice(("worn", "worn", "ruin", "ashlar"))
            elif p.name != "roof.middle":
                continue
            else:
                color = "worn"
            if p.name == "roof.middle":
                extent = 0.51 if s > 0 else 0.45
                if abs(s) > 12.3:
                    extent = 0.29
                hi = min(hi, extent + jitter + 0.027 * sin(i / 3))
            else:
                hi = min(hi, 0.26 + 0.054 * sin(i * 0.34) + jitter)
        segments = max(1, ceil(hi * (5 if front else 2)))
        # Half-round ridges alternate with broad, lower pan tiles. Each course
        # is one strip, avoiding thousands of individual roof-tile objects.
        samples = [
            (-0.504, 0.006),
            (-0.214, 0.012),
            (-0.155, 0.075),
            (0, 0.097),
            (0.155, 0.075),
            (0.214, 0.012),
            (0.504, 0.006),
        ]
        if not front:
            samples = [(-0.504, 0.012), (0, 0.083), (0.504, 0.012)]
        rows = []
        for j in range(segments + 1):
            for u, dz in samples:
                off = max(1e-4 - length / 2, min(length / 2 - 1e-4, s + u * spacing))
                t = (min(hi, limit(off)) if p.hall.damaged else limit(off)) * j / segments
                rows.append(tuple(pos(off, t) + Vector((0, 0, dz))))
        n = len(samples)
        quads = [(k, k + 1, k + 1 + n, k + n) for k in range(n * segments) if (k + 1) % n]
        if not p.hall.damaged:
            color = rng.choices(("jade", "jadeLight", "jadeDark"), weights=(0.847, 0.037, 0.116))[0]
        else:
            # Close the cut edges and the underside of each surviving strip.
            # The underside is a shallow chord between its two broken ends.
            last = n * segments
            bottom = len(rows)
            back = bottom + n
            for j in (0, last):
                rows.extend((x, y, z - 0.136) for x, y, z in rows[j : j + n])
            for k in range(n - 1):
                a, b, c = last + k, bottom + k, back + k
                quads.extend(((k, b, b + 1, k + 1), (a, a + 1, c + 1, c), (b, c, c + 1, b + 1)))
            left = tuple(range(0, last + 1, n)) + (back, bottom)
            quads.extend((left, tuple(k + n - 1 for k in reversed(left))))
        p.surface(color, rows, quads)
        if front:
            centre = pos(s, 0)
            p.rod(color, [centre - up * 0.115, centre + up * 0.081], [0.098, 0.093], 8, ref)
            if i % 2 == 0 and not p.hall.damaged:
                p.rod("ochre", [centre - up * 0.146, centre - up * 0.099], 0.047, 8, ref)
    if not p.hall.damaged:
        # Underside closes the eave and the hip. Extend behind the ridge to
        # prevent a dark hairline where the tile courses meet.
        eave = [tuple(pos((i / 8 - 0.5) * length, 0)) for i in range(9)]
        p.rod("jadeDark", eave, 0.116, 7, tuple(up))
        p.rod(
            "ochre",
            [tuple(pos((i / 8 - 0.5) * length, 0) - Vector((0, 0, 0.103))) for i in range(9)],
            0.041,
            6,
            tuple(up),
        )
        hip = [
            tuple(pos(-(length + (ridge - length) * j / 8) / 2, j / 8) + Vector((0, 0, 0.112)))
            for j in range(9)
        ]
        p.rod("ochre", hip, 0.142, 9, ref)
        p.rod("jade", [tuple(Vector(q) + Vector((0, 0, 0.134))) for q in hip], 0.063, 7, ref)


def hip_roof(hall, name, x, front, rear, width, z, rise, ridge):
    p = Part(hall, name, "facade.roof")
    cy = (front + rear) / 2
    corners = [Vector(v) for v in rectangle(x, cy, z, width, rear - front)]
    axis = [Vector((x + s * ridge * 0.5, cy, z)) for s in (-1, 1, 1, -1)]
    if not hall.damaged:
        p.box("shadow", x, cy, z - 0.214, width, rear - front, 0.213)
        p.loft(
            "jadeDark",
            [
                rectangle(x, cy, z - 0.206, width - 0.091, rear - front - 0.091),
                rectangle(x, cy, z + rise - 0.232, ridge, 0.081),
            ],
        )
        p.rod(
            "ochre", [(x + s * (ridge / 2 + 0.114), cy, z + rise + 0.087) for s in SIDES], 0.178, 10
        )
        p.rod(
            "jade", [(x + s * (ridge / 2 + 0.078), cy, z + rise + 0.228) for s in SIDES], 0.079, 8
        )
        if x:
            from hip_relief import wing

            wing(p, x, front, cy, width, z, rise, ridge)
        else:
            for s in SIDES:
                xx = x + s * ridge / 2
                p.scroll(xx, cy, z + rise + 0.11, s * 0.41, 0.446, "ochre", 0.082)
    else:
        # A broken strip of eave tiles remains. No complete ridge is shown.
        p.box("worn", x, front + 0.942, z - 0.116, width - 0.156, 1.775, 0.12)
        # Curved bed under the surviving short tile courses. A narrow strip
        # at the eaves follows their sweep and supports the lifted corners.
        for i in range(round(width / 0.94)):
            step = width / round(width / 0.94)
            u = (i + 0.5) * step / width
            h = 0.203 * abs(2 * u - 1) ** 3
            p.box(
                "worn",
                x + width * (u - 0.5),
                front + 0.226,
                z - 0.097,
                step - 0.004,
                0.339,
                0.112 + h,
                0.015,
            )
        eaves = [
            (x + width * (i / 24 - 0.5), front + 0.014, z - 0.049 + 0.205 * abs(i / 12 - 1) ** 3)
            for i in range(25)
        ]
        p.rod("worn", eaves, 0.084, 7)
        for i in range(round(width / 0.65)):
            p.box(
                "timber",
                x + width * ((i + 0.5) / round(width / 0.65) - 0.5),
                front + 0.62,
                z - 0.048,
                0.112,
                1.42,
                0.122,
            )
    for i in range(4 if not hall.damaged else 1):
        j = (i + 1) % 4
        a, b = corners[i], corners[j]
        front_side = i == 0 or (i == 1 and x < 0) or (i == 3 and x > 0)
        count = round((b - a).length / (0.266 if front_side else 0.419))
        roof_face(p, a, b, axis[i], axis[j], rise, count, front_side)
    p.emit()


def shell(hall):
    """Walls, deep reveals and unvisited returns. Two side wings stand back."""
    p = Part(hall, "masonry")
    centre_openings = [(0, 2.76, DECK, 9.56)] + [(side * 4.34, 1.66, 6.53, 9.58) for side in SIDES]
    wall(p, -CORE, CORE, WALL, 0.74, DECK, 10.48, centre_openings)
    p.box("granite", 0, 24.38, -0.17, 14.045, 8.829, 0.199, 0.019)
    p.box("stone", 0, 24.28, 0, 13.871, 8.54, DECK)
    if not hall.damaged:
        p.box("shadow", 0, 25.832, 10.282, 13.87, 10.508, 0.216)
    # The empty centre in H reveals a second, more distant silhouette.
    if hall.damaged:
        # A limited second plane catches light through the missing covering.
        # It records the silhouette visible in H, not a surveyed inner room.
        p.box("worn", 0, 30.24, 0, 13.812, 3.48, DECK)
        p.box("timber", 0, 22.206, 9.734, 13.82, 0.348, 0.511)
        p.box("worn", 0, 22.252, 10.204, 13.92, 0.611, 0.206, 0.046)
        for s in SIDES:
            p.box("ruin", s * 4.974, 27.986, DECK, 4.085, 0.619, 4.54)
            p.box("worn", s * 3.146, 27.805, DECK, 0.62, 0.657, 4.683, 0.058)
            p.box("ruinLight", s * 3.146, 27.795, 9.621, 0.744, 0.832, 0.183, 0.037)
            p.box("worn", s * 4.693, 27.968, 9.695, 3.377, 0.702, 0.336, 0.061)
            p.box("worn", s * 5.429, 27.979, 10.016, 1.923, 0.577, 0.211, 0.028)
            for j in range(7):
                p.box(
                    "ruinLight" if j % 4 else "worn",
                    s * 3.14,
                    27.345,
                    5.606 + j * 0.5,
                    0.613,
                    0.282,
                    0.482,
                    0.023,
                )
        doorcase.beyond()
        # Keep the sky off the bottom of the side apertures in oblique views.
        for s in SIDES:
            p.box("ruin", s * 6.712, 26.09, DECK, 0.412, 10.733, 4.991)
            p.box("timber", s * 5.02, 25.09, 10.076, 0.147, 8.933, 0.202)
            p.box("worn", s * 4.134, 22.948, DECK, 0.401, 0.527, 2.61, 0.067)
            p.rod(
                "timber", [(s * 3.704, 22.819, DECK + 0.049), (s * 4.264, 23.084, 8.624)], 0.096, 5
            )
            p.rod(
                "timber",
                [(s * 2.844, 27.828, DECK + 0.101), (s * 1.611, 24.255, DECK + 0.087)],
                0.124,
                5,
            )
            for i in range(4):
                p.box("ruin", s * (3.3 + 0.63 * i), 22.097, 9.6, 0.155, 0.992, 0.357, 0.036)
    else:
        p.box("shadow", 0, 29.962, DECK, 13.59, 0.48, 5.24)
    p.emit()
    entablature(
        hall, "central_cornice", 0, WALL, EAVES - 0.945, 14.117, 1.706 if hall.damaged else 11.341
    )
    for s in SIDES:
        side = Part(hall, f"wing.{s}")
        side_wall(side, s * CORE, 20.05, 3.27, 10.48)
        side_wall(side, s * HALF_WIDTH, 22.667, 8.97, 10.486)
        for a, b, y, lo, w, hi, style, axes in [
            (CORE, WING, 23.11, 6.207, 1.632, 9.227, "arch", [9.07, 12.875]),
            (WING, HALF_WIDTH, 22.627, 5.48, 1.685, 9.277, "pediment", [17.648, 20.885]),
        ]:
            wing = a == WING
            centre = s * (a + b) / 2
            wall(
                side,
                *sorted((s * a, s * b)),
                y,
                0.585,
                DECK,
                10.472,
                [(s * u, w, lo, hi) for u in axes],
            )
            low_y = 20.566 if wing else y + 0.128
            apertures = [(s * u, 1.795, 0.355, 3.61) for u in axes]
            wall(side, *sorted((s * a, s * b)), low_y, 0.673, 0, 4.49, apertures)
            side.box(
                "granite",
                centre,
                (low_y + 27.64) / 2 - 0.173,
                -0.17,
                b - a + 0.06,
                27.64 - low_y + 0.571,
                0.201,
                0.022,
            )
            side.box("limestone", centre, low_y + 0.417, 0, b - a, 0.938, 0.34, 0.032)
            side.box("shadow", centre, 27.981, 0, b - a, 0.359, 10.38)
            if hall.damaged:
                side.box("shadow", centre, (low_y + 28) / 2, -0.18, b - a, 28 - low_y, 0.231)
            side.box(
                "shadow", centre, (low_y + 31.543) / 2, 4.462, b - a, 31.543 - low_y, DECK - 4.476
            )
            side.box("shadow", centre, (y + 31.211) / 2, 10.37, b - a, 31.211 - y, 0.12)
            if wing:
                ledge(side, centre, 25.997, 4.492, b - a, 11.005, 0.708)
                for wall_x in (a + 0.266, b - 0.266):
                    side.box("stone", s * wall_x, 24.027, 0, 0.552, 6.878, 4.5)
                side.box("stone", s * (a + 0.21), 23.029, DECK, 0.46, 0.841, 5.21)
                balustrade(
                    side, (s * (a + 0.286), 20.514), (s * (b - 0.254), 20.514), DECK, 19, True
                )
                balustrade(
                    side, (s * (a + 0.286), 20.514), (s * (a + 0.286), 22.441), DECK, 4, omit=(0,)
                )
                if not hall.damaged:
                    urn(side, s * (b - 0.254), 20.514, DECK + 1.09, 0.65)
            else:
                ledge(side, centre, 25.849, 4.476, b - a, 5.41, 0.724)
            for u in axes:
                window(hall, f"upper.{s}.{u}", s * u, y, lo, w, hi, style)
                window(hall, f"lower.{s}.{u}", s * u, low_y, 0.355, 1.795, 3.61, "flat")
                for edge in SIDES:
                    # A single wide pier separates the two close-set apertures.
                    if wing and 17.9 < u + edge * 1.441 < 20.6:
                        continue
                    rustication(side, s * (u + edge * 1.441), low_y, 0.432)
            if wing:
                rustication(side, s * sum(axes) / 2, low_y, 0.789)
            entablature(
                hall,
                f"frieze.{s}.{a}",
                centre,
                y,
                EAVES - 0.949 - (0.028 if wing else 0.091),
                b - a,
                31.64 - y,
            )
        if not hall.damaged:
            palmette(side, s * 19.247, 22.516, 8.11, 0.901, 1.188, "jade", 7)
            palmette(side, s * 11.019, 23.022, 8.01, 0.946, 1.203, "ochre", 7)
            for x, y in ((19.247, 22.50), (11.019, 23.0)):
                # A bracket and bulb support the central relief at the wall.
                side.face("stone", s * x, y + 0.154, 8.123, 0.849, 0.224, 0.094, 0.018)
                side.face("trim", s * x, y + 0.154, 8.211, 0.77, 0.192, 0.087, 0.026)
                side.lathe(
                    "stone",
                    s * x,
                    y + 0.037,
                    7.716,
                    [(0, 0.042), (0.163, 0.126), (0.249, 0.112), (0.421, 0.192)],
                    8,
                )
                side.flower(s * x, y - 0.053, 7.954, 0.241, "trim", 6)
        side.emit()
        window(hall, f"central_window.{s}", s * 4.34, WALL, 6.53, 1.66, 9.58, "brow")
        for i, (x, y, w) in enumerate(
            (
                (2.093, 20, 0.597),
                (5.926, 20, 0.515),
                (6.588, 20, 0.543),
                (7.474, 23.11, 0.504),
                (14.392, 23.11, 0.546),
                (15.449, 22.627, 0.593),
                (16.156, 22.627, 0.519),
                (22.318, 22.627, 0.523),
                (23.083, 22.627, 0.588),
            )
        ):
            pilaster(hall, f"pilaster.{s}.{i}", s * x, y, DECK, 10.418, w)
        # Different centre and wing roofs follow the changes in depth.
        hip_roof(hall, f"roof.wing.{s}", s * 19.295, 21.90, 32.41, 9.797, 11.444, 2.321, 1.31)
    hip_roof(hall, "roof.middle", 0, 22.438, 32.22, 30.924, 11.348, 1.535, 23.52)
    hip_roof(hall, "roof.centre", 0, 19.387, 31.95, 14.704, 11.46, 2.164, 7.502)


def fragments(hall):
    """Detached chips, confined to top faces. No inferred event animation."""
    p = Part(hall, "remnants")
    rng = Random(1873)
    zones = [
        (0, 17.47, 12.58, 4.05, 97),
        (0, 22.021, 11.82, 3.417, 91),
        (-19.3, 21.6, 7.95, 1.241, 35),
        (19.3, 21.6, 7.95, 1.241, 29),
    ]
    for x, y, w, d, count in zones:
        for _ in range(count):
            dx = x + w * (rng.random() - 0.5)
            dy = y + d * (rng.random() - 0.5)
            u = abs(dx)
            small = dy < 20 and (u < 1.63 or (u < 4.31 and dy < 16.71))
            if abs(u - COLUMNS) < 0.921 and abs(dy - PORCH) < 0.909:
                continue
            scale = 0.015 + rng.random() ** 3 * (0.058 if small else 0.292)
            chips = rng.randint(3, 6)
            yaw = rng.uniform(0, tau)
            pts = [
                (
                    dx + scale * rng.uniform(0.51, 1.35) * cos(yaw + i * tau / chips),
                    dy + scale * 0.92 * sin(yaw + i * tau / chips),
                )
                for i in range(chips)
            ]
            p.loft(
                rng.choice(["brick", "worn", "ruinLight", "worn", "ashlar", "ruin"]),
                [
                    [(u, v, DECK - 0.006) for u, v in pts],
                    [
                        (
                            u + (dx - u) * 0.38,
                            v + (dy - v) * 0.33,
                            DECK + scale * rng.uniform(0.093, 0.79),
                        )
                        for u, v in pts
                    ],
                ],
            )
    p.emit()


class Hall:
    def __init__(self, phase):
        if phase not in ("qing", "photo"):
            raise ValueError(f"No intact west facade for {phase!r}")
        self.phase = phase
        self.damaged = phase == "photo"
        self.rng = Random(1873 if self.damaged else 1786)


def build(phase):
    """Append the west façade only. The caller owns phase changes and export."""
    hall = Hall(phase)
    landing(hall)
    shell(hall)
    for side in SIDES:
        column(hall, side)
    porch(hall)
    door(hall)
    crown(hall)
    if hall.damaged:
        fragments(hall)
