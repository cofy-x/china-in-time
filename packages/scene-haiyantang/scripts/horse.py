"""Parametric cast horse head. Local modelling dimensions below are in mm.

Observations and limits of the three photographic views in docs/blender/horse.md.
Every section, including the integrated lids and nostrils, stays editable.
"""

import itertools
from math import atan2, cos, exp, pi, sin, tau

from mathutils import Vector
from mathutils.bvhtree import BVHTree
from sculpture import Carving, circle, spline

# Transverse sections from poll to muzzle, measured forward from the local
# origin. Half-width, crown and underside are independent of the mouth axis.
PROFILE = (
    (-177, 4, 242, 232),
    (-170, 41, 286, 189),
    (-145, 77, 329, 131),
    (-116, 95, 361, 107),
    (-78, 108, 377, 94),
    (-42, 112, 385, 90),
    (-5, 112, 385, 99),
    (31, 106, 373, 116),
    (56, 95, 361, 125),
    (78, 85, 348, 119),
    (99, 77, 336, 119),
    (120, 70, 321, 117),
    (143, 65, 303, 113),
    (167, 61, 284, 111),
    (193, 60, 266, 117),
    (214, 62, 252, 128),
    (231, 62, 241, 137),
    (249, 59, 231, 139),
    (267, 57, 221, 137),
    (284, 55, 210, 140),
    (299, 49, 198, 143),
    (309, 39, 186, 146),
    (314, 24, 176, 150),
    (316, 8, 165, 153),
    (316.3, 1.6, 160, 158),
)


def bell(x):
    return exp(-x * x)


def cheek(section, a):
    f, width, top, underside = section
    t = cos(a)
    z = underside + (top - underside) * (0.5 + 0.5 * t)
    # Orbital arch, temporal hollow, cheek ridge, maxillary hollow and lip.
    x = width * (1 - 0.055 * t + 0.046 * t * t)
    x += 12 * bell((f - 63) / 49) * bell((z - 308 + 0.17 * (f - 76)) / 24)
    x -= 4.8 * bell((f - 85) / 46) * bell((z - 270 + 0.21 * (f - 78)) / 19)
    x += 5 * bell((f - 60) / 61) * bell((z - 232 + 0.43 * (f - 76)) / 19)
    x -= 6 * bell((f - 157) / 71) * bell((z - 191 + 0.34 * (f - 139)) / 28)
    x += 5.5 * bell((f - 182) / 52) * bell((z - 153) / 32)
    x += 4.4 * bell((f - 236) / 32) * bell((z - 163 + 0.34 * (f - 212)) / 14)
    x -= 4.9 * bell((f - 251) / 19) * bell((z - 186) / 14)
    z -= 12 * bell((f - 181) / 88) * bell((t + 0.67) / 0.3) * max(0, -t) * (1 + t)
    # A broad central nasal plane with slightly raised borders.
    z += 3.4 * bell((abs(sin(a)) - 0.48) / 0.16) * bell((f - 159) / 81) * max(0, t)
    return Vector((x * sin(a), -f, z))


def socket(phi, eye):
    """Cross the arch, the two folds of a lid and its plain convex globe.
    The second profile rolls right into the hollow of the nostril.
    """
    u, v = cos(phi), sin(phi)
    if eye:
        upper = max(0, v)
        taper = v * (1 - 0.25 * u * u)
        # Radii are relative to the line of contact of the two cast surfaces.
        for r, height, lift in [
            (1.54, -4.3, 2.3),
            (1.34, -4.7, 1.6),
            (1.24, -5.0, 1.8),
            (1.18, -4.8, 2.5),
            (1.11, -3.5, 3.4),
            (1.055, -3.1, 3.3),
            (1.012, -3.9, 1.75),
            (0.98, -5.8, 0.36),
            (0.948, -5.9, 0.31),
            (0.884, -4.2, 0.31),
            (0.78, -2.7, 0.2),
            (0.63, -0.61, 0.13),
            (0.46, 0.95, 0),
            (0.29, 2, 0),
            (0.14, 2.47, 0),
            (0.042, 2.63, 0),
        ]:
            x = u * 20.2 * r
            z = 16.8 * taper * r + u * r * 0.6 + 0.74 * v * v * r
            tail = max(0, r - 0.81) * max(-u, 0) ** 6
            yield (
                x - 11 * tail,
                z - 11 * tail,
                height + upper * lift - 0.68 * u * u * r + 1.7 * tail,
            )
    else:
        for r, h in [
            (1.33, -4.4),
            (1.22, -2.4),
            (1.12, 1.4),
            (1.02, 5.1),
            (0.925, 6.9),
            (0.833, 7.1),
            (0.755, 6.2),
            (0.690, 4.1),
            (0.64, 2.1),
            (0.596, 0.38),
            (0.554, -0.45),
            (0.492, 0.12),
            (0.415, -2.8),
            (0.37, -8.7),
            (0.34, -14),
            (0.27, -17),
            (0.11, -18),
        ]:
            yield 21.3 * u * r, 11.9 * r * v * (1 - 0.24 * u), h + 2.7 * u * r * r - 0.4 * v * r


