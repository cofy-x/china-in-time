"""Crest, raised centre and two lunettes in the west engraving (S001/S066).

The engraving supplies the front-facing silhouettes. Scale, depth, colour,
the frequency of the lattice and the placement of the small round vessels
are working choices for the view from the pool. No change to the photo.
"""

from itertools import pairwise
from math import cos, hypot, pi, sin

import west_relief as relief

SIDES = (-1, 1)
# Raised section with a pair of hollows. Negative depth returns to the field.
FOLD = (
    (1, -0.15),
    (0.69, 0.59),
    (0.36, 0.41),
    (0, 1.0),
    (-0.36, 0.41),
    (-0.69, 0.59),
    (-1, -0.15),
    (0, -0.68),
)


# Convex section for thin stems and the smallest curls.
FILLET = ((1, -0.18), (0.78, 0.55), (0, 1), (-0.78, 0.55), (-1, -0.18), (0, -0.72))


def band(p, start, n, i, colour):
    """Colour one ring of an existing loft. The two glazes share their edge."""
    first = start + n * i
    p.indices[first : first + n] = [p.slots.setdefault(colour, len(p.slots))] * n


def roll(p, colour, x, y, side, path, depth, profile=relief.ROLL):
    """A scroll growing from left to right or in reflection, in the XZ plane."""
    # A Catmull-Rom midpoint rounds the larger returns. Very small curls
    # retain their established radii at the scale of the exported grid.
    if depth > 0.03:
        smooth = [path[0]]
        for i, (a, b) in enumerate(pairwise(path)):
            before, after = path[max(0, i - 1)], path[min(i + 2, len(path) - 1)]
            mid = tuple((9 * (u + v) - c - d) / 16 for u, v, c, d in zip(a, b, before, after))
            smooth.extend((mid, b))
        path = smooth
    if depth <= 0.087:
        profile = FILLET
    widths, _ = relief.narrow_turns([(u, v) for u, v, _ in path], [r for _, _, r in path])
    start = len(p.indices)
    relief.carving(
        p,
        colour,
        [((x + side * u, y, v), w, min(depth, 3.1 * w)) for (u, v, _), w in zip(path, widths)],
        profile=profile,
    )
    if profile is FILLET:
        # A pair of narrow returns hold the cut edges during movement.
        tone = {"jade": "jadeLight", "trim": "marble", "ochre": "trim"}[colour]
        edge = p.slots.setdefault(tone, len(p.slots))
        for j in range(start, len(p.indices) - 2, len(profile)):
            p.indices[j] = edge
            p.indices[j + 3] = edge


def leaf(p, colour, x, y, z, dx, dz, width, bend=0):
    """A folded sprig with a narrow central ridge."""
    length = hypot(dx, dz)
    nx, nz = -dz / length, dx / length
    # A single point on either end prevents thin caps from folding shut.
    vertices = [(x, y, z)]
    for t, r in ((0.28, 0.79), (0.56, 1), (0.81, 0.64)):
        w = width * r
        q = bend * 4 * t * (1 - t)
        cx, cz = x + t * dx + nx * q, z + t * dz + nz * q
        vertices.extend(
            (cx + nx * a * w, y - b * w, cz + nz * a * w)
            for a, b in ((1, 0), (0, 0.89), (-1, 0), (0, -0.46))
        )
    vertices.append((x + dx, y, z + dz))
    faces = []
    for j in range(4):
        a, b = j + 1, (j + 1) % 4 + 1
        faces.extend(
            ((0, b, a), (a, b, b + 4, a + 4), (a + 4, b + 4, b + 8, a + 8), (a + 8, b + 8, 13))
        )
    start = len(p.indices)
    p.surface(colour, vertices, faces)
    # Use a contrasting return at each tip. The triangular ends are the
    # smallest visible surfaces in this part of the print.
    lining = {"jadeLight": "jade", "ochre": "trim", "marble": "trim", "trim": "marble"}[colour]
    back = p.slots.setdefault(lining, len(p.slots))
    for j in range(start, start + 16, 4):
        p.indices[j] = back
        p.indices[j + 3] = back


def bud(p, x, y, z, r, colour="trim"):
    p.rod(
        colour,
        [(x, y + d * r, z) for d in (0.78, 0, -0.68, -0.923)],
        [r * 0.54, r, r * 0.73, r * 0.34],
        6 if r < 0.052 else 8,
        (1, 0, 0),
    )


