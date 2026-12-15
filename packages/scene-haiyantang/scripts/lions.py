"""Crouching water spouts at the west stairheads, after the engraving.

Plate X (S001) shows low, inward-facing figures at the outer channels.
Guo Daiheng identifies them as stone lions. Dimensions, carving, pose,
plinth and outlet geometry are conjectural. Coordinates are in metres.
"""

from math import cos, sin, tau

from masonry import Course
from mathutils import Matrix, Vector
from workshop import PLAN

# At the top of the outer run. The small stream lands off-axis to clear
# the upright jet in the last basin. X points south and Y points east.
MOUTH = tuple(PLAN["lionSpout"])
# Tangent approximation, rounded to mm. The animation itself lands on
# the exported waterline of outsideS.14, 649 mm before its origin.
RECEIVER = (6.317, 8.344, 5.83)

# A sloping longitudinal axis into the head, a transverse axis and local up.
# Align the throat with the opening tangent of the jet in the viewer.
A = (Vector(MOUTH) - Vector(RECEIVER) - Vector((0, 0, 0.57))).normalized()
B = Vector((-A.y, A.x, 0)).normalized()
C = A.cross(B)
FRAME = Matrix((A, B, C)).transposed()


def face(u, v, h):
    return A * u + B * v + C * h


def vector(x, y, z):
    return x, y, z


def course(c, rows, n=10, stone="marble", orient=vector):
    # Each row defines a centre and two radii in a transverse section.
    c.stack(
        [
            [orient(x, y + r * cos(a), z + h * sin(a)) for a in [tau * j / n for j in range(n)]]
            for x, y, z, r, h in rows
        ],
        stone,
        True,
    )


def oval(c, base, size, material="marble", n=7, rings=2, frame=None):
    if frame is None:
        frame = Matrix.Identity(3)
    # Explicit poles economise on the smallest details.
    x, y, z = size
    vertices = [
        base + frame @ Vector((x * cos(a) * cos(b), y * sin(a) * cos(b), z * sin(b)))
        for i in range(rings)
        for b in [tau * 0.5 * ((i + 1) / (rings + 1) - 0.5)]
        for j in range(n)
        for a in [tau * j / n]
    ]
    m = len(vertices)
    vertices.extend([base + frame @ Vector((0, 0, h)) for h in [-z, z]])
    faces = []
    for j in range(n):
        k = (j + 1) % n
        faces.append((m, k, j))
        for i in range(1, rings):
            t = (i - 1) * n
            faces.append((t + j, t + k, t + k + n, t + j + n))
        faces.append((m + 1, m - n + j, m - n + k))
    c.add(vertices, faces, material, True)


def throat(c):
    # A recessed, dark stop just inside the lip. The long axis begins
    # 26 mm behind the stop and clears its face before the jet falls.
    course(
        c,
        [(-0.026, 0, 0, 0.091, 0.094), (0.114, 0, 0, 0.092, 0.095)],
        10,
        "shadow",
        face,
    )
    # Split the stop from its lining to keep the jet exit circular in the travel mesh.
    c.slots.append("dark")
    c.polygon_data[-2] = (c.slots.index("dark"), False)
    rings = [
        (-0.045, 0.062, 0.078),
        (-0.063, 0.084, 0.093),
        (-0.045, 0.111, 0.124),
        (0.034, 0.137, 0.139),
        (0.074, 0.073, 0.074),
    ]
    n = 12
    v = [
        face(u, w * cos(a), r * sin(a) - 0.007)
        for u, w, r in rings
        for a in [tau * j / n for j in range(n)]
    ]
    f = []
    for k in range(len(rings)):
        for j in range(n):
            q = (j + 1) % n
            start, end = k * n, (k + 1) % len(rings) * n
            f.append((start + j, start + q, end + q, end + j))
    # Alternating adjacent stone panels keep the inner roll open when simplified.
    k = len(c.f)
    c.add(v, f, "trim", True)
    if "marble" not in c.slots:
        c.slots.append("marble")
    for i in range(1, len(f), 2):
        c.polygon_data[k + i] = (c.slots.index("marble"), True)
    course(
        c,
        [
            (-0.067, 0, -0.123, 0.048, 0.017),
            (-0.042, 0, -0.133, 0.095, 0.038),
            (0.021, 0, -0.135, 0.138, 0.067),
            (0.139, 0, -0.097, 0.168, 0.096),
            (0.226, 0, -0.041, 0.135, 0.110),
        ],
        8,
        "marble",
        face,
    )


