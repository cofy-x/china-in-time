"""The stonework behind the great shell, seen from the west.

Follow the visible lower moulding in H and the Moore and Child details.
Only the engraved view carries the roundel, fan and intertwined fish.
Local X is south, local -Y faces the water. No external model or trace.
"""

from math import cos, pi, sin, tau

from masonry import Course
from mathutils import Vector
from shell_boss import boss, carved_tray
from workshop import PLAN


def transverse(points):
    return [(-x, z) for x, z in reversed(points[1:])] + points


def solid(c, path, back, front, stone):
    c.stack([[(x, y, z) for x, z in path] for y in (back, front)], stone)


def return_lip(c, path, section, stone):
    """Sweep a stepped cross-section along a line in front elevation."""
    c.stack([[(x, y, z + dz) for y, dz in section] for x, z in path], stone)


def lower(old):
    marble = "ruinLight" if old else "marble"
    block = "ruin" if old else "stone"
    c = Course("shell.screen", "Coping • below the roundel")
    c.box(0, 0.267, -0.1, 5.25, 0.556, 4.063, block, 0.023)
    c.box(0, 0.106, 3.642, 4.63, 0.373, 0.188, marble, 0.016)
    c.box(0, 0.078, 3.813, 4.77, 0.416, 0.064, marble, 0.007)
    for s in (-1, 1):
        c.box(2.31 * s, 0.091, -0.12, 0.596, 0.593, 4.121, marble, 0.025)
        c.box(2.32 * s, 0.048, 3.694, 0.674, 0.558, 0.164, "limestone", 0.018)
        c.box(2.32 * s, 0.024, 3.833, 0.74, 0.586, 0.114, marble, 0.014)
        c.box(2.31 * s, -0.174, 0.435, 0.442, 0.155, 3.311, marble, 0.024)
        c.box(2.31 * s, -0.171, 0.313, 0.539, 0.202, 0.198, marble, 0.018)
        c.box(3.43 * s, 0.025, -0.08, 1.8, 0.34, 4.489, block, 0.018)
    # H has a shorter dark centre. Neither H nor the two details establishes
    # a through opening. Recess the supporting masonry in the shadow.
    path = transverse(
        [
            (0, 4.051),
            (0.146, 4.055),
            (0.286, 4.074),
            (0.408, 4.112),
            (0.509, 4.174),
            (0.581, 4.246),
            (0.631, 4.323),
            (0.671, 4.413),
            (0.693, 4.526),
            (1.23, 4.526),
            (1.38, 4.374),
            (1.565, 4.232),
            (1.757, 4.126),
            (1.96, 4.048),
            (2.149, 4.002),
            (2.32, 3.98),
            (2.578, 3.975),
        ]
    )
    solid(c, [(-2.578, 3.26), (2.578, 3.26)] + path[::-1], 0.206, -0.086, block)
    # Three continuous pieces. The shadow under each edge is cut into
    # the surface, including the returns at the two angled shoulders.
    return_lip(
        c,
        path,
        [
            (-0.061, -0.255),
            (-0.151, -0.255),
            (-0.153, -0.183),
            (-0.192, -0.095),
            (-0.187, 0.002),
            (-0.06, 0.002),
        ],
        block,
    )
    return_lip(
        c,
        path,
        [
            (-0.162, -0.117),
            (-0.24, -0.117),
            (-0.279, -0.073),
            (-0.29, -0.01),
            (-0.274, 0.012),
            (-0.16, 0.012),
        ],
        marble,
    )
    return_lip(
        c,
        path,
        [
            (-0.098, -0.327),
            (-0.155, -0.327),
            (-0.206, -0.285),
            (-0.206, -0.266),
            (-0.166, -0.229),
            (-0.084, -0.229),
        ],
        marble,
    )
    c.object()
    if old:
        # Partial returns at the two shoulders. The extent of loss and
        # the rear surface are interpretive. Keep the central ledge visible.
        c = Course("shell.screen", "Returns • above the recess")
        for s in (-1, 1):
            path = [
                (s * x, z)
                for x, z in [
                    (1.33, 4.4),
                    (2.11, 3.963),
                    (2.51, 3.91),
                    (2.44, 4.61),
                    (2.17, 4.78),
                    (1.941, 4.673),
                    (1.745, 4.79),
                    (1.57, 4.61),
                ]
            ]
            solid(c, path, 0.065, -0.125, "ruin")
            c.pipe(
                [
                    (s * x, -0.116, z)
                    for x, z in [
                        (1.398, 4.527),
                        (1.599, 4.421),
                        (1.941, 4.287),
                        (2.256, 4.224),
                    ]
                ],
                0.074,
                "ruinLight",
                6,
            )
            c.box(1.079 * s, 0.02, 4.506, 0.442, 0.376, 0.098, "ruinLight", 0.014)
        c.object()


