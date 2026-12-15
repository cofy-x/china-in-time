"""West court, the horizontal troughs and a conjectural flight of water.

An object origin lies on the waterline at the nozzle, with local X along
the length of the parapet and the decorated face at -Y. The left and right
runs turn independently. Count the lotus jets in the print (S001, S066),
not the steps. The means of joining the five reaches remain conjectural.
"""

import itertools
from math import atan2, cos, pi, sin, tau

import old_south
from masonry import Course, offset, xyz
from mathutils import Matrix, Vector
from workshop import PLAN


def rim(half, depth, h, bevel):
    """Eight arrises. Broad inner floor even on the short bays."""
    a = min(half * 0.23, depth * 0.32, bevel)
    return [
        (-half + a, -depth, h),
        (half - a, -depth, h),
        (half, -depth + a, h),
        (half, depth - a, h),
        (half - a, depth, h),
        (-half + a, depth, h),
        (-half, depth - a, h),
        (-half, -depth + a, h),
    ]


def lip(length, width, face, outlet):
    """Stone cups share a fixed depth near the nozzle. The profile turns
    back inside the rim to close on a recessed floor at -48 millimetres.
    """
    h, w = length / 2, width / 2
    rings = [
        rim(h * x, w * y, z, r)
        for z, x, y, r in [
            (-0.53, 0.84, 0.69, 0.041),
            (-0.445, 0.89, 0.84, 0.051),
            (-0.321, 0.71, 0.66, 0.066),
            (-0.23, 0.84, 0.87, 0.061),
            (-0.161, 0.83, 0.84, 0.060),
            (-0.109, 0.88, 0.91, 0.054),
            (0.005, 0.99, 1, 0.046),
            (0.062, 1, 1, 0.043),
            (0.074, 0.982, 0.97, 0.042),
            (0.074, 0.94 - 0.03 * face, 0.735, 0.035),
            (0.05, 0.94 - 0.03 * face, 0.735, 0.035),
            (-0.048, 0.845, 0.61, 0.047),
        ]
    ]

    if outlet:
        # A shallow opening in the downstream end. The upper and lower
        # stones each have a real basin floor. Do not run the spill through
        # a solid lip. Both sides of the crest share the two new arrises.
        j = 3 if outlet > 0 else 7
        heights = (-0.05, -0.035, -0.021, -0.02, -0.026)
        for i, p in enumerate(rings):
            x, _, z = p[j]
            if 6 <= i <= 10:
                z = heights[i - 6]
            p[j:j] = [(x, -0.081 * outlet, z), (x, 0.081 * outlet, z)]
    return rings


def pearl(c, x, y, z, w, d, h, tilt=0):
    """A raised bead with its hidden pole embedded in the stone."""
    n = 6 if tilt else 4
    edge = [
        (x + tilt * sin(a) + w * cos(a), y, z + h * sin(a)) for i in range(n) for a in [tau * i / n]
    ]
    c.add(
        edge + [(x, y - d, z), (x, y + d, z)],
        [(j, (j + 1) % n, k) for k in (n, n + 1) for j in range(n)],
        "trim",
        True,
    )


def frieze(c, half, width):
    """Oblique beads, then a wave with a small drop in each trough (S066)."""
    n = max(5, round((2 * half - 0.15) / 0.103))
    step = (2 * half - 0.15) / n
    for i in range(n):
        x = (i + 0.5 - n * 0.5) * step
        pearl(c, x, -width - 0.011, 0.035, 0.64 * step, 0.03, 0.047, 0.02)
    length = half - 0.102
    n = max(3, round(2 * length / 0.161))
    step = 2 * length / n
    rings = []
    for i in range(n * 6 + 1):
        x = step * (i / 6 - n * 0.5)
        z = -0.085 + 0.031 * cos(tau * i / 6)
        y = -width * (0.935 + 0.85 * (z + 0.085))
        rings.append([(x, y + 0.006, z + 0.022), (x, y - 0.025, z), (x, y + 0.009, z - 0.021)])
        if i % 6 == 3:
            pearl(c, x, y - 0.005, z - 0.035, 0.022, 0.023, 0.027)
    c.stack(rings, "trim", True)


