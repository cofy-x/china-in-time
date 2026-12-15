"""C083. A second dragon silhouette for the study only.

S053 suggests an oblique outline. S052 is a separate comparison for the
unseen sides. C082 remains disputed. C037 supplies only the mounting frame,
materials and opening point, so the two interpretations can be compared.
"""

from math import cos, pi, sin, sqrt, tau

from imagined import between, close, sweep, weight
from mathutils import Vector
from sculpture import OUTLETS, Carving, circle, spline

# All controls below are millimetres. Forward distances in the profiles
# correspond to -Y. The mounting transform and outlet stay in metre space.
NECK = [
    (-23, 46, 109, 113),
    (6, 46, 104, 110),
    (38, 39, 94, 111),
    (67, 32, 91, 117),
    (103, 27, 99, 135),
    (141, 21, 106, 140),
    (181, 12, 107, 137),
    (218, 4, 112, 146),
    (249, 1, 111, 152),
    (274, 6, 104, 151),
    (305, 15, 93, 139),
    (332, 26, 81, 118),
    (351, 37, 58, 87),
    (360, 40, 34, 51),
    (364, 41, 3, 5),
]


def neck(work):
    rows = spline(NECK, 4)
    heights = [p[0] for p in rows]

    def at(z, t, lift=0):
        _, y, w, d = between(rows, heights, z)
        cheek = weight(z, 224, 49) * weight(cos(t), 0.518, 0.286)
        return Vector(((w + 3.76 * cheek + lift) * sin(t), y - (d + lift) * cos(t), z))

    close(work, [[at(z, t) for t in circle(60)] for z in heights])
    return at


# Inner and outer rails of the mouth, from the upper lip to the chin.
# Each section spans both cheeks, turning continuously round the hinge.
GAPE = [
    (289, 199, 289, 218, 15),
    (272, 179, 278, 241, 52),
    (247, 168, 256, 254, 72),
    (216, 164, 222, 248, 76),
    (187, 173, 180, 244, 83),
    (162, 173, 138, 225, 91),
    (142, 164, 100, 203, 97),
    (136, 150, 78, 168, 101),
    (134, 139, 70, 133, 104),
    (139, 127, 77, 103, 103),
    (153, 118, 94, 82, 97),
    (166, 110, 121, 68, 88),
    (190, 101, 161, 55, 79),
    (212, 94, 199, 49, 72),
    (230, 89, 227, 48, 66),
    (241, 84, 243, 53, 57),
    (245, 78, 249, 64, 38),
    (246, 73, 248, 70, 9),
]


def jaws(work):
    profile = spline(GAPE, 6)
    cross = [
        (0, 0),
        (0.278, -0.013),
        (0.56, -0.012),
        (0.719, -0.014),
        (0.785, -0.027),
        (0.823, -0.043),
        (0.893, -0.034),
        (0.928, 0.012),
        (0.936, 0.065),
        (0.922, 0.11),
        (0.884, 0.137),
        (0.893, 0.158),
        (0.946, 0.194),
        (0.96, 0.32),
        (0.984, 0.481),
        (0.969, 0.568),
        (0.942, 0.677),
        (0.894, 0.782),
        (0.783, 0.856),
        (0.591, 0.933),
        (0.342, 0.984),
        (0, 1),
    ]
    cross = [(-x, t) for x, t in cross] + cross[-2:0:-1]
    rows = []
    for i, (f1, z1, f2, z2, width) in enumerate(profile):
        row = []
        phase = i / (len(profile) - 1)
        hinge = weight(phase, 0.485, 0.23)
        for x, t in cross:
            y = f1 + t * (f2 - f1)
            z = z1 + t * (z2 - z1)
            # Shallow joint lines on the inward turn of the rim.
            pad = weight(t, 0, 0.087) * weight(abs(x), 0.887, 0.098)
            groove = weight(cos(tau * (phase * 25 + 0.37 * sin(tau * phase * 3))), 1, 0.463)
            swell = pad * (1 - 1.54 * groove) * sin(phase * pi) ** 0.81
            size = max(18, sqrt((f1 - f2) ** 2 + (z1 - z2) ** 2))
            w = x * width * (1 + 0.016 * hinge) + x * 1.72 * swell
            if abs(x) < 0.79 and phase < 0.554:
                y -= weight(phase, 0.461, 0.119) * weight(x, 0, 0.38) * 5.36
            y += 3.59 * swell * (f1 - f2) / size
            z += 3.59 * swell * (z1 - z2) / size
            if phase < 0.325:
                z -= weight(t, 0, 0.24) * weight(x, 0, 0.59) * weight(y, 219, 29) * 6.5
                nose = weight(y, 259, 29) * min(1, width / 32)
                z += nose * (
                    11 * t * weight(x, 0, 0.42) - 7.9 * (1 - t) * weight(abs(x), 0.52, 0.436)
                )
                y += nose * (12 * weight(t, 0.51, 0.34) - 6.2 * weight(x, 0, 0.219))
                w += x * 7.42 * nose * weight(t, 0.46, 0.279)
                dome = 293.4 - 0.00674 * w * w - 0.0161 * (z - 208) ** 2 - 3.26 * weight(w, 0, 11)
                y += weight(i, 0, 6.61) * (dome - y)
            row.append((w, -y, z))
        rows.append(row)
    close(work, rows)
    work.verts[-2] = Vector((0, -290.14, 208))