def patch(mesh, edge, eye, side, surface):
    if eye:
        center = Vector((87, -74, 273))
        normal, along = Vector((0.82, -0.57, 0.02)), Vector((0, -1, 0))
    else:
        center = Vector((41, -270, 203))
        normal, along = Vector((0.51, -0.61, 0.61)), Vector((-0.16, -0.79, -0.59))
    n = normal.normalized()
    v = along.cross(n).normalized()
    u = n.cross(v)
    columns = []
    for index in edge:
        outer = Vector(mesh.verts[index])
        outer.x *= side
        a = atan2((outer - center).dot(v) * (1.2 if eye else 1.5), (outer - center).dot(u))
        ring = []

        def project(p, weight):
            hit = surface.ray_cast(p + 100 * n, -n)[0]
            return p.lerp(hit, weight) if hit else p

        weights = (0.95, 0.71, 0.52, 0.35, 0.19, 0.1) if eye else (0.86, 0.59, 0.22, 0.14, 0.07)
        for i, (x, y, d) in enumerate(socket(a, eye)):
            p = center + u * x + v * y + n * d
            ring.append(project(p, weights[i]) if i < len(weights) else p)
        blend = [project(outer.lerp(ring[0], w), 1) for w in (0.2, 0.4, 0.6, 0.8)]
        col = [index]
        for k, p in enumerate([*blend, *ring]):
            if eye and k < 11:
                x, y = (p - center).dot(u), (p - center).dot(v)
                tail = bell((x + 29) / 9.5) * bell((y + 5 + 0.12 * (x + 31)) / 3.8)
                p += n * (4.7 * tail - 2 * bell((x + 29) / 9.7) * bell((y + 1) / 3.4))
            col.append(len(mesh.verts))
            mesh.verts.append((p.x * side, p.y, p.z))
        columns.append(col)
    for a, b in zip(columns, columns[1:] + columns[:1]):
        for i in range(len(a) - 1):
            q = (a[i], b[i], b[i + 1], a[i + 1])
            mesh.faces.append(q if side > 0 else q[::-1])
            mesh.surfaces.append(("dark" if not eye and i > 15 else mesh.material, True))
    cap = tuple(col[-1] for col in columns)
    mesh.faces.append(cap if side > 0 else cap[::-1])
    mesh.surfaces.append((mesh.material if eye else "dark", True))