def lotus(c, crown):
    """The original octagonal outlet projects through an open calyx.
    Eight ridged petals are conjectural. Leave the rising jet unobstructed.
    """
    for i in range(8):
        a = tau * i / 8
        radial = Vector((cos(a), sin(a), 0))
        across = Vector((-sin(a), cos(a), 0))
        high = i % 2
        r = 0.089 if high else 0.108
        h = 0.138 if high else 0.109
        outline = [
            (0.03, -0.015, 0.006),
            (0.03, 0.015, 0.006),
            (0.053, 0.032, 0.041),
            (0.079, 0.025, 0.079),
            (r, 0.002, h),
            (0.077, -0.025, 0.078),
            (0.052, -0.032, 0.042),
            (0.039, 0, 0.046),
            (0.068, 0, 0.083),
            (0.071, 0, 0.039),
            (0.091, 0, 0.071),
        ]
        v = [radial * x + across * y + Vector((0, 0, z)) for x, y, z in outline]
        f = []
        for u, m in [(7, 8), (9, 10)]:
            f.extend(
                [
                    (0, 1, u),
                    (1, 2, u),
                    (2, 3, m, u),
                    (3, 4, m),
                    (4, 5, m),
                    (5, 6, u, m),
                    (6, 0, u),
                ]
            )
        c.add(v, f, "trim" if high else "marble", True)
        if crown and high:
            # The top two cups define the highest silhouette of this row.
            # Retain their petal ridges in the movement mesh by carrying
            # the marble finish up the outer faces to the tip.
            for j in range(len(c.polygon_data) - 7, len(c.polygon_data)):
                c.polygon_data[j] = (c.slots.index("marble"), True)


def returns(c, half, w, sign, front):
    # Read the double scroll as a broad, swept ribbon. Keep the tips
    # proud of the body and the ends hooked back into the lower roll.
    x = sign * (half - 0.077)
    path = [
        (-0.025, -0.047, 0.011),
        (0.002, -0.032, 0.017),
        (0, -0.011, 0.020),
        (-0.034, 0.012, 0.021),
        (-0.069, -0.008, 0.018),
        (-0.072, -0.055, 0.025),
        (-0.042, -0.104, 0.037),
        (0.001, -0.133, 0.039),
        (0.010, -0.172, 0.033),
        (-0.023, -0.239, 0.03),
        (-0.096, -0.322, 0.035),
        (-0.126, -0.393, 0.032),
        (-0.105, -0.454, 0.031),
        (-0.053, -0.480, 0.024),
        (-0.005, -0.459, 0.025),
        (0.004, -0.408, 0.031),
        (-0.026, -0.393, 0.024),
        (-0.054, -0.414, 0.014),
    ]
    rings = []
    for i, (dx, z, radius) in enumerate(path):
        a = path[max(0, i - 1)]
        b = path[min(i + 1, len(path) - 1)]
        n = Vector((b[1] - a[1], 0, a[0] - b[0])).normalized()
        n.x *= sign
        p = Vector((x + sign * dx, -w + min(0.048, max(0, -z * 0.13)), z))
        rings.append(
            [
                p + n * (r * radius) + Vector((0, d, 0))
                for r, d in [(-0.94, 0.041), (0.08, -0.031), (0.94, 0.041)]
            ]
        )
    c.stack(rings, "trim", True)
    if not front:
        x *= 0.94
        c.pipe(
            [
                (x, w - 0.045, -0.065),
                (x, w - 0.055, -0.147),
                (x - 0.052 * sign, w - 0.067, -0.321),
                (x - 0.032 * sign, w - 0.06, -0.45),
            ],
            0.032,
            "marble",
            4,
        )


def short(a, b, z, bank, index, outside=1):
    # Length is independent of the walking grade. Water stays level.
    heading = atan2((b.y - a.y) * outside, (b.x - a.x) * outside)
    center = (a + b) * 0.5
    name = f"Water • {bank} • {index + 1:02}"
    span = (b - a).length
    front = bank.startswith("zodiac")
    width = 0.587 if front else 0.504
    length = span + 0.016
    c = Course("gutter", name, xyz(center, z), heading)
    # 1 spills into the next lotus cup. 2 opens into a bridge or tailrace.
    last = index in (4, 9) if front else index in (0, 5, 9)
    c.stack(lip(length, width, int(front), outside), "marble")
    L = length * 0.5
    W = width * 0.5
    lotus(c, not front and index == 14)
    frieze(c, L, W)
    for sign in (-1, 1):
        returns(c, L, W, sign, front)
    if front:
        for d in (-1, 0, 1):
            c.leaf(
                -outside * (L - 0.189),
                -W + 0.046,
                -0.495,
                0.101,
                0.197 - 0.034 * abs(d),
                "marble",
                d * 0.63,
            )
    for s in [-1] if front else [-1, 1]:
        c.pipe(
            [(-L + 0.025, s * (W - 0.014), 0.031), (L - 0.025, s * (W - 0.014), 0.031)],
            0.029,
            "trim",
            5,
        )
    # A small cut stone pipe. Keep the same octagon in world coordinates
    # on every turn, so the delivered mesh can be checked against the plan.
    c.turned(
        (0, 0, -0.064),
        [(0, 0.046), (0.085, 0.047), (0.105, 0.023)],
        "stone",
        8,
        True,
        -heading,
    )
    obj = c.object()
    obj["channel"] = bank + "." + str(index)
    obj["depth"] = -0.064
    obj["length"] = span
    obj["spill"] = 2 if last else 1
    obj["width"] = width
    obj["towards"] = outside


