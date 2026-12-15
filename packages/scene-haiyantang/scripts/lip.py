"""Carved western rim of the pool, after the silhouettes in plate 10.

Control triples on the workshop drawing are in centimetres (distance from
axis, elevation, local half-width). Return to the common metre frame before
sweeping the cross sections. Each side follows the actual curve of the rim.
The profiles, depth and animal-like details are an interpretation, C064.
The separate pin, curled leaves and pendant use metre coordinates from
an origin on the western return. Their connection is a reading of S066.
"""

import itertools
from math import cos, pi, sin, tau

from filigree import Detail
from masonry import Course
from mathutils import Vector


def carve(lip):
    c = Course("pool", "West lip • cut scrolls and facing motifs")

    # The drawing includes a clear front profile but very little depth. A
    # slightly flattened, coved section reads from the stairs as well.
    def point(x, z, depth):
        return (x, lip(abs(x)) + depth, z)

    def band(*knots, depth=8, material="marble", sides=8, steps=3, thick=1.13):
        path = [Vector(k) / 100 for k in knots]
        samples = []
        for j, (a, b) in enumerate(itertools.pairwise(path)):
            u = (b - path[max(0, j - 1)]) * 0.48
            v = (path[min(j + 2, len(path) - 1)] - a) * 0.48
            for k in range(steps):
                t = k / steps
                samples.append(
                    a + (b - a) * t * t * (3 - 2 * t) + u * t * (1 - t) ** 2 + v * t * t * (t - 1)
                )
        samples.append(path[-1])
        rings = []
        for j, (x, z, r) in enumerate(samples):
            dx, dz, _ = samples[min(j + 1, len(samples) - 1)] - samples[max(0, j - 1)]
            length = (dx * dx + dz * dz) ** 0.5
            r = max(0.002, r)
            # Stop the inside lip short of each other station's
            # perpendicular bisector. The outer silhouette and full depth
            # survive even where a curl closes around a very small eye.
            left = right = r
            for other in samples:
                x1, z1 = other.x - x, other.y - z
                along = (z1 * dx - x1 * dz) / length
                if abs(along) < 1e-6:
                    continue
                limit = 0.40 * (x1 * x1 + z1 * z1) / abs(along)
                if along > 0:
                    left = min(left, limit)
                else:
                    right = min(right, limit)
            section = []
            for i in range(sides):
                a = tau * i / sides
                lateral = cos(a) * (left if cos(a) > 0 else right) / length
                y = depth / 100 + r * thick * sin(a)
                section.append(point(x - lateral * dz, z + lateral * dx, y))
            rings.append(section)
        c.stack(rings, material, smooth=True)

    def sprig(*path, depth=0, material="trim"):
        band(*path, material=material, depth=depth, sides=6, steps=2, thick=0.78)

    # The inner pair belongs to the small hanging ornament. Retain the
    # longer sweep, the opposed creatures and the original straight ends.
    band(
        (36, 35, 4),
        (53, 32, 8),
        (72, 38, 6),
        (102, 53, 5),
        (127, 64, 7),
        (142, 62, 8),
        (148, 55, 7),
        (145, 51, 5),
        (140, 53, 4),
    )
    band((56, 33, 2), (86, 32, 4), (113, 36, 4), (124, 40, 3), (129, 35, 3), (127, 30, 1))
    band(
        (141, 55, 4),
        (133, 50, 5),
        (137, 42, 7),
        (145, 38, 4),
        (148, 32, 2),
        depth=6,
        material="stone",
    )
    sprig((46, 33, 1), (62, 31, 2), (76, 34, 4), (84, 40, 1))
    sprig((55, 30, 1), (92, 48, 2), (114, 59, 2), (128, 64, 2), (144, 61, 1), depth=1)
    sprig((90, 32, 2), (104, 37, 4), (110, 47, 3), (107, 49, 1), depth=4)
    sprig((113, 36, 1), (115, 44, 4), (120, 46, 1), depth=3)
    sprig((141, 54, 1), (136, 45, 4), (142, 39, 2), depth=0)
    for j in range(3):
        x = 149 + j * 7
        band(
            (x, 31, 3),
            (x - 2, 42, 5),
            (x + 1, 50, 5),
            (x + 8, 53, 4),
            (x + 13, 50, 2),
            depth=6,
            steps=2,
        )
        sprig((x, 30, 1), (x + 6, 38, 4), (x + 10, 50, 2), depth=2)

    # Opposed profile with an open mouth, a curled border and a fin-like
    # sweep. The species and function cannot be established from plate 10.
    band(
        (176, 53, 2),
        (187, 55, 7),
        (198, 59, 12),
        (210, 56, 14),
        (221, 60, 12),
        (237, 68, 12),
        (256, 70, 13),
        (273, 64, 13),
        (291, 48, 12),
        (303, 37, 9),
        (323, 36, 6),
        sides=12,
        thick=0.91,
    )
    band(
        (180, 44, 2), (188, 42, 4), (197, 47, 5), (204, 48, 8), (209, 41, 8), (205, 37, 4), depth=5
    )
    band(
        (220, 59, 5), (232, 50, 5), (248, 51, 7), (260, 47, 7), (260, 37, 7), (251, 35, 3), depth=8
    )
    band((261, 41, 3), (271, 36, 7), (285, 35, 6), (301, 41, 5), (307, 46, 2), depth=6)
    band((181, 38, 1), (190, 33, 5), (199, 39, 6), (201, 44, 2), depth=7)
    sprig((161, 48, 2), (169, 45, 4), (180, 40, 2), (187, 45, 1), depth=5)
    sprig((184, 56, 1), (193, 65, 4), (205, 67, 4), (211, 77, 3), (207, 82, 1), depth=-1)
    sprig((181, 54, 1), (187, 54, 4), (190, 51, 2), depth=-2)
    sprig((193, 54, 1), (197, 59, 3), (205, 59, 3), (211, 66, 1), depth=-5)
    sprig((197, 50, 1), (206, 46, 4), (216, 52, 6), (214, 62, 1), depth=-3)
    sprig((209, 58, 3), (222, 57, 5), (228, 61, 4), (225, 65, 2), depth=-2)
    for x, z, r, d, mat in [
        (196, 56, 2.65, -5, "stone"),
        (195, 56, 1.28, -7, "limestone"),
        (185, 56, 1.8, -3.5, "stone"),
        (210, 43, 4.0, -4, "marble"),
    ]:
        size = r / 100
        c.ball(point(x / 100, z / 100, d / 100), (size, size * 0.76, size), mat, n=8, rings=5)
    sprig((219, 66, 2), (243, 80, 5), (263, 81, 4), (284, 77, 1), depth=3)
    for j in range(6):
        x = 232 + j * 8
        h = 74 - abs(j - 2) * 2 - max(0, j - 2) ** 2
        sprig((x - 5, h - 14, 1), (x - 4, h - 6, 3), (x + 4, h - 2, 5), (x + 13, h, 1), depth=-2)
    for j in range(4):
        x = 268 + j * 5
        sprig((x - 9, 79 - j * 5, 2), (x, 72 - j * 6, 4), (x + 5, 60 - j * 6, 1), depth=-2)

    # The outer crest doubles back quite sharply on the plan.
    band(
        (286, 36, 2),
        (307, 36, 7),
        (328, 45, 10),
        (340, 62, 9),
        (339, 75, 8),
        (328, 77, 8),
        (325, 68, 6),
        (332, 67, 2),
        sides=10,
    )
    band(
        (322, 36, 2),
        (346, 38, 6),
        (366, 51, 8),
        (366, 66, 7),
        (356, 70, 6),
        (348, 65, 4),
        (353, 58, 3),
    )
    band(
        (337, 33, 3),
        (358, 36, 8),
        (380, 45, 9),
        (390, 58, 8),
        (380, 64, 6),
        (374, 58, 5),
        (380, 54, 2),
    )
    sprig((293, 40, 2), (314, 39, 3), (333, 52, 3), (344, 73, 1), depth=-1)
    sprig((333, 40, 2), (349, 43, 5), (361, 59, 1), depth=0)
    sprig((364, 35, 1), (380, 39, 6), (397, 50, 1), depth=1)
    band((378, 34, 3), (394, 33, 6), (405, 46, 6), (398, 53, 4), (393, 48, 2))

    # Two smaller scrolling leaves over the straight returns.
    band(
        (401, 32, 4),
        (418, 36, 8),
        (437, 34, 6),
        (455, 40, 8),
        (479, 59, 12),
        (493, 67, 7),
        (519, 61, 3),
    )
    band((405, 37, 4), (414, 52, 9), (433, 54, 12), (448, 43, 6), (440, 38, 3), depth=6)
    for j in range(5):
        a = (j - 2) * 0.73
        x, z = 425 + sin(a) * 15, 46 + cos(a) * 16
        sprig((425, 46, 2), (x, z, 5), (x + sin(a + 0.5) * 5, z + cos(a + 0.5) * 6, 2), depth=-3)
    for j in range(4):
        x = 445 + j * 6
        sprig((x, 33, 1), (x + 16, 39 + j * 3, 4), (x + 24, 54 + j * 4, 1), depth=1)
    band(
        (485, 64, 2),
        (506, 60, 9),
        (527, 45, 10),
        (557, 36, 7),
        (587, 35, 9),
        (602, 47, 11),
        (592, 65, 10),
        (577, 64, 8),
        (581, 54, 5),
    )
    for j in range(3):
        sprig(
            (487 + j * 6, 67 - j * 12, 1),
            (508 + j * 5, 64 - j * 9, 5),
            (534 + j * 6, 47 - j * 6, 4),
            (549 + j * 6, 44 - j * 6, 2),
            depth=0,
        )
    band(
        (584, 37, 3),
        (610, 36, 6),
        (637, 38, 10),
        (656, 53, 12),
        (654, 69, 8),
        (642, 72, 6),
        (635, 66, 4),
        (640, 61, 2),
    )
    for j in range(3):
        sprig(
            (598 + j * 6, 35, 2),
            (623 + j * 6, 37, 4),
            (628 + j * 7, 53 + j * 4, 4),
            (637 + j * 7, 66, 1),
            depth=-1,
        )
    c.object(mirror=True)
    pendant()


