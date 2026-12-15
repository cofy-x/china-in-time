"""Fallen returns in the photograph study, seen looking east.

H sets the side of the marked stone. The Moore panorama and Child's No. 205
help to read the overlap. No identification, depth or date of displacement
follows from the dark opening in the light face.
"""

from math import cos, pi, sin, tau
from random import Random

from masonry import Course
from mathutils import Euler, Vector


def missing(s, side, i):
    """Shorten the intact upper rail on the inner side of the south flight."""
    return s > 0 and side > 0 and i >= 12


def moved(c, angles):
    # Keep a local pivot in the editable collection for the uncertain poses.
    o = c.object()
    o.rotation_euler = Euler(angles)


def pierced():
    # A broken stone with a recessed, dark opening facing west. Cap the
    # hollow inside. There is no view of the back in the photograph.
    c = Course("stairs", "Broken • south opening", (5.881, 3.951, 5.123))
    rng = Random(311662)
    angles = [tau * i / 36 for i in range(36)]
    outside = []
    inside = []
    for a in angles:
        x, z = cos(a), sin(a)
        scale = min(0.54 / max(0.001, abs(x)), 0.342 / max(0.001, abs(z)))
        wear = rng.uniform(0.976, 1.016)
        outside.append((x * scale * wear, z * scale * wear))
        inside.append((x * rng.uniform(0.099, 0.111), z * rng.uniform(0.111, 0.129)))
    body = []
    for y, w, d in [
        (1.364, 0.868, 0.047),
        (1.329, 1, 0.019),
        (0.983, 1, 0.015),
        (0.94, 0.92, 0.011),
        (0.245, 0.875, 0.012),
        (0.15, 1, 0.009),
        (0.047, 1, 0.021),
        (0.003, 0.948, 0.029),
    ]:
        body.append([(x * w, y + rng.uniform(-d, d), z * w) for x, z in outside])
    body.append([(x * 0.59, rng.uniform(-0.031, 0.016), z * 0.61) for (x, z) in outside])
    bore_start = len(body)
    for y, w in [(0, 1.15), (0.045, 0.98), (0.211, 0.925), (0.301, 0.766)]:
        body.append([(x * w, y + rng.uniform(-0.012, 0.011), z * w) for x, z in inside])
    c.stack(body, "stone")
    c.slots.extend(["ruin", "shadow"])
    # Layers in the throat catch less reflected light. Keep the same mesh
    # across the arris, the face, the interior and its back.
    n = len(angles)
    for i in range(bore_start * n, (len(body) - 1) * n):
        c.polygon_data[i] = (1 if i < (bore_start + 1) * n else 2, False)
    c.polygon_data[-1] = (2, False)
    moved(c, (0.329, -0.052, -0.194))


def shoulder(label, p, angle, length, width, height, lip=True):
    """An upturned, open cross-section with two ridges and worn ends."""
    c = Course("stairs", "Broken • " + label, p)
    section = [
        (-0.94, 0),
        (0.94, 0),
        (1, 0.105),
        (0.78, 0.283),
        (0.795, 0.58),
        (1, 0.755),
        (1.02, 0.896),
        (0.944, 1),
        (0.777, 0.99),
        (0.7, 0.8),
        (0.51, 0.72),
        (-0.42, 0.72),
        (-0.61, 0.81),
        (-0.698, 0.977),
        (-0.965, 1.026),
        (-1.03, 0.89),
        (-1, 0.744),
        (-0.795, 0.531),
        (-0.756, 0.263),
        (-1, 0.137),
    ]
    h = height
    w = width * 0.5
    rng = Random(int(100 * p[0]))
    c.stack(
        [
            [
                (
                    length * (t - 0.5) + rng.uniform(-0.04, 0.04) * (2 * abs(t - 0.5)) ** 3,
                    w * y * m + rng.uniform(-0.013, 0.013),
                    h * z * m + rng.uniform(-0.018, 0.018),
                )
                for y, z in section
            ]
            for t, m in [
                (0, 0.88),
                (0.082, 1),
                (0.24, 0.984),
                (0.63, 0.996),
                (0.863, 1),
                (0.913, 0.96),
                (1, 0.89),
            ]
        ],
        "ruin",
    )
    if lip:
        for s in [-1, 1]:
            c.pipe(
                [
                    (x * length, s * w * 0.956, 0.78 * h)
                    for x in [-0.435, -0.38, -0.172, 0.077, 0.281, 0.408]
                ],
                [r * h for r in [0.036, 0.059, 0.061, 0.039, 0.053, 0.03]],
                "ruinLight",
                6,
            )
            c.pipe(
                [
                    (-0.441 * length, s * w * 0.847, 0.215 * h),
                    (0.43 * length, s * w * 0.847, 0.215 * h),
                ],
                0.048 * h,
                "stone",
                6,
            )
    moved(c, angle)


