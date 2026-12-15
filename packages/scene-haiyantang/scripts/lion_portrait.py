"""Optional close study of the crouching lions of plate X (S001).

Only the low pose and broken silhouette of the mane follow the engraving.
Interpretation as lions follows S058. Facial anatomy, detail and cutting
belong to the modern study. Coordinates are in metres. MOUTH and face()
set the shared origin and jet frame. The torso follows the court axes.
The original carving remains in lions.py for distant views.
"""

from itertools import pairwise
from math import cos, exp, pi, sin, tau

from lions import MOUTH, face, plinth
from masonry import Course
from mathutils import Vector


class Portrait(Course):
    def leaf(self, x, y, z, w, h, material="trim", axis=0):
        # The opposing roots of the original pedestal foliage share points.
        # Separate only the buried ends to survive 16-bit quantisation.
        first = len(self.v)
        super().leaf(x, y, z, w, h, material, axis)
        for p in self.v[first : first + 4]:
            p.x += 0.003 if axis > 0 else -0.003


def bell(r):
    return exp(-r * r)


def ease(t):
    t = min(max(0, t), 1)
    return t * t * (3 - 2 * t)


def spline(rows, n):
    """Tensioned cubic Hermite sections, including the last endpoint once."""
    for j, (a, b) in enumerate(pairwise(rows)):
        prev = rows[max(j - 1, 0)]
        nxt = rows[min(j + 2, len(rows) - 1)]
        for i in range(n):
            t = i / n
            yield [
                x
                + (y - x) * (3 - 2 * t) * t * t
                + 0.45 * (y - p) * t * (1 - t) ** 2
                + 0.45 * (q - x) * t * t * (t - 1)
                for x, y, p, q in zip(a, b, prev, nxt)
            ]
    yield rows[-1]


# Work from the roots to the points of the locks, in changing radial sections.
# Two cuts in the exposed face leave a narrow rolled ridge between them.
WAVES = [
    (-1, 0),
    (-0.91, 0.51),
    (-0.73, 0.80),
    (-0.58, 0.84),
    (-0.48, 0.40),
    (-0.38, 0.92),
    (-0.19, 1.055),
    (0.08, 1.076),
    (0.243, 0.967),
    (0.316, 0.51),
    (0.40, 0.949),
    (0.61, 0.838),
    (0.84, 0.58),
    (0.979, 0.27),
    (1, -0.08),
    (0.55, -0.756),
    (-0.20, -0.90),
    (-0.70, -0.74),
]


def profile_section(at_end):
    # Both flutes fade out where a lock or eyebrow terminates.
    if at_end:
        angles = [pi * j / 14 for j in range(15)] + [1.25 * pi, 1.5 * pi, 1.75 * pi]
        return [(-cos(a), sin(a)) for a in angles]
    return WAVES


def fluted(c, rows, place, step=2, material="marble"):
    sections = []
    for i, row in enumerate(spline(rows, step)):
        shape = profile_section(i == 0 or i == step * (len(rows) - 1))
        sections.append([place(row, across, z) for across, z in shape])
    c.stack(sections, material, True)


def lock(c, s, x, angle, length, profile, root=0, turn=0, side=False, grooves=1, step=2):
    """Each section lies in a radial half-plane, so even the tight tips remain closed."""
    rings = []
    count = step * (len(profile) - 1)
    for i, (shift, r, width, height) in enumerate(spline(profile, step)):
        u = i / count
        a = angle + u * length
        points = []
        for across, z in profile_section(i == 0 or i == count):
            if grooves < 0:
                across = -across
            across += 0.152 * sin(2 * pi * u + turn) * (1 - across * across)
            d = x + shift + width * across
            radius = r + height * z
            if side:
                p = Vector((d, root + s * radius * sin(a), 0.213 + radius * cos(a)))
            else:
                p = face(d, s * radius * sin(a), root + radius * cos(a))
            points.append(p)
        rings.append(points)
    c.stack(rings, "marble", True)


def tuft(row, across, z):
    x, y, h, sy, sz = row
    return x, y + sy * across, h + sz * z


