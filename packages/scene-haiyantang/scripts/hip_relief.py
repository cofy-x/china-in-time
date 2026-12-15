"""The two wings as seen from the west pool in plate X (S001 and S066).

Only the four foreground hips are carved here. Neither the direction of a
hatch nor the repetition of an engraved motif gives the depth of a carving.
Sections, colours and levels are display choices in metres.
"""

from math import cos, pi, sin, tau

import west_relief as relief
from mathutils import Vector

SIDES = (-1, 1)
UP = Vector((0, 0, 1))


def inlay(p, colour, count, bands=1):
    """Colour the centre, the raised edge and the dark back of one solid.

    Part.loft writes its side bands before the two caps. Sharing the rim
    between materials keeps the small inset legible as the camera moves,
    since gltfpack -slb preserves the boundary of each material.
    """
    slot = p.slots.setdefault(colour, len(p.slots))
    p.indices[-bands * count - 2 : -2] = [slot] * bands * count
    p.indices[-1] = slot
    p.indices[-2] = p.slots.setdefault("jadeDark", len(p.slots))


def shadow(p, start, n, rear):
    """Give the return of a raised strip the dark glaze of its support."""
    slot = p.slots.setdefault("jadeDark", len(p.slots))
    for j in range(start, len(p.indices) - 2, n):
        for k in rear:
            p.indices[j + k] = slot


