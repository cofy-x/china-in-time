"""Fragments around the west entrance in the photographic study.

S002 H constrains the silhouette. A second, much closer view of the
same entrance, Child no. 205 (S063), makes the ribs and broken edges
legible. The relief and all sections are modelling choices. Metres.
"""

from math import atan2, cos, hypot, pi, sin, tau
from random import Random

from masonry import Course
from mathutils import Matrix

SIDES = (-1, 1)
WHITE = "ruinLight"
FACE = "ruin"
CUT = "worn"


def sweep(points, steps=7):
    path = [points[0]]
    for i in range(0, len(points) - 1, 3):
        a, b, c, d = points[i : i + 4]
        for j in range(1, steps + 1):
            t = j / steps
            u = 1 - t
            path.append(
                tuple(
                    u * u * u * w + 3 * u * u * t * x + 3 * u * t * t * y + t * t * t * z
                    for w, x, y, z in zip(a, b, c, d)
                )
            )
    return path


def slab(c, path, front, back, stone=FACE):
    c.stack([[(x, y, z) for x, z in path] for y in (back, front)], stone)


def both(points):
    return [(-x, z) for x, z in reversed(points[1:])] + points


def flip(s, points):
    return [(s * x, z) for x, z in points]


# A constant depth at the back binds the narrow projecting fillets
# together. Measure the section in a plane normal to the visible line.
BAND = (
    (-1, -0.12),
    (-1, 0.61),
    (-0.8, 0.78),
    (-0.65, 0.69),
    (-0.41, 0.72),
    (-0.29, 0.96),
    (0.14, 1),
    (0.35, 0.76),
    (0.63, 0.70),
    (0.73, 0.9),
    (0.93, 0.81),
    (1, 0.66),
    (1, -0.12),
)
RIB = (
    (-1, -0.19),
    (-0.95, 0.32),
    (-0.65, 0.66),
    (-0.32, 0.48),
    (0, 1),
    (0.33, 0.58),
    (0.67, 0.68),
    (0.96, 0.42),
    (1, -0.19),
)


def relief(c, path, y, width, depth, section=BAND, stone=WHITE):
    rings = []
    for i, (x, z) in enumerate(path):
        x0, z0 = path[max(i - 1, 0)]
        x1, z1 = path[min(i + 1, len(path) - 1)]
        w = width[i] if isinstance(width, list) else width
        d = depth[i] if isinstance(depth, list) else depth
        r = w / hypot(x1 - x0, z1 - z0)
        rings.append(
            [(x + (z1 - z0) * r * t, y - d * v, z - (x1 - x0) * r * t) for t, v in section]
        )
    c.stack(rings, stone)


def disc(c, x, z, outer, y, scale=1):
    # The two small flowers are circular in front elevation, with a
    # raised button and a distinct shadow line below the petals.
    c.stack(
        [
            [
                (x + outer * r * cos(a), y - h * scale, z + outer * r * sin(a))
                for j in range(20)
                for a in [tau * j / 20]
            ]
            for r, h in (
                (0.85, -0.08),
                (1, 0.03),
                (0.94, 0.085),
                (0.81, 0.105),
                (0.74, 0.09),
                (0.56, 0.086),
            )
        ],
        WHITE,
        True,
    )
    for j in range(11):
        a = tau * j / 11
        c.ball(
            (x + outer * 0.51 * sin(a), y - 0.095 * scale, z + outer * 0.51 * cos(a)),
            (0.119 * outer, 0.024 * scale, 0.32 * outer),
            WHITE,
            7,
            3,
            Matrix.Rotation(a, 3, "Y"),
        )
    c.ball((x, y - 0.128 * scale, z), (0.29 * outer, 0.067 * scale, 0.29 * outer), FACE, 10, 5)