def sash(p, x, y):
    """The broad stile is clear in both lunettes. The faint grid is tentative."""
    p.box("glass", x, y + 0.084, 11.704, 1.646, 0.075, 1.504)
    p.frame("wood", x, y + 0.055, 11.704, 1.646, 1.504, 0.082, 0.13)
    for side in SIDES:
        for j in range(1, 7):
            p.box("wood", x + side * (0.094 + 0.094 * j), y + 0.020, 11.747, 0.012, 0.072, 1.41)
    for j in range(1, 14):
        p.box("wood", x, y + 0.027, 11.752 + 0.099 * j, 1.512, 0.061, 0.012)
    p.box("wood", x, y - 0.002, 11.788, 0.177, 0.141, 1.423, 0.019)
    for side in SIDES:
        p.box("ochre", x + side * 0.087, y - 0.051, 11.806, 0.022, 0.052, 1.364, 0.007)


def knot(p, x, y, z, h, wide=False):
    """Opposed strokes and two little sprays inside each narrow side panel."""
    outline = (
        (0.207, 0.299),
        (0.138, 0.399),
        (-0.138, 0.399),
        (-0.207, 0.299),
        (-0.207, -0.299),
        (-0.138, -0.399),
        (0.138, -0.399),
        (0.207, -0.299),
    )
    scale = 1.69 if wide else 1
    p.slab("jadeDark", y - 0.118, 0.152, [(x + u * scale, z + v) for u, v in outline])
    for side in SIDES:
        path = [
            (x + side * v * h * 1.23, y - 0.122, z + u * h)
            if wide
            else (x + side * u * h, y - 0.122, z + v * h)
            for u, v in (
                (-0.194, -0.246),
                (-0.174, -0.271),
                (-0.130, -0.252),
                (-0.054, -0.152),
                (0, 0),
                (0.061, 0.156),
                (0.110, 0.209),
                (0.169, 0.215),
                (0.196, 0.177),
            )
        ]
        p.rod(
            "trim",
            path,
            [r * h for r in (0.013, 0.029, 0.042, 0.038, 0.029, 0.032, 0.039, 0.033, 0.017)],
            6,
        )
        for end in SIDES:
            leaf(
                p,
                "ochre",
                x + side * 0.009,
                y - 0.117,
                z + end * 0.244 * h,
                side * 0.128 * h,
                end * 0.168 * h,
                0.053 * h,
                side * end * 0.021 * h,
            )
    bud(p, x, y - 0.109, z, 0.051, "ochre")


def pier(p, x, y):
    """A pale vertical oval, paired side lobes and a turned foot."""
    p.rod(
        "marble",
        [(x, y + d, 12.348) for d in (0.063, -0.028, -0.112, -0.147)],
        [0.092, 0.129, 0.099, 0.043],
        12,
        (0, 0, 1),
        2.35,
    )
    for s in SIDES:
        roll(
            p,
            "jade",
            x,
            y - 0.043,
            s,
            (
                (0.099, 12.044, 0.024),
                (0.181, 12.031, 0.044),
                (0.249, 12.102, 0.045),
                (0.283, 12.247, 0.047),
                (0.275, 12.421, 0.061),
                (0.221, 12.568, 0.058),
                (0.152, 12.611, 0.048),
                (0.078, 12.593, 0.026),
            ),
            0.079,
        )
        roll(
            p,
            "trim",
            x,
            y - 0.113,
            s,
            (
                (0.044, 12.120, 0.024),
                (0.095, 12.055, 0.029),
                (0.102, 11.982, 0.041),
                (0.055, 11.916, 0.036),
                (0.046, 11.837, 0.052),
                (0.090, 11.742, 0.043),
                (0.186, 11.686, 0.044),
                (0.283, 11.697, 0.034),
                (0.333, 11.753, 0.029),
                (0.314, 11.815, 0.022),
                (0.271, 11.816, 0.011),
            ),
            0.067,
        )
        for j in range(4):
            leaf(
                p,
                "ochre",
                x + s * 0.074,
                y - 0.096,
                12.605 - j * 0.136,
                s * 0.100,
                -0.143,
                0.031,
                s * 0.009,
            )
        leaf(p, "ochre", x + s * 0.011, y - 0.095, 12.65, s * 0.183, 0.293, 0.069, -s * 0.089)
        leaf(p, "trim", x + s * 0.011, y - 0.115, 12.652, s * 0.243, 0.179, 0.042, -s * 0.082)
        leaf(p, "marble", x + s * 0.011, y - 0.115, 12.044, s * 0.133, -0.168, 0.068, s * 0.037)
    bud(p, x, y - 0.094, 12.667, 0.061, "ochre")