def head(c):
    throat(c)
    course(
        c,
        [
            (0.001, 0, 0.121, 0.106, 0.047),
            (0.055, 0, 0.131, 0.154, 0.072),
            (0.112, 0, 0.139, 0.226, 0.127),
            (0.186, 0, 0.116, 0.259, 0.227),
            (0.275, 0, 0.118, 0.294, 0.282),
            (0.417, 0, 0.091, 0.283, 0.308),
        ],
        12,
        "marble",
        face,
    )
    # Cut the broad ridge into facets. A flared triangular nose and
    # a shallow channel either side of the bridge keep shadow in profile.
    nose = [
        (-0.118, 0.021, 0.123, 0.012),
        (-0.11, 0.048, 0.129, 0.027),
        (-0.089, 0.081, 0.136, 0.041),
        (-0.038, 0.092, 0.143, 0.052),
        (0.018, 0.066, 0.178, 0.035),
        (0.097, 0.055, 0.218, 0.036),
        (0.172, 0.061, 0.26, 0.049),
    ]
    section = [
        (1, 0.28),
        (0.77, 0.71),
        (0.36, 0.94),
        (0, 1),
        (-0.32, 0.96),
        (-0.82, 0.79),
        (-1, 0.21),
        (-0.72, -0.33),
        (-0.33, -0.79),
        (0, -1),
        (0.36, -0.82),
        (0.68, -0.42),
    ]
    c.stack(
        [[face(u, v * y, z + h * w) for v, h in section] for u, y, z, w in nose],
        "stone",
        True,
    )
    for s in (-1, 1):
        cheek(c, s)