def fish(p, point, across):
    """Build both flanks on one spine, with the low end at the eaves."""

    def section(u, h, w, r, row=None):
        ring = []
        for i in range(24):
            a = tau * i / 24
            # The tips of adjacent scales interleave. Offsetting the next
            # ring, instead of laying on plates, gives a continuous skin.
            tip = 0.0 if row is None else (1.0, 0.61, -1.0, 0.61)[(i + 2 * row) % 4]
            bead = tip * 0.004
            ring.append(point(u + tip * 0.037, (w + bead) * cos(a), h + (r + bead) * sin(a)))
        return ring

    body = [
        section(-0.068, 0.069, 0.082, 0.053),
        section(-0.015, 0.099, 0.136, 0.105),
        section(0.09, 0.137, 0.171, 0.150),
        section(0.22, 0.153, 0.188, 0.175),
        section(0.34, 0.162, 0.177, 0.179),
        section(0.37, 0.168, 0.159, 0.168),
    ]
    for i in range(9):
        t = i / 8
        u = 0.435 + 1.08 * t
        w = 0.186 + 0.015 * sin(pi * t) - 0.094 * t**2
        r = 0.186 + 0.028 * sin(pi * t) - 0.107 * t**2
        h = r * 0.91 + 0.021 * t
        row = i % 2
        body.append(section(u, h, w, r, row))
        body.append(section(u + 0.018, h, w - 0.019, r - 0.018, row))
    body.append(section(1.616, 0.085, 0.062, 0.054))
    p.loft("ochre", body)

    # The dark recessed mouth and the small raised lip face down the hip.
    def lip(u, w, r):
        return [
            point(
                u - 0.28 * r * sin(tau * i / 10),
                w * cos(tau * i / 10),
                0.057 + r * sin(tau * i / 10),
            )
            for i in range(10)
        ]

    mouth = [
        lip(-0.026, 0.090, 0.056),
        lip(-0.083, 0.098, 0.063),
        lip(-0.107, 0.080, 0.044),
        lip(-0.101, 0.064, 0.031),
        lip(-0.084, 0.040, 0.017),
    ]
    p.loft("ochre", [ring[::-1] for ring in mouth])
    inlay(p, "jadeDark", 10)

    for s in SIDES:
        # The viewer stands well below the eaves. Tip each eye out a little
        # toward the pool to show the rim when viewed from the stairs.
        eye = [
            point(0.151 - 0.44 * t, s * (0.136 + t), 0.136 - 0.26 * t)
            for t in (0, 0.039, 0.055, 0.064, 0.082)
        ]
        p.rod("ochre", eye, [0.052, 0.071, 0.066, 0.050, 0.028], 10, UP)
        inlay(p, "jadeDark", 10)

        # Curl the upper edge of the operculum back towards the brow.
        gill = (
            (0.245, 0.157, 0.062, 0.011),
            (0.32, 0.178, 0.153, 0.029),
            (0.367, 0.157, 0.253, 0.032),
            (0.387, 0.112, 0.339, 0.035),
            (0.378, 0.097, 0.387, 0.032),
            (0.34, 0.095, 0.417, 0.025),
            (0.298, 0.096, 0.411, 0.018),
            (0.287, 0.096, 0.383, 0.010),
        )
        start = len(p.indices)
        p.rod(
            "ochre",
            [point(u, s * d, h) for u, d, h, _ in gill],
            [r for *_, r in gill],
            6,
            across,
            1.45,
        )

        shadow(p, start, 6, (4,) if s > 0 else (1,))
        cheek = [
            (0.216, 0.17, 0.191),
            (0.273, 0.175, 0.216),
            (0.329, 0.155, 0.248),
            (0.376, 0.120, 0.305),
        ]
        start = len(p.indices)
        p.rod(
            "ochre",
            [point(u, s * d, h) for u, d, h in cheek],
            [0.005, 0.011, 0.014, 0.014],
            5,
            across,
            1.4,
        )

        shadow(p, start, 5, (3,) if s > 0 else (1,))

    # A fluted membrane follows the back, ending before the curled tail.
    fin = []
    for i in range(15):
        t = i / 14
        u = 0.423 + t * 1.020
        low = 0.294 + 0.065 * sin(pi * t) - 0.139 * t * t
        high = low + 0.064 + 0.129 * sin(pi * t) ** 0.47
        w = 0.029 if i % 2 else 0.076
        fin.append(
            [
                point(u - 0.064 * h, d * w, low + (high - low) * h)
                for d, h in (
                    (0, -0.17),
                    (1, 0.20),
                    (0.49, 0.82),
                    (0, 0.83 if i % 2 else 1.0),
                    (-0.49, 0.82),
                    (-1, 0.20),
                )
            ]
        )
    start = len(p.indices)
    p.loft("ochre", fin)
    shadow(p, start, 6, (5, 0))

    coil = [(1.495, 0.096, 0.06), (1.553, 0.064, 0.058)]
    for i in range(22):
        a = i * 0.332 - 1.94
        r = 0.171 - i * 0.00572
        coil.append(
            (
                1.666 + r * cos(a),
                0.208 + r * sin(a),
                0.059 - 0.00172 * i + 0.007 * (-1) ** i,
            )
        )
    start = len(p.indices)
    p.rod(
        "ochre",
        [point(u, 0, h) for u, h, _ in coil],
        [w for _, _, w in coil],
        7,
        across,
        [1.90 if i % 2 else 1.60 for i in range(len(coil))],
    )
    shadow(p, start, 7, (3,))

    # Keep the two faces of the tail boss bright, its recessed belt dark.
    start = len(p.indices)
    p.rod(
        "ochre",
        [point(1.677, d, 0.213) for d in (-0.075, -0.049, 0.049, 0.075)],
        [0.049, 0.084, 0.084, 0.049],
        10,
        UP,
    )
    p.indices[start + 10 : start + 20] = [p.slots["jadeDark"]] * 10


def seat(p, point, side):
    """Square stepped base and an uneven cluster above it.

    The two side views of the same set differ on this silhouette. Keep an
    outline of three unequal masses without assigning the object a name.
    """
    x, y, z = point(2.29, 0, -0.38)
    for colour, level, w, h in (
        ("stone", 0, 0.57, 0.41),
        ("trim", 0.390, 0.704, 0.105),
        ("stone", 0.48, 0.53, 0.18),
        ("trim", 0.644, 0.646, 0.103),
    ):
        p.box(colour, x, y, z + level, w, w, h, 0.023)
    starts = [
        (-0.191, -0.031, 0.473, 0.119, 0.067),
        (-0.031, 0.045, 0.818, 0.162, 0.013),
        (0.145, -0.043, 0.611, 0.126, -0.066),
    ]
    for dx, dy, height, w, tilt in starts:
        layers = []
        for h, scale, lean in (
            (0, 0.91, 0),
            (0.23, 1, 0.15),
            (0.42, 0.76, 0.20),
            (0.68, 0.91, -0.37),
            (0.92, 0.48, -0.06),
            (1, 0.14, 0.08),
        ):
            cx = x + side * (dx + h * tilt + w * lean)
            cy = y + dy + 0.029 * sin(h * tau)
            layers.append(
                [
                    (
                        cx + scale * w * cos(tau * i / 6 + side * 0.29 * sin(h * 5)),
                        cy + 1.14 * scale * w * sin(tau * i / 6 + side * 0.29 * sin(h * 5)),
                        z + 0.720 + h * height,
                    )
                    for i in range(6)
                ]
            )
        p.loft("stone", layers)