def face_plane(t, y, z):
    """One sweep over the whole face, from the lip to the temples."""
    v = abs(y)
    # Start at the spout. Soften the rim at the throat but leave a shallow
    # groove between the chin and the rolled edge.
    d = 0.006 + 0.225 * t * t - 0.046 * bell(t / 0.125)
    d -= 0.089 * bell(v / 0.122) * bell((z + 0.133) / 0.047)
    d -= 0.027 * bell(v / 0.045) * bell((z + 0.171) / 0.029)
    d += 0.034 * bell((z + 0.10 - v * v * 4.3) / 0.011) * bell(v / 0.157)
    # Whisker pads and philtrum. A shallow lateral crease falls away from
    # the nose, curves around each pad and joins the lower cheek.
    d -= 0.151 * bell((v - 0.114) / 0.066) * bell((z - 0.050) / 0.087)
    d += 0.023 * bell(v / 0.026) * bell((z - 0.097) / 0.039)
    d += 0.016 * bell((v - 0.041) / 0.025) * bell((z - 0.090) / 0.031)
    d += 0.019 * bell((v - 0.128) / 0.062) * bell((z - 0.019 + 0.23 * (v - 0.130)) / 0.011)
    d += 0.050 * bell((v - 0.185 + 5.0 * (z - 0.047) ** 2) / 0.012) * bell((z - 0.038) / 0.082)
    d -= 0.071 * bell((v - 0.219) / 0.042) * bell((z - 0.054) / 0.096)
    d -= 0.030 * bell((v - 0.174) / 0.052) * bell((z + 0.058) / 0.063)
    # The bridge rises from the muzzle into the undercut between the eyes.
    d -= 0.075 * bell(v / 0.095) * bell((z - 0.157) / 0.061)
    d -= 0.046 * bell(v / 0.060) * bell((z - 0.235) / 0.069)
    d += 0.010 * bell((v - 0.064 - 0.18 * (z - 0.136)) / 0.014) * bell((z - 0.157) / 0.071)
    # Three shallow sweeping strokes at each side of the muzzle.
    for j in range(3):
        m = v - (0.087 + 0.012 * j)
        d += (
            0.014
            * bell(m / 0.042)
            * bell((z - 0.088 + 0.023 * j + 0.24 * m + 4.6 * m * m) / 0.0066)
        )
        d -= (
            0.006
            * bell(m / 0.045)
            * bell((z - 0.078 + 0.023 * j + 0.24 * m + 4.6 * m * m) / 0.0071)
        )
    # Cheek plane, sockets, brows and two curved incisions on the forehead.
    brow = 0.242 + 0.021 * bell((v - 0.168) / 0.067) - 0.043 * ease((v - 0.206) / 0.064)
    d += 0.048 * bell((v - 0.119) / 0.077) * bell((z - 0.203) / 0.035)
    d -= 0.038 * bell((v - 0.182) / 0.059) * bell((z - 0.154) / 0.053)
    d -= 0.089 * bell((v - 0.143) / 0.127) * bell((z - brow) / 0.037)
    d += 0.007 * bell((v - 0.121) / 0.135) * bell((z - brow - 0.043) / 0.012)
    d -= 0.031 * bell((v - 0.114) / 0.122) * bell((z - brow - 0.066) / 0.019)
    d += 0.018 * bell((v - 0.041 + 0.13 * (z - 0.298)) / 0.014) * bell((z - 0.302) / 0.052)
    d += (
        0.018
        * bell((z - 0.332 - 0.012 * bell(v / 0.059) + 0.018 * bell((v - 0.095) / 0.038)) / 0.010)
        * bell(v / 0.128)
    )
    d -= 0.009 * bell(v / 0.077) * bell((z - 0.337 - 0.021 * bell(v / 0.042)) / 0.013)
    d += (
        0.024
        * bell((v - 0.131 - 0.024 * bell((z - 0.161) / 0.028)) / 0.013)
        * bell((z - 0.141) / 0.044)
    )
    d -= 0.056 * bell((v - 0.215) / 0.059) * bell((z - 0.139 - 0.35 * (v - 0.215)) / 0.029)
    d += 0.028 * bell((v - 0.201) / 0.059) * bell((z - 0.169 - 0.45 * (v - 0.201)) / 0.012)
    d -= (
        0.031
        * bell((v - 0.067) / 0.041)
        * bell((z - 0.271 + 0.033 * bell((v - 0.024) / 0.052)) / 0.027)
    )
    return d


def skull(c):
    # The cap at u=-26 mm shares its edge with the dark inner throat.
    # Wrapping all the way round the recess keeps water free at every azimuth.
    n = 128
    path = [tau * j / n for j in range(n)]
    rings = [
        [
            face(
                u + (0.031 * max(0, -sin(a)) ** 2 if u < -0.03 else 0),
                w * cos(a),
                -0.008
                + h * sin(a) * (1 - 0.075 * cos(a) ** 2)
                + 0.009 * cos(a) ** 2
                - 0.006 * max(0, sin(a)) ** 19,
            )
            for a in path
        ]
        for u, w, h in [(-0.026, 0.053, 0.063), (-0.069, 0.067, 0.063), (-0.081, 0.071, 0.064)]
    ]
    for j in range(48):
        t = j / 47
        ring = []
        for a in path:
            v = (0.074 + 0.221 * t) * cos(a)
            z = (
                -0.008
                + 0.117 * t
                + (0.065 + 0.242 * t) * sin(a) * (1 - 0.075 * cos(a) ** 2 * (1 - t) ** 2)
                + 0.009 * cos(a) ** 2 * (1 - t) ** 3
                - 0.006 * max(0, sin(a)) ** 19 * (1 - t) ** 8
            )
            u = face_plane(t, v, z)
            rim = -0.086 + 0.031 * max(0, -sin(a)) ** 2
            u = rim + (u - rim) * ease(t / 0.109)
            u += 0.019 * bell((t - 0.135) / 0.037) * max(0, -sin(a)) ** 0.65
            ring.append(face(u, v, z))
        rings.append(ring)
    for u, w, h, zc in [(0.308, 0.313, 0.308, 0.11), (0.464, 0.244, 0.252, 0.088)]:
        rings.append([face(u, w * cos(a), zc + h * sin(a)) for a in path])
    k = len(c.f)
    c.stack(rings, "marble", True)
    for name in ["shadow", "dark"]:
        if name not in c.slots:
            c.slots.append(name)
    for i in range(k, k + 2 * n):
        c.polygon_data[i] = (c.slots.index("shadow"), True)
    c.polygon_data[-2] = (c.slots.index("dark"), False)