def tray(old):
    if not old:
        return carved_tray()
    c = Course("shell.screen", "Tray • shell")
    marble = "ruinLight"
    c.turned(
        (0, -0.52, 3.23),
        [
            (0, 0.14),
            (0.16, 0.21),
            (0.27, 0.59),
            (0.33, 0.72),
            (0.43, 0.78),
            (0.44, 0.72),
            (0.36, 0.38),
        ],
        marble,
        24,
    )
    c.turned(
        (0, -0.52, 3.288),
        [(0, 0.21), (0.062, 0.271), (0.074, 0.27), (0.137, 0.231)],
        marble,
        24,
    )
    c.object()


def curl(c, center, r, s, flip, stone="marble", length=1.96):
    """Taper an ornamental return in the same stone as the outer bead."""
    x, y, z = center
    pts, radii = [], []
    for j in range(15):
        t = j / 14
        a = (0.53 + t * length) * pi
        radius = r * (1 - 0.823 * t)
        pts.append(
            (
                x + s * radius * cos(a),
                y - r * 0.086 * sin(t * pi),
                z + flip * radius * sin(a),
            )
        )
        radii.append(r * (0.334 - 0.238 * t))
    c.pipe(pts, radii, stone, 6)
    c.ball(pts[-1], (r * 0.178, r * 0.152, r * 0.172), stone, 6, 3)


def fan(c):
    # Seven lobes hang from the scrolls. The tips curve up at both sides
    # and each carries a small boss. These are separate from the fish tails.
    for j in range(-3, 4):
        theta = j * 0.297
        v = Vector((sin(theta), 0, -cos(theta)))
        u = Vector((cos(theta), 0, sin(theta)))
        root = Vector((0, -0.218, 5.53))
        path = []
        for t, w in [
            (0.08, 0.038),
            (0.30, 0.064),
            (0.67, 0.10),
            (0.88, 0.113),
            (0.97, 0.085),
            (1, 0.022),
        ]:
            axis = root + v * t * (0.646 + 0.026 * cos(j * pi))
            path.append(
                [
                    axis + u * w * reach + Vector((0, y, 0))
                    for reach, y in [
                        (-1, -0.03),
                        (-0.46, -0.082),
                        (0, -0.087),
                        (0.46, -0.082),
                        (1, -0.03),
                        (0, 0.062),
                    ]
                ]
            )
        c.stack(path, "marble", True)
        p = root + v * 0.536
        c.ball((p.x, -0.311, p.z), (0.033, 0.018, 0.034), "trim", 7, 3)
        path = [
            root + v * (t + 0.114) + u * a + Vector((0, -0.08, 0))
            for t, a in [(0, 0), (0.17, 0.012), (0.32, 0.008), (0.411, 0)]
        ]
        c.pipe(path, [0.011, 0.019, 0.015, 0.007], "trim", 5)
    for s in [-1, 1]:
        curl(c, (s * 0.094, -0.289, 5.505), 0.112, -s, -1, "trim")
        c.pipe(
            [
                (x * s, y, z)
                for x, y, z in [
                    (0.074, -0.313, 5.541),
                    (0.13, -0.341, 5.59),
                    (0.225, -0.321, 5.582),
                    (0.416, -0.274, 5.533),
                    (0.535, -0.299, 5.546),
                    (0.621, -0.297, 5.578),
                ]
            ],
            [0.029, 0.041, 0.044, 0.041, 0.034, 0.014],
            "marble",
            7,
        )
        c.pipe(
            [
                (s * x, -0.277, z)
                for x, z in [
                    (0, 4.79),
                    (0.159, 4.804),
                    (0.339, 4.87),
                    (0.569, 4.992),
                    (0.791, 5.191),
                    (0.849, 5.301),
                    (0.794, 5.387),
                    (0.717, 5.394),
                    (0.677, 5.35),
                    (0.692, 5.31),
                    (0.726, 5.333),
                ]
            ],
            [
                0.022,
                0.036,
                0.034,
                0.03,
                0.022,
                0.027,
                0.029,
                0.024,
                0.023,
                0.016,
                0.011,
            ],
            "trim",
            6,
        )