def hanging_body(c):
    """A pendant boss held by the two scrolls."""
    c.pearl((0, 0, 0.376), (0.031, 0.031, 0.039), "trim", major=True)
    c.turned(
        (0, 0, 0),
        [
            (0.391, 0.025),
            (0.411, 0.037),
            (0.436, 0.083),
            (0.512, 0.178),
            (0.552, 0.194),
            (0.605, 0.19),
            (0.644, 0.203),
            (0.666, 0.234),
            (0.682, 0.274),
            (0.694, 0.291),
            (0.701, 0.289),
            (0.71, 0.269),
            (0.736, 0.268),
            (0.744, 0.283),
            (0.751, 0.278),
            (0.768, 0.214),
            (0.778, 0.175),
            (0.788, 0.172),
            (0.798, 0.126),
            (0.809, 0.113),
            (0.86, 0.103),
        ],
        "stone",
        64 if c.fine else 24,
    )
    # Make the bottom of each petal thin, then turn the upper tips back into
    # the cap. The number and depth of the divisions cannot be read in full.
    for i in range(16):
        a = tau * i / 16
        rows = []
        data = [
            (0.418, 0.045, 0.005, 0.008),
            (0.425, 0.059, 0.010, 0.012),
            (0.442, 0.093, 0.016, 0.016),
            (0.494, 0.159, 0.027, 0.017),
            (0.534, 0.195, 0.034, 0.019),
            (0.559, 0.203, 0.036, 0.018),
            (0.589, 0.201, 0.036, 0.019),
            (0.604, 0.197, 0.034, 0.016),
            (0.614, 0.193, 0.023, 0.012),
            (0.618, 0.182, 0.009, 0.008),
        ]
        if not c.fine:
            data = [data[j] for j in (0, 3, 5, 7, 9)]
        for z, r, w, h in data:
            section = (
                [
                    (-1, 0),
                    (-0.83, 0.66),
                    (-0.5, 0.98),
                    (0, 1.12),
                    (0.5, 0.98),
                    (0.83, 0.66),
                    (1, 0),
                    (0, -1.32),
                ]
                if c.fine
                else [(-1, 0), (0, 1.2), (1, 0), (0, -1.42)]
            )
            rows.append(
                [
                    (
                        (r + h * v) * cos(a) - w * u * sin(a),
                        (r + h * v) * sin(a) + w * u * cos(a),
                        z,
                    )
                    for u, v in section
                ]
            )
        c.relief(rows, "marble", petal=c.fine)
    n = 40
    for i in range(n):
        a = i * tau / n
        c.pearl((0.267 * cos(a), 0.267 * sin(a), 0.719), 0.019, "trim")
    # A narrow raised collar, just below the conical cap.
    c.turned(
        (0, 0, 0),
        [(0.825, 0.106), (0.838, 0.111), (0.846, 0.125), (0.861, 0.123), (0.871, 0.10)],
        "marble",
        48 if c.fine else 18,
    )
    for profile, lobes, stone in [
        (
            [
                (0.852, 0.086, 0),
                (0.861, 0.131, 0.026),
                (0.875, 0.154, 0.085),
                (0.894, 0.15, 0.089),
                (0.917, 0.124, 0.07),
                (0.944, 0.086, 0.087),
                (0.953, 0.066, 0.059),
                (0.973, 0.05, 0.016),
            ],
            10,
            "marble",
        ),
        (
            [
                (0.932, 0.047, 0.03),
                (0.947, 0.072, 0.084),
                (0.961, 0.079, 0.079),
                (0.989, 0.052, 0.051),
                (1.0, 0.033, 0.018),
                (1.014, 0.023, 0.0),
            ],
            8,
            "trim",
        ),
    ]:
        rows = []
        sides = lobes * (8 if c.fine else 2 if stone == "trim" else 3)
        for z, r, swell in profile:
            row = []
            for j in range(sides):
                a = tau * j / sides + pi / 2
                radius = r * (1 + swell * cos(lobes * (a + pi / 2)))
                wave = 0.135 * swell * cos(lobes * (a + pi / 2)) if z < 0.903 else 0
                row.append((radius * cos(a), radius * sin(a), z - wave))
            rows.append(row)
        c.relief(rows, stone)
    # Overlapping calyx below the terminal bead. A shallow keel on each
    # sepal gives the folded fan a distinct edge in a near, low view.
    for j in range(10):
        a = tau * j / 10 - pi / 2
        rows = []
        outline = [
            (0.87, 0.154, 0.008, 0.003),
            (0.882, 0.165, 0.039, 0.009),
            (0.893, 0.159, 0.049, 0.013),
            (0.908, 0.14, 0.039, 0.015),
            (0.933, 0.101, 0.029, 0.011),
            (0.946, 0.084, 0.022, 0.009),
            (0.954, 0.055, 0.008, 0.006),
        ]
        if not c.fine:
            outline = [outline[k] for k in (0, 2, 4, 6)]
        for z, r, w, h in outline:
            cuts = (
                [
                    (-1, 0),
                    (-0.83, 0.51),
                    (-0.44, 0.57),
                    (0, 1.49),
                    (0.44, 0.57),
                    (0.83, 0.51),
                    (1, 0),
                    (0, -1.52),
                ]
                if c.fine
                else [(-1, 0), (0, 1.4), (1, 0), (0, -1.54)]
            )
            rows.append(
                [
                    (
                        (r + v * h) * cos(a) - w * u * sin(a),
                        (r + v * h) * sin(a) + w * u * cos(a),
                        z,
                    )
                    for u, v in cuts
                ]
            )
        c.relief(rows, "trim", petal=c.fine)
    c.pearl((0, 0, 1.011), (0.025, 0.025, 0.031), "trim", major=True)
    if not c.fine:
        # This last facet meets the tip. Keep the apex on a material
        # boundary so that -slb preserves the full height after baking.
        c.polygon_data[-1] = (c.slots.index("marble"), True)
    for side in (-1, 1):
        rows = []
        for x, r in [
            (0.239, 0.019),
            (0.28, 0.023),
            (0.303, 0.031),
            (0.318, 0.029),
            (0.332, 0.019),
            (0.378, 0.019),
        ]:
            rows.append(
                [
                    (side * x, r * cos(t), 0.707 + r * sin(t))
                    for t in [tau * j / (14 if c.fine else 6) for j in range(14 if c.fine else 6)]
                ]
            )
        c.relief(rows, "trim")


