"""The south break in the photographed parapet, looking east.

The long horizontal stone is visible in the Moore detail (S057, J-00413) and
Thomas Child's No. 205 (S063). Only the latter clearly shows the bank of short
undulations above it. No use, original position or flow path is implied.
"""

import itertools
from math import cos, pi, sin, tau
from random import Random

from broken_flight import fragment
from masonry import Course

BED_Y = -2.80
BASE = 3.360


def section(points):
    # The long stone reads nearly level in two views. Trial position only.
    return [points[0], (5.64, BED_Y, BASE), (8.46, BED_Y, BASE), points[-1]]


def sculpt(c):
    """The small central relief. Use the two views for its outline only."""
    shape = [
        (0, 0.564),
        (0.055, 0.526),
        (0.068, 0.476),
        (0.130, 0.464),
        (0.204, 0.410),
        (0.233, 0.366),
        (0.199, 0.303),
        (0.182, 0.207),
        (0.195, 0.158),
        (0.110, 0.141),
        (0.061, 0.084),
        (0, 0.035),
    ]
    poly = shape + [(-x, z) for x, z in shape[-2:0:-1]]
    c.stack(
        [
            [(x * k, -y, (z - 0.30) * k + 0.30) for x, z in poly]
            for k, y in [(0.91, 0.308), (1, 0.397), (1, 0.447), (0.94, 0.473)]
        ],
        "ruin",
    )
    # One bud between two round turns. The hanging fan disappears under a branch.
    c.ball((0, -0.472, 0.417), (0.075, 0.048, 0.079), "ruinLight", 12, 5)
    c.ball((0, -0.514, 0.417), (0.051, 0.039, 0.058), "stone", 10, 5)
    c.ball((0, -0.487, 0.248), (0.029, 0.032, 0.036), "stone", 8, 4)
    c.ball((0, -0.463, 0.525), (0.037, 0.034, 0.044), "ruinLight", 8, 4)
    for side in (-1, 1):
        c.pipe(
            [
                (x * side, -y, z)
                for x, y, z in [
                    (0.037, 0.452, 0.436),
                    (0.077, 0.489, 0.452),
                    (0.110, 0.492, 0.456),
                    (0.147, 0.473, 0.429),
                    (0.181, 0.478, 0.391),
                    (0.207, 0.473, 0.361),
                    (0.230, 0.433, 0.341),
                    (0.273, 0.385, 0.349),
                    (0.303, 0.377, 0.365),
                    (0.308, 0.363, 0.386),
                ]
            ],
            [0.012, 0.022, 0.021, 0.021, 0.027, 0.024, 0.023, 0.026, 0.022, 0.012],
            "ruinLight",
            7,
        )
        c.pipe(
            [
                (x * side, -y, z)
                for x, y, z in [
                    (0.165, 0.457, 0.393),
                    (0.182, 0.484, 0.342),
                    (0.169, 0.481, 0.303),
                    (0.122, 0.480, 0.265),
                    (0.088, 0.484, 0.233),
                    (0.061, 0.479, 0.240),
                    (0.041, 0.472, 0.267),
                ]
            ],
            [0.009, 0.023, 0.022, 0.016, 0.013, 0.018, 0.011],
            "stone",
            6,
        )
        c.pipe(
            [
                (x * side, -y, z)
                for x, y, z in [
                    (0.177, 0.443, 0.198),
                    (0.121, 0.476, 0.165),
                    (0.079, 0.478, 0.118),
                    (0.033, 0.471, 0.092),
                    (0.0, 0.433, 0.054),
                ]
            ],
            [0.008, 0.019, 0.019, 0.014, 0.010],
            "ruinLight",
            6,
        )
        for j in range(4):
            c.leaf(
                side * (0.085 + j * 0.019),
                -0.467,
                0.252 + j * 0.020,
                0.047,
                0.083 - 0.005 * j,
                "ruinLight",
                -side * (0.272 + j * 0.080),
            )
        c.leaf(side * 0.016, -0.468, 0.488, 0.039, 0.055, "stone", side * 0.55)
    for i in range(-4, 5):
        c.leaf(i * 0.009, -0.482, 0.382, 0.049, 0.108 - 0.007 * abs(i), "stone", pi - 0.263 * i)
    for i in range(-2, 3):
        c.leaf(i * 0.008, -0.47, 0.219, 0.049, 0.095 - 0.004 * abs(i), "ruinLight", pi - 0.48 * i)