def panel():
    c = Course("shell.screen", "Shield • hanging fan")
    edge = transverse(
        [
            (0, 5.676),
            (0.588, 5.713),
            (0.824, 5.811),
            (0.981, 5.639),
            (1.136, 5.519),
            (1.344, 5.465),
            (1.562, 5.49),
            (1.714, 5.418),
            (1.587, 5.25),
            (1.68, 5.172),
            (1.88, 5.137),
            (2.11, 5.189),
            (2.278, 5.044),
        ]
    )
    solid(
        c,
        [(-2.535, 4.156), (2.535, 4.156), (2.346, 4.503), (2.213, 4.791)]
        + edge[::-1]
        + [(-2.213, 4.791), (-2.346, 4.503)],
        0.139,
        -0.191,
        "stone",
    )
    # Interlock the two volutes at each end. Both pairs turn back into
    # stone. The upper hook terminates below the crest of the little rill.
    for s in [-1, 1]:
        p = [
            (s * x, -0.254, z)
            for x, z in [
                (1.593, 5.47),
                (1.496, 5.32),
                (1.578, 5.218),
                (1.76, 5.147),
                (1.938, 5.158),
                (2.099, 5.194),
                (2.219, 5.166),
                (2.274, 5.097),
                (2.244, 5.021),
                (2.178, 5.002),
                (2.144, 5.05),
            ]
        ]
        c.pipe(
            p,
            [
                0.055,
                0.081,
                0.091,
                0.088,
                0.076,
                0.065,
                0.073,
                0.068,
                0.063,
                0.039,
                0.029,
            ],
            "marble",
            7,
        )
        c.pipe(
            [
                (s * x, -0.223, z)
                for x, z in [
                    (2.19, 5.016),
                    (2.117, 4.908),
                    (2.079, 4.75),
                    (2.081, 4.539),
                    (2.129, 4.362),
                    (2.226, 4.205),
                    (2.342, 4.129),
                    (2.446, 4.128),
                    (2.507, 4.21),
                    (2.494, 4.298),
                    (2.424, 4.33),
                    (2.39, 4.29),
                    (2.42, 4.257),
                ]
            ],
            [
                0.068,
                0.081,
                0.076,
                0.074,
                0.074,
                0.069,
                0.064,
                0.077,
                0.062,
                0.05,
                0.036,
                0.021,
                0.013,
            ],
            "marble",
            7,
        )
        # Return above the undercut, like the parenthesis in plate X.
        c.pipe(
            [
                (s * x, -0.282, z)
                for x, z in [
                    (1.568, 5.398),
                    (1.418, 5.24),
                    (1.356, 5.066),
                    (1.362, 4.855),
                    (1.456, 4.694),
                    (1.55, 4.622),
                    (1.661, 4.597),
                    (1.734, 4.65),
                    (1.746, 4.717),
                    (1.699, 4.771),
                    (1.639, 4.759),
                    (1.626, 4.713),
                    (1.652, 4.699),
                ]
            ],
            [
                0.046,
                0.074,
                0.091,
                0.098,
                0.094,
                0.073,
                0.065,
                0.057,
                0.042,
                0.038,
                0.03,
                0.022,
                0.012,
            ],
            "trim",
            7,
        )
        c.pipe(
            [
                (s * x, -0.226, z)
                for x, z in [
                    (0.728, 5.743),
                    (0.875, 5.594),
                    (1.033, 5.498),
                    (1.321, 5.429),
                    (1.478, 5.405),
                ]
            ],
            [0.076, 0.09, 0.097, 0.087, 0.053],
            "marble",
            8,
        )
        for i in range(5):
            a = i * 0.297
            c.leaf(
                s * (1.031 + 0.058 * i),
                -0.177,
                4.657,
                0.093,
                0.303 - 0.021 * i,
                "marble",
                s * (a - 0.88),
            )
        curl(c, (1.807 * s, -0.252, 4.906), 0.166, s, 1)
        c.leaf(1.814 * s, -0.237, 4.966, 0.121, 0.322, "trim", 1.595 * s)
        c.pipe(
            [
                (s * x, -0.223, z)
                for x, z in [
                    (1.049, 4.495),
                    (0.963, 4.82),
                    (0.972, 5.143),
                    (1.161, 5.236),
                    (1.307, 5.291),
                ]
            ],
            0.029,
            "marble",
            6,
        )
    fan(c)
    c.object()


def lined(c, rings, banks, rounds=False):
    # Preserve narrow channels and mouth loops in the travel mesh. A
    # gltfpack primitive boundary follows each change of dressed stone.
    k = len(c.f)
    n = len(rings[0])
    if "trim" not in c.slots:
        c.slots.append("trim")
    c.stack(rings, "marble", rounds)
    for i in range(len(rings) - 1):
        for j in range(n):
            if (i if rounds else j) in banks:
                c.polygon_data[k + i * n + j] = (c.slots.index("trim"), rounds)