def ribs(c):
    # A raised fan borne on a low arch. The middle blades are longest.
    cpath = sweep(
        [
            (0, 11.98),
            (0.338, 11.98),
            (0.54, 11.83),
            (0.5, 11.63),
            (0.455, 11.434),
            (0.303, 11.48),
            (0.31, 11.561),
            (0.316, 11.63),
            (0.392, 11.63),
            (0.385, 11.578),
        ],
        8,
    )
    w = [0.058 if i < 10 else 0.055 - 0.039 * (i - 10) / 14 for i in range(len(cpath))]
    r = [0.181 if i < 9 else 0.162 - 0.034 * (i - 9) / 15 for i in range(len(cpath))]
    relief(c, both(cpath), 16.481, w[:0:-1] + w, r[:0:-1] + r, RIB)
    for s in SIDES:
        c.ball((s * 0.385, 16.337, 11.575), (0.038, 0.04, 0.04), WHITE, 8, 4)
    # The profile repeats at a finer scale on the curved collar.
    for i in range(3):
        z = 11.645 - i * 0.063
        cap = sweep(
            [
                (0, z + 0.083),
                (0.171, z + 0.083),
                (0.292 - i * 0.03, z + 0.078),
                (0.289 - i * 0.03, z),
            ],
            7,
        )
        relief(c, both(cap), 16.39, 0.033, 0.109 - i * 0.012, RIB, WHITE if i != 1 else FACE)
    for j in range(-7, 8):
        a = j * 0.153
        x = 0.386 * sin(a)
        z = 11.621 + 0.23 * cos(a)
        c.leaf(x, 16.402, z, 0.071, 0.111, WHITE, a * 0.61)
    c.ball((0, 16.417, 11.47), (0.237, 0.125, 0.137), FACE, 16, 7)


def spray(c):
    # Compound leaves rise in pairs from each blade. Separate closed
    # ridges make the cuts visible in oblique light along the arch.
    for j, (u, h) in enumerate(
        [
            (0, 13.2),
            (0.365, 12.963),
            (0.689, 12.776),
            (0.881, 12.506),
            (0.91, 12.154),
            (0.837, 11.829),
        ]
    ):
        for s in (1,) if j == 0 else SIDES:
            t = j / 5.0
            a = 1.384 * t
            x = 0.534 * sin(a) * s
            z = 11.655 + 0.36 * cos(a)
            dx = s * u - x
            dz = h - z
            yaw = atan2(dx, dz)
            size = (1 - 0.44 * t) if j < 5 else 0.398

            def point(along, w, x=x, dx=dx, size=size, yaw=yaw, z=z, dz=dz):
                return (x + dx * along + size * w * cos(yaw), z + dz * along - size * w * sin(yaw))

            stem = [point(along, 0) for along in (0, 0.27, 0.44, 0.67, 0.85, 1)]
            relief(
                c,
                stem,
                16.496,
                [t * size for t in (0.032, 0.058, 0.085, 0.128, 0.113, 0.018)],
                0.082,
                RIB,
                FACE,
            )
            for f in SIDES:
                line = [
                    point(along, f * w)
                    for along, w in (
                        (0, 0.042),
                        (0.23, 0.067),
                        (0.38, 0.099),
                        (0.62, 0.139),
                        (0.735, 0.152),
                    )
                ]
                relief(
                    c,
                    line,
                    16.491,
                    [t * size for t in (0.015, 0.024, 0.019, 0.018, 0.009)],
                    0.095,
                    RIB,
                )
                for i in range(3):
                    start = 0.23 + 0.207 * i
                    leaf = [
                        point(start + along, f * w)
                        for along, w in (
                            (0, 0.009),
                            (0.063, 0.065),
                            (0.088, 0.119),
                            (0.147, 0.14),
                            (0.214, 0.104),
                        )
                    ]
                    relief(
                        c,
                        leaf,
                        16.462,
                        [t * size for t in (0.01, 0.031, 0.049, 0.036, 0.006)],
                        0.102,
                        RIB,
                    )
            end = [point(along, 0) for along in (0.624, 0.721, 0.805, 0.936, 0.981)]
            relief(
                c, end, 16.450, [k * size for k in (0.011, 0.042, 0.082, 0.069, 0.014)], 0.118, RIB
            )
            for f in SIDES:
                path = [
                    point(along, f * w)
                    for along, w in (
                        (0.884, 0.022),
                        (0.907, 0.099),
                        (0.874, 0.144),
                        (0.812, 0.14),
                        (0.787, 0.091),
                    )
                ]
                c.pipe(
                    [(px, 16.382, pz) for px, pz in path],
                    [k * size for k in (0.018, 0.026, 0.032, 0.018, 0.006)],
                    WHITE,
                    7,
                )
            m, n = point(0.789, 0)
            c.ball((m, 16.348, n), (0.054 * size, 0.047, 0.056 * size), WHITE, 8, 4)
    c.ball((0, 16.453, 13.237), (0.212, 0.122, 0.119), FACE, 14, 5)
    for k in range(-2, 3):
        c.leaf(k * 0.029, 16.367, 13.17, 0.085, 0.163 - 0.009 * k * k, WHITE, 0.427 * k)
    for s in SIDES:
        c.scroll(s * 0.164, 16.433, 13.259, 0.089, s, WHITE)