def cheek(c, s):
    def pad(u, v, h, size, stone="marble", n=6, rings=3, turn=0):
        oval(
            c,
            face(u, s * v, h),
            size,
            stone,
            n,
            rings - 1,
            FRAME @ Matrix.Rotation(turn * s, 3, "Z"),
        )

    def crest(path, radius, material="marble", n=5):
        c.pipe([face(u, s * v, h) for u, v, h in path], radius, material, n)

    # Broken planes follow the cheek downwards from the outer eye.
    crest(
        [
            (0.141, 0.171, 0.147),
            (0.096, 0.188, 0.1),
            (0.075, 0.175, 0.01),
            (0.112, 0.147, -0.081),
            (0.198, 0.157, -0.118),
        ],
        [0.043, 0.077, 0.067, 0.05, 0.012],
        "marble",
        7,
    )
    crest(
        [
            (0.165, 0.23, 0.158),
            (0.126, 0.228, 0.089),
            (0.164, 0.246, 0.011),
            (0.23, 0.211, -0.077),
        ],
        [0.018, 0.051, 0.052, 0.015],
    )
    # The muzzle is mitred against the cheeks and lies over the lip.
    course(
        c,
        [
            (-0.099, 0.086 * s, 0.047, 0.019, 0.025),
            (-0.083, 0.104 * s, 0.053, 0.041, 0.044),
            (-0.064, 0.106 * s, 0.056, 0.055, 0.064),
            (-0.029, 0.116 * s, 0.057, 0.069, 0.078),
            (0.018, 0.115 * s, 0.04, 0.076, 0.083),
            (0.093, 0.137 * s, 0.06, 0.064, 0.081),
            (0.15, 0.162 * s, 0.13, 0.04, 0.022),
        ],
        10,
        "marble",
        face,
    )
    crest(
        [
            (-0.072, 0.052, 0.087),
            (-0.018, 0.08, 0.138),
            (0.021, 0.083, 0.155),
            (0.059, 0.078, 0.152),
        ],
        [0.009, 0.021, 0.016, 0.006],
        "trim",
    )
    # A narrow fold curves around the nostril.
    crest(
        [
            (-0.094, 0.024, 0.096),
            (-0.102, 0.049, 0.115),
            (-0.091, 0.069, 0.137),
            (-0.065, 0.072, 0.153),
        ],
        [0.003, 0.012, 0.013, 0.005],
        "shadow",
    )
    # Almond sockets shadow the upper lids. The brow grows out of
    # the bridge, overhangs the eye and flows into the temple.
    crest(
        [
            (0.085, 0.055, 0.199),
            (0.077, 0.093, 0.198),
            (0.082, 0.124, 0.198),
            (0.09, 0.151, 0.2),
            (0.107, 0.172, 0.212),
            (0.132, 0.191, 0.217),
        ],
        [0.01, 0.024, 0.027, 0.024, 0.019, 0.009],
        "limestone",
        6,
    )
    pad(0.069, 0.118, 0.202, (0.024, 0.039, 0.024), "stone", 7, 4, turn=0.32)
    crest(
        [
            (0.08, 0.061, 0.195),
            (0.074, 0.091, 0.183),
            (0.082, 0.123, 0.175),
            (0.096, 0.166, 0.186),
            (0.112, 0.198, 0.203),
            (0.128, 0.207, 0.197),
        ],
        [0.01, 0.019, 0.022, 0.022, 0.014, 0.006],
        "marble",
        6,
    )
    brow = [
        (0.016, 0.134, 0.239, 0.021, 0.017),
        (0.047, 0.107, 0.245, 0.035, 0.03),
        (0.074, 0.091, 0.245, 0.044, 0.033),
        (0.109, 0.095, 0.249, 0.049, 0.036),
        (0.135, 0.105, 0.26, 0.05, 0.04),
        (0.168, 0.126, 0.268, 0.052, 0.041),
        (0.201, 0.144, 0.256, 0.053, 0.042),
        (0.226, 0.164, 0.235, 0.048, 0.046),
        (0.246, 0.174, 0.211, 0.034, 0.032),
    ]
    course(c, brow, 8, "marble", lambda v, u, h: face(u, s * v, h))
    crest(
        [
            (0.154, 0.013, 0.268),
            (0.125, 0.075, 0.277),
            (0.126, 0.109, 0.289),
            (0.148, 0.163, 0.302),
            (0.172, 0.191, 0.303),
            (0.219, 0.245, 0.269),
        ],
        [0.01, 0.022, 0.024, 0.026, 0.025, 0.011],
    )
    # Ear tucked under the carved locks.
    pad(0.253, 0.26, 0.273, (0.057, 0.098, 0.098), "marble", 6, 4, turn=0.55)


def foreleg(c, s):
    # A single section sweeps down from the shoulder and folds over
    # the stone cap. Two grooves split the tips into three toes.
    # Each station specifies x, y, z, radius, lateral offset and curl.
    path = [
        (0.81, 0.415, 0.18, 0.11, 0.242, 0),
        (0.635, 0.388, 0.066, 0.124, 0.259, 0),
        (0.455, 0.355, 0.008, 0.101, 0.273, 0),
        (0.306, 0.309, -0.021, 0.102, 0.296, 0),
        (0.239, 0.293, -0.079, 0.094, 0.297, 0.08),
        (0.218, 0.287, -0.143, 0.113, 0.292, 0.44),
        (0.177, 0.262, -0.208, 0.12, 0.291, 0.84),
        (0.155, 0.234, -0.256, 0.109, 0.289, 1),
        (0.161, 0.226, -0.291, 0.082, 0.286, 0.84),
        (0.175, 0.224, -0.304, 0.04, 0.284, 0.52),
    ]
    # The last coordinate of each cross section point is the groove depth.
    section = [
        (-1, 0, 0),
        (-0.88, 0.52, 0),
        (-0.65, 0.79, 0.19),
        (-0.43, 0.91, 0.08),
        (-0.32, 0.946, 1),
        (-0.22, 0.98, 0.08),
        (0, 1, -0.13),
        (0.22, 0.98, 0.08),
        (0.32, 0.946, 1),
        (0.43, 0.91, 0.08),
        (0.65, 0.79, 0.19),
        (0.88, 0.52, 0),
        (1, 0, 0),
        (0.63, -0.72, 0),
        (0, -1, 0),
        (-0.63, -0.72, 0),
    ]
    rings = []
    for j, (x, y, z, r, d, g) in enumerate(path):
        a, b = path[max(0, j - 1)], path[min(len(path) - 1, j + 1)]
        tx, tz = Vector((b[2] - a[2], a[0] - b[0])).normalized()
        rings.append(
            [
                (
                    x + r * (tx * (v - 0.34 * k * g) * cos(0.67 * g) - u * sin(0.67 * g)),
                    y + s * d + r * (tx * (v - 0.34 * k * g) * sin(0.67 * g) + u * cos(0.67 * g)),
                    z + r * tz * (v - 0.34 * k * g) + 0.023 * g * (u * u + 0.57 * k),
                )
                for u, v, k in section
            ]
        )
    c.stack(rings, "marble", True)