def aqueduct(c, s):
    # The visible lip and both banks turn into the projecting ledge.
    # Use the same metre coordinates as the interface's two flowing sheets.
    section = [
        (-0.091, -0.196),
        (0.136, -0.16),
        (0.212, -0.117),
        (0.212, 0.038),
        (0.076, 0.038),
        (0.061, -0.039),
        (-0.06, -0.04),
        (-0.086, 0.045),
        (-0.136, 0.041),
        (-0.144, -0.009),
        (-0.138, -0.036),
        (-0.11, -0.053),
        (-0.092, -0.096),
    ]
    rail = PLAN["headrace"]
    lined(c, [[(s * x, y + v, z + h) for v, h in section] for x, y, z in rail], (3, 5, 7))
    c.pipe([(s * x, y - 0.131, z - 0.048) for x, y, z in rail], 0.026, "trim", 6)
    c.pipe([(s * x, y - 0.103, z - 0.135) for x, y, z in rail], 0.037, "marble", 6)
    curl(c, (s * 1.575, -0.51, 5.332), 0.119, s, 1)
    # End facing the west terrace, beneath the turned tail.
    c.pipe(
        [
            (s * x, y, z)
            for x, y, z in [
                (1.608, -0.423, 5.388),
                (1.42, -0.403, 5.399),
                (1.197, -0.387, 5.428),
                (1.016, -0.366, 5.492),
                (0.818, -0.348, 5.579),
                (0.635, -0.352, 5.604),
                (0.279, -0.363, 5.561),
                (0, -0.379, 5.552),
            ]
        ],
        [0.048, 0.057, 0.065, 0.078, 0.081, 0.076, 0.067, 0.057],
        "trim",
        6,
    )