def pendant(c):
    # Twin bands flare out under the volutes and end in carved discs.
    lower = sweep(
        [
            (0, 10.025),
            (0.337, 10.028),
            (0.648, 10.166),
            (0.91, 10.179),
            (1.16, 10.184),
            (1.51, 10.237),
            (1.466, 10.478),
            (1.411, 10.785),
            (1.23, 11.063),
            (1.39, 11.77),
        ]
    )
    slab(c, both(lower) + [(0, 12.4)], 16.569, 17.089)
    c.box(0, 16.885, 9.746, 3.061, 0.672, 1.064, FACE, 0.056)
    opening = sweep(
        [
            (0.202, 11.551),
            (0.204, 11.094),
            (0.272, 10.848),
            (0.661, 10.675),
            (0.828, 10.595),
            (0.984, 10.566),
            (1.231, 10.51),
        ]
    )
    for s in SIDES:
        relief(
            c,
            flip(s, opening),
            16.529,
            [0.106 + 0.087 * (sin(i * pi / (len(opening) - 1))) for i in range(len(opening))],
            0.222,
        )
        relief(
            c,
            flip(s, [(x + 0.205, z + 0.114) for x, z in opening[:-2]]),
            16.567,
            0.058,
            0.191,
            RIB,
            FACE,
        )
        disc(c, s * 1.218, 10.517, 0.195, 16.315)
    crest = sweep(
        [
            (0, 10.775),
            (0.139, 10.626),
            (0.207, 10.755),
            (0.261, 10.699),
            (0.378, 10.563),
            (0.41, 10.49),
            (0.553, 10.455),
            (0.517, 10.321),
            (0.449, 10.207),
            (0.329, 10.06),
            (0.158, 10.052),
            (0.126, 10.015),
            (0, 9.941),
        ],
        5,
    )
    slab(c, both(crest[:-1]) + [crest[-1]], 16.339, 16.745, WHITE)
    for s in SIDES:
        relief(c, flip(s, crest), 16.364, 0.032, 0.128, RIB, FACE)
        c.scroll(s * 0.525, 16.344, 10.451, 0.148, s, FACE)
        c.scroll(s * 0.359, 16.393, 10.026, 0.166, s, WHITE, -1)
        c.scroll(s * 0.174, 16.334, 10.777, 0.135, s, WHITE)
        c.leaf(s * 0.056, 16.309, 10.815, 0.122, 0.216, FACE, s * 0.72)
        c.leaf(s * 0.33, 16.405, 10.103, 0.152, 0.367, FACE, s * 1.948)
        c.leaf(s * 0.11, 16.321, 9.996, 0.118, 0.16, WHITE, s * 0.679)
    for z, r in ((10.846, 0.068), (9.993, 0.08)):
        disc(c, 0, z, r, 16.327, 0.562)


def build():
    # Upper edge from H. This relief is specific to the photograph layer.
    course = Course("facade.roof", "Gate • fan of leaves")
    side = sweep(
        [
            (0, 13.429),
            (0.263, 13.11),
            (0.965, 13.026),
            (1.131, 12.324),
            (1.3, 11.632),
            (0.945, 11.303),
            (0.364, 11.318),
        ],
        12,
    )
    slab(course, both(side), 16.481, 16.978, FACE)
    w = [0.036, 0.061] + [0.086] * (len(side) - 2)
    relief(course, both(side), 16.531, w[:0:-1] + w, 0.17)
    for s in SIDES:
        border = flip(s, [(x * 0.923, 12.169 + (z - 12.169) * 0.925) for x, z in side])
        relief(course, border, 16.507, 0.026, 0.075, RIB)
    ribs(course)
    spray(course)
    course.object()
    lower = Course("facade.door", "Gate • shield and ribbons")
    pendant(lower)
    lower.object()