def bed(c, a, b, low, high, start, w, stone):
    """A short shelf bridges two sloping courses under the foot of a trough."""
    p = (b - a).normalized()
    n = Vector((-p.y, p.x))
    c.stack(
        [
            [
                xyz(end_point + n * (side * width), z)
                for end_point, side, z in ((a, -1, L), (b, -1, R), (b, 1, R), (a, 1, L))
            ]
            for L, R, width in [
                (low, high, w),
                (start - 0.05, start - 0.05, w),
                (start, start, w * 1.13),
            ]
        ],
        stone,
    )


def zodiac(a, b, z1, z2, s, i):
    count = PLAN["cupsPerBay"][i]
    if i:
        # Leave room on the original wall for the change in direction.
        t = 1 - 0.60 / (b - a).length
        b = a.lerp(b, t)
        z2 = z1 + (z2 - z1) * t
    c = Course("gutter", "Spandrel • stepped beds")
    for k in range(count):
        start_point = a.lerp(b, k / count)
        r = a.lerp(b, (k + 1) / count)
        h = z1 + (z2 - z1) * k / count
        h2 = z1 + (z2 - z1) * (k + 1) / count
        level = (h + h2) * 0.5 + 0.638
        bed(c, start_point, r, h - 0.155, h2 - 0.155, level - 0.455, 0.207, "limestone")
        short(start_point, r, level, "zodiac" + ("N" if s < 0 else "S"), k + (5 if i else 0), s)
    c.object()


def strip(c, line, rise, profile, color):
    """Miter both edges of each course where the stairs change direction."""
    positions = [offset(line, w) for w, h in profile]
    # One horizontal cross-section at each mitre. Share the vertices of
    # neighbouring bays so that a change of slope opens no hairline gaps.
    rings = [
        [xyz(edge[i], z + profile[j][1]) for j, edge in enumerate(positions)]
        for i, z in enumerate(rise)
    ]
    c.stack(rings, color)


def flight(line, rise, s, side):
    bank = ("inside" if side > 0 else "outside") + ("N" if s < 0 else "S")
    c = Rail("String • " + bank)
    strip(
        c,
        line,
        rise,
        [
            (-0.211, -0.07),
            (0.211, -0.07),
            (0.211, 0.20),
            (0.19, 0.24),
            (-0.19, 0.24),
            (-0.211, 0.20),
        ],
        "stone",
    )
    strip(
        c,
        line,
        rise,
        [
            (-0.226, 0.186),
            (0.226, 0.186),
            (0.226, 0.259),
            (0.2, 0.284),
            (-0.2, 0.284),
            (-0.226, 0.259),
        ],
        "marble",
    )
    trim = Course("gutter", "Carved seats • " + bank)
    if side < 0:

        def cut(bottom, top, count, k):
            i = bottom + k * (top - bottom) / count
            j = min(int(i), top - 1)
            point = line[j].lerp(line[j + 1], i - j)
            height = rise[j] + (rise[j + 1] - rise[j]) * (i - j)
            return point, height

        # The horizontal turns remain at the original landings. The first
        # stone below the lion retains its full length and its water datum.
        for bottom, top, count, base in [
            (0, 4, 5, 0),
            (5, 9, 4, 5),
            (10, 13, 5, 9),
            (13, 14, 1, 14),
        ]:
            for k in range(count):
                a, start = cut(bottom, top, count, k)
                b, end = cut(bottom, top, count, k + 1)
                z = (start + end) * 0.5 + 0.86
                bed(
                    trim,
                    a,
                    b,
                    start + 0.095,
                    end + 0.095,
                    z - 0.429,
                    0.152,
                    "limestone",
                )
                short(b, a, z, bank, base + k, s)
        for i in (4, 9, 14):
            apron(c, line[i], line[i + 1], rise[i], -s, i < 14)
            if i < 14:
                # Keep the side returns above the open course. A small
                # extension ties the plate into the two adjacent cups.
                a, b = line[i : i + 2]
                t = (b - a).normalized()
                for sign in (-1, 1):
                    p = (a + b) * 0.5 + Vector((-t.y, t.x)) * (sign * 0.178)
                    trim.box(
                        *p,
                        rise[i] + 0.789,
                        (b - a).length,
                        0.076,
                        0.142,
                        "marble",
                        0.012,
                        atan2(t.y, t.x),
                    )
        foot(s)
    else:
        return_gallery(c, line[3:], rise[3:])
        # The print shows a low rail after the large inward drop and
        # no further upright jets. Retain the original mitred footprint.
        rail = [line[0], line[1].lerp(line[2], 0.128)]
        strip(
            c,
            rail,
            rise[:2],
            [(-0.133, 0.232), (0.133, 0.232), (0.163, 0.43), (-0.163, 0.43)],
            "stone",
        )
        strip(
            c,
            rail,
            rise[:2],
            [
                (-0.181, 0.394),
                (0.181, 0.394),
                (0.191, 0.479),
                (0.166, 0.502),
                (-0.166, 0.502),
                (-0.191, 0.479),
            ],
            "marble",
        )
        race("tailrace", s)
        race("crossrace", s)
    trim.object()
    c.object()