def bed():
    """Low horizontal breaks under the marked stone in Child's view."""
    c = Course("stairs", "Broken • cross courses")
    rng = Random(1681299)
    # Keep the visible edges. Their depth and lateral extent are provisional.
    # Carry the bed to ground between the two short surviving courses.
    slopes = [0, 0.119, 0.244, 0.381, 0.53, 0.651, 0.76, 0.879, 1]
    for i, (u, v) in enumerate(itertools.pairwise(slopes)):
        z = BASE + 0.71 + 0.094 * i
        a = max(4.187, 5.263 - 3.05 * u)
        d = 7.72 - 0.943 * u + rng.uniform(-0.058, 0.066)
        y = BED_Y + 0.261 + 6.824 * u
        q = BED_Y + 0.315 + 6.824 * v
        front = []
        for j in range(11):
            t = j / 10
            x = a + (d - a) * t
            front.append(
                (
                    x,
                    y + 0.056 * sin(pi * t) + rng.uniform(-0.016, 0.026),
                    z + rng.uniform(-0.012, 0.012),
                )
            )
        b = max(4.18, 5.26 - 3.1 * v)
        e = d - 0.105
        poly = [(a, y + 0.116), (d, y + 0.116), (e, q), (b, q)]
        c.slab(poly, -0.063, z - 0.04, "ashlar")
        c.stack(
            [
                [(x, y, z - h) for x, y, z in front] + [(e, q, z - h), (b, q, z - h)]
                for h in (0.123, 0)
            ],
            "ruin",
        )
        c.stack(
            [
                [
                    (x, y + w, z + k)
                    for w, k in [
                        (0.006, -0.067),
                        (-0.017, -0.052),
                        (-0.038, -0.026),
                        (-0.03, 0.001),
                        (0.012, 0.007),
                        (0.075, -0.024),
                    ]
                ]
                for x, y, z in front[1 if i in (1, 3, 5) else 0 : 10 if i in (0, 5, 6) else 11]
            ],
            "ruinLight" if i not in (1, 5) else "limestone",
        )
        if i % 3:
            # An interrupted return on the side, without repeating a rail.
            c.slab(
                [
                    (d - 0.37, y + 0.054),
                    (d + 0.028, y + 0.109),
                    (e + 0.059, q - 0.015),
                    (e - 0.38, q - 0.047),
                ],
                z - 0.394,
                z - 0.049,
                "ruin",
                0.017,
            )
    # A broken seat carries the high end of the inclined stone.
    c.stack(
        [
            [
                (x - 0.293, y, z - 0.127),
                (x + 0.366, y, z - 0.199),
                (x + 0.439, y, z - 0.105),
                (x + 0.366, y, z - 0.027),
                (x + 0.382, y, z + 0.023),
                (x - 0.219, y, z + 0.034),
            ]
            for x, y, z in [
                (7.613, -2.263, 4.138),
                (7.609, -1.851, 4.232),
                (7.518, -1.701, 4.329),
                (7.392, -1.287, 4.414),
                (7.338, -1.039, 4.438),
            ]
        ],
        "ruin",
    )
    c.object()


def wave():
    """A single solid. Short wave crests turn up between the rims."""
    c = Course("stairs", "Broken • wavy profile")
    rng = Random(205063)
    rings = []
    # Vertical breaks in the light run across the width of the piece. The
    # exposed face shows at least six intervals. The ends are obscured.
    profile = [(0, 0), (0.088, -0.003), (0.146, 0.032), (0.24, 0.036), (0.49, 0.016), (0.81, 0.003)]
    rows = [((i + u) / 8, h) for i in range(8) for u, h in profile] + [(1, 0)]
    for t, ripple in rows:
        cx = 7.658 - 0.226 * t + 0.026 * sin(t * tau)
        y = BED_Y + 0.14 + 1.55 * t
        z = BASE + 0.778 + 0.420 * t - 0.030 * (1 - t) ** 36
        w = 0.340 - 0.010 * t + 0.014 * sin(3 * pi * t)
        front = 1 - 0.092 * (2 * t - 1) ** 8
        lift = 0.093 + 0.152 * t + 0.049 * t * t + 0.004 * sin(26 * t)
        low = 0.067 + 0.023 * sin(t * tau) + 0.018 * cos(t * 5 * pi)
        lower = [
            (-0.72, -0.249),
            (0.78, -0.257),
            (0.94, -0.221),
            (0.966, -0.158),
            (0.846, -0.118),
            (0.877, -0.09),
            (0.932, -0.067),
            (1.019, lift * 0.6),
            (0.943, lift),
            (0.787, lift),
            (0.698, lift * 0.69),
            (0.646, lift * 0.57 + ripple * 0.5),
        ]
        upper = [
            (-0.722, low * 0.88 + ripple * 0.5),
            (-0.800, low + 0.013),
            (-0.951, low * 0.966),
            (-1.002, low * 0.595),
            (-0.888, -0.102),
            (-0.955, -0.199),
        ]
        across = [
            (u, 0.032 + 0.062 * u * u + 0.011 * cos(2.13 * tau * u + 0.342 * t) + ripple)
            for i in range(25)
            for u in [0.605 - i * 0.0525]
        ]
        # Keep the short ends planar even where the two sides break down.
        rings.append(
            [
                (
                    cx + w * u * front,
                    y + 0.058 * u + 0.23 * h * front * (1 - t) ** 2,
                    z + h * front + rng.uniform(-0.0016, 0.0016),
                )
                for u, h in lower + across + upper
            ]
        )
    c.stack(rings, "ruinLight")
    c.slots.extend(["worn", "stone"])
    n = len(rings[0])
    for j in range(len(rings) - 1):
        if j % len(profile) in (0, 1, 2, 5):
            for i in range(len(lower) - 1, len(lower) + len(across)):
                c.polygon_data[j * n + i] = (2 if j % len(profile) == 2 else 1, False)
    c.object()