def fish(s):
    # The crossing bodies carry a single raised tail silhouette in the print.
    # Separate their roots in depth and turn both heads towards the stairs.
    c = Course("shell.screen", "Crest fish • " + ("S" if s > 0 else "N"))
    aqueduct(c, s)
    depth = -0.308 + s * 0.049
    ribs = [
        (-0.124, depth, 6.130, 0.065, 0.053),
        (-0.114, depth, 6.041, 0.077, 0.063),
        (-0.079, depth, 5.951, 0.096, 0.067),
        (-0.037, depth, 5.882, 0.098, 0.076),
        (0.058, depth, 5.798, 0.103, 0.094),
        (0.147, -0.304 + s * 0.024, 5.767, 0.121, 0.118),
        (0.256, -0.318, 5.788, 0.148, 0.144),
        (0.375, -0.323, 5.814, 0.166, 0.167),
        (0.473, -0.329, 5.848, 0.178, 0.193),
        (0.555, -0.338, 5.873, 0.172, 0.204),
        (0.616, -0.342, 5.896, 0.16, 0.195),
        (0.699, -0.347, 5.909, 0.136, 0.151),
        (0.767, -0.349, 5.903, 0.11, 0.112),
        (0.819, -0.349, 5.866, 0.096, 0.071),
        (0.838, -0.349, 5.827, 0.078, 0.063),
    ]
    lined(
        c,
        [
            [(s * x, y + w * cos(a), z + h * sin(a)) for a in (j * tau / 18 for j in range(18))]
            for x, y, z, w, h in ribs
        ],
        (11, 13),
        True,
    )
    # A collar below the chin cradles the head against the bank of the
    # channel. Keep the front of the snout in contact with the water.
    c.ball((s * 0.46, -0.232, 5.677), (0.416, 0.173, 0.118), "marble", 12, 4)
    c.pipe(
        [
            (s * x, -0.449, z)
            for x, z in [
                (0.682, 5.822),
                (0.734, 5.826),
                (0.787, 5.879),
                (0.835, 5.886),
                (0.86, 5.859),
            ]
        ],
        [0.009, 0.015, 0.018, 0.023, 0.013],
        "trim",
        7,
    )
    for side in (-1, 1):

        def cheek(v, side=side):
            return [(s * x, -0.345 + side * d, z) for x, d, z in v]

        c.ball(
            (s * 0.676, -0.345 + side * 0.125, 5.942),
            (0.058, 0.04, 0.058),
            "stone",
            10,
            4,
        )
        c.ball(
            (s * 0.683, -0.345 + side * 0.151, 5.952),
            (0.030, 0.021, 0.031),
            "trim",
            12,
            5,
        )
        c.pipe(
            cheek(
                [
                    (0.746, 0.106, 5.947),
                    (0.73, 0.129, 5.986),
                    (0.68, 0.149, 6.007),
                    (0.635, 0.15, 5.996),
                    (0.611, 0.142, 5.961),
                    (0.611, 0.149, 5.915),
                    (0.638, 0.146, 5.885),
                ]
            ),
            [0.009, 0.017, 0.021, 0.018, 0.017, 0.013, 0.008],
            "trim",
            6,
        )
        c.pipe(
            cheek(
                [
                    (0.627, 0.026, 6.077),
                    (0.562, 0.111, 6.021),
                    (0.544, 0.163, 5.927),
                    (0.568, 0.164, 5.86),
                    (0.655, 0.121, 5.776),
                ]
            ),
            [0.016, 0.023, 0.017, 0.024, 0.014],
            "trim",
            6,
        )
        c.pipe(
            cheek(
                [
                    (0.593, 0.042, 6.067),
                    (0.517, 0.121, 6.016),
                    (0.501, 0.169, 5.924),
                    (0.521, 0.173, 5.862),
                    (0.604, 0.146, 5.764),
                ]
            ),
            0.011,
            "marble",
            5,
        )

        # Small overlapping scales follow the taper. One folded surface
        # per scale, backed by the body. The hidden side is a free reading.
        def surface(x, theta, d, side=side):
            start = next(i for i in range(4, 11) if ribs[i][0] <= x <= ribs[i + 1][0])
            a, b = ribs[start : start + 2]
            t = (x - a[0]) / (b[0] - a[0])
            y, z, w, h = [a[i] + t * (b[i] - a[i]) for i in range(1, 5)]
            return (s * x, y + side * (w + d) * cos(theta), z + (h + d) * sin(theta))

        for j in range(-2, 3):
            for i in range(6):
                x = 0.141 + 0.073 * i + 0.032 * (j % 2)
                a = j * 0.442
                verts = [
                    surface(x + dx, a + dt, depth)
                    for dx, dt, depth in [
                        (0.049, -0.231, -0.012),
                        (-0.005, -0.272, -0.001),
                        (-0.041, -0.17, 0.005),
                        (-0.056, 0.0, 0.006),
                        (-0.041, 0.17, 0.005),
                        (-0.005, 0.272, -0.001),
                        (0.049, 0.231, -0.012),
                        (-0.019, 0, 0.016),
                        (0.003, 0, -0.029),
                    ]
                ]
                c.add(
                    verts,
                    [(k, (k + 1) % 7, 7) for k in range(7)]
                    + [((k + 1) % 7, k, 8) for k in range(7)],
                    "marble",
                    True,
                )
    c.pipe(
        [
            (s * x, -0.46, z)
            for x, z in [(0.54, 5.879), (0.424, 5.813), (0.36, 5.771), (0.29, 5.77)]
        ],
        [0.014, 0.04, 0.043, 0.012],
        "trim",
        6,
    )
    # Flukes curve back into a single scalloped fan instead of two
    # upright tufts. The crest is visible from both the court and the walk.
    for i in range(5):
        root = Vector((-s * 0.118, depth, 6.019))
        a = (i - 2) * 0.342 - 0.528
        line = Vector((s * sin(a), 0, cos(a)))
        tangent = Vector((s * cos(a), 0, -sin(a)))
        length = (0.335, 0.289, 0.295, 0.269, 0.274)[i]
        layers = []
        for t, b in [
            (0, 0.021),
            (0.26, 0.029),
            (0.57, 0.049),
            (0.82, 0.063),
            (0.952, 0.044),
            (1, 0.011),
        ]:
            axis = (
                root
                + line * (t * length)
                + Vector((t * t * 0.054 * s, -0.040 * sin(t * pi), 0.054 * t))
            )
            layers.append(
                [
                    axis + tangent * b * cos(r) + Vector((0, b * 0.74 * sin(r), 0))
                    for r in (j * tau / 8 for j in range(8))
                ]
            )
        c.stack(layers, "trim", True)
        path = [layers[j][6] + Vector((0, 0.002, 0)) for j in range(1, 6)]
        c.pipe(path, [0.004, 0.007, 0.009, 0.007, 0.003], "marble", 5)
    c.object()


def build(phase):
    old = phase == "photo"
    lower(old)
    tray(old)
    if not old:
        panel()
        boss()
        for s in (-1, 1):
            fish(s)