def nostril(c, s):
    # One curved aperture and its rolled edge per side. Drive all points
    # off a common set of sections so glancing views still show the bevel.
    n = 32
    rows = []
    for radius, d in [
        (0.30, -0.007),
        (0.69, -0.009),
        (0.86, -0.012),
        (0.95, -0.014),
        (1.00, -0.019),
        (1.24, -0.023),
        (1.48, -0.022),
        (1.75, -0.015),
        (1.89, 0.000),
        (1.62, 0.032),
    ]:
        row = []
        for i in range(n):
            a = tau * i / n
            x = radius * cos(a)
            v = 0.059 + 0.0217 * x
            z = 0.132 + 0.009 * radius * sin(a) + 0.007 * x + 0.0043 * x * x
            u = -0.149 + 0.026 * x + d + 0.004 * max(0, -x - 1.0) ** 2 - 0.003 * bell(x / 0.66)
            row.append(face(u, s * v, z))
        rows.append(row)
    first = len(c.f)
    c.stack(rows, "stone", True)
    for j in range(first, first + 4 * n):
        c.polygon_data[j] = (c.slots.index("shadow"), True)
    c.polygon_data[-2] = (c.slots.index("shadow"), False)


def nose(c):
    # Flatten the nose bridge, round the sides where they meet the cheek.
    # The central cleft continues down into the groove above the lip.
    n = 40
    rows = []
    for j in range(1, 12):
        r = j / 11
        row = []
        for i in range(n):
            a = tau * i / n
            v = 0.094 * r * cos(a) * (1 + 0.41 * r * sin(a))
            h = 0.142 + 0.051 * r * sin(a) + 0.007 * (v / 0.10) ** 2
            u = -0.165 + 0.032 * (v / 0.102) ** 2 + 0.024 * r**4 + 0.022 * max(0, r * sin(a)) ** 3
            u += 0.010 * bell(v / 0.008) * bell((h - 0.109) / 0.024)
            row.append(face(u, v, h))
        rows.append(row)
    for d, sy, sz in [(-0.100, 0.096, 0.056), (-0.015, 0.087, 0.062)]:
        rows.append(
            [face(d, sy * cos(tau * i / n), 0.147 + sz * sin(tau * i / n)) for i in range(n)]
        )
    c.stack(rows, "stone", True)
    for sign in (-1, 1):
        nostril(c, sign)


def eye(c, s):
    # Pupil, bevel and iris recede inside the carved stone. Swing the
    # outer canthus backwards towards the temple. Keep both lids continuous.
    n = 28
    rows = []
    sections = [
        (0.030, 0.004, 0.004, 0.0),
        (0.032, 0.009, 0.009, 0.0),
        (0.023, 0.011, 0.011, 0.0),
        (0.020, 0.014, 0.013, 0.0),
        (0.024, 0.016, 0.015, 0.0),
        (0.027, 0.018, 0.016, 0.0),
        (0.023, 0.019, 0.018, 0.0),
        (0.027, 0.029, 0.021, 0.1),
        (0.033, 0.043, 0.022, 0.25),
        (0.040, 0.056, 0.023, 0.42),
        (0.049, 0.063, 0.024, 0.5),
        (0.088, 0.066, 0.033, 0.5),
        (0.118, 0.050, 0.031, 0.4),
    ]
    angles = [tau * i / n for i in range(n)]
    for x, w, h, pinch in sections:
        r = []
        for a in angles:
            v = w * cos(a)
            z = h * sin(a) * (1 - pinch * cos(a) ** 2)
            r.append(face(x + 0.63 * v + 0.22 * z, s * (0.126 + v), 0.210 + z + 0.104 * v))
        rows.append(r)
    k = len(c.f)
    c.stack(rows, "marble", True)
    for i in range(6 * n):
        mat = "shadow" if i < 2 * n else "stone"
        c.polygon_data[k + i] = (c.slots.index(mat), True)
    c.polygon_data[-2] = (c.slots.index("shadow"), False)
    rows = []
    for x, w, h in [
        (0.083, 0.054, 0.018),
        (0.036, 0.051, 0.018),
        (0.021, 0.051, 0.020),
        (0.014, 0.054, 0.023),
        (0.013, 0.059, 0.027),
        (0.017, 0.064, 0.031),
        (0.032, 0.072, 0.037),
        (0.046, 0.081, 0.041),
        (0.107, 0.079, 0.043),
        (0.132, 0.062, 0.042),
    ]:
        r = []
        for a in angles:
            v = w * cos(a)
            z = h * sin(a) * (1 - 0.45 * cos(a) ** 2)
            u = x - 0.0015 + 0.62 * v + 0.32 * z + 0.020 * cos(a) ** 2 - 0.015 * max(0, sin(a))
            r.append(face(u, s * (0.126 + v), 0.210 + z + 0.104 * v))
        rows.append(r)
    # Roll both edges into the cheek, leaving an almond-shaped window.
    f = []
    for i in range(len(rows)):
        a = i * n
        b = (i + 1) % len(rows) * n
        for j in range(n):
            k = (j + 1) % n
            f.append((a + j, a + k, b + k, b + j))
    c.add([point for r in rows for point in r], f, "marble", True)


