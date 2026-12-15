"""C037. Five interpretations for which no calibrated object views are available.

Profiles use millimetres around the collar, with the muzzle towards local -Y.
Only head() crosses the metre-space boundary. See docs/blender/imagined.md.
"""

from bisect import bisect_right
from math import atan2, cos, exp, pi, sin, sqrt, tau

from mathutils import Vector
from mathutils.bvhtree import BVHTree
from sculpture import OUTLETS, Carving, circle, spline


def weight(q, centre, radius):
    return exp(-(((q - centre) / radius) ** 2))


def between(rows, values, position):
    """Interpolate a loft section along its sampled forward or vertical axis."""
    i = min(len(rows) - 2, max(0, bisect_right(values, position) - 1))
    t = (position - values[i]) / (values[i + 1] - values[i])
    return [x + (y - x) * t for x, y in zip(rows[i], rows[i + 1])]


def sweep(
    work,
    knots,
    *,
    across=(1, 0, 0),
    sides=10,
    steps=3,
    tint=None,
    channels=0,
    rib=0,
    incised=False,
):
    """Transport a narrow elliptical section around a lock, brim, horn or feather."""
    path = spline(knots, steps)
    spine = [Vector(p[:3]) for p in path]
    u = Vector(across)
    rings = []
    for i, origin in enumerate(spine):
        tangent = (spine[min(i + 1, len(path) - 1)] - spine[max(i - 1, 0)]).normalized()
        if abs(tangent.dot(u)) > 0.99:
            u = tangent.orthogonal()
        v = tangent.cross(u).normalized()
        u = v.cross(tangent)
        width, depth = max(0.14, path[i][3]), max(0.14, path[i][-1])
        t = i / (len(path) - 1)
        row = []
        for a in circle(sides):
            x, y = cos(a), sin(a)
            # Fluted ridges run with the length of the lock. A separate wave
            # around the horns becomes finer and lower towards the tip.
            factor = 1 + channels * cos(a * 5 + 1.3 * t)
            if incised:
                factor += channels * 0.52 * cos(a * 10 + 2.6 * t)
            if rib:
                phase = tau * (rib * t - 1.8 * t * t) + 1.32 * cos(a + 0.7 * t)
                factor += 0.035 * (1 - t**3) * (cos(phase) + 0.27 * cos(phase * 2))
            row.append(origin + (u * (width * x) + v * (depth * y)) * factor)
        rings.append(row)
    work.strip(rings, tint)


def cap(work, loop, tint):
    # A fan through the centre avoids the almost collinear triangles near
    # the rim of a finely sampled cap during browser export.
    hub = len(work.verts)
    work.verts.append(sum((Vector(work.verts[v]) for v in loop), Vector()) / len(loop))
    for a, b in zip(loop, loop[1:] + loop[:1]):
        work.faces.append((a, b, hub))
        work.surfaces.append((tint, True))


def close(work, rows):
    start = len(work.verts)
    work.strip(rows, cap=False)
    end = len(work.verts)
    n = len(rows[0])
    cap(work, list(range(start, start + n))[::-1], work.material)
    cap(work, list(range(end - n, end)), work.material)


# Forward distance, half width, floor and crown. The lips curl clear of
# the first section of the jet, which leaves the mouth at a rising angle.
PROFILES = {
    "dog": [
        (-148, 5, 211, 220),
        (-143, 39, 180, 251),
        (-121, 86, 130, 301),
        (-76, 118, 88, 321),
        (-22, 128, 63, 326),
        (33, 124, 63, 320),
        (72, 111, 74, 295),
        (101, 95, 83, 262),
        (133, 77, 96, 220),
        (155, 69, 109, 209),
        (177, 64, 114, 203),
        (204, 60, 115, 196),
        (219, 56, 116, 188),
        (230, 49, 123, 181),
        (239, 40, 133, 176),
        (245, 25, 142, 171),
        (248, 2, 154, 157),
    ],
    "goat": [
        (-151, 5, 214, 221),
        (-145, 40, 181, 255),
        (-127, 82, 141, 295),
        (-91, 118, 98, 334),
        (-40, 130, 66, 359),
        (20, 122, 69, 343),
        (69, 113, 75, 305),
        (94, 103, 86, 284),
        (117, 90, 100, 257),
        (139, 75, 113, 235),
        (166, 64, 121, 218),
        (191, 60, 123, 202),
        (210, 52, 124, 187),
        (219, 46, 130, 181),
        (228, 32, 139, 174),
        (232, 3, 149, 164),
    ],
    "snake": [
        (-111, 2, 322, 325),
        (-108, 36, 294, 355),
        (-92, 74, 268, 385),
        (-59, 108, 244, 405),
        (-11, 125, 228, 414),
        (36, 122, 222, 400),
        (76, 112, 220, 373),
        (105, 100, 222, 354),
        (132, 94, 232, 345),
        (161, 88, 246, 340),
        (190, 80, 251, 334),
        (214, 71, 253, 327),
        (228, 59, 255, 319),
        (239, 43, 261, 308),
        (246, 23, 269, 299),
        (248, 3, 282, 286),
    ],
    "rooster": [
        (-125, 4, 271, 278),
        (-120, 36, 236, 308),
        (-98, 74, 194, 346),
        (-62, 99, 161, 363),
        (-10, 106, 150, 375),
        (37, 99, 155, 369),
        (68, 87, 167, 351),
        (96, 72, 182, 333),
        (120, 58, 203, 315),
        (144, 43, 214, 299),
        (172, 34, 218, 283),
        (193, 25, 219, 265),
        (206, 16, 224, 251),
        (216, 8, 229, 240),
        (220, 1, 232, 236),
    ],
    "dragon": [
        (-162, 4, 222, 228),
        (-157, 39, 192, 261),
        (-133, 99, 142, 307),
        (-83, 137, 103, 335),
        (-20, 148, 78, 354),
        (38, 141, 73, 343),
        (82, 130, 88, 325),
        (112, 116, 107, 311),
        (145, 96, 123, 276),
        (168, 86, 137, 252),
        (190, 86, 145, 250),
        (207, 93, 149, 269),
        (225, 96, 152, 281),
        (244, 94, 161, 272),
        (258, 81, 169, 254),
        (268, 60, 177, 233),
        (276, 36, 185, 217),
        (281, 3, 196, 201),
    ],
}

# Forward position and elevation angle on the loft, eye radii, canthus slope.
EYES = {
    "dog": (95, 0.368, 21, 15, 0.105),
    "goat": (99, 0.41, 23, 13, 0.107),
    "snake": (123, 0.369, 17, 16, 0.025),
    "rooster": (69, 0.30, 17, 17, 0.045),
    "dragon": (117, 0.49, 28, 21, 0.18),
}


def fur(f, theta, animal):
    """Very low relief, with the strokes turned into the same metal as the cheek."""
    hound = animal == "dog"
    rise = 0.0
    for i, k in enumerate([0.12, -0.047, -0.213, -0.372, -0.514]):
        t = (f - 56) / (70 - i * 3)
        sweep_angle = k - 0.131 * t * t + 0.076 * t * (0.29 * i - 1.08)
        strength = weight(f, 64 - i * 5, 32 + (i % 3) * 4) * (2.34 if hound else 3.04)
        rise += strength * (
            weight(theta, sweep_angle, 0.074) - 0.79 * weight(theta, sweep_angle - 0.064, 0.047)
        )
    for i in range(4):
        curve = 0.71 - 0.156 * i + 0.17 * sin(0.024 * f) - 0.001 * f
        rise += 1.51 * weight(f, -94, 31) * weight(theta, curve, 0.083)
    return rise