def beast(c):
    # The raised shoulders drop towards a narrow flank and a tucked haunch.
    course(
        c,
        [
            (0.16, 0.191, 0.199, 0.191, 0.227),
            (0.244, 0.25, 0.21, 0.319, 0.319),
            (0.393, 0.311, 0.221, 0.353, 0.394),
            (0.57, 0.359, 0.219, 0.355, 0.378),
            (0.825, 0.423, 0.199, 0.352, 0.38),
            (1.06, 0.446, 0.192, 0.28, 0.305),
            (1.326, 0.47, 0.179, 0.254, 0.245),
            (1.627, 0.486, 0.214, 0.313, 0.287),
            (1.887, 0.472, 0.195, 0.324, 0.294),
            (2.082, 0.463, 0.159, 0.251, 0.248),
            (2.174, 0.453, 0.102, 0.11, 0.148),
        ],
        10,
    )

    for s in (-1, 1):
        foreleg(c, s)
        course(
            c,
            [
                (1.337, 0.486 + s * 0.249, 0.041, 0.035, 0.057),
                (1.397, 0.486 + s * 0.244, 0.063, 0.094, 0.134),
                (1.568, 0.48 + s * 0.233, 0.127, 0.134, 0.221),
                (1.681, 0.481 + s * 0.227, 0.137, 0.138, 0.247),
                (1.828, 0.484 + s * 0.216, 0.108, 0.128, 0.227),
                (1.992, 0.479 + s * 0.199, 0.061, 0.075, 0.166),
            ],
            8,
        )
        course(
            c,
            [
                (1.158, 0.47 + s * 0.232, -0.077, 0.067, 0.041),
                (1.274, 0.47 + s * 0.235, -0.067, 0.091, 0.064),
                (1.445, 0.47 + s * 0.23, -0.076, 0.068, 0.05),
                (1.667, 0.47 + s * 0.214, -0.047, 0.094, 0.079),
            ],
            6,
        )
    # A long tail turns over the back, then tapers into a flattened tuft.
    c.pipe(
        [
            (1.93, 0.58, 0.308),
            (2.061, 0.504, 0.355),
            (2.119, 0.354, 0.297),
            (2.038, 0.193, 0.204),
            (1.948, 0.137, 0.239),
            (1.821, 0.171, 0.355),
            (1.683, 0.238, 0.448),
            (1.548, 0.314, 0.468),
            (1.374, 0.441, 0.459),
            (1.202, 0.511, 0.427),
        ],
        [0.035, 0.046, 0.047, 0.044, 0.042, 0.045, 0.052, 0.06, 0.068, 0.018],
        "marble",
        7,
    )