def ear(c, s):
    # Overhanging auricle with an inset cup. A heavier top lip and
    # pinched bottom tuck the ear into the adjacent tresses.
    n = 24
    rows = []
    for u, w, h in [
        (0.232, 0.014, 0.011),
        (0.224, 0.037, 0.037),
        (0.207, 0.049, 0.050),
        (0.210, 0.056, 0.056),
        (0.217, 0.064, 0.064),
        (0.203, 0.076, 0.078),
        (0.195, 0.086, 0.085),
        (0.206, 0.098, 0.099),
        (0.225, 0.107, 0.111),
        (0.281, 0.119, 0.115),
        (0.33, 0.106, 0.097),
        (0.369, 0.066, 0.044),
    ]:
        row = []
        for j in range(n):
            a = tau * j / n
            v = w * cos(a) * (1 + 0.19 * sin(a))
            z = h * sin(a)
            fold = 0.013 * bell((w - 0.044) / 0.026) * bell((cos(a) + 0.51) / 0.52) * max(0, sin(a))
            row.append(face(u + 0.48 * v - 0.25 * z - fold, s * (0.322 + v), 0.326 + z - 0.12 * v))
        rows.append(row)
    c.stack(rows, "marble", True)


def expression(c, s):
    # Two deeply cut eyebrow arches, narrowing towards the temple.
    def ridge(row, across, z):
        v, u, w, depth, height = row
        return face(u - z * depth, s * v, w + across * height)

    fluted(
        c,
        [
            (0.005, 0.061, 0.273, 0.005, 0.007),
            (0.025, 0.030, 0.265, 0.029, 0.019),
            (0.059, 0.026, 0.260, 0.044, 0.034),
            (0.095, 0.041, 0.270, 0.052, 0.035),
            (0.133, 0.064, 0.281, 0.053, 0.032),
            (0.176, 0.088, 0.295, 0.052, 0.038),
            (0.203, 0.113, 0.294, 0.055, 0.036),
            (0.224, 0.134, 0.280, 0.054, 0.031),
            (0.242, 0.156, 0.252, 0.041, 0.021),
            (0.264, 0.195, 0.231, 0.029, 0.011),
        ],
        ridge,
    )

    # Incline the tooth into the spout, keeping the clear jet bore.
    def canine():
        rings = []
        for w, u, v, r in [
            (0.060, -0.064, 0.066, 0.017),
            (0.029, -0.071, 0.063, 0.014),
            (0.009, -0.071, 0.058, 0.012),
            (-0.011, -0.063, 0.052, 0.008),
            (-0.018, -0.056, 0.050, 0.005),
            (-0.021, -0.048, 0.049, 0.002),
        ]:
            rings.append(
                [
                    face(u + r * cos(a), s * v + r * sin(a), w)
                    for a in [tau * i / 10 for i in range(10)]
                ]
            )
        c.stack(rings, "trim", True)

    canine()
    fluted(
        c,
        [
            (0.058, 0.024, 0.154, 0.004, 0.004),
            (0.092, 0.019, 0.156, 0.018, 0.010),
            (0.121, 0.026, 0.168, 0.025, 0.014),
            (0.164, 0.044, 0.173, 0.028, 0.015),
            (0.188, 0.062, 0.183, 0.030, 0.016),
            (0.211, 0.088, 0.200, 0.027, 0.015),
            (0.227, 0.171, 0.211, 0.009, 0.006),
        ],
        ridge,
    )


def beard(c, s):
    # Two shorter cheek tufts curl down from the jaw.
    for i in range(2):
        x = 0.029 + 0.084 * i
        lock(
            c,
            s,
            x,
            1.55 + i * 0.43,
            1.13 + 0.035 * i,
            [
                (0.029, 0.147, 0.024, 0.023),
                (0.008, 0.174, 0.034, 0.034),
                (0.021, 0.188, 0.040, 0.042),
                (0.052, 0.205, 0.046, 0.040),
                (0.066, 0.214, 0.038, 0.031),
                (0.036, 0.201, 0.018, 0.025),
                (0.009, 0.182, 0.006, 0.007),
            ],
            0.035 - 0.014 * i,
            i * 0.8,
        )