def face(work, animal):
    """One continuous hide. The profile also locates ornaments after shape edits."""
    rows = spline(PROFILES[animal], 6)
    depth = [r[0] for r in rows]
    eye, phi, a, b, _ = EYES[animal]
    flat = animal in ("snake", "dragon")
    bird = animal == "rooster"

    def surface(section, theta, side):
        f, width, bottom, top = section
        core = width
        x, h = cos(theta), sin(theta)
        z = (bottom + top) * 0.5
        rz = (top - bottom) * 0.5
        skull = weight(f, eye, 99)
        # Separate the broad cheek plane, temple and swept brow. The cavity
        # around the metal eye is part of the face rather than a dark decal.
        q = sqrt(((f - eye) / a) ** 2 + ((theta - phi) * 93 / b) ** 2)
        relief = 8 * weight(q, 1.93, 0.83) * (0.61 + 0.42 * h) - 7.5 * weight(q, 0, 0.976)
        k = (f - eye) / (a * 1.22)
        arch = phi + b * (1.93 - 0.42 * k * k - 0.17 * k) / 93
        brow = weight(theta, arch, 0.104) * weight(k, 0, 1.37)
        relief += brow * (3.8 if flat or bird else 8.35)
        cheek = weight(h, -0.22, 0.39) * weight(f, eye - 21, 67)
        bridge = weight(f, eye + 31, 73) * weight(h, 1, 0.12)
        width += cheek * (16 if flat else 11) + relief
        if flat:
            width *= 1 + 0.21 * skull * h * h
            rz *= 1 + 0.16 * skull * x * x
        if bird:
            width *= 1 - 0.34 * weight(f, 175, 53) * h
            z += bridge * 7 + 3.68 * weight(f, 172, 47) * weight(x, 0.0, 0.38) * max(h, 0)
            z -= 5.8 * weight(f, 134, 38) * weight(h, -0.463, 0.32)
        elif animal == "snake":
            z -= bridge * 8
            width += weight(f, 7, 51) * 12 * weight(h, -0.2, 0.51)
            edge = weight(h, -0.52, 0.34) * weight(f, 152, 89)
            width += 9.15 * edge
            z -= 16.83 * edge
        elif animal == "dragon":
            z += bridge * 12
            width += weight(f, 221, 28) * 5 * weight(h, 0.43, 0.5)
            growl = weight(f, 187, 54) * weight(h, -0.52, 0.318)
            width += 11 * growl
            z -= 22 * growl
            z -= 12 * weight(x, 0, 0.294) * weight(f, 234, 42) * max(0, h)
            z += 4.91 * cos((f - 164) * 0.285) * weight(f, 167, 25) * weight(h, 1, 0.21)
            # A low ridge, broad at the forehead and finer between the brows.
            crest = weight(f, 43, 55)
            z += (
                crest
                * (5.74 * weight(x, 0.0, 0.146) + 4.58 * weight(x, 0.225 + 0.09 * crest, 0.099))
                * max(0, h) ** 2
            )
        else:
            z += bridge * 8
            width += weight(f, 204, 40) * (9 if animal == "dog" else 4) * weight(h, -0.28, 0.45)
            width += fur(f, theta, animal)
        if animal in ("dog", "goat") and h < 0:
            # Square off the underside of the muzzle, drawing the sides
            # around the mouth opening while the centre stays high.
            flat_z = (1 - (-h) ** 0.69) ** 1.34
            loose = weight(h, -0.66, 0.243) * weight(f, 154, 58) * (1 - exp(-((x / 0.44) ** 4)))
            lip = weight(f, 194, 45) * weight(h, -0.735, 0.13)
            fold = weight(f, 85, 42) * weight(h, -0.641, 0.21)
            width += 11 * loose + 3.36 * lip + 8.49 * fold
            z += 3.14 * weight(x, 0, 0.189) * weight(f, 212, 33) - 3.16 * lip - 13.71 * fold
            z += (
                min(1, max(0, (f - 104) / 50)) * rz * (flat_z - 1 - h)
                - (32 if animal == "dog" else 25) * loose
            )
        p = Vector((side * x * width, -f, z + rz * h))
        if core < 27:
            unit = Vector((side * x * core, -f, (bottom + top) / 2 + h * (top - bottom) / 2))
            return unit.lerp(p, (core / 27) ** 2)
        return p

    def at(f, theta, side):
        return surface(between(rows, depth, f), theta, side)

    start = len(work.faces)
    first = len(work.verts)
    n = 96
    ring = [(v - pi / 2, 1) if v <= pi else (3 * pi / 2 - v, -1) for v in circle(n)]
    close(work, [[surface(row, q, s) for q, s in ring] for row in rows])
    tree = BVHTree.FromPolygons(work.verts, work.faces[start:])

    # Insert the two eye wells directly into this skin. First retain the
    # uncut face as a projection surface for the brows and eyelid margins.
    delta = (at(eye, phi + 0.07, 1) - at(eye, phi - 0.07, 1)).length / 0.14
    i0 = bisect_right(depth, eye - 2.41 * a) - 1
    i1 = bisect_right(depth, eye + 2.41 * a)
    j0 = int(n * (phi - 2.56 * b / delta + pi / 2) / tau)
    j1 = int(n * (phi + 2.56 * b / delta + pi / 2) / tau) + 1
    corners = (
        [(i0, j) for j in range(j0, j1)]
        + [(i, j1) for i in range(i0, i1)]
        + [(i1, j) for j in range(j1, j0, -1)]
        + [(i, j0) for i in range(i1, i0, -1)]
    )
    cuts = set()
    for s in (-1, 1):
        outside = [first + i * n + (j if s > 0 else n - j) for i, j in corners]
        cuts.update(
            start + i * n + (j if s > 0 else n - j - 1)
            for i in range(i0, i1)
            for j in range(j0, j1)
        )
        socket(work, animal, at, tree, s, outside)

    # Compact only once, keeping material and loop order in step.
    polys = [p for i, p in enumerate(work.faces) if i not in cuts]
    remap = {v: i for i, v in enumerate(sorted({v for face in polys for v in face}))}
    work.verts = [work.verts[v] for v in remap]
    work.faces = [tuple(remap[v] for v in p) for p in polys]
    work.surfaces = [p for i, p in enumerate(work.surfaces) if i not in cuts]
    return at