def race(name, s):
    """One mitred stone chute. The shared control polygon follows water level."""
    line = [Vector((s * x, y)) for x, y, z in PLAN[name]]
    rise = [z for x, y, z in PLAN[name]]
    c = Course("gutter", name + (" • N" if s < 0 else " • S"))
    # Bond the pedestal into the backing wall and the curved string.
    a, b = [offset(line, k) for k in (-0.159, 0.159)]
    rings = [
        [xyz(p, -0.074), xyz(p, z - 0.17), xyz(q, z - 0.17), xyz(q, -0.074)]
        for p, q, z in zip(a, b, rise)
    ]
    c.stack(rings, "stone")
    strip(
        c,
        line,
        rise,
        [
            (-0.198, -0.211),
            (0.198, -0.211),
            (0.196, -0.168),
            (0.17, -0.151),
            (0.18, -0.127),
            (-0.18, -0.127),
            (-0.17, -0.151),
            (-0.196, -0.168),
        ],
        "limestone",
    )
    first = len(c.polygon_data)
    strip(
        c,
        line,
        rise,
        [
            (-0.174, -0.13),
            (0.174, -0.13),
            (0.22, -0.039),
            (0.22, 0.053),
            (0.207, 0.069),
            (0.156, 0.069),
            (0.139, 0.051),
            (0.121, -0.038),
            (0.062, -0.067),
            (-0.062, -0.067),
            (-0.121, -0.038),
            (-0.139, 0.051),
            (-0.156, 0.069),
            (-0.207, 0.069),
            (-0.22, 0.053),
            (-0.22, -0.039),
        ],
        "marble",
    )
    # The cut ends become concave n-gons. Protect their contour when
    # simplifying the travel mesh, as for the lips of individual cups.
    c.slots.append("trim")
    for i in range(first, len(c.polygon_data)):
        if i >= len(c.polygon_data) - 2 or (i - first) % 16 in (4, 7, 8, 9, 12):
            c.polygon_data[i] = (c.slots.index("trim"), False)
    for x in (-0.205, 0.205):
        c.pipe([xyz(p, z + 0.034) for p, z in zip(offset(line, x), rise)], 0.024, "trim", 6)
    if name == "crossrace":
        # Extend the lower course to the end of the low rail.
        c.box(s * 10.131, -10.261, 0.555, 0.528, 0.449, 0.191, "limestone", 0.023)
        c.box(s * 10.131, -10.261, 0.662, 0.572, 0.467, 0.048, "trim", 0.008)
        c.box(s * 10.4, -10.25, 0.86, 0.04, 0.37, 0.165, "marble", 0.009)
    else:
        # A plain band under the last turn. The terminal medallion is
        # suggested by the small quadrilobed relief just below the lip.
        strip(
            c,
            line,
            rise,
            [
                (-0.168, -0.644),
                (0.168, -0.644),
                (0.182, -0.628),
                (0.182, -0.602),
                (0.166, -0.593),
                (-0.166, -0.593),
                (-0.182, -0.602),
                (-0.182, -0.628),
            ],
            "limestone",
        )
        heading = (line[-1] - line[-2]).normalized()
        centre = Vector(xyz(line[-1], rise[-1] - 0.401))
        normal = Vector(xyz(heading, 0))
        across = Vector((-normal.y, normal.x, 0))
        vertical = Vector((0, 0, 1))
        motif = []
        for i in range(16):
            a = tau * i / 16
            p = across * (0.114 * cos(a)) + vertical * (0.146 * sin(a))
            motif.append(p * (0.83 + 0.17 * cos(4 * a)))
        c.stack(
            [
                [centre + normal * depth + v * scale for v in motif]
                for depth, scale in [
                    (-0.039, 1),
                    (0.018, 1),
                    (0.034, 0.9),
                    (0.034, 0.72),
                    (0.016, 0.65),
                ]
            ],
            "trim",
        )
        oval(c, centre + normal * 0.025, (0.04, 0.034, 0.059), "marble", 6)
    c.object()