def horn(work, side):
    # Raised nodes travel over the crest, vanishing on the shaded underside.
    path = spline(
        [
            (side * x, y, z, r, d)
            for x, y, z, r, d in [
                (43, -79, 256, 22, 26),
                (52, -93, 295, 27, 29),
                (62, -82, 319, 23, 25),
                (67, -67, 341, 22, 23),
                (72, -43, 370, 21, 23),
                (77, -16, 397, 19, 22),
                (79, 7, 416, 16, 17),
                (80, 19, 433, 12, 13),
                (79, 21, 445, 7, 8),
                (77, 18, 452, 4, 5),
                (72, 11, 456, 0.85, 0.8),
            ]
        ],
        8,
    )
    spine = [Vector(p[:3]) for p in path]
    rows = []
    for i, p in enumerate(spine):
        t = i / (len(path) - 1)
        tangent = (spine[min(i + 7, len(path) - 1)] - spine[max(i - 7, 0)]).normalized()
        depth = tangent.cross(Vector((1, 0, 0))).normalized()
        width = depth.cross(tangent)
        row = []
        for a in circle(20):
            x, y = cos(a), sin(a)
            face = max(0.0, -y)
            wave = tau * (7.48 * t - 0.46 * t * t) - 2.31 * y - 0.57 * x * side
            tide = 0.5 + 0.5 * cos(wave)
            bump = (tide**0.704 - 0.45) * (sin(t * pi) ** 0.67) * (1 - t**8)
            w = path[i][3] * (1 + 0.168 * bump)
            d = path[i][4] * (1 + bump * (0.102 + 0.45 * face))
            row.append(p + width * (x * w) + depth * (y * d))
        rows.append(row)
    work.strip(rows)
    sweep(
        work,
        [
            (side * x, y, z, r, d)
            for x, y, z, r, d in [
                (74, -22, 387, 15, 15),
                (78, 12, 406, 19, 20),
                (81, 48, 403, 16, 16),
                (83, 87, 397, 13, 13),
                (81, 121, 393, 13, 14),
                (78, 143, 397, 11, 11),
                (74, 153, 410, 8, 8),
                (71, 148, 419, 4, 5),
                (68, 140, 420, 0.64, 0.64),
            ]
        ],
        sides=16,
        steps=5,
    )