def temple(c):
    # On the outside of the turn the hair must fill a wider span
    # from the lateral whiskers to the shoulder.
    def strand(row, across, z):
        h, u, v, w, d = row
        return face(u + w * across * 0.78 - d * z * 0.6, -v - w * across * 0.6 - d * z * 0.78, h)

    fluted(
        c,
        [
            (0.274, 0.246, 0.348, 0.011, 0.012),
            (0.237, 0.209, 0.361, 0.052, 0.053),
            (0.174, 0.171, 0.369, 0.069, 0.058),
            (0.138, 0.144, 0.361, 0.073, 0.060),
            (0.092, 0.130, 0.358, 0.081, 0.062),
            (0.046, 0.149, 0.356, 0.075, 0.063),
            (0.008, 0.176, 0.350, 0.068, 0.056),
            (-0.032, 0.168, 0.343, 0.052, 0.047),
            (-0.055, 0.133, 0.323, 0.034, 0.032),
            (-0.067, 0.115, 0.303, 0.008, 0.009),
        ],
        strand,
        3,
    )


def nape(c):
    # These raised strands knit the two sweeps over the shoulders.
    for s in (-1, 1):
        fluted(
            c,
            [
                (0.175 + 0.006 * s, 0.311 + 0.04 * s, 0.448, 0.041, 0.054),
                (0.296, 0.314 + 0.084 * s, 0.524, 0.087, 0.084),
                (0.416, 0.368 + 0.095 * s, 0.604, 0.124, 0.079),
                (0.542, 0.424 + 0.079 * s, 0.633, 0.111, 0.072),
                (0.673, 0.389 + 0.103 * s, 0.626, 0.099, 0.075),
                (0.828, 0.391 + 0.113 * s, 0.590, 0.088, 0.075),
                (0.985, 0.476 + 0.105 * s, 0.523, 0.063, 0.061),
                (1.009, 0.496 + 0.097 * s, 0.501, 0.052, 0.049),
                (1.138, 0.507 + 0.071 * s, 0.452, 0.015, 0.014),
            ],
            tuft,
        )
    fluted(
        c,
        [
            (0.184, 0.234, 0.530, 0.026, 0.013),
            (0.328, 0.239, 0.601, 0.061, 0.062),
            (0.511, 0.345, 0.661, 0.091, 0.064),
            (0.673, 0.416, 0.651, 0.097, 0.066),
            (0.789, 0.428, 0.605, 0.089, 0.068),
            (0.901, 0.445, 0.576, 0.066, 0.064),
            (1.059, 0.425, 0.531, 0.052, 0.053),
            (1.123, 0.394, 0.498, 0.036, 0.037),
            (1.141, 0.368, 0.452, 0.012, 0.014),
        ],
        tuft,
    )


def shoulder(c, s):
    # Interleave shorter locks over the shoulder. In the projecting
    # breast the planes turn from the cranial axis onto the torso.
    x = 0.497 if s < 0 else 0.218
    lock(
        c,
        s,
        x,
        0.451,
        1.804,
        [
            (0.021, 0.295, 0.038, 0.026),
            (0.017, 0.338, 0.078, 0.062),
            (-0.014, 0.373, 0.073, 0.065),
            (-0.023, 0.387, 0.064, 0.055),
            (0.012, 0.392, 0.078, 0.058),
            (0.038, 0.391, 0.069, 0.053),
            (0.041, 0.414, 0.048, 0.038),
            (-0.003, 0.396, 0.022, 0.027),
            (-0.058, 0.337, 0.009, 0.007),
        ],
        0.319,
        1.58 * s,
        True,
        -1,
    )
    lock(
        c,
        s,
        0.388,
        0.97,
        1.60,
        [
            (0.039, 0.244, 0.045, 0.028),
            (0.028, 0.276, 0.077, 0.061),
            (0.003, 0.302, 0.079, 0.069),
            (-0.023, 0.326, 0.081, 0.07),
            (-0.008, 0.341, 0.083, 0.065),
            (0.043, 0.347, 0.055, 0.043),
            (0.053, 0.329, 0.029, 0.025),
            (0.014, 0.279, 0.006, 0.006),
        ],
        0.101,
        1.46 * s,
        False,
        1,
    )