def bedstone():
    # A second band of short oblique marks below the central relief.
    # The separation and their number are provisional.
    c = Course("stairs", "Broken • stone below the long trough")
    c.stack(
        [
            [
                (x, BED_Y + y, BASE + z)
                for y, z in [
                    (0.469, -0.481),
                    (-0.294, -0.481),
                    (-0.332, -0.451),
                    (-0.336, -0.382),
                    (-0.278, -0.367),
                    (-0.312, -0.318),
                    (-0.307, -0.224),
                    (-0.312, -0.174),
                    (-0.298, -0.137),
                    (-0.335, -0.117),
                    (-0.337, -0.071),
                    (-0.291, -0.06),
                    (-0.294, -0.026),
                    (0.476, -0.026),
                ]
            ]
            for x in (5.565, 8.516)
        ],
        "limestone",
    )
    rng = Random(20565)
    for i in range(28):
        x = 5.724 + 0.099 * i
        z = BASE - 0.169 + rng.uniform(-0.007, 0.007)
        c.leaf(x, BED_Y - 0.303, z, 0.11, 0.186, "ruinLight", pi + 0.229)
        c.pipe(
            [
                (x + 0.043, BED_Y - 0.301, z + 0.037),
                (x + 0.006, BED_Y - 0.334, z + 0.011),
                (x - 0.02, BED_Y - 0.353, z - 0.062),
                (x - 0.032, BED_Y - 0.338, z - 0.135),
                (x - 0.033, BED_Y - 0.304, z - 0.168),
            ],
            [0.013, 0.022, 0.018, 0.012, 0.009],
            "ruin",
            5,
        )
    c.object()


def chips():
    # Rough edges on either side of the low return. The centre remains
    # clear in the photograph. The number of chips is arbitrary.
    c = Course("stairs", "Broken • small stones by the ledge")
    rng = Random(205192)
    for x, y, z, w, d, h, r in [
        (5.684, -1.958, 4.061, 0.86, 0.35, 0.121, -0.264),
        (5.964, -1.076, 4.151, 0.55, 0.51, 0.172, -0.34),
        (5.268, -1.018, 4.151, 0.65, 0.56, 0.289, 0.179),
        (4.827, -0.474, 4.24, 0.731, 0.617, 0.300, -0.525),
        (4.481, 0.01, 4.24, 0.708, 0.55, 0.196, -0.122),
        (4.843, 0.692, 4.334, 0.785, 0.425, 0.133, -0.386),
        (4.527, 1.555, 4.433, 0.33, 0.58, 0.241, 0.22),
        (4.647, 2.24, 4.52, 0.65, 0.536, 0.345, 0.285),
        (4.991, 2.711, 4.613, 0.59, 0.485, 0.139, -0.144),
        (5.152, 3.323, 4.622, 0.317, 0.277, 0.207, 0.301),
        (7.127, -0.803, 4.236, 0.501, 0.572, 0.291, 0.223),
        (7.05, -0.37, 4.221, 0.315, 0.538, 0.262, -0.525),
        (7.083, 0.171, 4.311, 0.537, 0.583, 0.25, 0.227),
        (6.927, 0.917, 4.334, 0.403, 0.355, 0.097, -0.261),
        (7.079, 1.386, 4.423, 0.434, 0.433, 0.126, -0.134),
        (6.834, 1.892, 4.52, 0.493, 0.412, 0.118, 0.239),
        (6.87, 2.31, 4.513, 0.37, 0.435, 0.171, 0.163),
        (6.542, 3.178, 4.634, 0.304, 0.338, 0.227, 0.582),
        (6.767, 3.627, 4.701, 0.461, 0.257, 0.152, -0.149),
    ]:
        fragment(c, rng, x, y, z, w, d, h, r, rng.choice(["ashlar", "ruin", "ruinLight", "stone"]))
    c.object()


def build():
    bedstone()
    bed()
    chips()
    wave()