def wing(c, s):
    """Three concave flutes between the rising S and the long return."""
    n = 3 * (11 if c.fine else 3)
    rows = []
    for j in range(n + 1):
        t = j / n
        a = 0.055 + 1.13 * t
        lobe = abs(sin(3 * pi * t)) ** 0.65
        end = 0.233 + 0.052 * lobe
        root = 0.054
        seam = 0.033 * (1 - lobe)
        if c.fine:
            cut = [
                (root, -0.036),
                (root + 0.012, -0.046),
                (0.107, -0.044 - seam),
                (0.178, -0.024 - 1.88 * seam),
                (end - 0.034, -0.045 - seam),
                (end - 0.021, -0.071),
                (end - 0.014, -0.082),
                (end - 0.005, -0.074),
                (end, -0.063),
                (end - 0.007, 0.026),
                (0.15, 0.056),
                (0.051, 0.031),
            ]
        else:
            cut = [
                (root, -0.043),
                (0.151, -0.032 + seam),
                (end - 0.018, -0.074),
                (end, -0.059),
                (end - 0.01, 0.045),
                (root, 0.036),
            ]
        # Bend the three ribs back as they approach the outer lip.
        row = []
        for r, y in cut:
            turn = a + 0.17 * sin(pi * t) * sin(pi * (r - root) / 0.238)
            row.append((s * (0.354 + r * cos(turn)), y, 0.709 - r * sin(turn)))
        rows.append(row)
    if not c.fine:
        c.relief(rows, "marble")
        return
    # The cup is concave at the outer edge. Triangulating the near-planar
    # end as one polygon folds two slivers after 16-bit packing. The point
    # at r = 188 mm, y = 4 mm lies within every inward edge half-plane.
    start = len(c.v)
    c.stack(rows, "marble", smooth=True, closed=False)
    for j in (0, n):
        a = 0.055 + 1.13 * j / n
        centre = len(c.v)
        c.v.append((s * (0.354 + 0.188 * cos(a)), 0.004, 0.709 - 0.188 * sin(a)))
        count = len(rows[j])
        for k in range(count):
            left = start + j * count + k
            right = start + j * count + (k + 1) % count
            c.f.append((left, right, centre) if j else (right, left, centre))
            c.polygon_data.append((c.slots.index("marble"), False))