def battered(c, rng, x, y, b, w, d, h, material, rough=0.49, power=6, n=16, slope=0):
    """A piece with chipped arrises. Keep successive rings on common rays
    and cap the sloping top and bottom with radial fans.
    """
    az = [(j + rng.uniform(-0.14, 0.14)) * tau / n for j in range(n)]
    vertices, faces = [], []
    radius = [1 - rough * rng.uniform(0.005, 0.25) for j in az]
    for i, (t, exposure) in enumerate(((0, 0.21), (0.19, 0.02), (0.71, 0), (1, 0.174))):
        for j, a in enumerate(az):
            r = (
                radius[j]
                - rough * (rng.uniform(-0.045, 0.046) + exposure * rng.uniform(0.285, 1.53))
            ) * 0.5
            r /= (abs(cos(a)) ** power + abs(sin(a)) ** power) ** (1 / power)
            u = w * cos(a) * r
            v = d * sin(a) * r
            z = b + h * (t + rough * rng.uniform(-0.105, 0.105)) + u * slope
            vertices.append((x + u, y + v, z))
            if i:
                k = i * n + j
                m = i * n + (j + 1) % n
                if (i + j) % 2:
                    faces.extend(((k - n, m - n, m), (k - n, m, k)))
                else:
                    faces.extend(((k - n, m - n, k), (m - n, m, k)))
    vertices.extend(((x, y, b - 0.022 * h), (x, y, b + 1.014 * h)))
    for j in range(n):
        k = (j + 1) % n
        faces.extend(((4 * n, k, j), (4 * n + 1, 3 * n + j, 3 * n + k)))
    c.add(vertices, faces, material)


def capital(side, x, y):
    # The two outer breaks have different outlines in Child no.205.
    # Only the lowest courses retain a smooth, turned section.
    rng = Random(35261 + side * 1845)
    c = Course("facade", "Gate • broken capital")
    battered(c, rng, x, y, 8.928, 0.817, 0.817, 0.958, WHITE, 0.149, 2, 27, 0.061 * side)
    battered(
        c,
        rng,
        x - 0.016 * side,
        y - 0.034,
        9.821,
        0.845,
        0.83,
        0.561,
        FACE,
        0.522,
        2.53,
        18,
        -0.046 * side,
    )
    battered(c, rng, x + 0.014, y, 10.314, 1.065, 1.083, 0.618, FACE, 0.76, 2.94, 22, 0.014 * side)
    for j in range(16):
        a = tau * (j + rng.random() * 0.48) / 16
        z = rng.uniform(9.83, 10.666)
        v = (z - 9.75) / 0.92
        r = 0.319 + v * 0.086
        if abs(a - 1.37 * pi) < 0.61 and rng.random() < 0.62:
            continue
        battered(
            c,
            rng,
            x + r * cos(a),
            y + r * sin(a),
            z,
            0.215,
            0.167,
            0.262,
            rng.choice([FACE, FACE, WHITE]),
            0.608,
            2,
            8,
        )
    c.object()