def ear(work, s):
    shape = [
        (213, 74, -49, 12, 8),
        (233, 97, -41, 22, 15),
        (245, 111, -35, 28, 21),
        (264, 121, -29, 35, 28),
        (282, 130, -24, 36, 26),
        (299, 140, -17, 30, 22),
        (316, 149, -7, 21, 13),
        (328, 157, 2, 11, 8),
        (341, 160, 3, 1.4, 1),
    ]
    rows = []
    for z, x, y, width, depth in spline(shape, 4):
        row = []
        for a in circle(24):
            u, v = cos(a), sin(a)
            rim = weight(abs(v), 0.806, 0.19)
            curl = (0.848 * rim - 1.51 * max(0, u) ** 1.66) * weight(z, 280, 46) if u > 0 else 0
            row.append((s * (x + depth * (u + curl + 0.581 * v)), y + width * v, z))
        rows.append(row if s > 0 else row[::-1])
    work.strip(rows)
    sweep(
        work,
        [
            (s * 81, -65, 232, 8),
            (s * 104, -63, 239, 11),
            (s * 117, -57, 249, 11),
            (s * 124, -45, 254, 8),
            (s * 121, -32, 252, 5),
            (s * 116, -26, 245, 1),
        ],
        sides=13,
        steps=3,
    )
    sweep(
        work,
        [
            (s * 119, -34, 249, 8),
            (s * 117, -28, 256, 7),
            (s * 116, -20, 269, 6),
            (s * 125, -12, 283, 5),
            (s * 130, -17, 293, 0.54),
        ],
        sides=11,
        steps=3,
    )


def muzzle(work):
    # The bridge rises above the paired, rounded edges of the upper lip.

    sweep(
        work,
        [
            (0, -149, 233, 16, 12),
            (0, -186, 246, 27, 18),
            (0, -221, 255, 29, 19),
            (0, -244, 262, 26, 17),
            (0, -265, 261, 22, 16),
            (0, -283, 249, 16, 13),
            (0, -287, 232, 6, 6),
        ],
        sides=18,
        steps=4,
    )
    for s in (-1, 1):
        sweep(
            work,
            [
                (s * 13, -281, 218, 4),
                (s * 25, -286, 228, 8.2),
                (s * 38, -282, 233, 8.6),
                (s * 52, -275, 231, 6),
                (s * 65, -260, 220, 1.56),
            ],
            sides=12,
        )
        sweep(
            work,
            [
                (s * 18, -284, 218, 1.6),
                (s * 28, -288, 222, 4.1),
                (s * 40, -284, 226, 4.7),
                (s * 54, -275, 223, 0.9),
            ],
            sides=10,
            tint="dark",
        )


def eye(work, s, at):
    origin = at(247, s * 0.582, 1.49)
    n = Vector((s * 0.638, -0.768, 0.037)).normalized()
    u = Vector((s * 0.768, 0.638, 0)).normalized()
    v = s * n.cross(u)
    rings = []
    for r, lift in [
        (1.72, -13),
        (1.57, -1.3),
        (1.36, 1.6),
        (1.19, 3),
        (1.071, 5.3),
        (0.997, 5.1),
        (0.963, 2),
        (0.883, 1.3),
        (0.813, 2.01),
        (0.757, 3.41),
        (0.652, 6.3),
        (0.481, 8.5),
        (0.301, 9.71),
        (0.07, 10.28),
    ]:
        ring = []
        for t in circle(24):
            x, y = cos(t), sin(t)
            pull = min(1, max(0, (r - 0.684) * 3.4))
            p = (
                origin
                + u * (x * r * (13 + 6.5 * pull))
                + v * ((y * (1 - 0.32 * pull * x * x) + 0.193 * x * pull) * r * 13)
            )
            ring.append(p + n * (lift + 2.18 * y * pull))
        rings.append(ring if s > 0 else ring[::-1])
    start = len(work.faces)
    close(work, rings)
    for i in range(start + 5 * 24, start + 8 * 24):
        work.surfaces[i] = ("dark", True)
    for i in range(start + 9 * 24, start + 13 * 24):
        work.surfaces[i] = ("bronze", True)
    # The overhanging brow cuts across the top of the eye.
    sweep(
        work,
        [
            (s * 6, -140, 267, 14, 13),
            (s * 27, -150, 277, 17, 15),
            (s * 56, -133, 278, 20, 16),
            (s * 81, -107, 279, 16, 15),
            (s * 98, -83, 268, 14, 11),
            (s * 106, -59, 273, 8, 7),
            (s * 104, -44, 287, 1, 1),
        ],
        across=(0, 0, 1),
        sides=16,
        steps=4,
    )