def mane(c):
    nape(c)
    # A shorter tuft turns across the parting.
    lock(
        c,
        1,
        0.243,
        -0.85,
        0.985,
        [
            (0.083, 0.230, 0.016, 0.024),
            (0.050, 0.288, 0.057, 0.056),
            (0.004, 0.322, 0.069, 0.072),
            (-0.043, 0.356, 0.075, 0.080),
            (-0.097, 0.332, 0.062, 0.064),
            (-0.119, 0.291, 0.037, 0.038),
            (-0.083, 0.222, 0.007, 0.008),
        ],
        0.093,
        2.47,
        False,
        1,
        3,
    )
    # The engraving suggests several irregular sweeps of hair, curving down
    # over the shoulder. Offset each by hand and tuck its points into the next.
    for s in (-1, 1):
        # Axial position, shoulder height and angle of the lock's tip.
        if s < 0:
            strands = [
                (0.586, 0.379, 2.43),
                (0.701, 0.37, 2.24),
                (0.861, 0.346, 2.05),
                (1.024, 0.329, 2.33),
                (1.151, 0.257, 2.04),
            ]
        else:
            strands = [
                (0.299, 0.33, 2.41),
                (0.442, 0.374, 2.13),
                (0.606, 0.368, 2.28),
                (0.804, 0.354, 2.05),
                (0.918, 0.31, 2.03),
            ]
        for i, (x, h, end) in enumerate(strands):
            a = (-0.245 if s < 0 else -0.04) + 0.055 * cos(i * 3.1 + s)
            r = h + 0.065
            bend = (0.013 - 0.026 * i) if s < 0 else (0.095 - 0.026 * i)
            skew = 0.090 * cos(i * 1.68 + 0.66 * s)
            curl = [0.03, -0.04, -0.034, 0.07, 0.024][i]
            root = 0.37 + 0.017 * i
            lock(
                c,
                s,
                x,
                a,
                end - a,
                [
                    (-0.024, h - 0.036, 0.062, 0.032),
                    (0.026, 0.98 * h, 0.102, 0.068),
                    (0.016 + 0.041 * sin(i), 0.984 * h, 0.121, 0.086),
                    (-0.022 - 0.025 * cos(i), r - 0.048, 0.114, 0.085),
                    (bend * 0.39 + skew * 0.6, r - 0.025, 0.108, 0.089),
                    (bend * 0.74 + skew, r - 0.018, 0.102, 0.076),
                    (bend + 0.011 + skew * 0.82, r - 0.004, 0.068, 0.052),
                    (bend + skew * 0.36 + curl * 0.83, r - 0.019, 0.043, 0.038),
                    (bend - 0.017 + skew * 0.04 + curl * 1.38, r - 0.081, 0.007, 0.009),
                ],
                root,
                i * 0.9 + s * 0.42,
                True,
                1 if i % 2 else -1,
                2 if i in (1, 4) else 3,
            )
        shoulder(c, s)
        if s < 0:
            temple(c)
        # Layer the brow curls outside the cheek, beneath the ears.
        lock(
            c,
            s,
            0.141,
            1.07,
            1.67,
            [
                (0.037, 0.205, 0.028, 0.031),
                (0.007, 0.230, 0.044, 0.039),
                (0.003, 0.242, 0.066, 0.052),
                (0.010, 0.249, 0.073, 0.060),
                (0.038, 0.239, 0.069, 0.058),
                (0.065, 0.237, 0.046, 0.046),
                (0.039, 0.231, 0.029, 0.038),
                (0.017, 0.207, 0.008, 0.013),
            ],
            0.094,
            s * 0.33,
            False,
            -1,
        )
        lock(
            c,
            s,
            0.184,
            0.70,
            1.82,
            [
                (0.113, 0.222, 0.018, 0.016),
                (0.087, 0.270, 0.063, 0.059),
                (0.019, 0.293, 0.080, 0.069),
                (0.031, 0.312, 0.079, 0.076),
                (0.065, 0.312, 0.075, 0.064),
                (0.087, 0.323, 0.063, 0.049),
                (0.065, 0.338, 0.045, 0.039),
                (0.021, 0.312, 0.009, 0.008),
            ],
            0.134,
            s * 0.45,
        )
        lock(
            c,
            s,
            0.313,
            0.66,
            1.73,
            [
                (0.103, 0.248, 0.025, 0.021),
                (0.082, 0.302, 0.071, 0.051),
                (0.026, 0.326, 0.108, 0.067),
                (0.012, 0.341, 0.096, 0.075),
                (0.045, 0.370, 0.103, 0.071),
                (0.065, 0.344, 0.078, 0.065),
                (0.079, 0.350, 0.031, 0.024),
                (0.067, 0.372, 0.006, 0.007),
            ],
            0.103,
            s * 0.57,
            False,
            -1,
        )
        lock(
            c,
            s,
            0.377,
            -0.19 if s < 0 else 0.028,
            1.85,
            [
                (0.061, 0.274, 0.032, 0.034),
                (0.025, 0.331, 0.087, 0.063),
                (0.056, 0.328, 0.117, 0.073),
                (0.066, 0.359, 0.131, 0.079),
                (0.082, 0.396, 0.129, 0.075),
                (0.151, 0.382, 0.108, 0.068),
                (0.237, 0.392, 0.036, 0.038),
                (0.245, 0.311, 0.009, 0.009),
            ],
            0.126,
            s * 0.47,
        )
        lock(
            c,
            s,
            0.190,
            0.91 if s < 0 else 1.13,
            -0.726 if s < 0 else -0.873,
            [
                (0.090, 0.246, 0.032, 0.016),
                (0.067, 0.306, 0.060, 0.053),
                (0.051, 0.338, 0.072, 0.073),
                (-0.006, 0.341, 0.076, 0.074),
                (-0.023, 0.314, 0.069, 0.069),
                (-0.059, 0.279, 0.049, 0.051),
                (-0.080, 0.251, 0.029, 0.030),
                (-0.023, 0.197, 0.007, 0.008),
            ],
            0.112,
            s * 0.5,
        )


