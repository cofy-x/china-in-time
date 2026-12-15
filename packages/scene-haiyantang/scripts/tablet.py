"""Relief on the seat fronts. See docs/blender/tablet.md for evidence limits."""

from math import asin, cos, pi, sin

# Local coordinates in hundredths of the frame's half-width and half-height.
# The two sides of each raised strip are drawn together (ax, az, bx, bz).
# The last value is the relative height of the folded ridge above the bed.
# Leave the middle plain in all three phases.
RIM = [
    (-36, 56, -34, 56, 0.24),
    (-34, 45, -29, 51, 0.60),
    (-27, 34, -22, 45, 0.83),
    (-15, 27, -12, 41, 0.97),
    (0, 23, 0, 39, 1.00),
]
CUP = [
    (-28, 61, -25, 62, 0.26),
    (-25, 52, -19, 62, 0.58),
    (-17, 46, -13, 60, 0.91),
    (-8, 43, -5, 57, 1.05),
    (0, 42, 0, 54, 0.67),
]
TIP = [
    (-1, 57, 1, 57, 0.26),
    (-6, 61, 6, 61, 0.54),
    (-10, 67, 10, 67, 0.97),
    (-10, 71, 10, 71, 1.01),
    (-6, 76, 6, 76, 0.69),
    (-3, 77, 3, 77, 0.52),
    (-1, 82, 1, 82, 0.15),
]
CURL = [
    (11, 68, 12, 66, 0.19),
    (24, 75, 25, 66, 0.52),
    (40, 77, 36, 61, 0.86),
    (56, 73, 48, 61, 0.72),
    (66, 65, 55, 58, 0.80),
    (70, 54, 59, 53, 0.90),
    (67, 41, 57, 47, 1.11),
    (56, 31, 52, 42, 1.23),
    (43, 30, 48, 42, 0.99),
    (37, 39, 45, 44, 0.75),
    (39, 50, 46, 48, 0.71),
    (48, 56, 49, 49, 0.89),
    (54, 53, 50, 47, 1.01),
    (54, 47, 52, 46, 0.35),
]
FLANK = [
    (28, 26, 29, 24, 0.25),
    (40, 27, 39, 19, 0.60),
    (52, 27, 54, 14, 0.94),
    (63, 33, 68, 19, 1.09),
    (72, 45, 75, 32, 0.78),
    (77, 52, 79, 50, 0.22),
]
SIDE = [
    (30, -21, 32, -21, 0.19),
    (25, -14, 37, -15, 0.72),
    (24, -7, 44, -8, 1.01),
    (25, 0, 46, 0, 0.68),
]
FOLD = [
    (49, 9, 51, 8, 0.21),
    (58, 13, 57, 5, 0.56),
    (69, 15, 65, 6, 0.78),
    (79, 8, 69, 2, 1.05),
    (77, -5, 68, -3, 0.94),
    (68, -14, 65, -6, 0.83),
    (56, -12, 62, -5, 0.67),
    (51, -3, 59, -1, 0.86),
    (58, 2, 60, 1, 0.38),
]


def paired(half, x, z):
    return half + [(x * a, z * b, x * c, z * d, h) for a, b, c, d, h in half[-2::-1]]


def frame(section, point, material, profile, site):
    # Four concave arcs linked by straight edges. Increase the arc radius
    # when insetting a moulding, keeping all four centres fixed.
    divisions = 3 if site else 2
    rings = []
    for inset, rise in profile:
        radius = 27 + inset
        start = asin(inset / radius)
        corner = [
            (100 - radius * cos(t), 100 - radius * sin(t))
            for i in range(divisions + 1)
            for t in [start + (pi / 2 - 2 * start) * i / divisions]
        ]
        rings.append(
            [
                point(x * u, z * v, rise)
                for x, z in [(1, 1), (1, -1), (-1, -1), (-1, 1)]
                for u, v in (corner if x == z else reversed(corner))
            ]
        )
    n = len(rings[0])
    faces = []
    for j in range(len(rings)):
        a, b = j * n, ((j + 1) % len(rings)) * n
        for i in range(n):
            k = (i + 1) % n
            faces.append((a + i, a + k, b + k, b + i))
    section.add([v for ring in rings for v in ring], faces, material)


def relief(section, w, height, phase, s, i):
    """Add relief to the seat bay in its own XZ plane. Local -Y faces the pool."""
    site = phase == "site"
    old = phase == "photo"
    # The panel behind is 55 mm thick, centred on local Y = -0.739 m.
    face = -0.739 - 0.055 / 2
    xscale = (w - 0.15) * (0.348 if site else 0.423) / 100
    zscale = (height - 0.32) * (0.460 if site else 0.418) / 100
    centre = 0.055 + (height - 0.32) * 0.5
    depth = 0.030 if site else 0.022 if old else 0.034
    wear = 1.7 * i + s

    def point(x, z, rise):
        if site:
            # A small continuous distortion of the carving and its mitres.
            # This is an impression of worn edges, not a survey of losses.
            rise *= 0.85 + 0.25 * sin(x * 0.13 + wear) * cos(z * 0.09 - wear)
            x += 0.95 * sin(0.19 * z + wear)
            z += 0.88 * sin(0.12 * x - wear)
        # The foot of each closed strip sits 3 mm inside the backing.
        y = face - depth * rise if rise else face + 0.003
        return (x * xscale, y, centre + z * zscale)

    stone = "ruin" if site else "worn" if old else "stone"

    def ridge(rows, sx, sz, scale=1):
        rings = []
        for ax, az, bx, bz, level in rows:
            ring = []
            for t, rise in [(0, 0), (0.08, 0.33), (0.43, 1.0), (0.92, 0.42), (1, 0)]:
                x = sx * (ax + (bx - ax) * t)
                z = sz * (az + (bz - az) * t)
                # The print leaves a broader reserve in the centre.
                if not site:
                    x *= 1 + 0.43 * (1 - abs(x) / 82) ** 2
                    z *= 1 + 0.33 * (1 - abs(z) / 82) ** 2
                ring.append(point(x, z, level * rise * scale))
            rings.append(ring)
        # Course.stack emits five side faces per step, then two caps.
        # Soften only the two faces along the crest. Keep the feet sharp.
        n = len(section.f)
        section.stack(rings, stone)
        for j in range(n, len(section.f) - 2):
            if (j - n) % 5 in (1, 2):
                section.polygon_data[j] = (section.polygon_data[j][0], True)

    profile = [(0, 0), (1, 0.29), (3, 0.60), (6, 0.63), (8, 0.21), (10, 0.36), (12, 0.30), (14, 0)]
    if old:
        profile = [(0, 0), (3, 0.55), (8, 0.49), (13, 0)]
    frame(section, point, "ruin" if old else stone, profile, site)
    for side in (-1, 1):
        ridge(paired(RIM, -1, 1), 1, side)
        ridge(paired(CUP, -1, 1), 1, side, 0.76)
        if not old:
            ridge(TIP, 1, side, 0.82)
        ridge(paired(SIDE, 1, -1), side, 1)
        if not old:
            ridge(FOLD, side, 1, 0.82)
        for end in (-1, 1):
            ridge(CURL[:10] if old else CURL, side, end)
            ridge(FLANK, side, end, 0.78)