def foot(s):
    """Conjectural local receiver, not a reconstruction of a hidden drain."""
    x, y, z = PLAN["outerFoot"]
    c = Course("gutter", "Foot • " + ("N" if s < 0 else "S"), (s * x, y, z))
    section = [
        (-0.315, 0.39),
        (-0.165, 0.39),
        (-0.155, 0.373),
        (-0.124, 0.352),
        (-0.073, 0.37),
        (-0.02, 0.404),
        (0.036, 0.404),
        (0.058, 0.391),
        (0.058, 0.319),
        (0.048, 0.305),
        (-0.092, 0.291),
        (-0.121, 0.24),
    ]
    c.stack(
        [
            [(r * cos(a), r * 1.2 * sin(a), h) for j in range(18) for a in [tau * j / 18]]
            for h, r in section
        ],
        "marble",
    )
    c.object()


class Rail(Course):
    """Set the normals of the turned sections before the light bake."""

    def __init__(self, name):
        super().__init__("stairs", name)
        self.radial = {}

    def object(self):
        o = super().object()
        if self.radial:
            mesh = o.data
            normals = [(0, 0, 0)] * len(mesh.loops)
            for face in mesh.polygons:
                if face.use_smooth:
                    for index in face.loop_indices:
                        vertex = mesh.loops[index].vertex_index
                        normals[index] = self.radial.get(vertex, (0, 0, 0))
            mesh.normals_split_custom_set(normals)
            mesh.update()
        return o


def baluster(c, centre, turn=0.0, grade=0.0, deck=False):
    """Pinched bands and a swell between them, as in the corner rail (S066).
    Only the two lateral balconies show this profile clearly. Continuing
    it along the open return and path to the door is conjectural.
    """
    x, y, z = centre
    base, height, radius = (0.175, 0.635, 0.165) if deck else (0.284, 0.389, 0.126)
    # Height, radius, fraction of grade, and dr/dh in
    # the unit profile. Keep the body level and bed each end to the slope.
    inset = 0.011 if deck else 0.054
    section = [
        (-inset, 0.850, 1.00, 0.31),
        (0.051, 0.864, 0.72, -0.87),
        (0.121, 0.665, 0.22, -2.46),
        (0.203, 0.553, 0.02, 0.11),
        (0.338, 0.803, 0.00, 2.47),
        (0.453, 0.932, 0.00, 0.41),
        (0.481, 1.000, 0.00, 2.48),
        (0.517, 1.000, 0.00, -2.50),
        (0.548, 0.929, 0.00, -0.45),
        (0.664, 0.780, 0.00, -2.56),
        (0.768, 0.520, 0.03, 0.01),
        (0.910, 0.812, 0.47, 1.82),
        (1 + inset, 0.829, 1.00, 0.06),
    ]
    rings = []
    tangent = Vector((cos(turn), sin(turn), 0))
    sides = 12
    for i, (t, width, tilt, gradient) in enumerate(section):
        r = radius * width
        lower = section[max(i - 1, 0)]
        upper = section[min(i + 1, len(section) - 1)]
        change = (upper[2] - lower[2]) / (upper[0] - lower[0])
        ring = []
        for j in range(sides):
            a = tau * j / sides
            # Let the longitudinal gradient follow the tilted foot and
            # head. The radial highlight is independent of triangulation.
            slope = gradient * radius / (height + change * grade * r * cos(a))
            n = Vector((cos(turn + a), sin(turn + a), -slope))
            n += tangent * (grade * tilt * slope)
            c.radial[len(c.v) + i * sides + j] = n.normalized()
            ring.append(
                (
                    x + r * cos(turn + a),
                    y + r * sin(turn + a),
                    z + base + height * t + tilt * grade * r * cos(a),
                )
            )
        rings.append(ring)
    base_index = len(c.polygon_data)
    c.stack(rings, "marble", True)
    if "trim" not in c.slots:
        c.slots.append("trim")
    # The polished shoulders and lip keep their borders in the walk
    # mesh with gltfpack -km -slb. Only the bed faces are flat shaded.
    for k in (1, 2, 6, 10):
        for j in range(sides):
            c.polygon_data[base_index + k * sides + j] = (c.slots.index("trim"), True)
    for j in (-1, -2):
        c.polygon_data[j] = (c.slots.index("marble"), False)