def skull(mesh):
    """Turn four windows in the section grid into continuous radial surfaces.
    Shared boundary indices leave neither floating lids nor caps across the nares.
    """
    n = 72
    start = len(mesh.verts)
    first = len(mesh.faces)
    rows = spline(PROFILE, 3)
    mesh.strip([[cheek(row, -a) for a in circle(n)] for row in rows])
    surface = BVHTree.FromPolygons(mesh.verts, mesh.faces)
    omit = set()
    patches = []
    for side in (-1, 1):
        for eye, i, end_x, j, h in [(True, 21, 33, 8, 21), (False, 46, 61, 3, 16)]:
            loop = (
                [(x, j) for x in range(i, end_x)]
                + [(end_x, y) for y in range(j, h)]
                + [(x, h) for x in range(end_x, i, -1)]
                + [(i, y) for y in range(h, j, -1)]
            )
            edge = [start + n * x + (-y * side) % n for x, y in loop]
            patches.append((edge, eye, side))
            for x in range(i, end_x):
                omit.update(first + n * x + (y if side < 0 else n - y - 1) for y in range(j, h))
    throat(mesh, n, start, first, omit)
    mouth(mesh, n, start, first, omit)
    mesh.faces = [f for i, f in enumerate(mesh.faces) if i not in omit]
    mesh.surfaces = [s for i, s in enumerate(mesh.surfaces) if i not in omit]
    for edge, eye, side in patches:
        patch(mesh, edge, eye, side, surface)
    # Drop regular grid vertices hidden by the four inset surfaces.
    keep = sorted({i for face in mesh.faces for i in face})
    lookup = {old: new for new, old in enumerate(keep)}
    mesh.verts = [mesh.verts[i] for i in keep]
    mesh.faces = [tuple(lookup[i] for i in face) for face in mesh.faces]


def throat(mesh, n, start, first, omit):
    # Replace the lower grid of the cranium by the actual throat. Carry
    # the side planes around the jaw, then round into the stone collar.
    i, end_x, j, h = 6, 30, 22, 50
    for x in range(i, end_x):
        omit.update(first + n * x + y for y in range(j, h))
    loop = (
        [(i, y) for y in range(j, h)]
        + [(x, h) for x in range(i, end_x)]
        + [(end_x, y) for y in range(h, j, -1)]
        + [(x, j) for x in range(end_x, i, -1)]
    )
    columns = []
    for x, y in loop:
        idx = start + x * n + y
        p = Vector(mesh.verts[idx])
        a = atan2(p.x * 0.011, (35 - p.y) * 0.008)
        s, t = sin(a), cos(a)
        axis = Vector((s, -t, 0))
        shoulder = Vector((99 * s, 45 - 120 * t, 72))
        q = p - Vector((s * 6, -t * 6, (p.z - 72) * 0.37))
        r = shoulder + Vector((s * 6, -t * 4, (p.z - 72) * 0.37))
        column = [idx]
        for k in range(1, 13):
            b = k / 12
            u = 1 - b
            pt = p * u**3 + q * (3 * u * u * b) + r * (3 * b * b * u) + shoulder * b**3
            pt += axis * bell((b - 0.39) / 0.24) * (5 + 2 * s * s)
            column.append(len(mesh.verts))
            mesh.verts.append(pt)
        for z, w, f, d in [
            (57, 98, 46, 123),
            (35, 99, 44, 123),
            (18, 100, 40, 123),
            (-2, 101, 39, 124),
            (-19, 101, 40, 124),
        ]:
            column.append(len(mesh.verts))
            mesh.verts.append((w * s, f - d * t, z))
        columns.append(column)
    for a, b in zip(columns, columns[1:] + columns[:1]):
        for i in range(len(a) - 1):
            mesh.faces.append((a[i], b[i], b[i + 1], a[i + 1]))
            mesh.surfaces.append((mesh.material, True))
    mesh.faces.append(tuple(q[-1] for q in columns))
    mesh.surfaces.append((mesh.material, False))