def forepaw(c, s):
    # Build the shoulder into the turn of the wrist, then split the
    # convex front of the hanging paw with three incised grooves.
    rows = [
        (0.908, 0.412, 0.179, 0.066, 0.187, 0),
        (0.726, 0.415, 0.136, 0.136, 0.225, 0),
        (0.561, 0.376, 0.058, 0.143, 0.248, 0),
        (0.440, 0.345, 0.017, 0.117, 0.266, 0),
        (0.312, 0.317, -0.020, 0.101, 0.288, 0),
        (0.242, 0.298, -0.070, 0.095, 0.292, 0.05),
        (0.207, 0.273, -0.129, 0.096, 0.295, 0.025),
        (0.186, 0.249, -0.178, 0.113, 0.301, 0.39),
        (0.173, 0.232, -0.211, 0.126, 0.299, 0.84),
        (0.161, 0.223, -0.239, 0.124, 0.297, 0.99),
        (0.162, 0.218, -0.272, 0.103, 0.293, 1),
        (0.165, 0.213, -0.292, 0.069, 0.291, 0.79),
        (0.165, 0.210, -0.297, 0.029, 0.291, 0.32),
    ]
    stations = list(spline(rows, 2))
    rings = []
    section = [
        (-1, 0),
        (-0.947, 0.313),
        (-0.820, 0.571),
        (-0.702, 0.682),
        (-0.622, 0.726),
        (-0.571, 0.770),
        (-0.515, 0.831),
        (-0.323, 0.946),
        (-0.088, 0.991),
        (0, 1),
        (0.088, 0.991),
        (0.323, 0.946),
        (0.515, 0.831),
        (0.571, 0.770),
        (0.622, 0.726),
        (0.702, 0.682),
        (0.820, 0.571),
        (0.947, 0.313),
        (1, 0),
        (0.887, -0.421),
        (0.713, -0.621),
        (0.28, -0.809),
        (-0.28, -0.809),
        (-0.713, -0.621),
        (-0.887, -0.421),
    ]
    for i, (x, y, z, r, d, g) in enumerate(stations):
        pre = stations[max(0, i - 1)]
        nex = stations[min(i + 1, len(stations) - 1)]
        tx, tz = Vector((nex[2] - pre[2], pre[0] - nex[0])).normalized()
        ring = []
        for u, v in section:
            incision = bell((abs(u) - 0.571) / 0.068) + 0.9 * bell(u / 0.060)
            if v > 0:
                v -= 0.37 * g * incision
            turn = 0.50 * ease((-0.010 - z) / 0.205)
            ring.append(
                (
                    x + r * (tx * v * cos(turn) - u * sin(turn)),
                    y + s * d + r * (tx * v * sin(turn) + u * cos(turn)),
                    z + r * tz * v + 0.025 * g * (u * u + 0.75 * incision),
                )
            )
        rings.append(ring)
    c.stack(rings, "marble", True)


def haunch(c, s):
    rows = [
        (1.333, 0.262, 0.007, 0.039, 0.045),
        (1.372, 0.249, 0.058, 0.078, 0.119),
        (1.451, 0.248, 0.098, 0.113, 0.186),
        (1.554, 0.237, 0.119, 0.131, 0.235),
        (1.692, 0.229, 0.133, 0.142, 0.245),
        (1.823, 0.212, 0.111, 0.144, 0.234),
        (1.989, 0.191, 0.081, 0.091, 0.171),
        (2.065, 0.175, 0.070, 0.029, 0.059),
    ]
    rings = []
    for x, d, z, w, h in spline(rows, 2):
        ring = []
        for j in range(16):
            t = tau * j / 16
            ring.append(
                (x + 0.050 * sin(t), 0.478 + s * (d + w * cos(t) - 0.035 * sin(t)), z + h * sin(t))
            )
        rings.append(ring)
    c.stack(rings, "marble", True)
    rows = [
        (1.093, 0.228, -0.077, 0.035, 0.023),
        (1.119, 0.237, -0.074, 0.071, 0.047),
        (1.183, 0.248, -0.060, 0.094, 0.058),
        (1.254, 0.249, -0.051, 0.088, 0.064),
        (1.337, 0.240, -0.056, 0.071, 0.056),
        (1.466, 0.221, -0.066, 0.073, 0.051),
        (1.620, 0.211, -0.045, 0.094, 0.077),
        (1.705, 0.195, -0.039, 0.061, 0.086),
    ]
    rings = []
    for x, d, z, w, h in spline(rows, 2):
        ring = []
        for j in range(16):
            t = tau * j / 16
            u = cos(t)
            v = sin(t)
            toe = bell((x - 1.165) / 0.101) * (
                0.9 * bell(u / 0.18) + 0.7 * bell((abs(u) - 0.73) / 0.13)
            )
            ring.append(
                (x + 0.017 * toe, 0.469 + s * (d + w * u), z + h * v - 0.021 * toe * max(0, v))
            )
        rings.append(ring)
    c.stack(rings, "marble", True)


