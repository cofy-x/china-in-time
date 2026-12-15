"""S001 and S066. The freestanding jet and its cup, distinct from the scrolls on the bank.

The radii, repeat counts and reverse side are a construction hypothesis.
Retain the original datums at the crown, landing shelf and spill edge.
"""

from math import cos, pi, sin, tau

from filigree import Detail
from mathutils import Vector
from workshop import PLAN


def polar(angle, radius, height, across=0):
    return (
        radius * cos(angle) - across * sin(angle),
        radius * sin(angle) + across * cos(angle),
        height,
    )


def lobes(c, n, profile, name, offset=0):
    """Flute a turned profile. Quieter at the fillets, broad at the shoulders."""
    rings = []
    for z, radius, relief in profile:
        ring = []
        for i in range(n * 4):
            f = (0, 0.78, 1, 0.78)[i % 4]
            ring.append(polar(offset + tau * i / (n * 4), radius + f * relief, z))
        rings.append(ring)
    c.stack(rings, name, True)


def petals(c):
    """Read the pointed pattern as petals with a stud between two ridges."""
    contour = [
        (1.692, 0.675, 0.054, 0.022),
        (1.740, 0.706, 0.062, 0.036),
        (1.825, 0.789, 0.073, 0.047),
        (1.910, 0.891, 0.082, 0.061),
        (1.950, 0.932, 0.086, 0.052),
        (1.985, 0.963, 0.064, 0.046),
        (1.991, 0.971, 0.048, 0.046),
        (2.020, 0.991, 0.042, 0.044),
        (2.039, 1.001, 0.023, 0.037),
        (2.058, 1.011, 0.008, 0.028),
    ]
    if c.fine:
        section = [
            (-1, 0),
            (-0.94, 0.46),
            (-0.81, 1.0),
            (-0.69, 1.04),
            (-0.55, 0.52),
            (-0.23, 0.57),
            (0, 0.76),
            (0.23, 0.57),
            (0.55, 0.52),
            (0.69, 1.04),
            (0.81, 1.0),
            (0.94, 0.46),
            (1, 0),
            (0, -0.69),
        ]
    else:
        contour = [contour[j] for j in (0, 2, 4, 6, 9)]
        section = [(-1, 0), (-0.62, 0.91), (0, 0.47), (0.62, 0.91), (1, 0), (0, -0.66)]
    for i in range(32):
        a = tau * i / 32
        rings = []
        for j, (z, r, w, d) in enumerate(contour):
            # Close the two small ends with a convex cut between the ribs.
            end = c.fine and j in (0, len(contour) - 1)
            rings.append(
                [
                    polar(a, r + d * (1 - u * u if end and v > 0 else v), z, w * u)
                    for u, v in section
                ]
            )
        c.relief(rings, "marble", petal=c.fine)
        c.pearl(polar(a, 1.040, 2.068), 0.0195, "trim")
        c.pearl(polar(a, 0.977, 1.955), 0.0195, "trim")
        if c.fine:
            ridge = []
            for z, r, w in [
                (1.738, 0.714, 0.012),
                (1.789, 0.776, 0.010),
                (1.848, 0.846, 0.013),
                (1.910, 0.943, 0.012),
                (1.948, 0.972, 0.010),
            ]:
                ridge.append(
                    [
                        polar(a, r + w * v, z, u * w)
                        for u, v in [(-1, 0), (-0.48, 0.82), (0.48, 0.82), (1, 0), (0, -1.62)]
                    ]
                )
            c.relief(ridge, "trim")


def belt(c):
    """A narrow astragal divides two ranks of shallow arches."""
    count = 32
    n = 8 if c.fine else 3
    columns = []
    for i in range(count * n):
        x = abs(2 * (i % n) / n - 1)
        curve = (1.0 - x * x) ** 0.5
        rise = 0.47 + 0.53 * curve
        frame = 0.31 + 0.007 * sin(pi * x)
        recess = 0.288 + 0.021 * min(1, x**5 * 3)
        col = [
            (2.700, 0.282),
            (2.770 - 0.063 * rise, 0.295),
            (2.770 - 0.054 * rise, frame),
            (2.770 - 0.041 * rise, frame),
            (2.770 - 0.031 * rise, recess),
            (2.761, recess),
            (2.765, 0.323),
            (2.774, 0.323),
            (2.778, recess),
            (2.770 + 0.032 * rise, recess),
            (2.770 + 0.041 * rise, frame),
            (2.770 + 0.053 * rise, frame - 0.002),
            (2.770 + 0.061 * rise, 0.29),
            (2.837, 0.32),
            (2.856, 0.231),
        ]
        if not c.fine:
            col = [col[j] for j in (0, 2, 4, 6, 7, 9, 11, 13, 14)]
        columns.append([polar(tau * i / (count * n), r, z) for z, r in col])
    # Return along the inside of this narrow collar. Keep the original
    # launch surface through the middle, with no new stone under the jets.
    rings = list(zip(*columns))
    faces = []
    m = len(columns)
    for j in range(len(rings)):
        end = (j + 1) % len(rings)
        for i in range(m):
            right = (i + 1) % m
            faces.append((j * m + i, j * m + right, end * m + right, end * m + i))
    c.add((v for ring in rings for v in ring), faces, "marble", True)