def mane(c):
    # One fluted sweep descends from the high nape. Deepen each crease
    # towards the sides and let the points turn back onto the shoulders.
    folds = []
    for j in range(21):
        u = j / 20
        swell = sin(tau * 0.5 * u)
        groove = cos(5 * tau * u)
        height = 0.156 + 0.283 * swell**0.58
        thick = 0.212 + 0.208 * swell**0.59
        ring = []
        for k in range(-7, 8):
            a = k / 7
            dx = 0.087 * sin(3.73 * a * a) + 0.054 * abs(a)
            x = 0.077 + 0.893 * u + dx
            y = 0.19 + 0.263 * u - 0.018 * sin(u * tau)
            z = 0.229 - 0.012 * u + 0.015 * max(0, a) * swell
            t = a * (1.91 + 0.13 * swell - 0.158 * groove)
            r = -0.043 * groove * (0.28 + 0.72 * abs(a)) - 0.028 * abs(a) ** 8
            width = thick + 0.122 * max(0, a) * swell
            ring.append((x, y + (width + r) * sin(t), z + (height + r) * cos(t)))
        folds.append(ring)
    c.stack(folds, "marble", True)
    for s in (-1, 1):
        # Continue the temple relief down across the cheeks.
        c.pipe(
            [
                face(u, s * v, h)
                for u, v, h in [
                    (0.14, 0.207, 0.237),
                    (0.184, 0.239, 0.186),
                    (0.233, 0.277, 0.124),
                    (0.29, 0.317, 0.019),
                    (0.36, 0.27, -0.14),
                    (0.416, 0.27, -0.202),
                ]
            ],
            [0.017, 0.036, 0.042, 0.069, 0.046, 0.01],
            "marble",
            5,
        )
        c.pipe(
            [
                face(u, s * v, h)
                for u, v, h in [
                    (0.232, 0.023, 0.337),
                    (0.2, 0.153, 0.32),
                    (0.22, 0.269, 0.251),
                    (0.32, 0.331, 0.14),
                    (0.368, 0.343, 0.02),
                    (0.398, 0.301, -0.067),
                ]
            ],
            [0.008, 0.058, 0.078, 0.073, 0.058, 0.013],
            "marble",
            5,
        )


def plinth(c):
    # Masonry abuts the outside of the curved flight. Its width is set by
    # the lion and the return is recessed to keep the top basin open.
    x = 1.31
    y = 0.43
    c.slab(
        [
            (0.586, -0.35),
            (1.443, -0.478),
            (1.968, -0.678),
            (1.968, 0.662),
            (0.586, 0.662),
        ],
        -6.554,
        -1.224,
        "stone",
    )
    c.box(x, y - 0.09, -1.256, 1.39, 0.617, 0.156, "limestone")
    c.box(x, y - 0.08, -1.11, 1.476, 0.636, 0.219, "marble", 0.018)
    c.box(x, y - 0.06, -0.913, 1.521, 0.672, 0.681, "limestone")
    c.box(x, y, -0.351, 1.762, 0.756, 0.164, "marble", 0.018)
    c.box(x, y, -0.205, 1.865, 0.836, 0.117, "trim", 0.022)
    for i in (-1, 1):
        c.box(x + i * 0.685, -0.006, -0.922, 0.133, 0.162, 0.596, "marble", 0.019)
    for i in (-1, 1):
        c.box(x, 0.008, -0.745 + i * 0.177, 1.235, 0.090, 0.052, "marble")
    c.box(x, -0.004, -0.851, 1.094, 0.071, 0.414, "stone", 0.025)
    for i in (-1, 1):
        c.leaf(x, -0.043, -0.659, 0.116, 0.437, "trim", i * 1.399)
        c.leaf(x, -0.045, -0.649, 0.138, 0.389, "marble", i * 1.965)
    oval(c, Vector((x, -0.041, -0.661)), (0.109, 0.077, 0.125))


def build():
    for side, name in [(-1, "N"), (1, "S")]:
        c = Course("gutter.lion", "Lion • " + name, (side * MOUTH[0], MOUTH[1], MOUTH[2]))
        plinth(c)
        beast(c)
        mane(c)
        head(c)
        c.v = [(side * x, y, z) for x, y, z in c.v]
        c.object()