def side_scroll(c, s):
    def band(*points, stone="marble", scale=1.43, thin=False):
        c.volute([(s * x, z, y, w) for x, z, y, w in points], scale, stone, thin)

    # The first lobes meet the low rail. The hook returns towards the
    # pendant and locks over its short side pin.
    band(
        (0.106, 0.383, -0.034, 0.024),
        (0.089, 0.357, -0.024, 0.035),
        (0.127, 0.343, -0.018, 0.034),
        (0.172, 0.366, -0.037, 0.031),
        (0.207, 0.453, -0.042, 0.023),
        (0.227, 0.473, -0.054, 0.021),
        (0.255, 0.45, -0.055, 0.027),
        (0.295, 0.421, -0.037, 0.046),
        (0.354, 0.429, -0.033, 0.05),
        (0.406, 0.487, -0.044, 0.053),
        (0.398, 0.552, -0.052, 0.046),
        (0.363, 0.617, -0.059, 0.041),
        (0.338, 0.678, -0.037, 0.044),
        (0.361, 0.746, -0.026, 0.046),
        (0.423, 0.781, -0.017, 0.045),
        (0.476, 0.75, -0.038, 0.036),
        (0.47, 0.72, -0.041, 0.034),
        (0.446, 0.717, -0.052, 0.022),
        (0.443, 0.735, -0.054, 0.011),
    )
    wing(c, s)
    band(
        (0.323, 0.421, -0.036, 0.03),
        (0.443, 0.387, -0.026, 0.038),
        (0.556, 0.372, -0.038, 0.029),
        (0.664, 0.395, -0.03, 0.035),
        (0.731, 0.455, -0.021, 0.012),
        thin=True,
    )
    band(
        (0.201, 0.454, -0.047, 0.015),
        (0.232, 0.421, -0.074, 0.012),
        (0.258, 0.383, -0.065, 0.021),
        (0.257, 0.35, -0.044, 0.012),
        stone="trim",
        thin=True,
    )
    band(
        (0.413, 0.478, -0.07, 0.015),
        (0.353, 0.52, -0.084, 0.027),
        (0.314, 0.505, -0.083, 0.025),
        (0.302, 0.468, -0.079, 0.01),
        stone="trim",
        thin=True,
    )
    if c.fine:
        band(
            (0.199, 0.445, -0.05, 0.013),
            (0.166, 0.379, -0.07, 0.017),
            (0.127, 0.366, -0.074, 0.023),
            (0.093, 0.381, -0.045, 0.022),
            stone="trim",
            thin=True,
        )
        band(
            (0.337, 0.43, -0.073, 0.013),
            (0.42, 0.395, -0.068, 0.017),
            (0.505, 0.382, -0.072, 0.022),
            (0.586, 0.408, -0.066, 0.011),
            stone="trim",
            thin=True,
        )
        band(
            (0.247, 0.446, -0.072, 0.013),
            (0.273, 0.486, -0.082, 0.019),
            (0.309, 0.505, -0.089, 0.025),
            (0.361, 0.502, -0.103, 0.016),
            stone="trim",
            thin=True,
        )
        band(
            (0.401, 0.568, -0.094, 0.015),
            (0.378, 0.605, -0.105, 0.019),
            (0.339, 0.644, -0.104, 0.014),
            (0.322, 0.69, -0.091, 0.012),
            stone="trim",
            thin=True,
        )
        band(
            (0.186, 0.35, -0.051, 0.011),
            (0.209, 0.398, -0.062, 0.013),
            (0.215, 0.446, -0.052, 0.017),
            (0.24, 0.471, -0.045, 0.019),
            stone="trim",
            thin=True,
        )
        c.blade(
            (s * 0.395, -0.029, 0.465), (s * 0.468, -0.082, 0.582), 0.037, (0, -1, 0), 0.021, "trim"
        )
        c.blade(
            (s * 0.312, -0.026, 0.385), (s * 0.422, -0.059, 0.341), 0.03, (0, -1, 0), 0.017, "trim"
        )


def pendant(fine=False):
    """S066. Model the lower bead and cap at the west lip as a reading
    of the overlap. They have no nozzle and do not enter the pool."""
    c = Detail("West lip • suspended palmette", "pool.pendant", fine, (0, -17.945, 0))
    hanging_body(c)
    c.v = [(x, y * 0.79, z + 0.115 * max(0, 0.64 - z)) for x, y, z in c.v]
    for s in (-1, 1):
        side_scroll(c, s)
    c.object()