def fragments():
    # A broken architrave projects over each shaft. The uneven lower
    # courses deliberately retain the dark joint above the opening.
    rng = Random(327944)
    c = Course("facade.door", "Gate • architrave")
    c.box(0, 18.731, 10.887, 5.919, 3.252, 0.605, CUT, 0.096)
    c.box(0, 17.102, 11.302, 6.134, 0.673, 0.219, FACE, 0.034)
    for s in SIDES:
        battered(
            c, rng, s * 2.277, 17.275, 10.858, 1.908, 1.77, 0.591, WHITE, 0.769, 6, 23, 0.062 * s
        )
        battered(
            c, rng, s * 1.155, 17.38, 10.888, 0.565, 1.243, 0.486, FACE, 0.552, 6, 13, 0.112 * s
        )
        battered(
            c, rng, s * 2.87, 18.513, 10.951, 0.785, 1.603, 0.463, FACE, 0.65, 4, 12, 0.030 * s
        )
        for j in range(9):
            x = s * (1.479 + 0.164 * j)
            battered(
                c,
                rng,
                x,
                16.622,
                10.89 + 0.118 * sin(j + 1),
                0.36,
                0.399,
                0.206,
                rng.choice((FACE, WHITE)),
                0.91,
                3,
                8,
                0.151 * s,
            )
    for j in range(6):
        x = (j - 2.51) * 0.495
        battered(
            c,
            rng,
            x,
            17.395,
            9.46 + rng.random() * 0.134,
            0.586,
            1.264,
            0.474,
            FACE,
            0.69,
            6,
            14,
            slope=rng.uniform(-0.15, 0.174),
        )
    # The throat of the open door. Separate courses remain visible
    # through the aperture at oblique angles.
    c.box(0, 20.222, 9.733, 3.32, 4.758, 0.49, CUT)
    for j in range(5):
        for k in range(4):
            battered(
                c,
                rng,
                (j - 2) * 0.566,
                18.397 + k * 1.007,
                9.39 + rng.random() * 0.169,
                0.633,
                1.091,
                0.346,
                CUT if j % 2 else FACE,
                0.6,
                6,
                10,
            )
    for s in SIDES:
        for j in range(3):
            battered(
                c,
                rng,
                s * 1.428,
                19.694,
                8.017 + j * 0.629,
                0.494,
                0.701,
                0.696,
                FACE,
                0.499,
                6,
                12,
                -0.06 * s,
            )
        # S063 shows shallow pieces above the two central windows,
        # with a torn lower profile and a few longer projecting bits.
        edge = 2.576
        while edge < 6.77:
            w = rng.uniform(0.29, 1.41)
            x = s * (edge + w * 0.51)
            y = 19.317 + rng.uniform(-0.16, 0.14)
            z = 11.077 + rng.uniform(-0.16, 0.065)
            battered(
                c,
                rng,
                x,
                y + 0.391,
                z - 0.14,
                w * 1.136,
                0.88,
                rng.uniform(0.328, 0.519),
                WHITE,
                0.84,
                4,
                16,
                slope=rng.uniform(-0.127, 0.131),
            )
            if rng.random() > 0.223:
                battered(
                    c,
                    rng,
                    x - 0.09,
                    y + 0.438,
                    z - 0.368,
                    w * 0.981,
                    0.642,
                    0.372,
                    FACE,
                    0.93,
                    4,
                    12,
                    -0.115 * s,
                )
            edge += w
        for j in range(26):
            x = s * (2.824 + j * 0.155)
            h = rng.uniform(0.062, 0.165)
            battered(
                c,
                rng,
                x,
                19.481,
                10.966 + rng.uniform(-0.113, 0.173),
                rng.uniform(0.15, 0.365),
                0.446,
                h,
                rng.choice((FACE, FACE, WHITE)),
                0.91,
                3,
                7,
                0.092 * s,
            )
        for x1, depth in [(3.284, 19.631), (5.918, 19.457)]:
            # Irregular exposed masonry beside the jambs. Leave long
            # intact lengths of stone below the fractures.
            for j in range(7):
                z = 7.56 + 0.436 * j
                if z < 9 and rng.random() < 0.56:
                    continue
                w = rng.uniform(0.292, 0.511)
                battered(
                    c,
                    rng,
                    s * x1,
                    depth + 0.097,
                    z,
                    w,
                    0.45,
                    0.503,
                    rng.choice((FACE, FACE, CUT)),
                    0.75,
                    5,
                    9,
                )
                for t in range(3):
                    u = s * x1 + rng.uniform(-0.14, 0.14)
                    battered(
                        c,
                        rng,
                        u,
                        depth - 0.029,
                        z + 0.132 * t,
                        rng.uniform(0.142, 0.261),
                        0.193,
                        0.209,
                        FACE,
                        0.85,
                        3,
                        7,
                    )
    c.object()


def field(c, x, y, z, w):
    # Short paired curls separated by a narrow lozenge.
    for s in SIDES:
        p = sweep(
            [
                (0, z + 0.14 * w),
                (0.19 * w, z + 0.33 * w),
                (0.50 * w, z + 0.085 * w),
                (0.377 * w, z - 0.114 * w),
                (0.306 * w, z - 0.208 * w),
                (0.115 * w, z - 0.127 * w),
                (0.188 * w, z - 0.03 * w),
            ],
            5,
        )
        relief(c, [(x + s * t, v) for t, v in p], y, 0.045 * w, 0.059, RIB, WHITE)
        c.leaf(x + s * 0.121 * w, y, z - 0.085 * w, 0.143 * w, 0.28 * w, FACE, s * 2.59)
    c.ball((x, y - 0.018, z), (0.136 * w, 0.042, 0.111 * w), WHITE, 8, 4)