def newel(c, centre, turn, deck=False, joint=0):
    """Battered foot, plain framed cheeks and square coping on a change of grade."""
    u = Vector((cos(turn), sin(turn), 0))
    v = Vector((-u.y, u.x, 0))
    p = Vector(centre)
    if deck:
        profile = [
            (-0.006, 0.169, 0.185),
            (0.201, 0.169, 0.185),
            (0.239, 0.147, 0.150),
            (0.746, 0.147, 0.150),
            (0.771, 0.167, 0.177),
            (0.835, 0.167, 0.177),
            (0.864, 0.137, 0.151),
            (0.913, 0.205, 0.209),
            (0.987, 0.205, 0.209),
            (1.010, 0.179, 0.183),
        ]
    else:
        profile = [
            (0.224, 0.167, 0.179),
            (0.318, 0.167, 0.179),
            (0.350, 0.135, 0.149),
            (0.575, 0.135, 0.149),
            (0.602, 0.162, 0.180),
            (0.682, 0.162, 0.180),
            (0.702, 0.144, 0.151),
            (0.746, 0.171, 0.188),
            (0.787, 0.199, 0.223),
            (0.870, 0.199, 0.223),
            (0.893, 0.177, 0.201),
        ]
    if joint:
        # A single stone binds the mitred rail or screen to the terrace.
        # The receiving face is bare and encloses the end of the course.
        profile = [(h, min(a + 0.080, 0.256), min(b + 0.03, 0.205)) for h, a, b in profile]
    corners = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    points = [
        p + u * (i * a) + v * (j * b) + Vector((0, 0, h)) for h, a, b in profile for i, j in corners
    ]
    faces = [(0, 1, 2, 3), tuple(range(len(points) - 4, len(points)))]
    for i in range(len(profile) - 1):
        for j in range(4):
            k, edge = 4 * i + j, 4 * i + (j + 1) % 4
            path = [k, edge, edge + 4, k + 4]
            if i == 2 and j in (0, 2) and j - 1 != joint:
                # Leave the panel bare. A foliate relief can only be read
                # on the corner balcony, not on an approach post (C129).
                sign = -1 if j == 0 else 1
                for inset, depth in [(0.028, 0), (0.043, 0.014)]:
                    ring = []
                    for r in range(4):
                        h, a, b = profile[2 + int(r > 1)]
                        a -= inset
                        h += inset if r <= 1 else -inset
                        ring.append(len(points))
                        points.append(
                            p
                            + u * (sign * a * (1 if r in (0, 3) else -1))
                            + v * (sign * (b - depth))
                            + Vector((0, 0, h))
                        )
                    for r in range(4):
                        faces.append((path[r - 1], path[r], ring[r], ring[r - 1]))
                    path = ring
            faces.append(path)
    c.add(points, faces, "marble")


def return_gallery(c, line, rise):
    # Use a single mitred sweep rather than overlaying square end faces
    # on each bend. A low open return allows a view of the other stair.
    strip(
        c,
        line,
        rise,
        [(-0.148, 0.673), (0.148, 0.673), (0.188, 0.75), (-0.188, 0.75)],
        "stone",
    )
    strip(
        c,
        line,
        rise,
        [
            (-0.182, 0.726),
            (0.182, 0.726),
            (0.214, 0.768),
            (0.214, 0.823),
            (0.196, 0.84),
            (-0.196, 0.84),
            (-0.214, 0.823),
            (-0.214, 0.768),
        ],
        "marble",
    )
    for i, (a, b) in enumerate(itertools.pairwise(line)):
        start, end = rise[i : i + 2]
        t = (b - a).normalized()
        turn = atan2(t.y, t.x)
        grade = (end - start) / (b - a).length
        if i in (0, 1, 2, 6, 7, 11):
            newel(c, xyz(a, start), turn)
        elif i % 2:
            baluster(c, xyz(a, start), turn, grade)
        count = 2 if (b - a).length < 1.86 else 3
        for j in range(count):
            f = (j + 0.56) / (count + 0.12)
            p = a.lerp(b, f)
            baluster(c, xyz(p, start + (end - start) * f), turn, grade)


def apron(c, a, b, z, s, wet):
    """A low framed stone between the wet runs. This part is conjectural."""
    v = (b - a) * s
    w = v.length * 0.5
    A = (a + b) * 0.5
    turn = atan2(v.y, v.x)
    c.box(*A, z + 0.219, w * 2, 0.336, 0.527, "stone", 0.02, turn)
    c.box(*A, z + 0.634, w * 2, 0.395, 0.124, "marble", 0.012, turn)
    c.box(*A, z + 0.742, w * 2, 0.451, 0.06 if wet else 0.142, "marble", 0.018, turn)
    p = Course("gutter", "Panel • between basins", xyz(A, z), turn)
    p.box(0, -0.168, 0.336, 1.73 * w, 0.018, 0.24, "limestone", 0.013)
    for r in (-1, 1):
        p.pipe(
            [(r * w * 0.876, -0.156, 0.329), (r * w * 0.876, -0.17, 0.582)],
            0.022,
            "trim",
            6,
        )
        p.pipe(
            [
                (r * 0.088, -0.183, 0.482),
                (r * w * 0.26, -0.184, 0.529),
                (r * w * 0.465, -0.181, 0.482),
                (r * w * 0.69, -0.179, 0.417),
                (r * w * 0.792, -0.18, 0.467),
            ],
            [0.015, 0.023, 0.017, 0.019, 0.012],
            "marble",
            7,
        )
        p.leaf(r * 0.062, -0.176, 0.451, 0.083, 0.18, "trim", r * 1.86)
    p.rosette(0, -0.171, 0.458, 0.099, "marble", 6)
    p.object()


