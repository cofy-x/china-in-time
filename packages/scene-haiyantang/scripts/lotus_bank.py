"""Three flower baskets at each inner foot of the west stairs, Qianlong view.

Use plate X (S001 and S066) for position and aspect. The carved marble
in the Hong Kong Palace Museum teaching booklet, A6, is a comparison for
the visible folds. Its original position is unknown. No upright jets.
X south, Y east, Z up. Draw in local millimetres, then seat on the coping
in metres. Both the reverse and the depth of the carving are conjectural.
"""

from math import cos, pi, radians, sin, sqrt

from masonry import Course
from mathutils import Vector
from sculpture import circle, spline

SUBJECT = "pool.lotus"
# From the end animal towards the west, position of each foot and sweep
# of the basket about the vertical axis. The other bank is mirrored.
PLACES = (
    (9.418, -9.188, 23, 0.93),
    (8.327, -11.146, -24, 1.00),
    (7.694, -12.719, -35, 1.00),
)
FRONT = Vector((0, -1, 0))


class Blossom(Course):
    """Keep one selectable and editable relief for each bearing stone."""

    def __init__(self, number, fine):
        super().__init__(SUBJECT, f"Lotus and scallop • {number + 1}")
        self.fine = fine

    def shell(self, rows, material="marble", *, caps=False):
        """Sweep closed cross-sections. Keep the cut ends flat."""
        first = len(self.v)
        self.stack(rows, material, smooth=True, closed=not caps)
        if not caps:
            self.polygon_data[-1] = (self.polygon_data[-1][0], False)
            self.polygon_data[-2] = (self.polygon_data[-2][0], False)
            return
        # Keep the cap triangles short on a small, curved shoulder. Long
        # chords near a rim can fold back when positions are quantized.
        n = len(rows[0])
        for j in (0, len(rows) - 1):
            center = len(self.v)
            self.v.append(sum(map(Vector, rows[j]), Vector()) / n)
            for i in range(n):
                a, b = first + j * n + i, first + j * n + (i + 1) % n
                self.f.append((a, b, center) if j else (b, a, center))
                self.polygon_data.append((self.slots.index(material), False))

    def seat(self, x, y, bearing, scale):
        a = radians(bearing)
        m = scale * 0.001
        self.v = [
            (
                x + m * (cos(a) * u - sin(a) * v),
                y + m * (sin(a) * u + cos(a) * v),
                0.254 + m * (w - 201),
            )
            for u, v, w in self.v
        ]
        return self.object(mirror=True)

    def curl(self, knots, depth, stone="marble", fine=False, *, folded=False):
        """Fluted scroll cut in the plane of the face. Limit the inside
        of a tight arc to the nearest bisector, as on the west lip."""
        samples = spline(knots, (2 if fine or folded else 3) if self.fine else 1)
        if self.fine and folded:
            samples = spline(knots, 3)[:15] + samples[10:]
        n = (7 if fine else 10) if self.fine else 5
        if folded and self.fine:
            section = [
                (-1, -0.05),
                (-0.94, -0.77),
                (-0.82, -1.07),
                (-0.67, -1.01),
                (-0.51, -0.71),
                (-0.35, -1.03),
                (0, -1.24),
                (0.35, -1.03),
                (0.51, -0.71),
                (0.71, -1.05),
                (0.87, -1.02),
                (1, -0.05),
                (0.61, 0.94),
                (-0.61, 0.94),
            ]
        else:
            section = [
                (cos(t), sin(t) * (1 + 0.134 * cos(4 * t) if self.fine else 1)) for t in circle(n)
            ]
        rows = []
        for i, p in enumerate(samples):
            x, z, w = p[:3]
            y = p[3] if len(p) > 3 else -260
            v = samples[max(0, i - 1)]
            u = samples[min(len(samples) - 1, i + 1)]
            dx, dz = u[0] - v[0], u[1] - v[1]
            length = sqrt(dx * dx + dz * dz)
            dx, dz = dx / length, dz / length
            widths = [max(1, w)] * 2
            for a, b, *_ in samples:
                cu, cv = a - x, b - z
                side = dx * cv - dz * cu
                if abs(side) < 1e-5:
                    continue
                limit = 0.43 * (cu * cu + cv * cv) / abs(side)
                widths[side > 0] = min(limit, widths[side > 0])
            row = []
            for across, h in section:
                edge = -across if folded and knots[0][0] < 0 else across
                shift = edge * widths[edge > 0]
                relief = max(0.25, min(1, w / 26))
                row.append((x - shift * dz, y + depth * h * relief, z + shift * dx))
            rows.append(row)
        self.shell(rows, stone)

    def leaf(
        self,
        base,
        end,
        w,
        stone="marble",
        normal=FRONT,
        swell=0,
        pendant=False,
        *,
        frond=False,
    ):
        """A folded leaf with a high rib, thin margins and a curved tip."""
        start, tip = Vector(base), Vector(end)
        along = tip - start
        side = Vector(normal).cross(along).normalized()
        out = along.cross(side).normalized()
        outline = (
            [
                (-1, 0),
                (-0.8, 0.25),
                (-0.24, 0.15),
                (0, 0.61),
                (0.24, 0.15),
                (0.8, 0.25),
                (1, 0),
                (0, -0.39),
            ]
            if self.fine
            else [(-1, 0), (0, 0.59), (1, 0), (0, -0.44)]
        )
        if pendant:
            widths = (0.24, 0.32, 0.49, 0.94, 1, 0.86, 0.13)
        else:
            widths = (0.29, 0.70, 0.98, 1, 0.70, 0.36, 0.105)
        if frond:
            widths = (0.34, 0.68, 0.92, 1, 0.83, 0.47, 0.24)
            if self.fine:
                outline = [
                    (-1, 0),
                    (-0.75, 0.4),
                    (-0.28, 0.22),
                    (0, 0.69),
                    (0.28, 0.16),
                    (0.78, 0.31),
                    (1, 0),
                    (0, -0.49),
                ]
        rows = []
        cuts = (0, 2, 3, 4, 6) if frond else range(7)
        for j in cuts if self.fine else (0, 3, 6):
            f = j / 6
            centre = start + along * f + out * (swell * 4 * f * (1 - f))
            lateral, normal_out = side, out
            if frond:
                twist = sin(0.021 * tip.x + 0.017 * tip.z)
                turn = twist * (f - 0.19) * 0.72
                centre += side * (w * 0.29 * twist * sin(pi * f))
                lateral = side * cos(turn) + out * sin(turn)
                normal_out = out * cos(turn) - side * sin(turn)
            rows.append(
                [centre + w * widths[j] * (lateral * a + normal_out * b) for a, b in outline]
            )
        self.shell(rows, stone)

    def bead(self, loc, radii, stone="marble", *, small=False, fruit=False):
        n = (8 if small or fruit else 10) if self.fine else 5
        k = (4 if small else 5 if fruit else 6) if self.fine else 3
        if fruit and not self.fine and small:
            k = 2

        # Broader terminal rings survive centimetric features on the small file.
        x, y, z = loc
        u, v, w = radii
        rings = []
        for a in [pi * (j / k - 0.5) * 0.83 for j in range(k + 1)]:
            row = []
            for b in circle(n):
                m = cos(a)
                if fruit:
                    m *= 1 + 0.065 * cos(4 * b + x / 181 + 0.71 * a) * cos(a) ** 2
                row.append((x + u * m * cos(b), y + v * m * sin(b), z + w * sin(a)))
            rings.append(row)
        self.shell(rings, stone)

    def seedhead(self, loc, size, normal):
        """Tilt a pitted end towards the viewer, as in the two impressions."""
        axis = Vector(normal).normalized()
        u = Vector((1.0, 0.0, 0.0)).cross(axis).normalized()
        v = axis.cross(u)
        top = Vector(loc)
        row = []
        profile = (
            [
                (0, 24, 0),
                (68, 60, 0),
                (77, 62, 0),
                (85, 55, 0),
                (82, 49, 0),
                (83, 39, 0),
                (83, 31, 9),
                (83, 23, 0),
                (83, 9, 0),
                (76, 5, 0),
            ]
            if self.fine
            else [
                (0, 20, 0),
                (65, 61, 0),
                (85, 55, 0),
                (82, 42, 0),
                (82, 30, 12),
                (81, 19, 0),
            ]
        )
        n = 24 if self.fine else 12 if size > 1 else 8
        lobes = 4 if n == 8 else 6
        for z, r, d in profile:
            ring = []
            for a in circle(n):
                ind = d * 0.5 * (1 + cos(lobes * a))
                scale = 1 + 0.055 * sin(lobes * a) * min(1, max(0, (r - 29) / 20))
                ring.append(
                    top + size * (axis * (z - 83 - ind) + r * (u * cos(a) + v * sin(a)) * scale)
                )
            row.append(ring)
        offset = len(self.f)
        self.shell(row, "stone", caps=not self.fine)
        if not self.fine:
            # On the less detailed mesh the shallow wells can collapse
            # flat. Divide rim and recess at their existing section rings,
            # so gltfpack -slb keeps those edges without a new material.
            bright = self.slots.index("marble")
            for j in (1, 3, 5, 6):
                for i in range(n):
                    self.polygon_data[offset + j * n + i] = (bright, j < 5)
        else:
            # Close the small dimple radially. Quantization may flatten
            # long, thin facets on a cap only 10 millimetres across.
            ring = self.f.pop()
            material = self.polygon_data.pop()
            hub = len(self.v)
            self.v.append(top - axis * (7 * size))
            for k, a in enumerate(ring):
                self.f.append((hub, a, ring[(k + 1) % n]))
                self.polygon_data.append(material)
            # Recesses catch a little more shadow than the lip.
            if "limestone" not in self.slots:
                self.slots.append("limestone")
            for j in (5, 6, 8):
                for k in range(n):
                    if j == 8 or k % 4 in (0, 3):
                        self.polygon_data[offset + j * n + k] = (
                            self.slots.index("limestone"),
                            True,
                        )

    def bowl(self):
        """Rising stone bed and a deeper flared basket behind the fan."""
        # A short square foot lets each group bear on the returned curb.
        rows = []
        for z, w, d in (
            [
                (194, 242, 160),
                (232, 246, 166),
                (263, 212, 142),
                (354, 194, 140),
                (372, 218, 158),
                (389, 224, 162),
                (414, 186, 142),
                (496, 171, 139),
                (508, 188, 144),
                (532, 250, 167),
                (546, 247, 164),
            ]
            if self.fine
            else [
                (194, 242, 160),
                (263, 212, 142),
                (354, 194, 140),
                (377, 223, 161),
                (414, 186, 142),
                (495, 171, 139),
                (538, 248, 165),
            ]
        ):
            rows.append(
                [
                    (
                        u * w,
                        (-136 + 0.069 * (z - 263)) if v == -1 and z >= 263 else v * d,
                        z,
                    )
                    for u, v in [
                        (-0.8, -1),
                        (0.8, -1),
                        (1, -0.78),
                        (1, 0.78),
                        (0.8, 1),
                        (-0.8, 1),
                        (-1, 0.78),
                        (-1, -0.78),
                    ]
                ]
            )
        self.stack(rows, "stone")
        rows = []
        for z, w, d, lobe in (
            [
                (531, 191, 153, 0.035),
                (564, 236, 184, 0.07),
                (624, 276, 198, 0.069),
                (697, 306, 210, 0.06),
                (725, 328, 217, 0.053),
                (742, 321, 210, 0.04),
                (741, 264, 184, 0.01),
            ]
            if self.fine
            else [
                (531, 191, 147, 0.026),
                (594, 260, 188, 0.09),
                (721, 323, 214, 0.07),
                (742, 294, 180, 0.04),
            ]
        ):
            rings = []
            for a in circle(36 if self.fine else 16):
                k = 1 + lobe * cos((12 if self.fine else 8) * a)
                rings.append(
                    (
                        k * w * cos(a),
                        k * d * sin(a) * (0.584 if sin(a) < 0 else 1) + 15,
                        z,
                    )
                )
            rows.append(rings)
        self.shell(rows, "stone")

    def fan(self):
        """The cupped fan approaches the small fluted boss from both sides.
        Preserve the seven broad bays of the working reading of plate X."""
        steps = 7 * (6 if self.fine else 3)
        rows = []
        for i in range(steps + 1):
            f = i / steps
            a = radians(106) * (2 * f - 1)
            u = sin(a)
            v = cos(a)
            rise = abs(sin(pi * 7 * f)) ** 0.71
            k = 1 - 0.047 * abs(2 * f - 1) ** 3
            inside = (57 + 6 * rise) * k
            outside = (232 + 14 * rise) * k
            seam = 46 * (1 - rise) ** 1.07
            middle = inside + 0.54 * (outside - inside)
            profile = (
                [
                    (inside, -228),
                    (inside + 10, -213 - seam * 0.31),
                    (middle - 31, -183 - seam),
                    (middle + 22, -174 - seam),
                    (outside - 39, -195 - seam * 0.61),
                    (outside - 29, -229 - seam * 0.29),
                    (outside - 24, -257),
                    (outside - 14, -264),
                    (outside - 5, -259),
                    (outside, -241),
                    (outside - 6, -170),
                    (middle, -78),
                    (inside - 12, -96),
                ]
                if self.fine
                else [
                    (inside, -234),
                    (middle, -181 - seam),
                    (outside - 28, -233),
                    (outside - 15, -264),
                    (outside, -242),
                    (outside - 12, -132),
                    (inside - 4, -92),
                ]
            )
            rows.append([(u * (0.96 * r + 35), y + 19 * u * u, 542 + v * r) for r, y in profile])
        self.shell(rows, "marble")

    def inner_cup(self):
        """The striated, covered form in A6 tapers to a single small bead."""
        for top, profile in [
            (
                False,
                [
                    (425, 23, 23, -223, 0.25),
                    (440, 56, 47, -217, 0.68),
                    (462, 73, 62, -211, 1.03),
                    (480, 76, 68, -208, 1),
                    (490, 64, 54, -204, 0.26),
                ],
            ),
            (
                True,
                [
                    (468, 62, 44, -205, 0.29),
                    (483, 84, 61, -199, 0.67),
                    (504, 96, 76, -192, 1.11),
                    (552, 107, 85, -186, 1.29),
                    (580, 102, 84, -183, 1.24),
                    (599, 89, 77, -180, 0.98),
                    (612, 58, 60, -168, 0.57),
                    (611, 29, 36, -163, 0.26),
                ],
            ),
        ]:
            if not self.fine:
                profile = [profile[k] for k in ((0, 2, 4, 7) if top else (0, 2, 4))]
            rows = []
            bays = (7 if top else 5) if self.fine else (5 if top else 4)
            n = 6 if self.fine else 2
            for j, (z, width, depth, y, amplitude) in enumerate(profile):
                if j == 0 or j == len(profile) - 1:
                    amplitude = 0
                row = []
                for i in range(n * bays + 1):
                    q, r = divmod(i, n)
                    u = (0, 0.115, 0.265, 0.5, 0.735, 0.885)[r] if self.fine else r / 2
                    a = pi * ((q + u) / bays - 0.5)
                    groove = (1 - abs(sin(pi * u))) ** 2
                    cut = 1 - 0.23 * groove * amplitude
                    row.append(
                        (
                            width * sin(a),
                            y - depth * cut * cos(a),
                            z + (1.6 if top and z > 551 else 0) * amplitude * (1 - 2 * groove),
                        )
                    )
                row.append((0, y + 0.91 * depth, z))
                rows.append(row)
            start = len(self.f)
            self.shell(rows, caps=True)
            if self.fine:
                for j in range(1, len(profile) - 2):
                    for i in range(n * bays):
                        if i % n in (0, n - 1):
                            self.polygon_data[start + j * len(rows[0]) + i] = (
                                self.slots.index("stone"),
                                True,
                            )
        self.bead((0, -228, 410), (26, 29, 31), "trim", small=True)

    def bow(self, side):
        """Two broad leaves, joined at the centre and turned up at the ends."""
        stations = [
            (-4, 261, 371, -207, 0.59),
            (11, 267, 395, -221, 0.82),
            (34, 276, 393, -222, 1.02),
            (52, 281, 387, -223, 1.06),
            (72, 286, 372, -222, 1.09),
            (111, 292, 349, -218, 1.08),
            (145, 299, 355, -214, 0.88),
            (173, 324, 379, -202, 0.77),
            (188, 347, 383, -191, 0.41),
        ]
        if not self.fine:
            stations = [stations[j] for j in (0, 2, 5, 6, 8)]
        section = (
            [
                (0, 7),
                (0.05, -13),
                (0.12, -18),
                (0.20, -10),
                (0.26, 2),
                (0.35, -15),
                (0.47, -33),
                (0.61, -45),
                (0.74, -39),
                (0.78, -14),
                (0.91, -17),
                (1, 5),
                (0.83, 65),
                (0.13, 73),
            ]
            if self.fine
            else [(0, 0), (0.19, -22), (0.34, -9), (0.61, -34), (1, 2), (0.61, 55)]
        )
        rows = [
            [
                (
                    side * x,
                    y + d * w,
                    bottom + (top - bottom) * (v + 0.91 * v * (1 - v) * cos(pi * (x + 2) / 101)),
                )
                for v, d in section
            ]
            for x, bottom, top, y, w in stations
        ]
        start = len(self.f)
        self.shell(rows)
        if self.fine:
            for i in range(len(stations) - 1):
                for j in (3, 8):
                    self.polygon_data[start + i * len(section) + j] = (
                        self.slots.index("stone"),
                        True,
                    )

    def pendant(self):
        self.inner_cup()
        for s in (-1, 1):
            self.curl(
                [
                    (180 * s, 547, 22, -218),
                    (201 * s, 550, 30, -224),
                    (209 * s, 567, 32, -224),
                    (199 * s, 588, 32, -226),
                    (173 * s, 593, 32, -226),
                    (146 * s, 577, 32, -228),
                    (129 * s, 541, 30, -217),
                    (135 * s, 496, 31, -206),
                    (155 * s, 449, 33, -195),
                    (177 * s, 399, 35, -192),
                    (171 * s, 354, 31, -193),
                    (146 * s, 327, 20, -191),
                ],
                49,
                "marble",
                folded=True,
            )
            self.bow(s)
            if self.fine:
                self.bead((182 * s, -265, 559), (28, 24, 27), "marble", small=True)

    def spray(self, i):
        def frond(base, end, w, stone, swell):
            self.leaf(base, end, w, stone, swell=swell, frond=True)

        # The middle basket has the highest pod on a short stalk.
        # On its neighbours a tilted fruit breaks the silhouette.
        self.seedhead(
            ((-66, 0, -24)[i], -53, (863, 926, 891)[i]),
            1.18,
            ((0.4, -0.31, 0.24)[i], -0.50, 1),
        )
        for side in (-1, 1):
            for j in (0, 1):
                x = side * (121 + j * 106)
                y = (-44 if j else 20) + 19 * sin(i + 2 * side)
                z = 777 + (1 - j) * 47 + 21 * sin(i * 1.76 + side + j * 2.0)
                self.bead(
                    (x, y - 33, z),
                    (74, 71, 71 if j else 76),
                    "stone" if j else "marble",
                    fruit=True,
                )
                frond(
                    (x, y + 14, z - 49),
                    (x + side * 79, y + 86, z + 97 - j * 43),
                    40,
                    "trim" if side == 1 else "stone",
                    swell=10,
                )
                frond(
                    (x, y - 22, z - 65),
                    (x + side * 107, y - 77, z + 36),
                    42,
                    "marble",
                    swell=25,
                )
            frond((side * 224, 19, 671), (side * 331, -27, 781), 52, "marble", swell=22)
            # Tilt the front leaves into the cove behind the scallop.
            frond((side * 66, -63, 712), (side * 170, -153, 839), 47, "stone", swell=14)
            frond((side * 104, -66, 724), (side * 54, -147, 862), 43, "marble", swell=17)
            if self.fine:
                self.bead((side * 136, -134, 773), (28, 31, 27), "marble", small=True)
                self.bead((side * 96, -144, 784), (20, 22, 24), "trim", small=True)
            self.bead((side * 85, 108, 759), (72, 66, 68), "stone", small=True, fruit=True)
        frond((0.3, -72, 720), (-16, -159, 852), 48, "stone", swell=19)
        if i != 1:
            self.seedhead(
                (168, 69, 881) if i == 0 else (-207, 65, 849),
                0.73,
                (0.39 if i == 0 else -0.31, -0.63, 0.71),
            )
        frond((-16, 7, 715), (49, 60, 953 if i == 1 else 887), 57, "marble", swell=23)
        frond((0, 51, 696), (-38, 139, 912), 54, "stone", swell=18)
        frond((45, 47, 692), (174, 111, 859), 62, "stone", swell=27)