def fragment(c, rng, x, y, z, w, d, h, angle, stone):
    # Scattered pieces on a supporting plane. Sizes and facets are artistic.
    p = Vector((x, y, z))
    u = Vector((cos(angle) * w, sin(angle) * w, 0))
    v = Vector((-sin(angle) * d, cos(angle) * d, 0))
    count = rng.randrange(5, 8)
    directions = [u * cos(a) + v * sin(a) for a in (j * tau / count for j in range(count))]
    t = [rng.uniform(0.73, 1.08) for _ in directions]
    rings = []
    shell = (
        [(-0.165, 0.926), (0.147, 1), (0.846, 0.789), (1, 0.519)]
        if w > 0.315
        else [(-0.141, 0.91), (0.472, 1), (1, 0.449)]
    )
    for k, r in shell:
        ring = []
        for a, b in zip(directions, t):
            s = b * r * 0.5
            ring.append(p + a * s + Vector((0, 0, h * (k + rng.uniform(-0.097, 0.038)))))
        rings.append(ring)
    c.stack(rings, stone)


def pieces():
    # Keep the U over the shell and the light opening in the door legible.
    c = Course("stairs", "Broken • chips on terrace")
    rng = Random(1873205)
    palette = ["ashlar", "ruin", "ruinLight", "worn", "limestone", "ruin", "stone"]
    for x, y, sw, sd, count in [
        (-2.68, 1.282, 2.381, 2.355, 32),
        (1.855, 1.31, 3.61, 2.29, 46),
        (-0.747, 1.91, 2.692, 3.399, 38),
        (-1.49, 5.732, 4.64, 3.44, 26),
        (2.631, 7.12, 2.512, 6.354, 29),
        (-0.273, 11.995, 5.732, 5.287, 43),
    ]:
        for _ in range(count):
            a = x + sw * (rng.random() - 0.5)
            b = y + sd * (rng.random() - 0.5)
            r = 0.078 + rng.random() ** 3 * 0.443
            fragment(
                c,
                rng,
                a,
                b,
                5.198,
                r,
                rng.uniform(0.42, 1.37) * r,
                rng.uniform(0.25, 0.78) * r,
                rng.random() * pi,
                rng.choice(palette),
            )
    for x, y, z, w, d, h, k in [
        (-2.934, 0.321, 5.19, 1.32, 0.687, 0.228, 0.607),
        (-3.753, 1.109, 5.19, 0.833, 0.644, 0.549, -0.282),
        (2.581, 0.327, 5.19, 0.988, 0.892, 0.413, 0.582),
        (2.928, 0.889, 5.19, 0.694, 1.231, 0.289, -0.884),
        (3.53, 1.458, 5.19, 1.52, 0.933, 0.24, 0.116),
        (1.891, 0.735, 5.19, 0.512, 0.88, 0.317, 0.218),
        (1.721, 1.132, 5.19, 0.88, 0.784, 0.263, -0.318),
        (0.379, 0.769, 5.19, 0.679, 1.155, 0.206, 0.733),
        (-0.611, 0.779, 5.19, 1.27, 1.456, 0.308, 0.581),
        (-1.49, 0.208, 5.19, 0.611, 0.731, 0.218, 0.219),
        (-1.992, 0.509, 5.19, 0.64, 0.78, 0.35, -0.629),
        (-2.031, 0.291, 5.19, 0.838, 0.716, 0.174, 0.927),
        (-2.279, 0.331, 5.19, 0.64, 1.04, 0.46, 0.629),
        (0.901, 0.053, 5.19, 0.131, 0.269, 0.159, 0.032),
        (0.922, 0.31, 5.19, 0.382, 0.282, 0.169, 0.116),
        (1.233, 0.249, 5.19, 0.494, 0.611, 0.283, 0.54),
        (1.658, 0.178, 5.19, 0.911, 0.821, 0.181, -0.24),
        (2.33, 0.34, 5.19, 0.467, 0.972, 0.212, 0.59),
        (2.926, 0.188, 5.19, 0.765, 0.483, 0.418, 0.803),
        (3.593, 0.632, 5.19, 1.062, 0.844, 0.221, 0.807),
        (3.736, 0.073, 5.19, 0.53, 0.378, 0.183, -0.61),
        (2.156, 0.068, 5.19, 0.29, 0.398, 0.11, -0.58),
        (4.17, 0.111, 5.315, 0.404, 0.471, 0.253, 0.729),
        (4.135, 0.83, 5.315, 0.434, 0.874, 0.212, 0.717),
        (4.138, 3.568, 5.341, 0.365, 0.575, 0.494, -0.281),
        (4.868, 4.617, 5.184, 0.648, 0.68, 0.368, 0.115),
        (5.187, 4.938, 5.184, 0.691, 0.93, 0.451, -0.09),
        (6.914, 4.73, 4.932, 1.131, 1.19, 0.48, 0.705),
        (4.805, 4.293, 5.123, 1.019, 0.872, 0.541, 0.603),
        (4.513, 4.48, 5.185, 0.787, 0.927, 0.599, 0.318),
        (6.643, 4.347, 4.748, 0.656, 0.77, 0.294, 0.217),
        (7.133, 4.378, 4.68, 0.866, 0.758, 0.251, 0.711),
        (7.533, 4.23, 4.574, 0.785, 0.834, 0.435, -0.319),
        (8.064, 4.11, 4.337, 0.749, 0.541, 0.471, 0.648),
        (8.537, 4.11, 4.256, 0.713, 0.891, 0.499, -0.213),
        (6.737, 5.52, 4.922, 0.857, 0.771, 0.611, 0.33),
        (7.568, 5.097, 4.58, 0.677, 0.688, 0.601, 0.604),
    ]:
        fragment(c, rng, x, y, z, w, d, h, k, rng.choice(palette))
    # Local scatter at the broken edges. Preserve the doorway.
    for a, b, k in [(-3.18, 0.271, 15), (2.427, 0.265, 13), (0.97, 0.283, 9), (-1.482, 0.247, 11)]:
        for _ in range(k):
            r = rng.uniform(0.1, 0.32)
            fragment(
                c,
                rng,
                a + rng.uniform(-0.561, 0.561),
                b + rng.uniform(-0.246, 0.206),
                5.197,
                r,
                rng.uniform(0.472, 0.89) * r,
                rng.uniform(0.56, 0.827) * r,
                rng.uniform(0, pi),
                rng.choice(palette),
            )
    c.object()