def oval(c, p, scale, colour, n=7, tilt=0):
    """Smooth small ovals. Close each end on a single polar vertex."""
    latitude = [-pi / 6, pi / 6]
    turn = Matrix.Rotation(tilt, 3, "Y")
    w, d, h = scale
    contour = [
        (w * cos(t) * cos(a), d * cos(t) * sin(a), h * sin(t))
        for t in latitude
        for j in range(n)
        for a in [tau * j / n]
    ]
    points = [Vector(p) + turn @ Vector(q) for q in contour + [(0, 0, -h), (0, 0, h)]]
    faces = []
    for i in range(n):
        j = (i + 1) % n
        faces.extend([(i, j, j + n, i + n), (j, i, 2 * n), (i + n, j + n, 2 * n + 1)])
    c.add(points, faces, colour, True)


def landing(a, b, z, s, phase):
    """Long trough with returned volutes, sloping pearls and folded fan.
    The section of the open top follows S015. The relief faces west.
    """
    old = phase == "photo"
    stone = "ruinLight" if old else "marble"
    raised = "ruinLight" if old else "trim"
    h = (b - a).length * 0.5
    center = (a + b) * 0.5
    c = Course(
        "gutter",
        "Long trough • " + ("N" if s < 0 else "S"),
        xyz(center, z),
        atan2(s * (b.y - a.y), s * (b.x - a.x)),
    )
    # A shallow bend along the length. Both end faces are visible. Use a
    # single swept cross section, including the lowered, curved channel.
    profile = [
        (-0.318, -0.047),
        (0.318, -0.047),
        (0.343, 0.024),
        (0.26, 0.198),
        (0.32, 0.246),
        (0.33, 0.302),
        (0.26, 0.36),
        (0.248, 0.454),
        (0.307, 0.493),
        (0.322, 0.55),
        (0.367, 0.611),
        (0.367, 0.666),
        (0.273, 0.666),
        (0.245, 0.635),
        (0.232, 0.589),
        (0.138, 0.553),
        (0, 0.548),
        (-0.138, 0.553),
        (-0.232, 0.589),
        (-0.245, 0.635),
        (-0.273, 0.666),
        (-0.367, 0.666),
        (-0.367, 0.611),
        (-0.322, 0.55),
        (-0.307, 0.493),
        (-0.248, 0.454),
        (-0.26, 0.36),
        (-0.33, 0.302),
        (-0.32, 0.246),
        (-0.26, 0.198),
        (-0.343, 0.024),
    ]

    def bend(x):
        return 0.069 * ((x / h) ** 2 - 1)

    c.stack(
        [[(x, y + bend(x), t) for y, t in profile] for j in range(13) for x in [h * (j / 6 - 1)]],
        stone,
    )

    # Stop the sweep with a pair of carved volutes on the two short ends.
    def roll(x, y, z, k, r, stone):
        pts = []
        widths = []
        divisions = 24 if old else 16
        for i in range(divisions + 1):
            u = i / divisions
            A = pi * (0.51 + 2.25 * u)
            R = r * (1 - 0.924 * u)
            pts.append((x + k * cos(A) * R, y - 0.024 * sin(pi * u), z + sin(A) * R))
            widths.append(r * (0.225 - 0.131 * u))
        c.pipe(pts, widths, stone, 7 if old else 5)
        if old:
            c.ball(pts[-1], (0.022, 0.018, 0.022), raised, 8, 4)
        else:
            oval(c, pts[-1], (0.022, 0.018, 0.022), raised, 6)

    for k in [-1, 1]:
        end = k * (h - 0.116)
        roll(end, -0.309, 0.236, k, 0.11, raised)
        c.pipe(
            [
                (x, bend(x) - y, v)
                for x, y, v in [
                    (end - k * 0.19, 0.25, 0.012),
                    (end - k * 0.129, 0.317, 0.07),
                    (end - k * 0.05, 0.309, 0.103),
                    (end + k * 0.035, 0.308, 0.135),
                    (end + k * 0.068, 0.297, 0.188),
                    (end + k * 0.076, 0.3, 0.236),
                ]
            ],
            [0.033, 0.052, 0.047, 0.037, 0.026, 0.016],
            stone,
            7,
        )
        for flank in [-1, 1]:
            end_face = (k * h, 0.235 * flank, 0.267)
            if old:
                c.ball(end_face, (0.019, 0.067, 0.064), stone, 10, 4)
            else:
                oval(c, end_face, (0.019, 0.067, 0.064), stone)
            for j in range(7):
                c.pipe(
                    [
                        (
                            k * (h - 0.009 + r),
                            0.235 * flank + flank * d * cos(t),
                            0.267 + d * sin(t),
                        )
                        for d, r, v in [
                            (0.012, 0.021, 0),
                            (0.035, 0.037, 0.5),
                            (0.064, 0.013, 0.71),
                        ]
                        for t in [j * tau / 7 + v]
                    ],
                    [0.008, 0.013, 0.006],
                    raised,
                    5 if old else 4,
                )
    # Oblique ovals at the lip. The drooping lower lobes are cut long and
    # shallow to make the grazing light legible from the pool.
    n = round(2 * h / 0.084)
    for i in range(n):
        x = h * (2 * (i + 0.5) / n - 1)
        angle = 0.32 if x < 0 else -0.32
        at = (x, -0.361 + bend(x), 0.607)
        size = (0.055, 0.038, 0.041)
        if old:
            c.ball(at, size, raised, 7, 3, Matrix.Rotation(angle, 3, "Y"))
        else:
            oval(c, at, size, raised, tilt=angle)
    for i in range(20):
        x = h * (2 * (i + 0.5) / 20 - 1) * 0.89
        c.leaf(x, -0.307 + bend(x), 0.029, 0.121, 0.197, stone, -0.116 * x)
        c.pipe(
            [
                (x + 0.007, -0.322 + bend(x), 0.032),
                (x - 0.014, -0.328 + bend(x), 0.131),
                (x - 0.024, -0.249 + bend(x), 0.212),
            ],
            [0.004, 0.015, 0.009],
            raised,
            5,
        )
    # Waist and hanging palmette between two hooks. The central motif can
    # also be read as a bat. Do not give it a fabricated face or lettering.
    for i in range(-11, 12):
        x = h * i / 12
        c.pipe(
            [
                (x - 0.036, -0.247 + bend(x), 0.47),
                (x, -0.275 + bend(x), 0.44),
                (x + 0.01, -0.272 + bend(x), 0.402),
                (x + 0.038, -0.25 + bend(x), 0.36),
            ],
            [0.006, 0.014, 0.013, 0.008],
            stone,
            5,
        )
    if old and s > 0:
        old_south.sculpt(c)
        c.object()
        return
    c.ball((0, -0.38, 0.256), (0.304, 0.117, 0.196), stone, 16, 6)
    for k in [-1, 1]:
        c.pipe(
            [
                (k * x, -0.36 - u, v)
                for x, u, v in [
                    (0.49, 0.043, 0.361),
                    (0.398, 0.074, 0.42),
                    (0.263, 0.095, 0.405),
                    (0.128, 0.11, 0.436),
                    (0.05, 0.103, 0.474),
                    (0, 0.045, 0.501),
                ]
            ],
            [0.012, 0.039, 0.037, 0.049, 0.046, 0.014],
            raised,
            8,
        )
        roll(k * 0.328, -0.463, 0.3, -k, 0.088, stone)
        c.pipe(
            [
                (k * x, -y, v)
                for x, y, v in [
                    (0.365, 0.47, 0.312),
                    (0.356, 0.455, 0.259),
                    (0.284, 0.44, 0.212),
                    (0.194, 0.453, 0.139),
                    (0.092, 0.455, 0.105),
                    (0.005, 0.35, 0.072),
                ]
            ],
            [0.017, 0.038, 0.042, 0.032, 0.021, 0.011],
            raised,
            7,
        )
        c.pipe(
            [
                (k * x, -y, v)
                for x, y, v in [
                    (0.356, 0.33, 0.278),
                    (0.362, 0.409, 0.346),
                    (0.209, 0.465, 0.357),
                    (0.111, 0.519, 0.419),
                    (0.037, 0.439, 0.436),
                ]
            ],
            [0.052, 0.057, 0.047, 0.042, 0.022],
            stone,
            7,
        )
    for i in range(-4, 5):
        c.leaf(0.018 * i, -0.478, 0.354, 0.079, 0.233, raised, pi - 0.245 * i)
    c.ball((0, -0.462, 0.391), (0.088, 0.083, 0.099), stone, 12, 6)
    c.ball((0, -0.535, 0.385), (0.057, 0.039, 0.061), raised, 11, 6)
    c.object()