def tail(c):
    # Leave enough thickness at the tight turn above the rear haunch.
    rows = [
        (1.917, 0.586, 0.291, 0.028),
        (2.074, 0.529, 0.342, 0.045),
        (2.128, 0.352, 0.309, 0.044),
        (2.064, 0.218, 0.232, 0.042),
        (1.969, 0.140, 0.239, 0.043),
        (1.861, 0.148, 0.314, 0.046),
        (1.758, 0.198, 0.409, 0.051),
        (1.650, 0.260, 0.475, 0.053),
        (1.532, 0.337, 0.489, 0.053),
        (1.431, 0.401, 0.476, 0.041),
        (1.329, 0.478, 0.440, 0.013),
    ]
    chain = list(spline(rows, 3))
    c.pipe([r[:3] for r in chain], [r[3] for r in chain], "marble", 10)
    fluted(
        c,
        [
            (1.115, 0.502, 0.415, 0.014, 0.014),
            (1.179, 0.513, 0.426, 0.049, 0.033),
            (1.241, 0.521, 0.429, 0.084, 0.047),
            (1.309, 0.470, 0.435, 0.082, 0.060),
            (1.378, 0.428, 0.460, 0.060, 0.046),
            (1.437, 0.395, 0.474, 0.042, 0.029),
            (1.494, 0.362, 0.476, 0.013, 0.011),
        ],
        tuft,
    )


def beast(c):
    # The narrow waist opens into broad haunches. A slight dorsal groove
    # articulates the back along the line of the curled tail.
    rows = [
        (0.107, 0.193, 0.201, 0.143, 0.181),
        (0.205, 0.216, 0.207, 0.312, 0.313),
        (0.376, 0.278, 0.217, 0.385, 0.385),
        (0.535, 0.337, 0.221, 0.382, 0.398),
        (0.792, 0.407, 0.211, 0.366, 0.378),
        (0.971, 0.428, 0.194, 0.318, 0.341),
        (1.117, 0.452, 0.185, 0.298, 0.280),
        (1.303, 0.481, 0.175, 0.276, 0.249),
        (1.493, 0.481, 0.196, 0.312, 0.271),
        (1.699, 0.486, 0.217, 0.322, 0.288),
        (1.886, 0.478, 0.208, 0.305, 0.287),
        (2.030, 0.467, 0.191, 0.264, 0.266),
        (2.114, 0.459, 0.151, 0.196, 0.225),
        (2.174, 0.453, 0.120, 0.111, 0.164),
        (2.183, 0.451, 0.105, 0.051, 0.093),
    ]
    rings = []
    for x, y, z, w, h in spline(rows, 2):
        r = []
        for i in range(16):
            a = tau * i / 16
            d = 0.013 * bell(cos(a) / 0.18) * max(0, sin(a))
            r.append((x, y + w * cos(a), z + h * sin(a) - d))
        rings.append(r)
    c.stack(rings, "marble", True)
    for s in (-1, 1):
        forepaw(c, s)
        haunch(c, s)
    tail(c)


def fit(c, first):
    # Fit only the contour of the carving, leaving the throat and
    # pedestal untouched. The limits are measured on the original
    # lions.py figures before travel decimation. Each band records the
    # outer extents and the two edges of the undistorted centre.
    points = c.v[first:]
    bands = [
        (-0.2118, -0.105, 1.720, 2.174),
        (-0.1760, -0.113, 0.710, 0.8894),
        (-0.3349, -0.148, 0.348, 0.674),
    ]

    def ramp(t):
        if t <= 0:
            return 0
        if t < 0.25:
            return 2 * t * t / 0.875
        return (t - 0.125) / 0.875

    for axis, (low, start, end, high) in enumerate(bands):
        low0 = min(p[axis] for p in points)
        high0 = max(p[axis] for p in points)
        for j, p in enumerate(points):
            q = list(p)
            q[axis] += (low - low0) * ramp((p[axis] - start) / (low0 - start))
            q[axis] += (high - high0) * ramp((p[axis] - end) / (high0 - end))
            points[j] = q
    c.v[first:] = points


def fan_caps(c):
    """Avoid sliver triangles on the 128-sided stop and the small round recesses."""
    for i in range(len(c.f)):
        face_indices = c.f[i]
        if len(face_indices) < 18:
            continue
        center = sum((Vector(c.v[j]) for j in face_indices), Vector()) / len(face_indices)
        pole = len(c.v)
        c.v.append(center)
        c.f[i] = (face_indices[-1], face_indices[0], pole)
        for a, b in pairwise(face_indices):
            c.f.append((a, b, pole))
            c.polygon_data.append(c.polygon_data[i])


def build():
    """Build both complete replacements in the active Blender collection."""
    for side, name in [(-1, "N"), (1, "S")]:
        c = Portrait(
            "gutter.lion", "Lion portrait • " + name, (side * MOUTH[0], MOUTH[1], MOUTH[2])
        )
        plinth(c)
        first = len(c.v)
        beast(c)
        mane(c)
        skull(c)
        nose(c)
        for side_face in (-1, 1):
            eye(c, side_face)
            ear(c, side_face)
            beard(c, side_face)
            expression(c, side_face)
        fit(c, first)
        fan_caps(c)
        c.v = [(side * x, y, z) for x, y, z in c.v]
        c.object()