def socket(work, animal, at, tree, side, outside):
    f, phi, w, h, rake = EYES[animal]
    root = at(f, phi, side)
    up = at(f, phi + 0.07, side) - at(f, phi - 0.07, side)
    ahead = at(f + 8, phi, side) - at(f - 8, phi, side)
    normal = side * up.cross(ahead).normalized()
    along = Vector((-side * normal.y, abs(normal.x), 0)).normalized()
    high = side * normal.cross(along)
    round_eye = animal in ("snake", "rooster")

    def surface(v):
        hit = tree.ray_cast(v + normal * 67, -normal, 134)[0]
        return (hit - v).dot(normal) if hit else 0

    # Start with a narrow V at each corner. The pull of the upper lid and
    # the turn of the lower one differ slightly at the tear duct.
    rings = []
    count = len(outside)
    border = [work.verts[v] for v in outside]
    turn = []
    for p, u in zip(border, circle(count)):
        d = p - root
        turn.append(atan2(d.dot(high) / h, d.dot(along) / w) - u)
    phase = atan2(sum(map(sin, turn)), sum(map(cos, turn)))
    angles = [t + phase for t in circle(count)]
    for r, z, crest in (
        (1.79, 0.0, 0.0),
        (1.655, 0.013, 0.017),
        (1.474, 0.037, 0.057),
        (1.32, 0.044, 0.056),
        (1.24, 0.078, 0.097),
        (1.156, 0.151, 0.15),
        (1.077, 0.199, 0.131),
        (1.02, 0.208, 0.066),
        (0.976, 0.157, 0.03),
        (0.952, 0.056, 0.025),
        (0.916, 0.088, 0.02),
    ):
        rim = []
        for angle in angles:
            x, y = cos(angle), sin(angle)
            taper = 1 - 0.11 * x * x if round_eye else 1 - 0.32 * x * x - 0.145 * x**4
            v = x * w * r
            j = (y * taper * (1 + 0.031 * y) + x * rake - 0.046 * x * x) * h * r
            p = root + along * v + high * j
            rim.append(p + normal * (surface(p) + h * (z + crest * y)))
        rings.append(rim)

    # Pass continuously from the almond-shaped inner lip to a polished,
    # nearly spherical centre. The slight well in the metal catches light
    # around the convex pupil, without introducing a painted black spot.
    lens = root - along * h * 0.048 + high * h * 0.028
    rays = [along * cos(t) + high * sin(t) for t in angles]
    rise = sum(surface(lens + v * h * 0.83) for v in rays) / count
    for radius, depth, cling in (
        (0.781, 0.165, 0.88),
        (0.738, 0.206, 0.58),
        (0.702, 0.198, 0.28),
        (0.669, 0.298, 0.14),
        (0.63, 0.39, 0.05),
        (0.565, 0.466, 0),
        (0.498, 0.529, 0),
        (0.411, 0.592, 0),
        (0.321, 0.635, 0),
        (0.211, 0.673, 0),
        (0.099, 0.692, 0),
        (0.028, 0.695, 0),
    ):
        rim = []
        for v in rays:
            p = lens + v * (radius * h)
            fit = (surface(p) - rise) * cling if cling else 0.0
            rim.append(p + normal * (rise + fit + depth * h))
        rings.append(rim)
    transition = []
    for t in (0.21, 0.42, 0.63, 0.835):
        points = []
        for a, b in zip(border, rings[0]):
            p = a.lerp(b, t)
            points.append(p + normal * (surface(p) * (0.45 if animal == "dragon" else 0.74)))
        transition.append(points)
    rings = transition + rings
    if side < 0:
        outside = outside[::-1]
        rings = [row[::-1] for row in rings]
    first = len(work.verts)
    start = len(work.faces) + count * len(transition)
    work.strip(rings, cap=False)
    for i in range(count):
        j = (i + 1) % count
        work.faces.append((outside[i], outside[j], first + j, first + i))
        work.surfaces.append((work.material, True))
    for index in range(start + 8 * count, start + 10 * count):
        work.surfaces[index] = ("dark", True)
    for index in range(start + 13 * count, len(work.faces) - count):
        work.surfaces[index] = ("bronze", True)
    cap(work, list(range(len(work.verts) - count, len(work.verts))), "bronze")


def mark(work, at, side, profile, *, steps=3, sides=7):
    """Tapered chisel stroke with a broad foot let into the changing surface."""
    samples = spline(profile, steps)
    path = [at(f, theta, side) for f, theta, r in samples]
    rows = []
    for i, (f, theta, r) in enumerate(samples):
        p = path[i]
        tangent = (path[min(len(path) - 1, i + 1)] - path[max(0, i - 1)]).normalized()
        up = at(f, theta + 0.017, side) - at(f, theta - 0.017, side)
        ahead = at(f + 2, theta, side) - at(f - 2, theta, side)
        normal = side * up.cross(ahead).normalized()
        u = normal.cross(tangent).normalized()
        normal = tangent.cross(u)
        r = max(0.16, r)
        rows.append(
            [p + u * (1.43 * r * cos(t)) + normal * (r * sin(t) - 0.26) for t in circle(sides)]
        )
    work.strip(rows)


def nostril(work, center, normal, axis, w, h, relief):
    """Asymmetric rim surrounding the deliberately recessed dark field."""
    n = Vector(normal).normalized()
    v = n.cross(Vector(axis)).normalized()
    u = v.cross(n)
    rows = []
    for r, d in (
        (1.66, -1.69),
        (1.48, -0.39),
        (1.3, 0.011),
        (1.14, 0.26),
        (0.98, 0.42),
        (0.84, 0.4),
        (0.71, 0.23),
        (0.62, 0.028),
        (0.59, -0.23),
    ):
        row = []
        for a in circle(21):
            x, y = cos(a), sin(a)
            row.append(
                Vector(center)
                + u * (w * r * x)
                + v * (h * r * y * (1 - 0.27 * x))
                + n * (relief * (d - 0.19 * x - 0.13 * r * r * x * x))
            )
        rows.append(row)
    work.strip(rows)
    work.surfaces[-1] = ("dark", True)
    for i in range(42):
        work.surfaces[-3 - i] = ("dark", True)


def neck(work, animal):
    rows = []
    if animal == "snake":
        profile = [
            (-20, 50, 107, 108),
            (21, 57, 101, 102),
            (81, 77, 84, 87),
            (151, 80, 76, 78),
            (204, 65, 79, 80),
            (251, 34, 91, 99),
            (305, 9, 97, 98),
            (333, 4, 74, 71),
        ]
    elif animal == "rooster":
        profile = [
            (-23, 46, 109, 113),
            (19, 46, 99, 108),
            (68, 43, 86, 98),
            (118, 28, 77, 89),
            (163, 14, 81, 94),
            (218, 4, 75, 82),
        ]
    else:
        profile = [
            (-23, 46, 109, 113),
            (19, 47, 101, 107),
            (69, 48, 96, 110),
            (103, 43, 106, 120),
            (161, 17, 112, 126),
            (214, 6, 83, 99),
        ]
    data = spline(profile, 4)
    heights = [z for z, *_ in data]

    def at(z, a, lift=0):
        _, y, w, d = between(data, heights, z)
        fold = (2.19 if animal != "snake" else 0.3) * cos(6 * a + 0.51 * sin(0.014 * z))
        return Vector(((w + fold + lift) * sin(a), y - (d + fold + lift) * cos(a), z))

    for z in heights:
        rows.append([at(z, a) for a in circle(56)])
    close(work, rows)
    return at


# Forward travel, breadth, underside and top of lower jaw. Top and upper lip
# overlap at the hinge. The rounded cross-section forms the cheek return.
JAWS = {
    "dog": [
        (6, 37, 91, 144),
        (49, 77, 51, 149),
        (103, 81, 46, 127),
        (138, 73, 44, 103),
        (172, 62, 44, 91),
        (195, 49, 48, 86),
        (207, 39, 47, 84),
        (213, 23, 56, 79),
        (216, 2, 66, 68),
    ],
    "goat": [
        (13, 41, 83, 142),
        (55, 74, 52, 146),
        (96, 79, 49, 137),
        (133, 68, 50, 118),
        (161, 61, 55, 102),
        (186, 52, 54, 93),
        (202, 40, 60, 92),
        (209, 26, 69, 89),
        (212, 3, 78, 81),
    ],
    "snake": [
        (26, 47, 252, 294),
        (72, 97, 215, 288),
        (105, 92, 205, 271),
        (132, 88, 197, 246),
        (166, 83, 195, 229),
        (198, 75, 191, 221),
        (218, 62, 192, 221),
        (232, 44, 192, 218),
        (240, 24, 197, 213),
        (243, 2, 203, 206),
    ],
    "rooster": [
        (18, 31, 187, 236),
        (62, 60, 158, 238),
        (99, 57, 148, 226),
        (122, 49, 146, 207),
        (145, 42, 149, 191),
        (166, 31, 155, 186),
        (185, 21, 166, 185),
        (195, 12, 175, 185),
        (200, 1, 180, 182),
    ],
    "dragon": [
        (14, 58, 101, 182),
        (68, 98, 60, 177),
        (109, 96, 52, 163),
        (146, 92, 50, 141),
        (176, 85, 55, 122),
        (197, 79, 59, 111),
        (218, 74, 61, 112),
        (231, 62, 68, 114),
        (239, 40, 82, 111),
        (242, 15, 91, 106),
        (243, 2, 98, 101),
    ],
}