def drop(p, x, y):
    """Small folded drop on each outer post, above a separate three-part leaf."""
    for i in range(-2, 3):
        t = i * 0.5
        leaf(
            p,
            "trim",
            x + 0.027 * t,
            y + 0.026,
            12.657,
            0.194 * t,
            -0.338 + t * t * 0.104,
            0.075,
            0.031 * t,
        )
    for s in SIDES:
        leaf(p, "ochre", x + s * 0.011, y + 0.057, 12.254, s * 0.181, -0.251, 0.071, -s * 0.039)
    leaf(p, "trim", x, y + 0.026, 12.278, 0, -0.344, 0.065)
    bud(p, x, y + 0.033, 12.612, 0.049, "ochre")


def finial(p, x, y, z, h, outer=False):
    """Two related long-necked profiles, smaller collars on the outer pair."""
    raw = (
        (0, 0.160),
        (0.043, 0.171),
        (0.070, 0.135),
        (0.104, 0.106),
        (0.149, 0.099),
        (0.19, 0.123),
        (0.23, 0.117),
        (0.302, 0.170),
        (0.395, 0.212),
        (0.469, 0.200),
        (0.515, 0.174),
        (0.558, 0.144),
        (0.590, 0.151),
        (0.618, 0.118),
        (0.653, 0.092),
        (0.729, 0.066),
        (0.79, 0.063),
        (0.812, 0.096),
        (0.838, 0.093),
        (0.853, 0.063),
        (0.920, 0.061),
        (0.933, 0.091),
        (0.968, 0.049),
        (0.98, 0.030),
        (1, 0.012),
    )
    width = h * (0.89 if outer else 1)
    start = len(p.indices)
    p.lathe("ochre", x, y, z, [(t * h, w * width) for t, w in raw], 20)
    for k in (1, 5, 11, 17, 21):
        band(p, start, 20, k, "trim")
    # The inner pair has two hooks on the shoulder. The outside pair
    # carries a shorter outward lip instead.
    for s in SIDES:
        hook = (
            (
                (0.112, 0.556, 0.009),
                (0.175, 0.591, 0.015),
                (0.210, 0.573, 0.013),
                (0.205, 0.529, 0.013),
                (0.187, 0.53, 0.007),
            )
            if outer
            else (
                (0.117, 0.524, 0.011),
                (0.178, 0.564, 0.015),
                (0.222, 0.554, 0.018),
                (0.223, 0.507, 0.019),
                (0.236, 0.464, 0.017),
                (0.279, 0.449, 0.013),
                (0.305, 0.463, 0.009),
            )
        )
        roll(
            p,
            "ochre",
            x,
            y - 0.075,
            s,
            [(u * width, z + v * h, w * width) for u, v, w in hook],
            0.046,
        )
        leaf(
            p,
            "trim",
            x + s * 0.011,
            y - 0.176 * width,
            z + 0.247 * h,
            s * 0.139 * width,
            0.119 * h,
            0.034 * width,
            s * 0.016,
        )
        leaf(
            p,
            "ochre",
            x + s * 0.011,
            y - 0.057 * width,
            z + 0.971 * h,
            s * 0.094 * width,
            -0.057 * h,
            0.027 * width,
            -s * 0.022,
        )
        leaf(
            p,
            "trim",
            x + s * 0.011,
            y - 0.195 * width,
            z + 0.524 * h,
            s * 0.081 * width,
            -0.064 * h,
            0.027 * width,
            s * 0.017,
        )
    leaf(p, "trim", x, y - 0.203 * width, z + 0.248 * h, 0, 0.156 * h, 0.036 * width)
    bud(p, x, y - 0.202 * width, z + 0.482 * h, 0.043 * width, "trim")
    bud(p, x, y, z + h, 0.022 * width, "ochre")