def teeth(work):
    # A folded tongue and dental ridge leave a free passage above them.
    rows = []
    for f, w, z, r in spline(
        [
            (123, 21, 117, 7),
            (154, 49, 115, 13),
            (184, 56, 103, 15),
            (209, 53, 98, 12),
            (221, 42, 94, 9),
            (227, 23, 90, 4),
        ],
        3,
    ):
        row = []
        for t in circle(22):
            x, h = sin(t), -cos(t)
            row.append(
                (x * w, -f, z + h * r - min(1, r * 0.1) * 3.9 * weight(x, 0, 0.213) * max(0, h))
            )
        rows.append(row)
    close(work, rows)
    rows = []
    for i in range(49):
        q = i / 48
        x = (q - 0.5) * 98
        fold = weight(cos(tau * 12 * q), 1, 0.21)
        row = []
        for t in circle(10):
            y, h = cos(t), sin(t)
            row.append(
                (
                    x,
                    -230 + 0.0023 * x * x + y * (6.4 - 0.78 * fold),
                    85.95 + h * (6.91 - 1.38 * fold) - 1.13 * fold,
                )
            )
        rows.append(row)
    work.strip(rows, "bronze")
    for s in (-1, 1):
        sweep(
            work,
            [
                (s * 52, -215, 78, 9),
                (s * 54, -222, 93, 8.13),
                (s * 56, -225, 111, 6),
                (s * 56, -222, 124, 3),
                (s * 51, -216, 132, 0.56),
            ],
            sides=14,
            steps=4,
            tint="bronze",
        )
        for i in range(2):
            d = i * 14
            sweep(
                work,
                [
                    (s * (35 + d), -264 + d * 0.37, 191, 10 - i),
                    (s * (34 + d), -277 + d * 0.5, 173, 9.22 - i),
                    (s * (33 + d), -281 + d * 0.61, 157 + 4 * i, 5.61 - i),
                    (s * (30 + d), -272 + d * 0.47, 148 + 6 * i, 0.79),
                ],
                sides=12,
                steps=4,
                tint="bronze",
            )
            sweep(
                work,
                [
                    (s * (27 + d), -228 + d * 0.46, 66, 10),
                    (s * (29 + d), -227 + d * 0.51, 53, 10),
                    (s * (30 + d), -224 + d * 0.59, 38, 6),
                    (s * (28 + d), -214 + d * 0.73, 30, 0.7),
                ],
                sides=12,
                steps=3,
            )


def scales(work, at):
    # Scallops narrow behind the ears and become broader on the throat.
    for i in range(15):
        height = 29 + i * 21.2
        pitch = tau / (20 if i < 13 else 18)
        for j in range(-9, 10):
            a = pi + (j + 0.5 * (i % 2)) * pitch
            z = height - 7.73 * cos(a) - 2 * cos(2 * a)
            if cos(a) > (0.786 if height < 163 else 0.525):
                continue
            da = pitch * 0.603
            hz = min(20, max(11, 360 - z))
            rows = []
            for r, lift in ((0.804, -2.36), (1, 0.563), (0.72, 2.14)):
                row = []
                for t in circle(10):
                    u, v = cos(t), sin(t)
                    x = u * r * (1 + 0.25 * v - 0.142 * v * v)
                    level = z + v * r * hz - 4.73 * sin(a) * x
                    fall = weight(v, -0.91, 0.583)
                    n = lift + 0.77 * r * fall - 0.46 * r * v
                    row.append(at(level, a + da * x, n))
                rows.append(row)
            close(work, rows)
            # Keep the cap on the curved skull, especially near the crown.
            work.verts[-1] = at(z, a, 2.83)
        if i >= 5:
            continue
        rings = []
        for j in range(11):
            u = (j - 5) / 5
            taper = sqrt(1 - 0.955 * u**6)
            row = []
            for t in circle(8):
                level = height - 6.36 + 9.85 * u * u + 11.45 * taper * cos(t)
                row.append(at(level, u * 0.799, 0.15 + 3.67 * taper * sin(t)))
            rings.append(row)
        close(work, rings)