def jaw(work, animal):
    sections = spline(JAWS[animal], 4)
    tip = OUTLETS[animal][0] * 1000
    depth = [r[0] for r in sections]

    def surface(section, t, s):
        f, w, low, top = section
        x, h = s * cos(t), sin(t)
        turn = weight(f, tip - 53, 38)
        height = (top - low) / 2
        # Draw the mouth back into the cheek and roll the edge over
        # the tongue. At the spout the lower lip drops clear of the jet.
        cheek = turn * weight(abs(x), 0.803, 0.276)
        edge = weight(h, 0.54, 0.21)
        lip = height * (
            (0.139 if animal in ("goat", "dog", "snake") else 0.048) * edge + 0.133 * cheek
        )
        e = low + height * (1 + h) + cheek * height * (0.47 + 0.39 * h)
        if animal == "snake":
            e += height * weight(abs(x), 0.921, 0.214) * weight(f, 193, 47) * (0.71 + 0.17 * h)
        return Vector(
            (
                x * (w + lip),
                -f,
                e + height * 0.196 * weight(abs(x), 0.634, 0.269) * max(0, h),
            )
        )

    def at(f, theta, s):
        return surface(between(sections, depth, f), theta, s)

    start = len(work.faces)
    close(work, [[surface(row, t - pi / 2, 1) for t in circle(56)] for row in sections])
    for i, (f, _, _, _) in enumerate(sections[:-1]):
        if f < tip - 10:
            for j in range(21, 35):
                work.surfaces[start + i * 56 + j] = ("dark", True)
    return at


def nose(work, animal, at):
    for s in (-1, 1):
        if animal == "snake":
            nostril(
                work,
                at(213, 0.66, s) + Vector((s * 0.7, -0.5, 0.72)),
                (s * 0.564, -0.53, 0.75),
                (s * 0.92, 0.41, -0.05),
                8,
                4.9,
                5,
            )
        elif animal == "rooster":
            nostril(
                work,
                at(137, 0.29, s) + Vector((s * 0.8, -0.77, 0.49)),
                (s * 0.91, -0.42, 0.36),
                (s * 0.28, 0.941, 0.154),
                15,
                5,
                6.8,
            )
        elif animal == "dragon":
            n = Vector((s * 0.518, -0.674, 0.703)).normalized()
            nostril(
                work,
                at(245, 0.735, s) + n * 7.23,
                n,
                (s * 0.69, 0.56, -0.18),
                21,
                14,
                18,
            )
        elif animal == "goat":
            nostril(
                work,
                at(221, 0.4, s) + Vector((s * 0.7, -1.0, 1.0)),
                (s * 0.65, -0.655, 0.51),
                (s * 0.824, 0.7, 0.335),
                14,
                6.5,
                7.8,
            )


def head(animal, center, angle, collar_z):
    """Return the unchanged, metre-space jet position for the five inferred heads."""
    work = Carving("bronzeDark")
    throat = neck(work, animal)
    at = face(work, animal)
    lower = jaw(work, animal)
    nose(work, animal, at)
    details(work, at, lower, throat, animal)
    work.verts = [tuple(v * 0.001 for v in p) for p in work.verts]
    subject = "zodiac." + animal
    x, y, z = center
    work.finish("qing." + subject + ".head", subject, (x, y, z + collar_z), angle)
    tip, h = OUTLETS[animal]
    return x + tip * sin(angle), y - tip * cos(angle), z + collar_z + h


def details(work, at, lower, throat, animal):
    if animal == "dog":
        dog(work, at)
    elif animal == "goat":
        goat(work, at)
    elif animal == "snake":
        snake(work, at, lower, throat)
    elif animal == "rooster":
        rooster(work, at, throat)
    elif animal == "dragon":
        dragon(work, at)


def pinna(work, side, section):
    """Flare each fold away from its hollow. The near lip doubles back."""
    rows = []
    for a, b, z, width, thick, slope in spline(section, 5):
        row = []
        for t in circle(28):
            w, h = cos(t), sin(t)
            lip = weight(abs(w), 0.817, 0.152) + 0.2 * weight(w, -0.42, 0.18)
            depth = thick * (
                0.72 * h + (0.64 * lip - 0.684 * h * h if h > 0 else -0.12 * h * h) + slope * w
            )
            row.append((side * a, b - depth, z + w * width))
        rows.append(row if side > 0 else row[::-1])
    work.strip(rows)


def double(work, path, **opts):
    """Turn the complete brim or chin from the centreline to both corners."""
    other = [(-x, *rest) for x, *rest in path[1:]]
    sweep(work, [*reversed(other), *path], across=(0, 0, 1), **opts)