def round_vessel(p, x, y, z):
    """The smaller shape overlaps the long neck in X. Its depth is unrecorded."""
    start = len(p.indices)
    p.lathe(
        "ochre",
        x,
        y,
        z,
        [
            (0, 0.159),
            (0.071, 0.186),
            (0.149, 0.125),
            (0.381, 0.116),
            (0.682, 0.098),
            (0.729, 0.143),
            (0.783, 0.139),
            (0.843, 0.121),
            (0.926, 0.211),
            (1.079, 0.231),
            (1.169, 0.183),
            (1.213, 0.092),
            (1.238, 0.063),
            (1.266, 0.088),
            (1.301, 0.049),
            (1.336, 0.026),
        ],
        18,
    )
    for k in (1, 5, 12):
        band(p, start, 18, k, "trim")
    for s in SIDES:
        leaf(p, "trim", x + s * 0.023, y - 0.201, z + 0.902, s * 0.085, 0.136, 0.044)
    bud(p, x, y, z + 1.332, 0.035, "ochre")


def gable(p, x, y, frame):
    """The crest over each small opening has two crossing, recurved leaves."""
    # The lower silhouette sits in the haunches of the existing arched hood.
    edge = (
        (1.225, 13.029),
        (0.936, 13.239),
        (0.74, 13.361),
        (0.582, 13.438),
        (0.376, 13.623),
        (0.259, 13.719),
        (0.102, 13.846),
    )
    outline = [(x + s * u, v) for s in SIDES for u, v in (edge if s < 0 else reversed(edge))]
    underside = [(u, v - 0.037) for u, v in frame[::-2] if abs(u - x) < 1.19]
    p.slab("jadeDark", y - 0.077, 0.379, outline + underside)
    for s in SIDES:
        roll(
            p,
            "trim",
            x,
            y - 0.175,
            s,
            (
                (0.043, 13.919, 0.026),
                (0.153, 13.769, 0.039),
                (0.285, 13.595, 0.046),
                (0.414, 13.473, 0.045),
                (0.571, 13.366, 0.046),
                (0.735, 13.268, 0.042),
                (0.808, 13.280, 0.046),
                (0.831, 13.348, 0.047),
                (0.794, 13.414, 0.038),
                (0.723, 13.431, 0.031),
                (0.691, 13.398, 0.018),
            ),
            0.076,
        )
        roll(
            p,
            "ochre",
            x,
            y - 0.157,
            s,
            (
                (0.699, 13.320, 0.039),
                (0.771, 13.261, 0.064),
                (0.899, 13.214, 0.081),
                (1.019, 13.248, 0.061),
                (1.098, 13.209, 0.056),
                (1.137, 13.129, 0.038),
                (1.194, 13.106, 0.022),
            ),
            0.105,
            FILLET,
        )
        for i in range(3):
            bud(p, x + s * (0.118 + i * 0.128), y - 0.154, 13.694 - 0.087 * i, 0.041)
        leaf(p, "trim", x + s * 0.011, y - 0.18, 13.645, s * 0.249, 0.104, 0.048, -s * 0.047)
        # Opposite tips cross only once in projection, on different planes.
        roll(
            p,
            "jade",
            x,
            y - 0.135 - 0.086 * s,
            s,
            (
                (-0.264, 13.826, 0.021),
                (-0.335, 13.856, 0.046),
                (-0.345, 13.936, 0.055),
                (-0.299, 14.013, 0.064),
                (-0.203, 14.079, 0.077),
                (-0.085, 14.123, 0.087),
                (0.041, 14.168, 0.091),
                (0.126, 14.217, 0.078),
                (0.149, 14.301, 0.057),
                (0.099, 14.379, 0.044),
                (0.044, 14.393, 0.033),
                (0.008, 14.367, 0.017),
            ),
            0.087,
        )
        leaf(p, "ochre", x + s * 0.011, y - 0.201, 13.896, s * 0.136, -0.231, 0.081, -s * 0.076)
    relief.carving(
        p,
        "jade",
        [
            ((x, y - d, z), w, r)
            for d, z, w, r in (
                (0.043, 13.648, 0.047, 0.072),
                (0.091, 13.777, 0.067, 0.088),
                (0.134, 13.942, 0.098, 0.085),
                (0.114, 14.127, 0.046, 0.082),
            )
        ],
        profile=FOLD,
    )
    bud(p, x, y - 0.17, 13.941, 0.081, "ochre")