def fin(work, at):
    # A narrow notched strip follows the changing normal over the nape.
    base = [(at(z, pi).y, z) for z in (66, 95, 128, 163, 197, 234, 271, 304, 327, 343, 354, 361)]
    base.extend([(58, 363), (32, 363), (2, 361), (-23, 355)])
    path = spline(base, 7)
    rows = []
    for i, (y, z) in enumerate(path):
        tangent = (
            Vector(path[min(len(path) - 1, i + 1)]) - Vector(path[max(0, i - 1)])
        ).normalized()
        q = i / (len(path) - 1)
        k = sin(pi * q) ** 0.414
        crest = (0.5 + 0.5 * cos(tau * 11 * q)) ** 2.6
        span = 8 + (23 + 19 * crest) * k
        row = []
        for a in circle(14):
            t = 0.5 - 0.5 * cos(a)
            x = sin(a) * (4.81 + 7.32 * k * (1 - t))
            offset = -6 + span * t
            curl = -9 * crest * k * t * t
            row.append(
                (
                    x,
                    y + tangent.y * offset + curl * tangent.x,
                    z - tangent.x * offset + curl * tangent.y,
                )
            )
        rows.append(row)
    close(work, rows)
    for side in (-1, 1):
        ribbon = []
        for i, (y, z) in enumerate(spline(base, 3)):
            h = sin(pi * i / (3 * (len(base) - 1))) ** 0.421
            ribbon.append((side * (5 + 6.3 * h), y, z, 0.8 + 3.9 * h))
        sweep(work, ribbon, steps=1, sides=10)


def cheek(work, s):
    def relief(path, **options):
        sweep(work, [(s * x, *rest) for x, *rest in path], **options)

    # A curved return around the corner of the mouth separates the radial
    # flutes of the cheek from the small turned ends along its inner rim.
    relief(
        [
            (69, -190, 222, 6, 6),
            (74, -165, 229, 10, 10),
            (85, -136, 219, 11, 11),
            (92, -111, 199, 13, 12),
            (99, -93, 178, 13, 14),
            (104, -84, 149, 13, 13),
            (99, -90, 117, 12, 12),
            (91, -106, 93, 11, 10),
            (81, -131, 77, 9, 7),
            (74, -158, 69, 4, 4),
        ],
        steps=4,
        sides=15,
    )
    for rib in (
        [(78, -143, 206, 6), (87, -111, 222, 9), (94, -84, 242, 8), (94, -71, 258, 2)],
        [(87, -121, 195, 7), (92, -96, 209, 10), (99, -68, 228, 8), (102, -48, 245, 3)],
        [
            (90, -109, 182, 6),
            (98, -82, 194, 10),
            (106, -51, 212, 10),
            (111, -27, 229, 7),
            (104, -13, 242, 1),
        ],
        [
            (95, -97, 165, 6),
            (102, -69, 175, 11),
            (111, -36, 189, 10),
            (114, -5, 207, 9),
            (112, 16, 221, 6),
            (102, 29, 231, 1.5),
        ],
        [
            (94, -97, 146, 6),
            (101, -64, 152, 10),
            (108, -28, 161, 11),
            (112, 3, 174, 9),
            (111, 24, 189, 7),
            (104, 38, 198, 2),
        ],
        [
            (94, -102, 124, 6),
            (103, -74, 125, 10),
            (108, -32, 131, 10),
            (107, -2, 142, 8),
            (100, 22, 154, 3),
        ],
        [
            (83, -113, 106, 7),
            (96, -84, 99, 10),
            (101, -55, 100, 9),
            (99, -28, 110, 8),
            (91, -6, 125, 2),
        ],
    ):
        relief(rib, across=(0, 0, 1), sides=11, steps=3)
    profile = spline(GAPE, 6)
    for i in range(8):
        k = 30 + i * 4.24
        path = []
        for t, j, r in (
            (0.157, -0.93, 0.49),
            (0.205, -0.12, 1.77),
            (0.263, 0.64, 2.46),
            (0.329, 0.81, 2.75),
            (0.397, 0.038, 2.35),
            (0.451, -0.33, 1.63),
            (0.497, 0.023, 0.51),
        ):
            u = k + j
            v = int(u)
            row = [x + (y - x) * (u - v) for x, y in zip(profile[v], profile[v + 1])]
            f, z, outer, high, w = row
            hinge = weight(u / (len(profile) - 1), 0.485, 0.23)
            size = (0.946 + 0.065 * sin((t - 0.188) * 5.16)) * (1 + 0.016 * hinge)
            path.append((w * size, -f - t * (outer - f), z + t * (high - z), r))
        relief(path, sides=8, steps=2, tint="bronze")