def frieze():
    # Light fields with a joint visible across the right-hand arch in
    # S063. The material of the inner face cannot be read from tone.
    c = Course("facade.roof", "Gate • lobed recesses")
    for s in SIDES:
        x = s * 4.63
        c.box(x, 19.989, 11.635, 1.73, 0.531, 1.559, WHITE, 0.037)
        c.box(x, 19.706, 11.963, 0.126, 0.091, 1.193, FACE, 0.009)
        c.pipe([(x, 19.652, 12.032), (x, 19.652, 13.085)], 0.014, WHITE, 6)
        c.ball((x, 19.64, 11.931), (0.142, 0.103, 0.108), WHITE, 10, 4)
        field(c, s * 2.35, 16.792, 12.34, 0.66)
        field(c, s * 1.419, 16.872, 12.34, 0.928)
        for d in SIDES:
            field(c, x + d * 1.187, 19.676, 12.25, 0.511)
        field(c, s * 6.57, 19.519, 12.19, 0.678)
        field(c, x, 19.603, 13.301, 0.538)
    c.object()


def beyond():
    # Only a small pale peak is visible through the entrance in H.
    # Child's off-axis view has a gap below the lintel and a rough
    # silhouette on the left. Keep the returns shallow and anonymous.
    c = Course("facade", "Gate • distant silhouette")
    rng = Random(61531)
    c.box(0, 31.49, 5.194, 12.42, 0.731, 2.133, CUT)
    for j in range(5):
        for k in range(-5, 6):
            x = 0.979 * k + 0.414 * (j % 2)
            z = 5.136 + j * 0.506
            h = 0.553
            if j == 4:
                h += rng.uniform(-0.26, 0.056)
            battered(
                c,
                rng,
                x,
                31.029 + 0.094 * sin(x * 11.4 + z),
                z,
                1.119,
                0.99,
                h + 0.039,
                FACE,
                0.765,
                5,
                10,
            )
    # The lower courses face the open door and also show obliquely.
    for j in range(6):
        x = -3.626
        while x < -1.942 + 0.81 * rng.random():
            w = rng.uniform(0.45, 1.03)
            y = 28.954 + rng.uniform(-0.191, 0.159)
            z = 5.18 + 0.501 * j
            battered(
                c,
                rng,
                x,
                y,
                z,
                1.411 * w,
                1.645,
                0.699,
                FACE,
                0.907,
                4,
                13,
                slope=rng.uniform(-0.17, 0.18),
            )
            for k in range(4):
                battered(
                    c,
                    rng,
                    x + rng.uniform(-0.278, 0.285) * w,
                    y - 0.687,
                    z + 0.105 * k,
                    0.546,
                    0.465,
                    0.174,
                    FACE,
                    0.78,
                    3,
                    7,
                )
            x += w
    for j in range(3):
        for k in range(-2 + j, 3 - j):
            x = 0.617 * k
            z = 7.465 + j * 0.489
            battered(
                c, rng, x, 31.216, z, 0.724, 0.938, 0.625 if j < 2 else 0.552, WHITE, 0.45, 4, 12
            )
    for s in SIDES:
        c.pipe(
            [
                (s * t, 30.73, z)
                for t, z in [(0, 9.005), (0.47, 8.717), (0.832, 8.5), (1.545, 8.017)]
            ],
            [0.123, 0.095, 0.132, 0.107],
            WHITE,
            7,
        )
    # Uneven shadow cast by a second layer of broken stone over the opening.
    c.box(0, 23, 9.705, 5.11, 2.922, 0.405, CUT)
    for b in range(4):
        for k in range(6):
            battered(
                c,
                rng,
                (k - 2.46) * 0.691,
                22.466 + b * 1.104,
                9.054 + rng.uniform(-0.31, 0.173),
                0.806,
                1.199,
                1.096,
                FACE,
                0.841,
                5,
                9,
            )
    c.object()