def bouquet(p, x, y, z):
    """A shallow vessel with a horizontal lip and a low overlapping leaf mass."""
    start = len(p.indices)
    p.lathe(
        "marble",
        x,
        y,
        z,
        [
            (0, 0.279),
            (0.025, 0.318),
            (0.063, 0.322),
            (0.201, 0.391),
            (0.242, 0.426),
            (0.268, 0.425),
            (0.314, 0.460),
            (0.351, 0.458),
            (0.358, 0.394),
        ],
        24,
    )
    for i in (1, 4, 6):
        band(p, start, 24, i, "ochre")
    for i in range(-3, 4):
        t = i / 3
        leaf(
            p, "trim", x + t * 0.237, y - 0.348 + 0.099 * t * t, z + 0.032, t * 0.082, 0.179, 0.054
        )
    for r in range(-3, 4):
        t = r / 3
        # Raise the central fold just to the previous crest level.
        length = 0.464 - 0.303 * t * t
        path = []
        for a, w in ((0, 0.041), (0.24, 0.094), (0.53, 0.125), (0.77, 0.078), (1, 0.009)):
            u = t * (0.095 + 0.382 * a) + 0.028 * sin(pi * a)
            path.append(
                (
                    (x + u, y - 0.031 - 0.083 * sin(pi * a), z + 0.342 + a * length),
                    w,
                    0.083 * w / 0.125,
                )
            )
        start = len(p.indices)
        relief.carving(p, "ochre", path, profile=FOLD)
        for j in range(start, len(p.indices) - 2, 8):
            p.indices[j + 6 : j + 8] = [p.slots["trim"]] * 2
    for s in SIDES:
        for i in range(3):
            roll(
                p,
                "ochre",
                x,
                y - 0.207 - 0.042 * i,
                s,
                (
                    (0.013 + 0.024 * i, z + 0.438 - 0.036 * i, 0.031),
                    (0.097 + 0.018 * i, z + 0.548 - 0.046 * i, 0.052),
                    (0.201, z + 0.585 - 0.062 * i, 0.058),
                    (0.321, z + 0.551 - 0.085 * i, 0.072),
                    (0.394 - 0.026 * i, z + 0.476 - 0.074 * i, 0.016),
                ),
                0.071,
            )
    for i in range(-2, 3):
        leaf(
            p,
            "trim",
            x + 0.017 * i,
            y - 0.328 + 0.013 * i * i,
            z + 0.339,
            0.087 * i,
            0.261 - 0.033 * i * i,
            0.078,
            0.011 * i,
        )
    bud(p, x, y - 0.249, z + 0.57, 0.091, "ochre")