def floret(c, a, r, z, tilt, size, count, *, small=False):
    """Incised petals surrounding a central stone button."""
    out = Vector(polar(a, 1, 0))
    across = Vector(polar(a, 0, 0, 1))
    up = Vector((0, 0, 1))
    normal = (out + tilt * up).normalized()
    lateral = normal.cross(across)
    center = Vector(polar(a, r, z))
    profile = (
        [
            (-0.47, 0.33),
            (-0.21, 0.73),
            (-0.08, 0.99),
            (0.13, 1),
            (0.29, 0.86),
            (0.12, 0.52),
            (0.09, 0.134),
        ]
        if c.fine
        else [(-0.46, 0.34), (0.015, 1), (0.195, 0.93), (0.09, 0.146)]
    )
    n = count * (6 if c.fine else 2)
    if small:
        n = 5 * count
    rows = []
    for depth, reach in profile:
        row = []
        for i in range(n):
            angle = tau * i / n
            open_lobe = 1 - 0.266 * (0.5 + 0.5 * cos(count * angle)) ** 2
            height = depth + 0.044 * sin(count * angle) + 0.104 * cos(count * angle) * reach
            q = angle + 0.51 * a
            ray = across * cos(q) + lateral * sin(q)
            row.append(center + size * (ray * reach * open_lobe + normal * height))
        rows.append(row)
    c.relief(rows, "trim")
    c.pearl(center + normal * (0.17 * size), 0.329 * size, "stone", major=not small)


def wreath(c):
    # A pierced-looking floral silhouette in pale stone. No assumption about
    # the original material. Leave the full central throat clear of foliage.
    for j in range(9):
        a = tau * j / 9 - pi / 2 + 0.048 * sin(3.7 * j)
        p = polar(a, 1, 0)
        r = 0.341 + 0.016 * cos(3 * a + 1.9)
        z = 2.939 + 0.031 * sin(3 * a + 0.7)
        c.blade(polar(a, 0.229, 2.824), polar(a, r - 0.021, z + 0.014), 0.043, p, 0.009, "stone")
        c.blade(
            polar(a, 0.25, 2.824), polar(a, 0.343, 2.968 + 0.029 * cos(a), 0.149), 0.041, p, 0.019
        )
        c.blade(
            polar(a, 0.24, 2.848),
            polar(a, 0.27, 3.032 + 0.017 * sin(2 * a), -0.083),
            0.038,
            p,
            0.017,
        )
        if c.fine:
            c.blade(
                polar(a, 0.268, 2.861),
                polar(a, 0.385, 2.902 + 0.022 * sin(a), -0.12),
                0.036,
                p,
                0.017,
                "stone",
            )
        floret(
            c,
            a,
            r,
            z,
            0.31 + 0.31 * cos(2.8 * a),
            0.079 + 0.012 * sin(3.3 * a),
            6 if j % 3 == 1 else 5,
        )
        if c.fine:
            c.blade(polar(a, 0.243, 2.868), polar(a, 0.218, 2.978, 0.062), 0.033, p, 0.017, "stone")
            # Small blooms turn towards different openings in the foliage.
            # These are silhouette details, not a botanical identification.
            b = a + pi / 9 + 0.02 * sin(a)
            size = 0.052 + 0.008 * cos(4 * b)
            z = 2.937 - 0.052 * cos(2.8 * a)
            c.blade(
                polar(b, 0.207, 2.837),
                polar(b, 0.313, z + 0.002),
                0.031,
                polar(b, 1, 0),
                0.007,
            )
            floret(c, b, 0.323, z, 0.52 - 0.37 * sin(3 * b), size, 5, small=True)


def curls(c):
    # Opposing hooks attached to the fluted shoulder. No water holes.
    for i in range(8):
        a = tau * i / 8
        for sign in (-1, 1):
            pts, widths = [], []
            for j in range(12):
                t = j / 11
                q = pi * (0.57 + 2.22 * t)
                r = 0.095 - 0.072 * t
                x = 0.086 + r * cos(q)
                pts.append(polar(a, 0.529 - 0.23 * x * x, 2.37 + r * sin(q), sign * x))
                widths.append(0.021 - 0.007 * t)
            if not c.fine:
                c.pipe(pts, widths, "marble", 5)
                continue
            start = len(c.v)
            c.volute(
                [
                    (sign * x, z, -y, w)
                    for x, z, y, w in [
                        (0.005, 2.466, 0.442, 0.018),
                        (0.035, 2.455, 0.474, 0.024),
                        (0.083, 2.444, 0.478, 0.022),
                        (0.127, 2.414, 0.488, 0.026),
                        (0.144, 2.365, 0.520, 0.021),
                        (0.123, 2.333, 0.535, 0.022),
                        (0.076, 2.326, 0.541, 0.024),
                        (0.056, 2.347, 0.542, 0.021),
                        (0.078, 2.370, 0.538, 0.016),
                        (0.096, 2.356, 0.536, 0.010),
                    ]
                ],
                1.06,
                "trim",
            )
            c.volute(
                [
                    (sign * x, z, -y, w)
                    for x, z, y, w in [
                        (0.116, 2.414, 0.477, 0.016),
                        (0.155, 2.395, 0.490, 0.018),
                        (0.189, 2.363, 0.506, 0.016),
                        (0.186, 2.334, 0.531, 0.012),
                        (0.168, 2.328, 0.535, 0.008),
                    ]
                ],
                1.24,
                "marble",
                True,
            )
            c.v[start:] = [polar(a, -y, z, x) for x, y, z in c.v[start:]]
        c.pearl(polar(a, 0.493, 2.375), (0.033, 0.033, 0.047), "marble", major=True)