def shell(p, x, y, z):
    """A cupped fan with a raised edge and five rounded channels."""
    fan = []
    for i in range(31):
        a = (i / 15 - 1) * 1.34
        f = sin(pi * i / 6) ** 2
        width = 0.413 + 0.032 * f**0.62
        height = 0.429 + 0.044 * f**0.62
        body = 0.031 + 0.074 * f**0.83
        ring = []
        for t, d in (
            (0.14, -0.004),
            (0.28, -0.091),
            (0.9, -0.068 - 0.028 * f),
            (1, -0.055),
            (1, 0.046),
            (0.95, 0.077),
            (0.89, 0.074),
            (0.77, body - 0.030),
            (0.52, body),
            (0.19, 0.056),
        ):
            ring.append((x + width * t * sin(a), y - d, z + height * t * cos(a)))
        fan.append(ring)
    p.loft("ochre", fan)

    # A projecting oval, turned toward the pool. The inset is kept plain.
    def oval(d, w, h):
        return [(x + w * cos(tau * i / 16), y - d, z + h * sin(tau * i / 16)) for i in range(16)]

    p.loft(
        "ochre",
        [
            oval(-0.073, 0.111, 0.145),
            oval(0.102, 0.131, 0.166),
            oval(0.154, 0.114, 0.151),
            oval(0.174, 0.081, 0.113),
            oval(0.169, 0.066, 0.096),
            oval(0.201, 0.055, 0.077),
            oval(0.214, 0.022, 0.043),
        ],
    )
    inlay(p, "jade", 16, 2)