def coping(p, front, arch):
    """Continuous upper scroll, with small standing loops along the lower edge."""
    for s in SIDES:
        # Read the large inward curl and the lifted tail as one branch.
        roll(
            p,
            "trim",
            0,
            front - 0.024,
            s,
            (
                (0.487, 14.502, 0.026),
                (0.54, 14.465, 0.054),
                (0.626, 14.478, 0.061),
                (0.666, 14.563, 0.067),
                (0.62, 14.655, 0.063),
                (0.538, 14.681, 0.05),
                (0.482, 14.742, 0.042),
                (0.485, 14.828, 0.03),
                (0.536, 14.87, 0.016),
            ),
            0.138,
        )
        roll(
            p,
            "ochre",
            0,
            front - 0.093,
            s,
            (
                (0.437, 14.43, 0.018),
                (0.433, 14.513, 0.043),
                (0.502, 14.576, 0.052),
                (0.624, 14.593, 0.074),
                (0.773, 14.528, 0.076),
                (0.894, 14.389, 0.066),
                (1.013, 14.183, 0.057),
                (1.152, 13.943, 0.052),
                (1.29, 13.771, 0.054),
                (1.467, 13.641, 0.061),
                (1.57, 13.615, 0.073),
                (1.663, 13.642, 0.062),
                (1.68, 13.742, 0.051),
                (1.628, 13.79, 0.036),
                (1.58, 13.777, 0.016),
            ),
            0.098,
        )
        roll(
            p,
            "marble",
            0,
            front - 0.012,
            s,
            (
                (1.279, 13.49, 0.032),
                (1.469, 13.422, 0.076),
                (1.66, 13.416, 0.103),
                (1.778, 13.498, 0.103),
                (1.812, 13.638, 0.093),
                (1.766, 13.762, 0.08),
                (1.657, 13.819, 0.079),
                (1.552, 13.788, 0.069),
                (1.521, 13.713, 0.038),
                (1.561, 13.668, 0.019),
            ),
            0.115,
            FOLD,
        )
        leaf(p, "trim", s * 1.728, front - 0.048, 13.522, s * 0.307, -0.089, 0.072, s * 0.087)
        leaf(p, "trim", s * 0.583, front - 0.041, 14.638, s * 0.242, 0.103, 0.056, s * 0.043)
        # The short loops follow the local tangent and sit under the longer roll.
        for i in range(len(arch) // 2 + 5, len(arch) - 1):
            u, v = arch[i]
            if u > 1.63:
                break
            a, b = arch[i - 1]
            c, d = arch[i + 1]
            dist = hypot(c - a, d - b)
            du, dv = (c - a) / dist, (d - b) / dist
            path = [
                (s * (u + du * r - dv * h), front - 0.165, v + dv * r + du * h)
                for r, h in (
                    (0.04, 0.061),
                    (0.042, 0.131),
                    (0.029, 0.174),
                    (0.002, 0.186),
                    (-0.027, 0.171),
                    (-0.041, 0.131),
                    (-0.039, 0.066),
                )
            ]
            p.rod("trim", path, [0.014, 0.018, 0.019, 0.019, 0.019, 0.018, 0.014], 5)
            bud(p, *path[3], 0.027, "ochre")


def cartouche(p, f):
    """A broad fan enclosed by a pair of scrolls. Leave the shield below alone."""
    edge = (
        (0.355, 11.341, 0.029),
        (0.611, 11.369, 0.061),
        (0.796, 11.449, 0.063),
        (0.941, 11.602, 0.071),
        (1.04, 11.803, 0.076),
        (1.096, 12.039, 0.081),
        (1.087, 12.276, 0.084),
        (1.024, 12.474, 0.087),
        (0.906, 12.656, 0.085),
        (0.737, 12.839, 0.081),
        (0.514, 13.055, 0.081),
        (0.363, 13.236, 0.075),
        (0.295, 13.406, 0.071),
        (0.293, 13.551, 0.074),
        (0.339, 13.649, 0.067),
        (0.415, 13.663, 0.051),
        (0.456, 13.611, 0.043),
        (0.428, 13.568, 0.019),
    )
    outline = [
        (s * u, v) for s in SIDES for u, v, _ in (edge[:14] if s < 0 else reversed(edge[:14]))
    ]
    p.slab("marble", f + 0.057, 0.376, outline)
    for s in SIDES:
        roll(p, "trim", 0, f, s, edge, 0.095)
        p.line(
            "ochre",
            f - 0.017,
            [(s * u * 0.888, 11.41 + (v - 11.341) * 0.915) for u, v, _ in edge[:14]],
            0.036,
            6,
        )
    # The inset under the coping spreads into a beaded crown at the top.
    for i in range(-2, 3):
        t = i / 2
        relief.carving(
            p,
            "trim",
            [
                ((t * a, f + 0.124, z), w, d)
                for a, z, w, d in (
                    (0.017, 13.412, 0.021, 0.043),
                    (0.079, 13.515, 0.059, 0.085),
                    (0.115, 13.724, 0.078, 0.106),
                    (0.164, 13.835, 0.077, 0.089),
                    (0.228, 13.936, 0.076, 0.082),
                    (0.264, 14.063 - 0.071 * t * t, 0.047, 0.074),
                )
            ],
            profile=FOLD,
        )
        bud(p, t * 0.267, f + 0.063, 14.063 - 0.057 * t * t, 0.071 - 0.009 * t * t)
    bed = (
        (0.377, 11.626),
        (0.643, 11.761),
        (0.703, 11.883),
        (0.548, 12.159),
        (0.392, 12.415),
        (0.161, 12.838),
    )
    p.slab(
        "jade",
        f - 0.036,
        0.147,
        [(s * u, v) for s in SIDES for u, v in (bed if s < 0 else reversed(bed))],
    )
    for i in range(-4, 5):
        blade(p, f, i)
    fan_foot(p, f)


def blade(p, f, i):
    t = i / 4
    height = 1.443 - 0.945 * abs(t) ** 1.36
    width = 0.132 - 0.036 * abs(t)
    path = []
    for a, r in (
        (0, 0.261),
        (0.19, 0.62),
        (0.39, 0.79),
        (0.58, 0.96),
        (0.71, 1),
        (0.79, 0.86),
        (0.87, 0.98),
        (0.949, 0.853),
        (1, 0.42),
    ):
        u = t * (0.451 + 0.407 * a) - t * 0.062 * sin(pi * a)
        z = 11.824 - 0.193 * t * t + height * a
        y = f - 0.062 + 0.026 * abs(t)
        path.append(((u, y, z), width * r, 0.059 + 0.026 * r))
    relief.carving(p, "jade", path, profile=FOLD)
    vein = [(u, y - d * 0.961, z) for (u, y, z), _, d in path]
    # Only the exposed half of each narrow ridge carries the ochre line.
    start = len(p.indices)
    p.rod("ochre", vein, [0.021 - 0.009 * j / 8 for j in range(9)], 4)
    for j in range(start, len(p.indices) - 2, 4):
        p.indices[j + 2 : j + 4] = [p.slots["jade"]] * 2
    for j in (2, 3, 4):
        u, y, z = vein[j]
        for s in SIDES:
            leaf(
                p,
                "jadeLight",
                u + 0.008 * s + (j - 1) * 0.016 * t,
                y + 0.023,
                z + height * 0.078,
                width * 0.613 * s - 0.026 * t,
                -height * 0.104,
                0.026,
                s * 0.014,
            )
    u, y, z = vein[-1]
    # The end-pairs spread laterally around the axis of each lobe.
    angle = 0.779 * t
    for s in SIDES:
        path = [
            (s * a * cos(angle) + b * sin(angle), z + b * cos(angle) - s * a * sin(angle), w)
            for a, b, w in (
                (0.028, -0.167, 0.010),
                (0.086, -0.111, 0.020),
                (0.105, -0.028, 0.026),
                (0.086, 0.033, 0.024),
                (0.045, 0.058, 0.022),
                (0.012, 0.037, 0.018),
                (0.021, 0.01, 0.012),
            )
        ]
        roll(p, "trim", u, y + 0.026, 1, path, 0.029)


def fan_foot(p, f):
    def arc(t):
        return 0.546 * sin(1.36 * t), 11.447 + 0.223 * cos(1.36 * t)

    path = [arc(i / 9) for i in range(-9, 10)]
    p.line("trim", f - 0.222, path, 0.078, 9)
    p.line("ochre", f - 0.258, [(u, z - 0.054) for u, z in path], 0.031)
    for i in range(-5, 6):
        u, z = arc(i / 5.3)
        p.rod(
            "marble",
            [(u, f - d, z + 0.116) for d in (0.028, 0.121, 0.202, 0.249)],
            [0.058, 0.077, 0.061, 0.027],
            8,
            (1, 0, 0),
        )
    # The narrow band with five small loops meets the projecting pendant.
    inner = [(u * 0.84, z - 0.209) for u, z in path[3:-3]]
    start = len(p.indices)
    p.line("trim", f - 0.294, inner, 0.055, 8)
    for j in range(start, len(p.indices) - 2, 8):
        p.indices[j + 3 : j + 5] = [p.slots["ochre"]] * 2
    for i in range(-2, 3):
        x = 0.132 * i
        z = 11.463 - 0.009 * i * i
        path = [
            (x + u + i * 0.167 * v, f - 0.284, z + v)
            for u, v in (
                (-0.032, 0),
                (-0.049, 0.079),
                (-0.036, 0.113),
                (0, 0.128),
                (0.034, 0.114),
                (0.043, 0.074),
                (0.024, 0.003),
            )
        ]
        p.rod("trim", path, [0.018, 0.021, 0.022, 0.024, 0.022, 0.021, 0.018], 6)
        bud(p, x, f - 0.293, z + 0.034, 0.039, "ochre")
    for s in SIDES:
        roll(
            p,
            "trim",
            0,
            f - 0.281,
            s,
            (
                (0.294, 11.359, 0.021),
                (0.332, 11.418, 0.047),
                (0.412, 11.446, 0.042),
                (0.454, 11.499, 0.057),
                (0.426, 11.554, 0.053),
                (0.364, 11.584, 0.039),
                (0.281, 11.596, 0.021),
            ),
            0.078,
        )
        leaf(p, "ochre", s * 0.354, f - 0.322, 11.43, -s * 0.089, -0.201, 0.045, -s * 0.037)