def fountain(fine=False):
    """Build one water.basin at the common anchor. The two densities share
    the launch, receiver and spill profiles in the local scaled frame."""
    c = Detail("Fountain • lobed cup", "water.basin", fine, (*PLAN["fountain"], -0.61))
    c.turned(
        (0, 0, 0),
        [(-0.055, 0.98), (0.4, 0.98), (0.46, 1.02), (0.58, 1.01), (0.64, 0.90), (0.70, 0.82)],
        "stone",
        32,
        False,
        pi / 32,
    )
    lobes(
        c,
        20,
        [
            (0.60, 0.87, 0),
            (0.63, 0.878, 0.019),
            (0.67, 0.84, 0.046),
            (0.76, 0.783, 0.079),
            (0.86, 0.745, 0.088),
            (0.98, 0.735, 0.053),
            (1.04, 0.746, 0.014),
            (1.071, 0.751, 0),
        ],
        "marble",
    )
    c.turned(
        (0, 0, 0),
        [
            (1.005, 0.74),
            (1.027, 0.846),
            (1.056, 0.888),
            (1.08, 0.888),
            (1.095, 0.858),
            (1.12, 0.863),
            (1.146, 0.883),
            (1.163, 0.867),
            (1.196, 0.713),
            (1.207, 0.694),
            (1.23, 0.694),
            (1.25, 0.651),
            (1.274, 0.59),
            (1.289, 0.493),
            (1.31, 0.473),
            (1.368, 0.47),
            (1.394, 0.434),
            (1.418, 0.431),
            (1.432, 0.466),
            (1.476, 0.47),
            (1.486, 0.45),
            (1.538, 0.46),
            (1.583, 0.503),
            (1.61, 0.622),
            (1.637, 0.63),
            (1.666, 0.711),
            (1.707, 0.713),
            (1.772, 0.724),
            (1.873, 0.841),
            (1.982, 0.965),
            (2.125, 1.045),
            (2.205, 1.036),
            (2.30, 0.94),
            (2.30, 0.88),
            (2.16, 0.68),
            (2.13, 0.22),
        ],
        "marble",
        36,
    )
    petals(c)
    # A narrow astragal seats the lower tips where they meet the cup.
    c.turned(
        (0, 0, 0),
        [(1.669, 0.693), (1.681, 0.722), (1.718, 0.739), (1.736, 0.729), (1.745, 0.709)],
        "marble",
        64 if c.fine else 36,
    )
    c.turned(
        (0, 0, 0),
        [
            (2.121, 1.026),
            (2.138, 1.064),
            (2.158, 1.082),
            (2.20, 1.082),
            (2.217, 1.073),
            (2.236, 1.034),
        ],
        "trim",
        40,
    )
    lobes(
        c,
        18,
        [
            (2.10, 0.332, 0),
            (2.15, 0.381, 0),
            (2.22, 0.482, 0.026),
            (2.31, 0.493, 0.076),
            (2.399, 0.444, 0.069),
            (2.447, 0.397, 0.045),
            (2.49, 0.362, 0),
        ],
        "stone",
        pi / 18,
    )
    curls(c)
    c.turned(
        (0, 0, 0),
        [
            (2.45, 0.332),
            (2.48, 0.383),
            (2.496, 0.409),
            (2.528, 0.411),
            (2.544, 0.388),
            (2.552, 0.372),
            (2.60, 0.369),
            (2.623, 0.398),
            (2.648, 0.406),
            (2.677, 0.404),
            (2.69, 0.389),
            (2.703, 0.292),
            (2.757, 0.27),
            (2.773, 0.29),
            (2.805, 0.289),
            (2.82, 0.262),
        ],
        "stone",
        28,
    )
    c.turned(
        (0, 0, 0),
        [(2.79, 0.24), (2.835, 0.267), (2.854, 0.266), (2.867, 0.241), (2.87, 0.163)],
        "trim",
        32,
    )
    belt(c)
    wreath(c)
    c.object().scale = (0.79, 0.79, 0.785)