def brow(work):
    # Sloping shield bridges the brow, nose root and forward edge of horns.
    arc = spline(
        [
            (241, 88, 152, 36),
            (256, 96, 179, 69),
            (273, 79, 178, 85),
            (291, 61, 162, 94),
            (321, 46, 125, 84),
            (344, 32, 85, 64),
            (356, 12, 57, 45),
            (363, -0.5, 29, 20),
        ],
        4,
    )
    levels = [p[0] for p in arc]

    def shield(z, a, relief=0):
        _, b, f, w = between(arc, levels, z)
        radius = (f - b) * 0.5
        return Vector(((w + relief) * sin(a), -b - radius - (radius + relief) * cos(a), z))

    close(work, [[shield(z, a) for a in circle(30)] for z in levels])
    for i, n in enumerate((7, 8, 7, 5, 3)):
        z0 = 267 + i * 18.91
        for j in range(n):
            a = (j - 0.5 * (n - 1)) * (0.348 + 0.0064 * i)
            z = z0 + 2.4 * cos(a * 6) + 2 * abs(a)
            rows = []
            for r, lift in ((0.777, -7.4), (1, 0.48), (0.857, 6.35), (0.464, 11.55), (0.12, 12.4)):
                row = []
                for t in circle(12):
                    x, y = cos(t), sin(t)
                    w = a + (0.217 + i * 0.0151) * r * x * (1 + 0.129 * y)
                    level = (
                        z
                        + (14.27 - i * 1.29) * y * r
                        + 2.17 * r * x * sin(3 * a)
                        + 1.2 * cos(j * 1.73 + i * 0.43)
                    )
                    row.append(shield(level, w, lift - 0.51 * r * y))
                rows.append(row)
            close(work, rows)
    for s in (-1, 1):
        for j in range(2):
            sweep(
                work,
                [
                    (s * (20 + 29 * j), -165 + 10 * j, 280, 10, 11),
                    (s * (22 + 26 * j), -176 + 8 * j, 266, 9, 11),
                    (s * (19 + 24 * j), -178 + 8 * j, 255, 7, 6),
                    (s * (12 + 25 * j), -175 + 8 * j, 248, 0.95, 0.8),
                ],
                sides=11,
                steps=3,
            )


def head(center, angle, collar_z, name="qing.zodiac.dragon.head"):
    """Mount the study on the common collar. Return the outlet in world metres."""
    work = Carving("bronzeDark")
    at = neck(work)
    scales(work, at)
    fin(work, at)
    jaws(work)
    muzzle(work)
    teeth(work)
    for side in (-1, 1):
        horn(work, side)
        ear(work, side)
        eye(work, side, at)
        cheek(work, side)
    brow(work)
    work.verts = [tuple(c * 0.001 for c in p) for p in work.verts]
    x, y, z = center
    work.finish(name, "zodiac.dragon", (x, y, z + collar_z), angle)
    f, h = OUTLETS["dragon"]
    return x + f * sin(angle), y - f * cos(angle), z + collar_z + h