def build(fine=False):
    for i, place in enumerate(PLACES):
        item = Blossom(i, fine)
        item.bowl()
        item.fan()
        item.pendant()
        item.spray(i)
        item.seat(*place)
    bank(fine)


def bank(fine):
    # A sill is carried on shallow stepped shoulders on the existing coping.
    # A projecting cap takes the slightly turned rectangular base above.
    c = Course(SUBJECT, "Bank • corbels")
    for i, (x, y, bearing, scale) in enumerate(PLACES):
        a = radians(bearing)
        dx, dy = [(-0.094, 0.071), (-0.088, 0.026), (0.106, -0.013)][i]
        rows = []
        for z, weight, w, d in [
            (0.047, 1, 0.178, 0.142),
            (0.109, 0.65, 0.194, 0.148),
            (0.193, 0.24, 0.222, 0.153),
            (0.223, 0.03, 0.265, 0.182),
            (0.26, 0.0, 0.257, 0.178),
        ]:
            rows.append(
                [
                    (
                        x + u * w * cos(a) - v * d * sin(a) + weight * dx,
                        y + u * w * sin(a) + v * d * cos(a) + weight * dy,
                        z,
                    )
                    for u, v in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
                ]
            )
        c.stack(rows, "stone")
    c.object(mirror=True)
    # Two straight bays and the low sweep returning to the rolled west lip.
    for i, (a, b) in enumerate(
        [
            ((6.72, -15.815), (7.513, -15.043)),
            ((7.513, -15.043), PLACES[2][:2]),
            (PLACES[2][:2], PLACES[1][:2]),
            (PLACES[1][:2], PLACES[0][:2]),
        ]
    ):
        p, q = Vector(a), Vector(b)
        tangent = (q - p).normalized()
        normal = Vector((-tangent.y, tangent.x))
        half_span = (q - p).length * 500
        work = Blossom(i, fine)
        work.name = f"Bank • low return {i + 1}"
        # Change in elevation read from visible steps below the baskets.
        if i:
            n = 5 if i == 3 else 2 if i == 1 else 1
            work.stack(
                [
                    [
                        ((half_span + 17) * (2 * j / n - 1), y, h)
                        for y, h in [
                            (-85, 196),
                            (-76, 250),
                            (-61, 262),
                            (-73, 282),
                            (73, 282),
                            (61, 262),
                            (76, 250),
                            (85, 196),
                        ]
                    ]
                    for j in range(n + 1)
                ],
                "stone",
            )
        for s in (-1, 1):
            gap = 80
            turn = i == 0 or (i == 1 and s < 0)
            root = s * (half_span - (28 if turn else 185))
            work.curl(
                [
                    (root, 352, 17, 0),
                    (root * 0.94, 354, 23, 0),
                    (root * 0.88, 328, 31, 0),
                    (root * 0.8, 304, 29, 0),
                    (root * 0.61, 329, 26, 0),
                    (root * 0.35, 292, 35, 0),
                    (s * gap * 1.26, 318, 29, 0),
                    (s * gap * 0.62, 395, 38, 0),
                    (s * gap * 0.82, 462, 32, 0),
                    (s * gap * 1.48, 464, 24, 0),
                    (s * gap * 1.66, 431, 21, 0),
                    (s * gap * 1.42, 420, 12, 0),
                ],
                58,
                "marble",
                True,
            )
            if fine:
                work.curl(
                    [
                        (s * gap * 0.69, 395, 13, -44),
                        (s * gap * 1.21, 361, 21, -47),
                        (s * gap * 1.97, 361, 22, -39),
                        (s * gap * 2.28, 330, 6, -28),
                    ],
                    35,
                    "stone",
                    True,
                )
                work.leaf(
                    (s * gap * 1.18, -32, 337),
                    (s * gap * 2.38, -33, 296),
                    32,
                    "trim",
                    swell=17,
                    pendant=True,
                )
        if i == 1:
            work.bead((-half_span + 3, 0, 337), (83, 73, 55), "marble", small=True)
            if fine:
                for s in (-1, 1):
                    work.leaf(
                        (-half_span + 8, 28 * s, 315),
                        (-half_span + 90, s * 51, 431),
                        47,
                        "trim",
                        normal=(0, s, 0),
                        swell=17,
                    )
        if fine:
            for s in (-1, 1):
                work.leaf(
                    (0, 9 * s, 283),
                    (0, 71 * s, 388),
                    38,
                    "trim",
                    normal=(0, s, 0),
                    swell=19,
                )
        else:
            work.bead((0, 0, 313), (39, 65, 41), "trim", small=True)
        # Follow the curve of the existing rim. The first scroll sits on
        # the higher west lip. Drop the last below the returning water.
        placed = []
        for x, y, z in work.v:
            if i == 3:
                x += 200 * (1 - (x / half_span) ** 2)
            sag = (-0.075, -0.052, -0.034, 0.327)[i] * (1 - (x / half_span) ** 2)
            if i == 0:
                z += 39
            elif i == 3 and z > 282:
                z = 282 + (z - 282) * 0.85
            placed.append(
                (
                    *((p + q) * 0.5 + tangent * (x / 1000) + normal * (y / 1000 + sag)),
                    z / 1000,
                )
            )
        work.v = placed
        work.object(mirror=True)