def dog(work, at):
    # A low crown, a broad, split nose pad and a breath of space between
    # the two lips keep the muzzle legible in shadow as well as raking light.
    rows = []
    for f, w, r, z in spline(
        [
            (208, 21, 14, 175),
            (217, 34, 21, 173),
            (233, 40, 26, 169),
            (244, 39, 27, 166),
            (252, 32, 22, 161),
            (258, 16, 12, 159),
            (260, 3, 3, 159),
        ],
        3,
    ):
        row = []
        for a in circle(32):
            x, h = sin(a), -cos(a)
            cleft = weight(x, 0, 0.146) * weight(f, 250, 19)
            row.append(
                (
                    x * w * (1 + 0.25 * h),
                    -f + cleft * 3.85,
                    z + h * r * (1 + 0.11 * x * x) + cleft * 4.1 * max(0, -h),
                )
            )
        rows.append(row)
    close(work, rows)
    for s in (-1, 1):
        nostril(
            work,
            (s * 22, -256, 165),
            (s * 0.38, -0.929, 0.087),
            (s * 0.77, 0.35, 0.288),
            12,
            6.5,
            5.25,
        )
        # The loose, folded ear drops along the side of the jaw. Its
        # front edge curls under and its lower corner rolls back.
        ear = []
        for z, x, y, w, th, curl in spline(
            [
                (287, 84, -20, 23, 7, 0.17),
                (276, 109, -17, 41, 16, 0.16),
                (255, 135, -13, 50, 18, 0.077),
                (225, 150, 0, 60, 19, 0.052),
                (193, 157, 15, 61, 17, -0.14),
                (163, 160, 28, 53, 15, -0.18),
                (146, 158, 40, 41, 13, -0.26),
                (133, 151, 52, 22, 8, -0.24),
                (129, 146, 59, 4, 2, -0.19),
            ],
            4,
        ):
            ring = []
            for angle in circle(32):
                a, b = cos(angle), sin(angle)
                fold = weight(a, -0.746, 0.351) * weight(z, 193, 62)
                ridge = weight(a, 0.39, 0.211) * weight(z, 174, 57)
                u = x + th * (b + curl * a + 0.271 * ridge - 0.49 * fold)
                ring.append((s * u, y + w * a, z))
            ear.append(ring if s > 0 else ring[::-1])
        close(work, ear)
        sweep(
            work,
            [
                (s * 91, -45, 263, 12, 12),
                (s * 107, -54, 247, 15, 12),
                (s * 128, -55, 227, 12, 15),
                (s * 147, -52, 199, 10, 8),
                (s * 157, -30, 172, 5, 6),
                (s * 154, 1, 152, 0.5, 0.5),
            ],
            across=(0, 1, 0),
            sides=12,
            steps=4,
        )
        # Gums run in shadow between the broad mouth folds.
        sweep(
            work,
            [
                (s * 48, -100, 116, 24, 21),
                (s * 44, -130, 108, 19, 23),
                (s * 43, -155, 101, 14, 18),
                (s * 42, -178, 99, 11, 13),
                (s * 34, -201, 101, 4, 7),
            ],
            tint="dark",
            sides=12,
        )
        # Whisker pores, set into the muzzle pad.
        for i in range(7):
            p = at(
                219 - 11 * (i % 4) - (4 if i > 3 else 0),
                -0.088 - 0.35 * (i // 4) - 0.052 * (i % 4),
                s,
            )
            work.oval(p, (1.2, 1.5, 1.1), n=8, steps=4)
        sweep(
            work,
            [
                (s * 37, -207, 117, 6.7),
                (s * 36, -206, 106, 6.5),
                (s * 35, -203, 95, 4.3),
                (s * 33, -201, 86, 0.66),
            ],
            tint="bronze",
            sides=11,
        )


def goat(work, at):
    # A fine vertical ridge rises from the split upper lip.
    sweep(
        work,
        [
            (0, -228, 175, 0.55),
            (0, -232, 157, 1.39),
            (0, -231, 147, 1.48),
            (0, -220, 138, 1.34),
            (0, -215, 134, 0.31),
        ],
    )
    sweep(
        work,
        [
            (0, -165, 71, 29, 21),
            (0, -168, 50, 34, 24),
            (0, -160, 22, 28, 19),
            (0, -148, -2, 19, 16),
            (0, -144, -26, 12, 9),
            (0, -154, -46, 5, 4),
            (0, -168, -52, 0.7, 0.7),
        ],
        sides=16,
        channels=0.089,
    )
    for s in (-1, 1):
        # Attenuate the ring ridges on the long, back-swept tips.
        horn = [
            (61, 0, 277, 30, 33),
            (72, 6, 322, 35, 36),
            (84, 20, 364, 29, 28),
            (98, 43, 400, 26, 25),
            (114, 76, 424, 22, 19),
            (129, 115, 434, 18, 15),
            (141, 154, 425, 13, 12),
            (147, 184, 412, 8.5, 8),
            (145, 203, 409, 4, 4),
            (140, 214, 414, 0.63, 0.63),
        ]
        sweep(
            work,
            [(s * x, y, z, w, d) for x, y, z, w, d in horn],
            rib=17,
            channels=0.012,
            sides=15,
            steps=12,
        )
        # Low, cupped ears. Turn the rim before the rounded point.
        pinna(
            work,
            s,
            [
                (87, -18, 247, 15, 9, -0.16),
                (120, -4, 251, 23, 17, -0.02),
                (148, 11, 263, 34, 20, 0.19),
                (174, 34, 264, 34, 18, 0.27),
                (195, 60, 256, 26, 15, 0.39),
                (206, 79, 243, 13, 8, 0.56),
                (209, 88, 237, 2, 2, 0.73),
            ],
        )
        sweep(
            work,
            [
                (s * 97, -24, 273, 12, 8),
                (s * 115, -22, 257, 12, 11),
                (s * 135, -9, 247, 10, 8),
                (s * 152, 7, 247, 6, 5),
                (s * 176, 33, 250, 1, 1),
            ],
            across=(0, 0, 1),
            sides=12,
        )
        # The long beard parts across the chin and returns at the tip.
        for i in range(3):
            sweep(
                work,
                [
                    (s * (6 + 10 * i), -186 + i * 9, 73, 10, 10),
                    (s * (9 + 10 * i), -186 + i * 9, 47, 10, 10),
                    (s * (10 + 11 * i), -178 + i * 9, 26, 9, 9),
                    (s * (9 + 9 * i), -163 + i * 7, 4 + i * 4, 8, 8),
                    (s * (5 + 9 * i), -155 + i * 6, -17 + i * 6, 6, 6),
                    (s * (2 + 9 * i), -160 + i * 6, -33 + i * 5, 3, 3),
                    (s * (1 + 4 * i), -176 + i * 3, -44 + i * 5, 0.38, 0.38),
                ],
                sides=11,
                channels=0.112,
            )
        # A small lock between the horns breaks across the smooth forehead.
        for i in range(3):
            path = []
            for f, theta, width in (
                (-49, 1.48, 2.1),
                (-27, 1.41, 9),
                (4, 1.365, 11),
                (31, 1.39, 9.1),
                (54, 1.476, 5.1),
                (68, 1.54, 0.49),
            ):
                p = at(f - i * 9, theta - i * 0.166, s)
                path.append((*p, width * (1 - i * 0.134), width * 0.78))
            sweep(work, path, sides=13, steps=3, channels=0.122)
        mark(
            work,
            at,
            s,
            [
                (218, 0.61, 0.24),
                (210, 0.61, 1.58),
                (199, 0.47, 2.7),
                (191, 0.31, 2.1),
                (183, 0.27, 0.25),
            ],
        )


def shield(work, throat, level, angle, pitch):
    """A slightly keeled plate. The broad end tucks under the next row."""
    rows = []
    for r, h in ((0.81, -0.86), (1.0, 0.097), (0.834, 0.635), (0.33, 0.981)):
        row = []
        for t in circle(10):
            u, v = cos(t), sin(t)
            x = r * u * (1 + 0.48 * v * 0.52 - 0.48 * v * v)
            z = r * v
            lift = 2.81 * (h - 0.223 * z + 0.09 * weight(x, 0.0, 0.26))
            row.append(throat(level + 18.86 * z, angle + 0.56 * pitch * x, lift))
        rows.append(row)
    close(work, rows)


def snake(work, at, chin, throat):
    # Narrow, overlapping scales round the back of the neck. The broad
    # transverse scutes below the jaw follow its changing elliptical profile.
    for i in range(17):
        z = 9 + i * 18
        span = 0.88 + 0.1 * weight(z, 141, 72)
        count = 15 - (i % 2)
        da = 2 * (pi - span) / 15
        for j in range(count):
            a = pi + (j - (count - 1) * 0.5) * da
            level = z + 4.6 * cos(a) - 6.6 * cos(2 * a)
            if level > 252 + 49 * cos(a - pi):
                continue
            shield(work, throat, level, a, da)
        if z > 234:
            continue
        rows = []
        for j in range(21):
            k = j / 10 - 1
            a = k * (span + 0.13)
            size = (1 - 0.977 * k**6) ** 0.54
            row = []
            for t in circle(10):
                level = z + 9.54 * size * cos(t) + 5.3 * k * k - 2
                row.append(throat(level, a, 3.32 * size * sin(t) + 0.52))
            rows.append(row)
        close(work, rows)
    # The scales widen into contiguous, shallow plates around the jaw.
    for s in (-1, 1):
        lower = [
            (40, -0.42),
            (63, -0.48),
            (89, -0.51),
            (115, -0.53),
            (141, -0.55),
            (166, -0.54),
            (189, -0.55),
            (208, -0.56),
            (224, -0.61),
            (236, -0.73),
        ]
        upper = [
            (37, -0.13),
            (58, -0.083),
            (85, -0.047),
            (109, -0.032),
            (135, -0.063),
            (159, -0.009),
            (185, 0.016),
            (208, 0.019),
            (227, 0.012),
            (238, -0.085),
        ]
        for i in range(len(lower) - 1):
            facet(work, at, s, [lower[i], lower[i + 1], upper[i + 1], upper[i]], 1.59)
        mark(
            work,
            at,
            s,
            [
                (236, -0.716, 0.51),
                (224, -0.667, 2.45),
                (201, -0.62, 3.55),
                (172, -0.59, 3.86),
                (133, -0.62, 2.9),
                (97, -0.58, 1.62),
                (48, -0.49, 0.36),
            ],
            steps=5,
            sides=11,
        )

        for polygon in [
            [upper[0], upper[1], upper[2], (90, 0.239), (62, 0.348), (37, 0.26)],
            [
                (37, 0.26),
                (62, 0.348),
                (90, 0.239),
                (96, 0.537),
                (80, 0.741),
                (45, 0.743),
                (25, 0.551),
            ],
            [
                (45, 0.743),
                (80, 0.741),
                (92, 1.095),
                (66, 1.31),
                (31, 1.21),
                (19, 0.954),
            ],
            [
                (66, 1.31),
                (92, 1.095),
                (100, 1.285),
                (81, pi / 2),
                (28, pi / 2),
                (31, 1.21),
            ],
            [
                (80, 0.741),
                (96, 0.537),
                (115, 0.797),
                (141, 0.791),
                (161, 0.945),
                (141, 1.284),
                (100, 1.285),
                (92, 1.095),
            ],
            [(145, 0.614), (150, 0.259), upper[5], upper[6], (192, 0.45), (173, 0.658)],
            [
                (141, 0.791),
                (145, 0.614),
                (173, 0.658),
                (192, 0.45),
                (203, 0.601),
                (197, 0.975),
                (179, 1.19),
                (161, 0.945),
            ],
            [(141, 1.284), (161, 0.945), (179, 1.19), (184, pi / 2), (164, pi / 2)],
            [(179, 1.19), (197, 0.975), (218, 0.986), (224, pi / 2), (184, pi / 2)],
            [upper[6], upper[7], (213, 0.35), (203, 0.601), (192, 0.45)],
            [upper[7], upper[8], (233, 0.43), (224, 0.652), (213, 0.35)],
            [
                (218, 0.986),
                (224, 0.652),
                (233, 0.43),
                (241, 0.677),
                (239, pi / 2),
                (224, pi / 2),
            ],
        ]:
            facet(work, at, s, polygon, 1.97)
        # Over the nape the tiles grow smaller, the edges fade and the
        # middle row keys into its neighbour across the centreline.
        band = [
            (40, -0.42),
            (37, -0.13),
            (37, 0.26),
            (25, 0.551),
            (19, 0.954),
            (31, 1.21),
            (28, pi / 2),
        ]
        facet(work, at, s, [(25, 0.551), (45, 0.743), (19, 0.954)], 1.93)
        for i, controls in enumerate(
            (
                [
                    (13, -0.582),
                    (4, -0.241),
                    (11, 0.083),
                    (-5, 0.334),
                    (-9, 0.719),
                    (-5, 1.124),
                    (-14, pi / 2),
                ],
                [
                    (-29, -0.59),
                    (-22, -0.236),
                    (-35, 0.164),
                    (-41, 0.465),
                    (-32, 0.786),
                    (-38, 1.23),
                    (-48, pi / 2),
                ],
                [
                    (-63, -0.672),
                    (-55, -0.17),
                    (-63, 0.218),
                    (-58, 0.571),
                    (-69, 0.932),
                    (-72, 1.209),
                    (-63, pi / 2),
                ],
                [
                    (-88, -0.714),
                    (-83, -0.173),
                    (-91, 0.106),
                    (-85, 0.466),
                    (-91, 0.824),
                    (-96, 1.172),
                    (-93, pi / 2),
                ],
                [
                    (-102, -0.82),
                    (-105, -0.321),
                    (-102, 0.067),
                    (-106, 0.483),
                    (-104, 0.806),
                    (-106, 1.109),
                    (-104, pi / 2),
                ],
            )
        ):
            ribbon(work, at, s, band, controls, 2.27 - 0.27 * i)
            band = controls
        ribbon(
            work,
            chin,
            s,
            [(f, -0.631) for f in (103, 126, 150, 174, 197, 214, 228, 237)],
            [(f, 0.519) for f in (108, 131, 155, 181, 202, 219, 231, 238)],
            1.25,
            compact=False,
        )
    forehead = [
        (81, pi / 2),
        (100, 1.285),
        (141, 1.284),
        (164, pi / 2),
        (141, pi - 1.284),
        (100, pi - 1.285),
    ]
    facet(work, at, 1, forehead, 2.17)


def ribbon(work, at, s, first, second, rise, *, compact=True):
    for i in range(len(first) - 1):
        facet(
            work,
            at,
            s,
            [first[i], first[i + 1], second[i + 1], second[i]],
            rise,
            compact=compact,
        )


def facet(work, at, s, polygon, rise, *, compact=False):
    """Round the corners of a plate and follow the curvature of the head."""
    count = len(polygon)
    origin = Vector((sum(f for f, t in polygon) / count, sum(t for f, t in polygon) / count))
    points = [Vector(p) for p in polygon]
    outline = []
    for i, p in enumerate(points):
        prev = points[i - 1]
        following = points[(i + 1) % count]
        outline.extend([p.lerp(prev, 0.156), p.lerp(origin, 0.068), p.lerp(following, 0.156)])
        if not compact:
            outline.append(p.lerp(following, 0.52))
    winding = sum(p.x * q.y - p.y * q.x for p, q in zip(points, points[1:] + points[:1]))
    rows = []
    for r, z in (
        (0.51, -0.89),
        (0.946, -0.45),
        (0.99, 0.16),
        (0.93, 0.58),
        (0.751, 0.899),
        (0.337, 1),
    ):
        if compact and z == -0.45:
            continue
        row = []
        for p in outline:
            f, t = origin.lerp(p, r)
            u = at(f, t + 0.03, s) - at(f, t - 0.03, s)
            v = at(f + 2, t, s) - at(f - 2, t, s)
            n = s * u.cross(v).normalized()
            row.append(at(f, t, s) + n * (z * rise))
        rows.append(row[::-1] if winding * s > 0 else row)
    close(work, rows)


def lobe(work, s, profile):
    # A gently folded membrane with a turned outer margin.
    rows = []
    for z, x, f, w, r, roll in spline(profile, 4):
        row = []
        for t in circle(26):
            u, v = cos(t), sin(t)
            curl = 0.39 * weight(u, -0.72, 0.199) - 0.285 * weight(u, 0.39, 0.29)
            y = x + r * (v + 0.53 * roll * u + curl)
            row.append((s * y, -f + w * u, z))
        rows.append(row if s > 0 else row[::-1])
    close(work, rows)


def rooster(work, at, throat):
    plumage(work, throat)
    # A shallow serration near the brow rises to a longer rear lappet.
    comb = [
        (-145, 2, 352, 358),
        (-136, 7, 343, 369),
        (-113, 13, 333, 382),
        (-95, 17, 325, 399),
        (-81, 17, 318, 411),
        (-67, 18, 319, 404),
        (-55, 19, 327, 429),
        (-45, 20, 329, 435),
        (-32, 21, 329, 420),
        (-14, 21, 326, 443),
        (-4, 20, 324, 440),
        (5, 20, 323, 417),
        (18, 19, 325, 431),
        (28, 18, 326, 428),
        (38, 17, 324, 408),
        (55, 17, 323, 421),
        (62, 16, 320, 418),
        (70, 16, 316, 399),
        (83, 15, 310, 399),
        (94, 14, 302, 388),
        (111, 11, 295, 357),
        (129, 7, 291, 323),
        (138, 2, 297, 305),
    ]
    rows = []
    for f, w, low, top in spline(comb, 4):
        row = []
        for t in circle(28):
            u, h = sin(t), -cos(t)
            q = (1 + h) * 0.5
            ridge = 0.124 * weight(h, 0.36, 0.19) + 0.041 * sin(f * 0.16 + h * 0.6)
            bend = 6.11 * q * sin(f * 0.035 + q * 0.78)
            x = bend + w * u * (1 - 0.267 * h + ridge)
            row.append((x, -f + (q - 0.4) * 23, low + q * (top - low)))
        rows.append(row)
    close(work, rows)
    for s in (-1, 1):
        lobe(
            work,
            s,
            [
                (193, 36, 104, 21, 9, 0.21),
                (171, 41, 113, 33, 13, 0.43),
                (145, 44, 113, 41, 15, 0.83),
                (116, 43, 104, 39, 15, 0.65),
                (95, 38, 96, 26, 11, 0.17),
                (86, 35, 92, 13, 7, -0.09),
                (83, 34, 89, 2, 2, -0.16),
            ],
        )
        lobe(
            work,
            s,
            [
                (264, 83, 48, 9, 6, 0.31),
                (236, 96, 42, 22, 13, 0.49),
                (214, 102, 37, 27, 13, 0.65),
                (196, 102, 31, 21, 12, 0.79),
                (181, 99, 24, 11, 7, 0.96),
                (175, 98, 21, 2, 2, 1.0),
            ],
        )
        mark(
            work,
            at,
            s,
            [
                (211, -0.396, 0.22),
                (195, -0.481, 1.39),
                (161, -0.56, 2.48),
                (135, -0.603, 3.18),
                (113, -0.59, 2.86),
                (88, -0.47, 0.41),
            ],
            steps=4,
            sides=9,
        )
        mark(
            work,
            at,
            s,
            [
                (158, 0.53, 0.39),
                (143, 0.59, 1.2),
                (126, 0.575, 1.95),
                (116, 0.399, 2.39),
                (109, 0.17, 1.25),
                (106, 0.05, 0.21),
            ],
            steps=4,
        )
        mark(
            work,
            at,
            s,
            [
                (104, 0.11, 0.22),
                (97, 0.32, 2.87),
                (84, 0.59, 3.42),
                (59, 0.611, 3.06),
                (34, 0.493, 1.5),
                (27, 0.39, 0.42),
            ],
            steps=4,
        )


def plumage(work, throat):
    """Stagger the rows and turn the central ribs backwards round the nape."""
    skin = BVHTree.FromPolygons(work.verts, work.faces)

    def contour(a, z):
        blend = min(1, max(0, (z - 134) / 58)) * min(1, max(0, (1.03 - cos(a)) / 0.92))
        if blend:
            base = Vector((0, max(7, 43 - z * 0.196), z))
            n = Vector((sin(a), -cos(a), 0))
            hit = skin.ray_cast(base + n * 235, -n, 240)[0]
            if hit:
                if z >= 198:
                    return hit
                return throat(z, a).lerp(hit, blend)
        return throat(z, a)

    cross = [
        (1, 0),
        (0.93, 0.47),
        (0.62, 0.86),
        (0.31, 0.98),
        (0.137, 0.84),
        (0.071, 1.17),
        (0, 1.41),
        (-0.071, 1.17),
        (-0.137, 0.84),
        (-0.31, 0.98),
        (-0.62, 0.86),
        (-0.93, 0.47),
        (-1, 0),
        (-0.71, -0.62),
        (0, -0.92),
        (0.71, -0.62),
    ]
    for tier, (count, da, high, low, width, crest) in enumerate(
        [
            (21, tau / 21, 169, 17, 19, 7.4),
            (16, 0.274, 229, 81, 20, 10.4),
            (13, 0.287, 287, 151, 21, 13.7),
            (11, 0.301, 348, 217, 21.6, 16.7),
            (10, 0.297, 364, 286, 16.7, 12.6),
        ]
    ):
        for index in range(count):
            a0 = pi + da * (index - (count - 1) / 2)
            # Lift the tips clear of the collar. Slightly shorter plumes
            # on the front keep the earlobes and wattles legible.
            root = high + 5 * cos(7 * a0) - 10 * max(0, cos(a0)) - 2 * tier * max(0, -cos(a0))
            tip = low + 8 * cos(8 * a0) + 8 * sin(3 * a0) + 16 * max(0, cos(a0))
            angles = []
            centres = []
            for i in range(25):
                q = i / 24
                z = root + (tip - root) * q
                drift = 0.301 + 0.137 * sin(2.5 * a0) if tier > 0 else 0.126
                a = a0 + drift * sin(a0) * (q - 0.079 * sin(pi * q * 2)) + 0.05 * cos(4 * a0) * q
                angles.append(a)
                centres.append(contour(a, z))
            # Bridge the natural step between skull and throat.
            for _ in range(5):
                centres = (
                    [centres[0]]
                    + [
                        p * 0.41 + (centres[i - 1] + centres[i + 1]) * 0.295
                        for i, p in enumerate(centres[1:-1], 1)
                    ]
                    + [centres[-1]]
                )
            rows = []
            for i, (p, a) in enumerate(zip(centres, angles)):
                q = i / 24
                t = 0.013 + 0.981 * q
                n = Vector((sin(a), -cos(a), 0))
                u = Vector((cos(a), sin(a), 0))
                span = width * (sin(pi * t**0.73) ** 0.76)
                step = sin(pi * t) ** 0.48
                shaft = -6.58 * exp(-q * 9) + crest * q**1.7 + 0.43 * step
                row = []
                for x, y in cross:
                    vane = cos(tau * (q - 0.131 * abs(x)) * 6.35) * max(0, y) * min(1, 4 * abs(x))
                    bow = -0.0087 * (span * x) ** 2
                    d = shaft + bow + step * (3.74 * y + 0.76 * vane)
                    row.append(p + u * (x * span) + n * d)
                rows.append(row)
            close(work, rows)


def dragon(work, at):
    # Both margins turn upwards at the corner of the mouth, under a pair
    # of much longer, forward whiskers.
    double(
        work,
        [
            (0, -277, 191, 9, 11),
            (22, -275, 189, 10, 10),
            (51, -264, 184, 14, 15),
            (74, -244, 175, 16, 15),
            (89, -218, 162, 13, 12),
            (88, -195, 158, 12, 13),
            (91, -174, 151, 16, 14),
            (96, -148, 145, 18, 17),
            (108, -128, 151, 18, 19),
            (116, -102, 164, 16, 13),
            (101, -80, 190, 7, 7),
        ],
        sides=18,
        steps=4,
    )
    double(
        work,
        [
            (0, -238, 105, 8.4, 9),
            (23, -235, 104, 9, 9),
            (48, -226, 101, 11, 10),
            (68, -212, 104, 11, 10),
            (76, -192, 108, 13, 12),
            (83, -173, 117, 14, 13),
            (87, -146, 125, 16, 14),
            (91, -123, 137, 13, 11),
            (79, -86, 145, 7, 7),
        ],
        sides=16,
        steps=4,
    )
    for s in (-1, 1):

        def sweep_side(path, side=s, **options):
            sweep(work, [(side * x, *rest) for x, *rest in path], **options)

        # A narrow, bifurcated antler opens out of a fluted root.
        sweep_side(
            [
                (61, 2, 296, 27, 27),
                (76, 15, 338, 26, 24),
                (84, 33, 378, 20, 21),
                (94, 51, 408, 17, 17),
                (108, 76, 435, 16, 14),
                (120, 107, 454, 14, 13),
                (128, 131, 475, 11, 10),
                (132, 142, 497, 6, 6),
                (130, 146, 505, 0.8, 0.8),
            ],
            sides=19,
            steps=6,
            rib=6,
            channels=0.061,
        )
        sweep_side(
            [
                (87, 40, 387, 13),
                (105, 39, 418, 15),
                (127, 32, 441, 12),
                (139, 26, 463, 8),
                (141, 28, 482, 2),
                (140, 30, 486, 0.73),
            ],
            sides=16,
            steps=5,
            channels=0.049,
        )
        pinna(
            work,
            s,
            [
                (104, -9, 274, 18, 8, -0.12),
                (136, 4, 271, 28, 19, -0.29),
                (158, 22, 279, 35, 22, 0.02),
                (175, 51, 298, 34, 19, 0.22),
                (185, 80, 320, 26, 14, 0.39),
                (190, 103, 338, 13, 8, 0.49),
                (191, 117, 353, 1.5, 1.1, 0.61),
            ],
        )
        # The brow opens into two sweeps, with a short turn on its inner edge.
        sweep_side(
            [
                (33, -124, 257, 10, 8),
                (49, -141, 266, 13, 16),
                (67, -142, 283, 15, 15),
                (80, -124, 305, 17, 18),
                (98, -92, 321, 22, 19),
                (116, -57, 325, 21, 17),
                (126, -24, 321, 15, 13),
                (130, 4, 334, 12, 11),
                (122, 23, 353, 6, 6),
                (107, 34, 361, 0.74, 0.74),
            ],
            across=(s * 0.7, 0.25, 0.48),
            steps=5,
            sides=20,
            channels=0.094,
        )
        sweep_side(
            [
                (64, -127, 275, 6, 8),
                (82, -123, 294, 11, 11),
                (104, -95, 309, 14, 11),
                (120, -67, 312, 12, 10),
                (134, -44, 306, 9, 7),
                (149, -29, 315, 6, 5),
                (154, -23, 331, 0.75, 0.75),
            ],
            across=(0, 0, 1),
            steps=4,
            sides=17,
            channels=0.132,
        )
        # A broken edge on the nasal bridge, opening into a fleshy curl.
        sweep_side(
            [
                (14, -248, 228, 7, 9),
                (27, -241, 252, 16, 12),
                (41, -228, 269, 19, 14),
                (63, -212, 273, 15, 13),
                (83, -201, 254, 12, 10),
                (90, -185, 245, 4, 4),
            ],
            across=(1, 0, 0),
            sides=16,
            steps=5,
        )
        sweep_side(
            [
                (57, -244, 185, 12),
                (58, -246, 163, 11),
                (56, -244, 142, 8.2),
                (52, -238, 124, 4.1),
                (48, -231, 116, 0.76),
            ],
            sides=16,
            steps=4,
            tint="bronze",
        )
        sweep_side(
            [
                (72, -197, 114, 10),
                (73, -200, 127, 9.1),
                (73, -205, 138, 6.4),
                (69, -213, 148, 0.83),
            ],
            sides=14,
            tint="bronze",
        )
        # Leave a thin line of daylight inside the curling whisker.
        sweep_side(
            [
                (77, -241, 237, 13),
                (102, -243, 221, 9.5),
                (123, -227, 192, 7.2),
                (143, -203, 168, 6.1),
                (159, -175, 161, 5.9),
                (177, -144, 173, 5.7),
                (195, -113, 177, 5.1),
                (211, -89, 160, 4.6),
                (218, -80, 135, 3.91),
                (214, -91, 113, 3.21),
                (201, -110, 114, 2.42),
                (197, -116, 127, 1.82),
                (203, -110, 140, 0.72),
            ],
            sides=14,
            steps=6,
            tint="bronze",
        )
        # A short scroll below the eye breaks the much longer lines of the mane.
        sweep_side(
            [
                (86, -113, 225, 9),
                (113, -112, 219, 18),
                (135, -99, 206, 13),
                (139, -99, 185, 10),
                (126, -113, 178, 7),
                (118, -124, 188, 5),
                (122, -129, 198, 2),
                (129, -126, 202, 0.71),
            ],
            across=(0, 0, 1),
            sides=14,
            steps=4,
            channels=0.083,
        )
        sweep_side(
            [
                (104, -34, 268, 13, 9),
                (136, -14, 256, 16, 12),
                (161, 6, 260, 10, 9),
                (177, 30, 281, 6, 6),
                (180, 55, 304, 0.47, 0.46),
            ],
            across=(0, 0, 1),
            sides=14,
            steps=4,
        )
        for lock in (
            [
                (87, -67, 245, 11),
                (116, -67, 251, 16),
                (144, -35, 243, 16),
                (159, -6, 255, 12),
                (168, 18, 273, 7),
                (169, 40, 301, 0.56),
            ],
            [
                (93, -77, 233, 11),
                (132, -62, 227, 18),
                (161, -30, 219, 21),
                (173, 6, 225, 17),
                (178, 31, 247, 14),
                (190, 57, 253, 8),
                (205, 73, 247, 0.57),
            ],
            [
                (97, -81, 221, 10),
                (135, -74, 206, 21),
                (159, -42, 192, 21),
                (177, 12, 181, 16),
                (190, 62, 185, 12),
                (191, 104, 213, 8),
                (180, 134, 221, 0.61),
            ],
            [
                (98, -91, 182, 11),
                (133, -73, 181, 22),
                (158, -29, 166, 23),
                (173, 18, 152, 19),
                (179, 52, 144, 15),
                (188, 80, 157, 11),
                (191, 91, 178, 7),
                (201, 97, 191, 0.56),
            ],
            [
                (98, -99, 181, 14),
                (128, -71, 154, 19),
                (151, -24, 135, 19),
                (161, 19, 120, 16),
                (171, 50, 94, 14),
                (167, 79, 81, 10),
                (155, 110, 92, 6),
                (151, 129, 114, 0.51),
            ],
            [
                (91, -105, 161, 13),
                (120, -75, 136, 18),
                (135, -46, 111, 19),
                (147, -14, 102, 17),
                (148, 17, 87, 13),
                (162, 37, 77, 7),
                (181, 42, 85, 0.67),
            ],
            [
                (108, -32, 210, 11),
                (141, 14, 205, 18),
                (160, 47, 218, 14),
                (173, 77, 238, 10),
                (186, 104, 261, 7),
                (195, 107, 282, 0.64),
            ],
            [
                (129, 12, 160, 13),
                (152, 44, 152, 17),
                (164, 79, 133, 14),
                (166, 113, 125, 11),
                (164, 146, 135, 7),
                (172, 163, 150, 0.6),
            ],
        ):
            sweep_side(lock, across=(0, 0, 1), sides=22, steps=3, channels=0.126, incised=True)
        for lock in (
            [
                (22, -9, 324, 14),
                (32, 24, 349, 19),
                (43, 84, 334, 22),
                (45, 129, 296, 21),
                (36, 166, 249, 17),
                (33, 189, 232, 11),
                (38, 207, 237, 6),
                (47, 218, 252, 0.62),
            ],
            [
                (51, 14, 319, 14),
                (76, 75, 325, 23),
                (87, 116, 304, 23),
                (88, 161, 274, 18),
                (91, 192, 279, 12),
                (83, 214, 302, 6),
                (87, 222, 315, 0.61),
            ],
            [
                (64, 21, 288, 21),
                (105, 66, 304, 26),
                (116, 111, 276, 24),
                (118, 153, 232, 19),
                (111, 191, 211, 13),
                (98, 208, 221, 6),
                (96, 213, 235, 0.54),
            ],
            [
                (108, 15, 249, 19),
                (143, 58, 245, 24),
                (145, 103, 217, 22),
                (133, 138, 183, 15),
                (135, 165, 174, 10),
                (151, 188, 191, 0.6),
            ],
            [
                (12, 121, 241, 19),
                (29, 156, 213, 24),
                (43, 162, 174, 23),
                (61, 161, 146, 17),
                (78, 176, 140, 12),
                (84, 196, 150, 6),
                (84, 206, 164, 0.62),
            ],
            [
                (65, 95, 225, 19),
                (82, 131, 202, 24),
                (95, 141, 162, 21),
                (111, 139, 138, 14),
                (132, 144, 127, 9),
                (154, 163, 137, 0.68),
            ],
        ):
            sweep_side(lock, sides=22, steps=3, channels=0.117, incised=True)
        for lock in (
            [
                (19, -198, 83, 14),
                (22, -203, 56, 19),
                (24, -192, 29, 16),
                (25, -164, 13, 11),
                (14, -148, -4, 9),
                (8, -156, -25, 6),
                (15, -178, -32, 0.69),
            ],
            [
                (42, -197, 88, 11),
                (51, -191, 61, 17),
                (57, -172, 45, 14),
                (65, -148, 32, 11),
                (69, -139, 13, 8),
                (62, -147, 1, 4),
                (53, -164, -3, 0.45),
            ],
            [
                (70, -157, 89, 14),
                (83, -142, 62, 14),
                (98, -115, 48, 11),
                (104, -90, 44, 8),
                (115, -71, 54, 5),
                (134, -67, 69, 0.63),
            ],
        ):
            sweep_side(lock, sides=17, steps=4, channels=0.126)
    sweep(
        work,
        [
            (0, -7, 326, 18),
            (0, 28, 355, 25),
            (0, 80, 351, 26),
            (0, 121, 321, 23),
            (0, 153, 287, 18),
            (0, 176, 276, 12),
            (0, 204, 292, 7),
            (0, 214, 317, 0.55),
        ],
        sides=20,
        steps=5,
        channels=0.113,
    )
    sweep(
        work,
        [
            (0, -198, 79, 23, 19),
            (0, -214, 48, 22, 19),
            (0, -194, 17, 19, 17),
            (0, -166, -3, 15, 15),
            (0, -170, -26, 10, 10),
            (0, -193, -37, 7, 7),
            (0, -211, -30, 0.56, 0.52),
        ],
        sides=19,
        steps=4,
        channels=0.129,
    )
    sweep(
        work,
        [
            (0, 111, 211, 17),
            (0, 147, 205, 21),
            (0, 166, 181, 22),
            (0, 173, 155, 19),
            (0, 174, 136, 14),
            (0, 184, 121, 10),
            (0, 199, 117, 6),
            (0, 213, 127, 0.72),
        ],
        sides=18,
        steps=4,
        channels=0.11,
    )