def tilt():
    # Fallen slab tipped toward the forecourt, leaving the low U below clear.
    # The irregular edge and the flat lower surface are provisional.
    c = Course("stairs", "Broken • chipped terrace slab", (-0.212, 0.197, 5.296))
    poly = [
        (-1.012, 0.313),
        (-0.992, -0.165),
        (-0.526, -0.505),
        (-0.413, -0.493),
        (-0.299, -0.658),
        (0.052, -0.653),
        (0.233, -0.572),
        (0.697, -0.59),
        (0.799, -0.43),
        (0.764, -0.152),
        (0.964, 0.173),
        (0.933, 0.485),
        (0.709, 0.69),
        (-0.511, 0.577),
    ]
    rng = Random(11811)
    rings = []
    for scale, z, amp in [
        (0.87, 0, 0.029),
        (1, 0.107, 0.054),
        (0.985, 0.248, 0.052),
        (0.854, 0.299, 0.027),
        (0.575, 0.313, 0.051),
    ]:
        rings.append([(scale * x, scale * y, z + rng.uniform(-amp, amp)) for x, y in poly])
    c.stack(rings, "ruin")
    moved(c, (0.231, -0.077, 0.2))


def support():
    # Short, nearly level courses directly below the opening in Child.
    # Carry the lower lip back to the existing inner stair wall. The end
    # of the horizontal return and its depth cannot be read from H.
    c = Course("stairs", "Broken • bedding under the opening")
    profile = [
        (4.546, 4.315),
        (4.341, 4.317),
        (4.272, 4.366),
        (4.255, 4.441),
        (4.182, 4.463),
        (4.177, 4.525),
        (4.065, 4.543),
        (4.049, 4.601),
        (3.996, 4.621),
        (3.977, 4.68),
        (4.053, 4.707),
        (4.527, 4.706),
    ]
    c.stack(
        [
            [(x, y + dy, z + dz) for y, z in profile]
            for x, dy, dz in [
                (4.238, 0.117, -0.022),
                (4.497, 0.089, -0.011),
                (5.614, 0.0, 0.0),
                (6.512, -0.031, -0.002),
                (6.893, -0.141, -0.038),
            ]
        ],
        "limestone",
    )
    c.box(5.54, 4.147, 4.68, 2.506, 0.553, 0.102, "ruin", 0.012, -0.039)
    c.box(5.89, 4.124, 4.768, 1.543, 0.671, 0.086, "ruinLight", 0.012, 0.029)
    c.box(6.397, 4.231, 4.835, 0.617, 0.536, 0.092, "ruin", 0.022, -0.072)
    c.object()


def build():
    support()
    tilt()
    pierced()
    # Two displaced profiles above the marked stone on the south side,
    # and a shorter return beyond it. No replication of a whole water run.
    shoulder("southern ledge", (4.949, 4.561, 5.49), (0.164, 0.261, -0.152), 1.412, 0.852, 0.563)
    shoulder(
        "over the opening",
        (5.847, 5.07, 5.613),
        (-0.241, -0.084, 0.181),
        1.113,
        0.779,
        0.461,
        False,
    )
    shoulder("falling outward", (7.518, 4.241, 4.832), (0.333, 0.127, -0.247), 1.214, 0.906, 0.631)
    pieces()