def mouth(mesh, n, start, first, omit):
    # Register the rounded lips and throat of the jet on the same vertices as
    # the underside of the skull. Each sagittal contour recedes into the
    # mouth, crosses the lower gum and sweeps round the chin to the neck.
    rear, front, left, right = 33, 57, 22, 50
    for i in range(rear, front):
        omit.update(first + i * n + j for j in range(left, right))
    outline = [
        (284, 140),
        (271, 137),
        (259, 136),
        (242, 135),
        (222, 132),
        (209, 125),
        (209, 117),
        (219, 112),
        (230, 110),
        (239, 106),
        (243, 99),
        (251, 91),
        (259, 90),
        (268, 91),
        (274, 89),
        (277, 84),
        (276, 78),
        (268, 72),
        (249, 68),
        (225, 71),
        (202, 79),
        (181, 89),
        (159, 101),
        (140, 110),
        (120, 117),
    ]
    # Sample twice between the original cheek rings. Fan back into the
    # existing boundary at the sides and both ends of the opening.
    grid = []
    outline = spline(outline, 2)
    edge = spline([mesh.verts[start + n * i + right] for i in range(front, rear - 1, -1)], 2)
    for j in range(left * 2, right * 2 + 1):
        a = pi * j / n - pi
        t = sin(a) / sin(pi - tau * left / n)
        weight = (1 - cos(a)) / (1 + cos(tau * left / n))
        row = []
        for r, (f, z) in enumerate(outline):
            if r in (0, len(outline) - 1) or j in (left * 2, right * 2):
                row.append(start + n * (front - r // 2) + j // 2)
                continue
            k = r * 0.5
            width, side, h = edge[r]
            w = weight**1.57
            lift = z + (h - z) * w
            depth = f + (-side - f) * w
            x = t * (57.5 + (width - 57.5) * max(0, 1 - k * 0.27, 1 - (24 - k) * 0.18))
            depth -= 14 * bell((k - 5.6) / 3.4) * sin(t * pi) ** 2
            # Turn the lip inward around a shallow folded surface. Keep it
            # clear of the jet without assuming a particular dentition.
            lift += 3.1 * bell((k - 12.6) / 1.3) * sin(t * pi) ** 2
            lift -= 2.7 * bell((k - 2.1) / 1.4) * sin(t * pi) ** 2
            depth += 2.3 * bell((k - 13.4) / 1.5) * sin(t * pi) ** 2
            fold = bell((k - 9.1) / 1.18) * max(0, 1 - t * t) ** 0.64
            lobe = cos(8 * pi * t + 0.45 * sin(12 * t))
            lift += (0.72 + 0.32 * lobe) * fold
            depth += (1.3 + 0.56 * lobe) * fold
            x += 1.6 * bell((k - 12.7) / 1.4) * sin(t * pi)
            x -= 1.4 * bell((k - 5.9) / 2.4) * sin(t * pi)
            row.append(len(mesh.verts))
            mesh.verts.append((x, -depth, lift))
        grid.append(row)
    for j, (a, b) in enumerate(itertools.pairwise(grid)):
        for k in range(len(a) - 1):
            quad = tuple(dict.fromkeys((a[k], a[k + 1], b[k + 1], b[k])))
            if len(quad) > 2:
                mesh.faces.append(quad)
                dark = 8 <= k < 20 and 9 <= j < 47
                mesh.surfaces.append(("dark" if dark else mesh.material, True))


def pinna(mesh, side):
    path = spline(
        [
            (66, -9, 343, 13, 22),
            (88, 6, 341, 15, 25),
            (106, 20, 340, 14, 23),
            (117, 40, 335, 13, 21),
            (122, 65, 333, 15, 21),
            (126, 87, 335, 16, 23),
            (127, 101, 338, 16, 23),
            (127, 112, 341, 14, 19),
            (128, 119, 344, 9, 12),
            (129, 122, 346, 2, 2.5),
        ],
        3,
    )
    profile = [
        (-0.40, 0.0),
        (-0.33, 0.31),
        (-0.11, 0.56),
        (0.28, 0.74),
        (0.60, 0.80),
        (0.79, 0.85),
        (0.86, 0.92),
        (0.80, 0.99),
        (0.61, 1.04),
        (0.31, 1.05),
        (-0.08, 1),
        (-0.52, 0.83),
        (-0.84, 0.56),
        (-0.98, 0.19),
        (-0.95, -0.21),
        (-0.72, -0.60),
        (-0.41, -0.87),
        (-0.06, -0.98),
        (0.33, -0.97),
        (0.68, -0.90),
        (0.84, -0.81),
        (0.82, -0.73),
        (0.67, -0.67),
        (0.44, -0.64),
        (0.15, -0.59),
        (-0.13, -0.49),
        (-0.32, -0.26),
    ]
    axis = Vector((0.44, 1, -0.06)).normalized()
    rows = []
    for x, y, z, w, h in path:
        v = axis.cross(Vector((1, 0, 0.24 + 0.003 * y))).normalized()
        u = v.cross(axis)
        row = []
        for d, k in profile:
            p = Vector((x, y, z)) + u * w * d + v * h * k
            row.append((p.x * side, p.y, p.z))
        rows.append(row if side > 0 else row[::-1])
    mesh.strip(rows)


def ridges(count):
    # Model the convex ridges and broad shared root of a bundle together.
    # The three inward points are normally hidden inside the casting.
    for i in range(4 * count + 1):
        q = 1 - i / (2 * count)
        h = (0.68 - 0.27 * q * q) + 0.37 * sin(pi * i / 4) ** 2
        yield q, h if i and i < 4 * count else 0.08
    yield -0.79, -0.56
    yield 0, -0.91
    yield 0.79, -0.56


def forelock(mesh, surface):
    def drape(x, y):
        hit = surface.ray_cast((x, y, 490), (0, 0, -1))[0]
        if hit is None:
            raise ValueError(("forelock", x, y))
        return hit.z

    # Across the forehead a low underlayer carries higher transverse locks.
    # Successively offset their forks to break the regularity of the comb.
    def lock(path, n=3):
        rows = []
        for x, y, w, lift, d in spline(path, 3):
            row = []
            for q, r in ridges(n):
                u = x + w * q
                row.append((u, y, drape(u, y) + lift + d * r))
            rows.append(row)
        mesh.strip(rows)

    for s in (-1, 1):

        def wing(path, n=3, sign=s):
            lock([(sign * x, y, w, lift, d) for x, y, w, lift, d in path], n)

        wing(
            [
                (21, 38, 15, -2, 11),
                (57, 4, 24, 3, 12),
                (80, -19, 18, 5, 10),
                (78, -39, 15, 3, 10),
                (65, -54, 12, 3, 8),
                (58, -67, 8, 2, 6),
                (57, -77, 4, 0, 4),
                (55, -82, 1, -1, 1),
            ]
        )
        wing(
            [
                (10, 28, 21, -1, 9),
                (37, -9, 23, 4, 12),
                (58, -39, 21, 4, 10),
                (53, -59, 15, 5, 9),
                (39, -77, 14, 3, 8),
                (34, -89, 11, 1, 7),
                (39, -102, 7, 1, 5),
                (38, -109, 3, 1, 3),
                (38, -113, 1, -1, 1),
            ],
            4,
        )
        wing(
            [
                (22, 14, 23, 1, 11),
                (39, -19, 18, 9, 10),
                (44, -45, 17, 9, 11),
                (39, -61, 15, 8, 10),
                (21, -82, 15, 5, 9),
                (17, -100, 13, 4, 8),
                (21, -112, 10, 2, 6),
                (20, -120, 6, 1, 4),
                (22, -125, 1, -0.5, 1),
            ],
            4,
        )
        wing(
            [
                (29, -73, 7, 3, 6),
                (29, -89, 7, 4, 6),
                (30, -102, 5, 3, 5),
                (29, -110, 3, 1, 4),
                (33, -116, 1, 0, 1),
            ],
            2,
        )
        wing(
            [
                (53, -33, 11, 6, 7),
                (56, -53, 9, 6, 9),
                (49, -70, 7, 5, 6),
                (47, -82, 5, 1.5, 5),
                (46, -89, 1.3, -1, 1),
            ],
            2,
        )
    lock(
        [
            (-28, 26, 18, 3, 10),
            (-9, -5, 23, 6, 11),
            (11, -42, 24, 9, 11),
            (10, -67, 22, 10, 10),
            (0, -86, 17, 8, 10),
            (-3, -101, 16, 6, 8),
            (3, -115, 12, 4, 7),
            (7, -126, 7, 3, 6),
            (7, -133, 3, 1, 4),
            (10, -136, 0.9, -1, 1),
        ],
        4,
    )
    lock(
        [
            (7, 18, 12, 7, 8),
            (16, -9, 13, 11, 11),
            (21, -38, 13, 13, 10),
            (17, -59, 12, 14, 9),
            (7, -82, 9, 12, 9),
            (5, -99, 8, 7, 7),
            (10, -112, 3, 3, 5),
            (12, -120, 1.1, -0.5, 2),
        ],
        2,
    )
    lock(
        [
            (-45, 46, 11, 3, 7),
            (-33, 22, 16, 9, 10),
            (-29, -7, 17, 10, 11),
            (-24, -28, 14, 9, 9),
            (-15, -47, 8, 5, 8),
            (-19, -65, 3, 3, 4),
            (-17, -72, 0.9, 1, 1),
        ],
        3,
    )
    lock(
        [
            (-35, 14, 8, 7, 8),
            (-18, -17, 12, 10, 10),
            (-3, -45, 13, 13, 12),
            (0, -62, 11, 11, 10),
            (-8, -78, 9, 8, 9),
            (-9, -94, 8, 6, 6),
            (-4, -112, 7, 3, 6),
            (-6, -124, 3, 1, 4),
            (-4, -128, 0.9, -1, 1),
        ],
        3,
    )

    lock(
        [
            (24, 58, 12, 3, 5),
            (-1, 39, 15, 10, 10),
            (-21, 15, 15, 9, 11),
            (-27, -14, 14, 11, 10),
            (-24, -36, 11, 10, 10),
            (-15, -49, 10, 10, 8),
            (-12, -64, 7, 8, 7),
            (-18, -76, 5, 3, 5),
            (-14, -83, 1, 0, 1),
        ],
        3,
    )
    lock(
        [
            (-36, -11, 9, 8, 8),
            (-34, -30, 9, 10, 9),
            (-26, -47, 10, 11, 8),
            (-21, -65, 8, 9, 7),
            (-24, -83, 6, 6, 6),
            (-18, -94, 4, 4, 5),
            (-20, -100, 0.9, 1, 1),
        ],
        2,
    )
    for s in (-1, 1):
        lock(
            [
                (9 * s, -93, 4, 4.0, 5),
                (9 * s, -108, 5, 4.5, 5),
                (12 * s, -116, 4, 4.5, 4),
                (10 * s, -124, 3, 3, 3),
                (14 * s, -131 + s * 3, 0.7, 0, 0.7),
            ],
            1,
        )


def temple(mesh, surface, side):
    # Give each lock around the folded ear a different curvature.
    def lock(path, n=3):
        rows = []
        for y, z, w, lift, d in spline(path, 3):
            row = []
            for t, h in ridges(n):
                a = y + w * t
                hit = surface.ray_cast((270, a, z), (-1, 0, 0))[0]
                if hit is None:
                    raise ValueError(("temple", a, z))
                x = hit.x + lift + d * h
                row.append((side * x, a, z))
            rows.append(row if side > 0 else row[::-1])
        mesh.strip(rows)

    lock(
        [
            (24, 377, 15, -2, 10),
            (3, 369, 26, 5, 12),
            (-16, 352, 24, 8, 13),
            (-27, 335, 21, 6, 12),
            (-29, 316, 19, 5, 11),
            (-18, 296, 16, 4, 9),
            (-7, 278, 11, 2, 7),
            (-9, 260, 8, 2, 6),
            (-18, 244, 5, 1, 4),
            (-16, 232, 1, -1, 1),
        ],
        4,
    )
    lock(
        [
            (32, 374, 12, 5, 8),
            (10, 364, 18, 9, 11),
            (-9, 345, 15, 12, 13),
            (-11, 325, 16, 11, 11),
            (-7, 303, 15, 7, 9),
            (3, 287, 11, 4, 8),
            (6, 271, 7, 2, 6),
            (2, 257, 3, 1, 4),
            (5, 251, 1, -1, 1),
        ],
        3,
    )
    lock(
        [
            (-10, 372, 9, 3, 6),
            (-32, 354, 14, 7, 10),
            (-48, 336, 13, 6, 10),
            (-54, 323, 9, 5, 7),
            (-50, 310, 6, 4, 6),
            (-40, 301, 5, 2, 4),
            (-40, 294, 1, 0, 1),
        ],
        2,
    )
    lock(
        [
            (16, 364, 15, 4, 11),
            (9, 342, 20, 9, 13),
            (18, 321, 20, 12, 14),
            (39, 308, 19, 9, 11),
            (49, 289, 16, 7, 10),
            (42, 271, 15, 5, 8),
            (31, 255, 10, 2, 7),
            (31, 242, 7, 2, 5),
            (38, 233, 1, -1, 1),
        ],
        4,
    )


def rear_mane(mesh):
    # A common core supports the lifted hairs, tapering before the visible
    # ends. Follow the curvature of the nape with broad, offset cascades.
    levels = spline(
        [
            (81, 117, 128, 82),
            (96, 118, 121, 95),
            (122, 110, 115, 96),
            (159, 105, 111, 98),
            (201, 104, 102, 105),
            (247, 106, 91, 107),
            (292, 105, 74, 109),
            (328, 99, 60, 104),
            (358, 84, 47, 99),
            (375, 64, 50, 64),
            (386, 44, 34, 46),
            (393, 24, 16, 20),
            (396, 8, 9, 9),
        ],
        2,
    )
    core = []
    for z, w, y, d in levels:
        core.append([(w * sin(a), y - d * cos(a), z) for a in circle(40)])
    mesh.strip(core)
    for k in range(-5, 6):
        rowset = []
        n = 3 if k % 2 else 4
        for z, w, y, d in levels[1:]:
            phase = 0.67 * k + z * 0.034
            center = (
                0.32 * k
                + 0.13 * sin(phase)
                + 0.05 * sin(z * 0.055 + 0.91 * k)
                + 0.13 * bell((z - 362) / 40)
            )
            stop = 91 + 11 * sin(3 * k)
            taper = min(1, max(0.04, (z - stop) / 39), max(0.09, (397.2 - z) / 16))
            breadth = (0.22 + 0.022 * cos(z * 0.042 + k)) * taper
            height = min(1, (397.5 - z) / 17) * max(0.17, min(1, (z - 89) / 38))
            row = []
            for q, h in ridges(n):
                a = center + q * breadth
                r = height * (3 + 2.3 * sin(k * 1.7 - z * 0.027) + (10 + 1.2 * cos(k)) * h)
                row.append(((w + r) * sin(a), y + (d + r) * cos(a), z))
            rowset.append(row)
        mesh.strip(rowset)
    # The locks crossing each cheek turn toward the throat at staggered
    # heights. All have their own broad root underneath the ear.
    for s in (-1, 1):
        for path in [
            [
                (74, 83, 349, 16, 10),
                (95, 75, 323, 18, 11),
                (104, 62, 295, 16, 10),
                (110, 54, 272, 18, 11),
                (111, 57, 249, 16, 10),
                (110, 65, 233, 12, 8),
                (112, 60, 219, 8, 6),
                (110, 50, 206, 5, 4),
                (108, 50, 199, 1, 2),
            ],
            [
                (83, 100, 338, 17, 11),
                (107, 90, 310, 22, 15),
                (112, 93, 281, 21, 15),
                (111, 87, 249, 21, 14),
                (112, 94, 233, 22, 13),
                (111, 89, 212, 22, 13),
                (110, 74, 192, 16, 10),
                (111, 61, 179, 11, 7),
                (109, 57, 168, 6, 5),
                (104, 51, 162, 1, 2),
            ],
            [
                (104, 105, 251, 15, 10),
                (115, 120, 226, 21, 12),
                (114, 117, 201, 22, 13),
                (113, 99, 176, 19, 13),
                (111, 75, 161, 16, 11),
                (110, 59, 148, 13, 9),
                (109, 55, 136, 9, 7),
                (103, 44, 124, 6, 5),
                (96, 45, 118, 1, 2),
            ],
        ]:
            rows = []
            for x, y, z, w, d in spline(path, 2):
                row = [(s * (x + h * d), y + w * q, z) for q, h in ridges(3)]
                rows.append(row if s > 0 else row[::-1])
            mesh.strip(rows)


def fringe(mesh):
    # Strands sweep past the high stone collar, then open into distinct
    # little groups. Wind, fork count and the concealed side are conjectural.
    def lock(path, axis, n):
        rows = []
        for x, y, z, w, d in spline(path, 2 if n == 1 else 3):
            row = []
            for q, h in ridges(n):
                row.append(
                    (
                        x + w * q * cos(axis) + h * d * sin(axis),
                        y - w * q * sin(axis) + h * d * cos(axis),
                        z,
                    )
                )
            rows.append(row[::-1])
        mesh.strip(rows)

    for k in range(-6, 7):
        a = k * 0.295
        s, c = sin(a), cos(a)
        flex = sin(0.83 + k * 1.45)
        end = min(27, 24 - 16 * c + 10 * flex)
        raw = []
        for z, R, D, Y, t, w, d in [
            (146, 98, 92, 110, 0.08, 15, 13),
            (121, 110, 91, 116, 0.05, 20, 12),
            (99, 123, 94, 123, 0.02, 22, 14),
            (81, 134, 95, 132, -0.08, 21, 13),
            (63, 141, 98, 138, -0.09, 17, 12),
            (46, 149, 102, 142, -0.01, 13, 10),
            (end + 12, 158, 106, 148, 0.08, 11, 8),
            (end + 4, 162, 109, 150, 0.11, 7, 6),
            (end, 164, 111, 152, 0.09, 1.5, 2),
        ]:
            b = a + t * flex + 0.046 * sin(0.062 * z + 0.32 * k)
            raw.append((R * sin(b), Y + D * cos(b), z, w, d))
        lock(raw, a, 3 if k % 2 else 4)
        for j in (-1, 1):
            split = []
            for i, (x, y, z, w, d) in enumerate(raw[4:]):
                u = j * (11 + 6 * sin(i * 1.6 + k))
                v = (3, 5, 5, 4, 2)[i]
                L = (7, 9, 7, 5, 0.85)[i]
                split.append(
                    (
                        x + u * c + v * s,
                        y - u * s + v * c,
                        z - i * (2.6 + 2.3 * j * flex),
                        L,
                        0.85 * L,
                    )
                )
            lock(split, a, 1)

    # Stagger the break of the mane above the shoulder. A few longer
    # bundles turn across the roots of the fanned-out tips.
    for k in (-5, -3, -1, 1, 3, 5):
        rows = []
        for z, w, y, d, b, h, t in [
            (167, 104, 108, 94, 9, 6, 0.04),
            (152, 109, 112, 99, 13, 8, -0.01),
            (137, 114, 113, 102, 14, 9, -0.08),
            (124, 120, 115, 105, 15, 10, -0.12),
            (112, 125, 118, 106, 16, 9, -0.14),
            (102, 130, 123, 104, 17, 9, -0.11),
            (94, 133, 126, 103, 14, 8, -0.06),
            (85, 138, 130, 102, 14, 7, 0.02),
            (76, 141, 134, 103, 11, 6, 0.078),
            (68, 143, 136, 103, 8, 5, 0.10),
            (59, 145, 139, 103, 2, 2, 0.11),
        ]:
            row = []
            for q, r in ridges(3):
                a = 0.278 * k + 0.04 * sin(2 * k) + t * sin(k * 1.3) + q * b / w
                row.append(((w + h * r) * sin(a), y + (d + h * r) * cos(a), z + 3.6 * cos(k * 2.8)))
            rows.append(row[::-1])
        mesh.strip(rows)


def horse(center, angle, collar_z):
    """Build one selectable head at the collar. Return the established world outlet."""
    cast = Carving("bronzeDark")
    skull(cast)
    surface = BVHTree.FromPolygons(cast.verts, cast.faces)
    forelock(cast, surface)
    for side in (-1, 1):
        pinna(cast, side)
        temple(cast, surface, side)
    rear_mane(cast)
    fringe(cast)
    cast.verts = [(x * 0.001, y * 0.001, z * 0.001) for x, y, z in cast.verts]
    x, y, z = center
    origin = (x, y, z + collar_z)
    subject = "zodiac.horse"
    cast.finish("qing." + subject + ".head", subject, origin, angle)
    return (x + 0.268 * sin(angle), y - 0.268 * cos(angle), z + collar_z + 0.113)