def crest(p, x, y, z):
    """Folded leaves at the ends turn upward around a central shell."""
    p.box("jadeDark", x, y, z + 0.081, 1.379, 0.292, 0.273, 0.038)
    p.box("ochre", x, y, z + 0.306, 1.412, 0.302, 0.056, 0.015)
    # Dark hatching between the lower leaves. The same mass provides a
    # continuous bed for the little oval and the counterturned scrolls.
    edge = (
        (0.692, 0.338),
        (0.592, 0.419),
        (0.492, 0.501),
        (0.331, 0.481),
        (0.195, 0.574),
        (0.131, 0.732),
    )
    outline = [(x + s * u, z + v) for s in SIDES for u, v in (edge if s < 0 else reversed(edge))]
    p.slab("jadeDark", y - 0.064, 0.141, outline)
    shell(p, x, y, z + 0.773)

    def pendant(side):
        relief.carving(
            p,
            "ochre",
            [
                ((x + side * u, y - d, z + v), w, h)
                for u, v, d, w, h in (
                    (0.009, 0.659, 0.118, 0.031, 0.034),
                    (0.055, 0.599, 0.126, 0.061, 0.051),
                    (
                        0.124,
                        0.492 if not side else 0.567,
                        0.139,
                        0.083 if not side else 0.064,
                        0.062,
                    ),
                    (0.201, 0.443 if not side else 0.515, 0.141, 0.052, 0.046),
                    (0.264, 0.391 if not side else 0.497, 0.134, 0.008, 0.012),
                )
            ],
        )

    pendant(0)
    for s in SIDES:

        def ribbon(colour, path, d, depth, s=s):
            stations = [(u, v) for u, v, _ in path]
            widths, _ = relief.narrow_turns(stations, [r for _, _, r in path])
            start = len(p.indices)
            relief.carving(
                p,
                colour,
                [((x + s * u, y - d, z + v), w, depth) for (u, v), w in zip(stations, widths)],
                profile=relief.ROLL,
            )
            shadow(p, start, len(relief.ROLL), (6, 7))

        # An S-profile on the outside, a smaller counter-curve under the fan.
        ribbon(
            "ochre",
            (
                (0.999, 0.116, 0.019),
                (0.942, 0.099, 0.044),
                (0.896, 0.104, 0.056),
                (0.859, 0.126, 0.063),
                (0.833, 0.166, 0.072),
                (0.826, 0.216, 0.081),
                (0.837, 0.266, 0.079),
                (0.863, 0.316, 0.073),
                (0.931, 0.403, 0.066),
                (0.982, 0.491, 0.059),
                (0.991, 0.541, 0.053),
                (0.984, 0.595, 0.047),
                (0.970, 0.632, 0.046),
                (0.943, 0.663, 0.046),
                (0.910, 0.679, 0.044),
                (0.877, 0.686, 0.042),
                (0.839, 0.675, 0.038),
                (0.814, 0.653, 0.036),
                (0.802, 0.621, 0.031),
                (0.808, 0.597, 0.026),
                (0.837, 0.566, 0.017),
            ),
            0.091,
            0.117,
        )
        ribbon(
            "jade",
            (
                (0.727, 0.321, 0.034),
                (0.614, 0.376, 0.084),
                (0.571, 0.428, 0.078),
                (0.537, 0.484, 0.072),
                (0.506, 0.520, 0.069),
                (0.465, 0.537, 0.067),
                (0.407, 0.532, 0.065),
                (0.350, 0.517, 0.062),
                (0.263, 0.547, 0.078),
                (0.202, 0.616, 0.072),
                (0.198, 0.699, 0.061),
                (0.234, 0.768, 0.054),
                (0.291, 0.792, 0.047),
                (0.339, 0.772, 0.033),
                (0.352, 0.732, 0.022),
            ),
            0.093,
            0.099,
        )
        ribbon(
            "ochre",
            (
                (0.918, 0.53, 0.02),
                (0.882, 0.455, 0.04),
                (0.801, 0.406, 0.05),
                (0.725, 0.401, 0.052),
                (0.657, 0.435, 0.047),
                (0.629, 0.498, 0.029),
                (0.586, 0.511, 0.015),
            ),
            0.155,
            0.046,
        )
        start = len(p.indices)
        p.leaf(
            "ochre",
            x + s * 0.855,
            y - 0.162,
            z + 0.287,
            -s * 0.255,
            0.003,
            0.068,
            -s * 0.067,
        )
        shadow(p, start, 4, (2, 3))
        pendant(s)
        start = len(p.indices)
        p.leaf(
            "jade",
            x + s * 0.052,
            y - 0.11,
            z + 0.319,
            s * 0.266,
            0.103,
            0.057,
            -s * 0.022,
        )

        shadow(p, start, 4, (2, 3))


def wing(p, x, front, cy, width, z, rise, ridge):
    """Measure from the two corners of the west eave along each hip.

    Mirror the camber of the west tile field. On the other side the
    adjacent field has a slightly different camber. The 290 mm offset
    seats the belly on the upper rib of the existing hip.
    """
    crest(p, x, cy, z + rise)
    for s in SIDES:
        start = Vector((x + s * width / 2, front, z))
        axis = Vector((-s * (width - ridge) / 2, cy - front, 0))
        run = axis.length
        axis.normalize()
        across = UP.cross(axis)

        def point(u, d, h, run=run, start=start, axis=axis, across=across):
            t = u / run
            camber = 0.205 * (1 - (1 - ridge / width) * t) ** 3 * (1 - t) ** 2
            level = rise * (0.70 * t + 0.30 * t * t) + camber + 0.290
            return tuple(start + axis * u + across * d + UP * (level + h))

        fish(p, point, across)
        seat(p, point, s)
