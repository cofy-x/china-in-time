"""Carved details for the engraving layer of the west front.

The large shapes are read from the print. Profiles, folds and the disposition
of coloured accents are display choices, all in metres. See docs/blender/facade.md.
"""

from math import cos, pi, sin, tau

from mathutils import Vector

SIDES = (-1, 1)
FRONT = (0, -1, 0)
# (across the path, out from the surface). The two shadow lines on a leaf
# flank a raised vein. Narrow fillets use a shallower, convex section.
FOLD = (
    (1, -0.17),
    (0.82, 0.64),
    (0.43, 0.28),
    (0.20, 0.53),
    (0, 1.03),
    (-0.20, 0.53),
    (-0.43, 0.28),
    (-0.82, 0.64),
    (-1, -0.17),
    (0, -0.64),
)
PETAL = ((1, -0.09), (0.69, 0.59), (0, 1), (-0.69, 0.59), (-1, -0.09), (0, -0.87))
ROLL = (
    (1, -0.54),
    (0.90, 0.58),
    (0.58, 0.98),
    (0, 0.71),
    (-0.58, 0.98),
    (-0.90, 0.58),
    (-1, -0.54),
    (0, -1.0),
)


def carving(p, color, stations, ref=FRONT, profile=FOLD, transverse=None, rake=0):
    """Vary both width and cut depth around a spine. Each tip has a return."""
    rings = []
    path = [Vector(pt) for pt, _, _ in stations]
    for i, (_, radius, depth) in enumerate(stations):
        axis = path[min(len(path) - 1, i + 1)] - path[max(0, i - 1)]
        across = transverse if transverse is not None else Vector(ref).cross(axis).normalized()
        out = axis.cross(across).normalized()
        # Tilt the leaf margins towards the tip so that the lobes follow
        # the growth direction instead of stepping across the vein.
        sweep = axis.normalized() * (rake * depth)
        rings.append(
            [
                tuple(path[i] + across * (a * radius) + out * (b * depth) + sweep * abs(a))
                for a, b in profile
            ]
        )
    p.loft(color, rings)


def moulding(p, color, rings):
    """Close both seams with shared vertices, including the return at the back."""
    n = len(rings[0])
    verts = [v for ring in rings for v in ring]
    faces = []
    for j in range(0, len(verts), n):
        for i in range(n):
            a, b = j + i, j + (i + 1) % n
            faces.append((a, b, (b + n) % len(verts), (a + n) % len(verts)))
    p.surface(color, verts, faces)


def narrow_turns(path, radii):
    """Taper tight scrolls without losing the depth that seats them on the wall."""
    pts = [Vector(point) for point in path]
    widths = []
    for i, pt in enumerate(pts):
        tangent = pts[min(i + 1, len(pts) - 1)] - pts[max(0, i - 1)]
        normal = Vector((-tangent.y, tangent.x)).normalized()
        width = radii[i]
        # Stop short of every other station's perpendicular bisector. A wide
        # fillet on the outside of a curl can otherwise pass through its eye.
        for other in pts:
            gap = other - pt
            along = abs(gap.dot(normal))
            if along > 1e-6:
                width = min(width, 0.40 * gap.length_squared / along)
        widths.append(width)
    return widths, [r / w for r, w in zip(radii, widths)]


def plinth(p, color, x, y, z, w, d, h, bevel):
    """Clip the vertical arrises too, keeping the plan and bearing levels."""
    if p.hall.damaged:
        p.box(color, x, y, z, w, d, h, bevel)
        return
    rings = []
    for t, inset in ((0, bevel), (bevel, 0), (h - bevel, 0), (h, bevel)):
        a, b = w / 2 - inset, d / 2 - inset
        c = 0.74 * bevel
        shape = (
            (-a + c, -b),
            (a - c, -b),
            (a, -b + c),
            (a, b - c),
            (a - c, b),
            (-a + c, b),
            (-a, b - c),
            (-a, -b + c),
        )
        rings.append([(x + u, y + v, z + t) for u, v in shape])
    p.loft(color, rings)


def base(p, x, y, z):
    """Two rounded mouldings meet in a recessed hollow above the square base."""
    p.lathe(
        "stone",
        x,
        y,
        z,
        [
            (0.237, 0.558),
            (0.246, 0.578),
            (0.262, 0.594),
            (0.287, 0.608),
            (0.311, 0.610),
            (0.340, 0.602),
            (0.359, 0.584),
            (0.376, 0.551),
            (0.390, 0.540),
        ],
        40,
    )
    p.lathe(
        "trim",
        x,
        y,
        z,
        [
            (0.375, 0.545),
            (0.385, 0.555),
            (0.403, 0.555),
            (0.410, 0.535),
            (0.412, 0.515),
            (0.421, 0.493),
            (0.444, 0.474),
            (0.462, 0.477),
            (0.477, 0.499),
            (0.482, 0.516),
            (0.493, 0.516),
            (0.499, 0.508),
        ],
        40,
    )
    p.lathe(
        "marble",
        x,
        y,
        z,
        [
            (0.495, 0.494),
            (0.504, 0.514),
            (0.518, 0.528),
            (0.537, 0.531),
            (0.554, 0.524),
            (0.571, 0.502),
            (0.578, 0.474),
            (0.587, 0.465),
            (0.605, 0.464),
            (0.619, 0.444),
        ],
        40,
    )


def abacus(p, x, y, z):
    """A shallow concavity on each face joins the rolls at the corners."""

    def ring(t, half, hollow):
        loop = []
        for j in range(4):
            a = j * pi / 2
            for u in (-0.948, -0.66, -0.34, 0, 0.34, 0.66, 0.948):
                v = -half + hollow * (1 - u * u)
                loop.append(
                    (x + u * half * cos(a) - v * sin(a), y + u * half * sin(a) + v * cos(a), z + t)
                )
        return loop

    p.loft(
        "marble",
        [
            ring(t, half, 0.061)
            for t, half in (
                (0.574, 0.555),
                (0.611, 0.581),
                (0.638, 0.627),
                (0.652, 0.640),
                (0.684, 0.645),
                (0.696, 0.632),
                (0.711, 0.628),
            )
        ],
    )
    p.loft(
        "stone",
        [
            ring(t, half, 0.050)
            for t, half in (
                (0.707, 0.612),
                (0.731, 0.616),
                (0.761, 0.65),
                (0.778, 0.664),
            )
        ],
    )
    p.loft(
        "trim",
        [
            ring(t, half, concave)
            for t, half, concave in (
                (0.775, 0.652, 0.045),
                (0.792, 0.678, 0.035),
                (0.823, 0.686, 0.023),
                (0.835, 0.677, 0.020),
                (0.855, 0.691, 0.014),
                (0.895, 0.691, 0.014),
            )
        ],
    )


def capital_band(p, start, stride, offset, count, colour):
    """Colour contiguous facets without laying extra wire over the edge."""
    slot = p.slots.setdefault(colour, len(p.slots))
    for j in range(start, len(p.indices) - 2, stride):
        p.indices[j + offset : j + offset + count] = [slot] * count


def capital_face(p, x, y, z, angle):
    """A small central flower joins two outward curls above a row of hanging petals.

    The front reads most clearly in the west engraving. The same carving
    on the returns and back is an interpretation.
    """
    radial = Vector((sin(angle), -cos(angle), 0))
    tangent = Vector((cos(angle), sin(angle), 0))
    origin = Vector((x, y, z))

    def at(u, r, h):
        return origin + radial * r + tangent * u + Vector((0, 0, h))

    def petal(a, b, width, depth, bend=0, colour="trim", protect=False):
        stations = []
        for t, w in ((0, 0.21), (0.16, 0.71), (0.39, 1), (0.65, 0.82), (0.86, 0.42), (1, 0.098)):
            u, r, h = [lo + t * (hi - lo) for lo, hi in zip(a, b)]
            pt = at(u + 4 * t * (1 - t) * bend, r + 0.019 * sin(pi * t), h)
            stations.append((pt, max(width * w, 0.006), max(0.007, depth * w)))
        start = len(p.indices)
        carving(p, colour, stations, radial, PETAL)
        if angle == 0 or protect:
            edge = "trim" if colour == "marble" else "marble"
            for j in (0, 3):
                capital_band(p, start, len(PETAL), j, 1, edge)

    # The broad lower petals turn around the cylindrical neck. Their tips
    # sit just clear of the collar. A shallow ridge catches light from below.
    for i in range(-3, 4):
        t = i / 3
        stations = []
        for h, r, v, w, d in (
            (0.365, 0.536, 0.135, 0.027, 0.036),
            (0.341, 0.542, 0.266, 0.056, 0.046),
            (0.310, 0.545, 0.415, 0.073, 0.052),
            (0.273, 0.543, 0.528, 0.081, 0.054),
            (0.240, 0.527, 0.617, 0.067, 0.043),
            (0.211, 0.508, 0.688, 0.037, 0.038),
            (0.168, 0.487, 0.754, 0.011, 0.019),
        ):
            if angle != 0:
                # Seat the flank leaves deeper against the neck.
                r -= 0.017
                d += 0.016
            a = angle + t * v
            pt = origin + Vector((r * sin(a), -r * cos(a), h - 0.006 * t * t))
            stations.append((pt, w, d))
        ref = Vector((sin(angle + 0.395 * t), -cos(angle + 0.395 * t), 0))
        start = len(p.indices)
        carving(p, "marble", stations, ref, PETAL, rake=0.29)
        # Hold the free ends even where only a glimpse of the return is visible.
        for j in (0, 3) if angle == 0 else (0, 2, 4):
            capital_band(p, start, len(PETAL), j, 1, "trim")

    # Short downturned spray hanging under the bearing slab.
    for side in SIDES:
        petal((side * 0.014, 0.568, 0.612), (side * 0.114, 0.591, 0.523), 0.037, 0.033)
        petal(
            (side * 0.021, 0.583, 0.387),
            (side * 0.177, 0.602, 0.398),
            0.054,
            0.062,
            colour="marble",
        )
        # Small downward strokes appear below the return of each curl.
        if angle != pi:
            petal(
                (side * 0.377, 0.54, 0.489),
                (side * 0.165, 0.539, 0.384),
                0.045,
                0.048,
                side * 0.011,
                protect=True,
            )
        if angle == 0:
            for j in range(2):
                u = 0.317 - 0.081 * j
                h = 0.457 - 0.036 * j
                petal(
                    (side * u, 0.544, h),
                    (side * (u - 0.050), 0.545, h - 0.130),
                    0.044,
                    0.044,
                    side * 0.021,
                )
                petal(
                    (side * (u - 0.011), 0.553, h),
                    (side * (u - 0.095), 0.560, h + 0.023),
                    0.025,
                    0.038,
                    -side * 0.014,
                )
        volute(p, at, radial, side, angle == 0)
    petal((0, 0.572, 0.637), (0, 0.592, 0.462), 0.042, 0.037)
    for h, r, width in ((0.620, 0.568, 0.048), (0.398, 0.586, 0.086)):
        start = len(p.indices)
        p.rod(
            "trim",
            [at(0, r + d * width, h) for d in (-0.92, -0.14, 0.49, 0.72)],
            [width * 0.63, width, width * 0.88, width * 0.71],
            12,
            tangent,
        )
        p.indices[start + 12 : start + 24] = [p.slots["marble"]] * 12
    start = len(p.indices)
    p.rod(
        "ochre" if angle == 0 else "marble",
        [at(0, r, 0.398) for r in (0.631, 0.656, 0.678, 0.686)],
        [0.032, 0.041, 0.034, 0.016],
        12,
        tangent,
    )
    p.indices[start + 12 : start + 24] = [p.slots["trim"]] * 12


def volute(p, at, radial, side, front):
    """The two stems leave the flower together and curl back under their tips."""
    rows = (
        (0.032, 0.407, 0.541, 0.026),
        (0.086, 0.433, 0.555, 0.035),
        (0.118, 0.481, 0.567, 0.033),
        (0.156, 0.537, 0.575, 0.034),
        (0.204, 0.586, 0.581, 0.037),
        (0.257, 0.620, 0.583, 0.041),
        (0.314, 0.636, 0.579, 0.045),
        (0.368, 0.639, 0.574, 0.049),
        (0.423, 0.626, 0.571, 0.054),
        (0.465, 0.599, 0.571, 0.059),
        (0.493, 0.559, 0.574, 0.062),
        (0.499, 0.518, 0.577, 0.064),
        (0.487, 0.476, 0.582, 0.066),
        (0.458, 0.449, 0.585, 0.066),
        (0.423, 0.443, 0.589, 0.056),
        (0.394, 0.453, 0.591, 0.044),
        (0.374, 0.474, 0.594, 0.032),
        (0.370, 0.499, 0.596, 0.019),
    )
    widths, _ = narrow_turns([(u, h) for u, h, _, _ in rows], [w for _, _, _, w in rows])
    stations = [
        (at(side * u, r, h), w, min(0.092, 0.030 + 1.17 * w))
        for (u, h, r, _), w in zip(rows, widths)
    ]
    # Colour seams on the shoulders also hold the thickness of each
    # tight return during movement. No second shell over the stone.
    if front:
        profile = (
            (1, -0.62),
            (0.91, 0.55),
            (0.58, 0.90),
            (0.20, 1.06),
            (-0.20, 1.06),
            (-0.58, 0.90),
            (-0.91, 0.55),
            (-1, -0.62),
        )
    else:
        profile = ((1, -0.62), (0.91, 0.55), (0.16, 1), (-0.16, 1), (-0.91, 0.55), (-1, -0.62))
    start = len(p.indices)
    carving(p, "trim", stations, radial, profile)
    for edge in range(1, len(profile), 2):
        colour = "ochre" if front and edge == 3 else "marble"
        capital_band(p, start, len(profile), edge, 1, colour)


def capital(p, x, y, z):
    """Collar, pendent leaves, paired curls and a shaped bearing slab."""
    start = len(p.indices)
    p.lathe(
        "marble",
        x,
        y,
        z,
        [
            (-0.008, 0.352),
            (0, 0.376),
            (0.012, 0.400),
            (0.029, 0.413),
            (0.049, 0.414),
            (0.068, 0.402),
            (0.08, 0.386),
            (0.102, 0.389),
            (0.136, 0.404),
            (0.161, 0.433),
            (0.184, 0.448),
            (0.236, 0.466),
            (0.318, 0.476),
            (0.405, 0.491),
            (0.55, 0.54),
            (0.65, 0.581),
        ],
        40,
    )
    for k in (0, 2, 4, 6, 9):
        p.indices[start + k * 40 : start + (k + 1) * 40] = [p.slots["trim"]] * 40
    start = len(p.indices)
    p.lathe(
        "trim",
        x,
        y,
        z,
        [
            (0.077, 0.388),
            (0.084, 0.408),
            (0.113, 0.415),
            (0.125, 0.422),
            (0.138, 0.421),
            (0.154, 0.394),
        ],
        40,
    )
    for k in (1, 3):
        p.indices[start + k * 40 : start + (k + 1) * 40] = [p.slots["marble"]] * 40
    for i in range(4):
        capital_face(p, x, y, z, i * pi / 2)
    abacus(p, x, y, z)


def raised_frame(p, color, x, y, z, width, height, chamfer, edge, depth, side=0):
    """An eight-sided rebate. Keep the cut corners clear of the central crest."""
    rings = []
    for t, v in ((0, 0), (0, 0.54), (0.15, 0.95), (0.43, 1), (0.77, 0.61), (1, 0.34), (1, 0)):
        w, h = width / 2 - edge * t, height / 2 - edge * t
        c = chamfer - 0.5 * t * edge
        ring = (
            (w, h - c),
            (w - c, h),
            (-w + c, h),
            (-w, h - c),
            (-w, -h + c),
            (-w + c, -h),
            (w - c, -h),
            (w, -h + c),
        )
        if side:
            rings.append([(x + side * v * depth, y + side * u, z + q) for u, q in ring])
        else:
            rings.append([(x + u, y - v * depth, z + q) for u, q in ring])
    moulding(p, color, rings)


def spray(p, x, y, z):
    """A fan of curling lobes above the bowed foot of the cartouche."""
    for i in range(-4, 5):
        t = i / 4
        s = 1 if i >= 0 else -1
        dx = 0.64 * t
        dz = 1.56 - 0.905 * abs(t) ** 1.33
        r = 0.130 - abs(t) * 0.046
        y0 = y + 0.039 * abs(t)
        x0 = x + 0.221 * t
        z0 = z - 0.163 * t * t
        spine, rim = [], []
        for f, width in (
            (0, 0.24),
            (0.15, 0.50),
            (0.31, 0.72),
            (0.46, 0.91),
            (0.53, 0.78),
            (0.62, 1.0),
            (0.70, 0.81),
            (0.81, 0.89),
            (0.91, 0.68),
            (0.98, 0.37),
            (1, 0.07),
        ):
            u = x0 + dx * f - t * 0.112 * sin(pi * f)
            v = z0 + dz * f + abs(t) * 0.074 * sin(pi * f)
            depth = 0.088 * (1 - 0.53 * f)
            spine.append(((u, y0, v), r * width, depth))
            rim.append((u, y0 - depth * 0.79, v))
        carving(p, "jade", spine)
        p.rod("ochre", rim, [0.011 + 0.008 * sin(j * pi / 10) for j in range(len(rim))], 5)
        # A shorter fold in front of the long ribs breaks up their silhouette.
        part = []
        for (u, v, h), ratio in zip(rim[:7], (0.21, 0.61, 0.91, 0.83, 0.72, 0.48, 0.08)):
            w = r * ratio
            part.append(((u + 0.037 * t, v - 0.051, h - 0.018), w, 0.43 * w))
        carving(p, "jade", part, rake=0.76)
        if not i % 2:
            p.leaf("ochre", x0, y0 - 0.125, z0 - 0.016, 0.268 * t, 0.626 * dz, 0.034, 0.051 * t)
        # Pale rolled tips turn back over the coloured flutes.
        tip_x, _, tip_z = rim[-1]
        a = 0.98 * t
        for side in SIDES if not i else (s,):
            edge = []
            for u, v, w in (
                (0.34, -2.39, 0.06),
                (0.83, -1.53, 0.20),
                (0.98, -0.86, 0.24),
                (0.88, -0.23, 0.29),
                (0.63, 0.18, 0.33),
                (0.26, 0.40, 0.30),
                (-0.08, 0.42, 0.27),
                (-0.38, 0.28, 0.24),
                (-0.55, -0.04, 0.19),
                (-0.51, -0.38, 0.15),
                (-0.29, -0.56, 0.13),
                (-0.07, -0.47, 0.08),
            ):
                point = (
                    tip_x + r * (u * side * cos(a) + v * sin(a)),
                    y0 - 0.043,
                    tip_z + r * (-u * side * sin(a) + v * cos(a)),
                )
                edge.append((point, r * w, r * w * 1.21))
            carving(p, "trim", edge, profile=ROLL)

    def arc(t):
        return x + 0.558 * sin(1.39 * t), z - 0.407 + 0.30 * cos(1.39 * t)

    path = [arc(i / 10) for i in range(-10, 11)]
    p.line("marble", y - 0.171, path, 0.079, 10)
    p.line("ochre", y - 0.216, [(u, v - 0.044) for u, v in path], 0.031)
    for i in range(-4, 5):
        u, v = arc(i / 5)
        p.rod(
            "trim",
            [(u, y - d, v + 0.092) for d in (0.026, 0.17, 0.215, 0.233)],
            [0.057, 0.070, 0.051, 0.021],
            8,
            (1, 0, 0),
        )
    for s in SIDES:
        p.scroll(x + s * 0.007, y - 0.193, z - 0.311, s * 0.362, 0.166, "ochre", 0.030, 6)
        p.leaf("marble", x + s * 0.181, y - 0.12, z - 0.128, s * 0.48, 0.268, 0.084, s * 0.098)


def crest(p, x, y, z):
    """Short sprigs over a turned lip, preserving the former working height."""
    p.lathe(
        "marble",
        x,
        y,
        z,
        [
            (0, 0.298),
            (0.075, 0.329),
            (0.201, 0.411),
            (0.238, 0.468),
            (0.286, 0.474),
            (0.334, 0.442),
            (0.348, 0.299),
        ],
        24,
    )
    p.lathe("ochre", x, y, z, [(0.219, 0.451), (0.242, 0.479), (0.265, 0.481), (0.291, 0.465)], 24)
    for i in range(-3, 4):
        t = i / 3
        p.leaf("trim", x + 0.207 * t, y - 0.309 + 0.067 * t * t, z + 0.012, 0.058 * t, 0.206, 0.037)
        p.leaf(
            "ochre",
            x + t * 0.081,
            y - 0.161,
            z + 0.30,
            0.48 * t,
            0.52 - t * t * 0.214,
            0.099,
            t * 0.077,
        )
    for s in SIDES:
        p.scroll(x + s * 0.022, y - 0.182, z + 0.319, s * 0.379, 0.335, "ochre", 0.047, 5)
        p.leaf("trim", x + s * 0.095, y - 0.173, z + 0.324, s * 0.296, 0.117, 0.054, s * 0.044)
    p.flower(x, y - 0.241, z + 0.576, 0.217, "ochre", 7)


def boss(p, x, y, z):
    """Scalloped shoulders around a small plain field in the pendant."""
    rings = []
    for width, depth in (
        (0.372, -0.049),
        (0.375, 0.207),
        (0.363, 0.243),
        (0.326, 0.296),
        (0.292, 0.312),
        (0.258, 0.291),
        (0.235, 0.264),
        (0.209, 0.257),
    ):
        loop = []
        for i in range(36):
            a = tau * i / 36
            r = width * (0.92 - 0.093 * cos(6 * a))
            loop.append((x + r * cos(a), y - depth, z + r * sin(a)))
        rings.append(loop)
    p.loft("trim", rings)


def pendant(p, path):
    """Roll the shoulder into the lower scrolls. The centre stays unlettered."""
    # The back turns into the soffit instead of exposing a sharp wedge
    # at eye height. The lower return follows the projecting scroll.
    half = path[len(path) // 2 :]
    side = half[:7] + [(1.237, 10.864), (1.36, 11.70)]
    silhouette = side + [(-u, v) for u, v in side[1:][::-1]]
    sections = []
    for y, scale, dz in (
        (17.02, 0.90, 0.046),
        (16.97, 0.952, 0.012),
        (16.89, 0.968, -0.023),
        (16.625, 0.996, -0.084),
        (16.579, 1, -0.054),
        (16.542, 0.98, -0.025),
    ):
        sections.append([(x * scale, y, z + dz) for x, z in silhouette])
    p.loft("stone", sections)
    stations = []
    n = (len(path) - 1) / 2
    for i, (x, z) in enumerate(path):
        t = abs(i / n - 1)
        stations.append(((x, 16.369, z), 0.098 + 0.031 * t, 0.114))
    carving(p, "marble", stations, profile=ROLL)
    p.line("trim", 16.285, path, 0.033, 7)
    for s in SIDES:
        for i in range(3):
            base = 0.122 + i * 0.237
            h = 10.152 + 0.112 * base * base
            blade = []
            for f, w in ((0, 0.018), (0.31, 0.067), (0.58, 0.086), (0.81, 0.063), (1, 0.009)):
                u = base + f * 0.314
                v = h + 0.298 * f - 0.056 * sin(pi * f)
                blade.append(((s * u, 16.33, v), w, 0.049))
            carving(p, "trim", blade)
        p.scroll(s * 0.085, 16.363, 10.255, s * 0.782, 0.748, "marble", 0.094, 8)
        p.scroll(s * 0.085, 16.279, 10.255, s * 0.782, 0.748, "ochre", 0.025, 8)
        p.scroll(s * 0.041, 16.281, 10.166, s * 0.353, 0.217, "ochre", 0.032, 6)
        p.scroll(s * 0.781, 16.445, 10.381, s * 0.577, 0.611, "trim", 0.078, 6)
        p.leaf("marble", s * 0.668, 16.387, 10.376, s * 0.366, 0.493, 0.085, s * 0.097)
        p.leaf("marble", s * 0.79, 16.552, 11.35, s * 0.962, 0.201, 0.117, -s * 0.131)
        p.scroll(s * 0.966, 16.377, 10.409, s * 0.175, 0.284, "marble", 0.023, 5)
    boss(p, 0, 16.561, 10.612)
    for i in range(-3, 4):
        t = i / 3
        p.leaf("jade", t * 0.054, 16.338, 10.846, 0.35 * t, 0.448 - 0.253 * t * t, 0.087, 0.083 * t)
    rosette(p, 0, 16.264, 11.083, 0.242, petal="ochre", button="trim")


def glazing_bar(p, x, y, z, w, d, h):
    """Chamfered outer arris on a rectangular bar, centred in XYZ."""
    if w < h:
        radius = 0.5 * w
        ends = ((x, y, z - h / 2), (x, y, z + h / 2))
    else:
        radius = 0.5 * h
        ends = ((x - w / 2, y, z), (x + w / 2, y, z))
    carving(
        p,
        "wood",
        [(pt, radius, d / 2) for pt in ends],
        profile=(
            (1, -1),
            (1, 0.62),
            (0.62, 1),
            (-0.62, 1),
            (-1, 0.62),
            (-1, -1),
        ),
    )


def reel(p, x, y, z, dx, dz):
    """A paler taper and a small bead set in the narrow glaze strip."""
    for color, ratios, radii in (
        ("trim", (0.019, 0.181, 0.351, 0.528, 0.683), (0.006, 0.020, 0.024, 0.020, 0.006)),
        ("ochre", (0.72, 0.853, 0.971), (0.010, 0.021, 0.010)),
    ):
        p.line(color, y, [(x + t * dx, z + t * dz) for t in ratios], list(radii), 8, flat=0.97)


def rosette(p, x, y, z, radius, n=8, petal="gold", button="bronzeLight"):
    """Curled petals around a stepped central button."""
    for i in range(n):
        a = tau * i / n
        rings = []
        for t, w, d in (
            (0.06, 0.056, 0),
            (0.46, 0.19, 0.15),
            (0.717, 0.29, 0.22),
            (0.929, 0.203, 0.167),
            (1, 0.059, 0.111),
        ):
            rings.append(
                [
                    (
                        x + radius * (t * sin(a) - w * u * cos(a)),
                        y - radius * (d + 0.124 * v),
                        z + radius * (t * cos(a) + w * u * sin(a)),
                    )
                    for u, v in ((1, 0), (0.58, 0.76), (0, 0.28), (-0.58, 0.76), (-1, 0), (0, -1))
                ]
            )
        p.loft(petal, rings)
    p.rod(
        button,
        [(x, y - radius * d, z) for d in (-0.32, 0.256, 0.335, 0.379)],
        [radius * w for w in (0.28, 0.279, 0.203, 0.103)],
        12,
        (1, 0, 0),
    )


def inlay(p, x, y, z):
    """Short secondary lobes between adjacent curls of an open roundel."""
    for i in range(4):
        a = (i + 0.5) * pi / 2
        path = []
        for radius, width in (
            (0.101, 0.004),
            (0.157, 0.018),
            (0.207, 0.036),
            (0.246, 0.031),
            (0.264, 0.011),
        ):
            path.append(((x + radius * sin(a), y, z + radius * cos(a)), width, 0.013))
        carving(p, "bronzeLight", path, profile=ROLL)
        p.rod(
            "gold",
            [(x + 0.299 * sin(a), y + d, z + 0.299 * cos(a)) for d in (0.046, 0, -0.015)],
            [0.022, 0.028, 0.014],
            8,
            (1, 0, 0),
        )


def soffit(p, x, y, z):
    """The existing six soffit panels with a stepped return and central boss."""
    p.box("jadeDark", x, y, z, 0.946, 1.098, 0.033)
    rings = []
    for inset, drop in (
        (0, -0.003),
        (0, 0.022),
        (0.012, 0.036),
        (0.042, 0.036),
        (0.052, 0.029),
        (0.056, 0.015),
        (0.079, 0.003),
        (0.079, -0.003),
    ):
        w, d = 0.471 - inset, 0.541 - inset
        rings.append([(x + a, y + b, z - drop) for a, b in ((-w, d), (w, d), (w, -d), (-w, -d))])
    moulding(p, "wood", rings)
    for s in SIDES:
        p.box("ochre", x + s * 0.428, y, z - 0.039, 0.015, 1.011, 0.014)
        p.box("ochre", x, y + s * 0.498, z - 0.041, 0.867, 0.014, 0.017)
    p.lathe(
        "gold",
        x,
        y,
        z - 0.084,
        [
            (0, 0.031),
            (0.008, 0.056),
            (0.024, 0.075),
            (0.041, 0.078),
            (0.064, 0.126),
            (0.067, 0.158),
            (0.077, 0.169),
            (0.087, 0.167),
        ],
        12,
    )


def bracket(p, x, y, z):
    """Paired curved cheeks with a small step under the forward edge."""
    p.face("marble", x, y - 0.142, z + 0.203, 0.237, 0.102, 0.378, 0.016)
    p.face("trim", x, y - 0.175, z + 0.528, 0.319, 0.216, 0.091, 0.019)
    for side in SIDES:
        # A rise in the YZ plane. The visible arris advances, curls, then
        # turns back under the top plate.
        points = (
            (0.161, 0.194),
            (0.217, 0.192),
            (0.243, 0.212),
            (0.246, 0.247),
            (0.232, 0.274),
            (0.231, 0.320),
            (0.268, 0.371),
            (0.341, 0.409),
            (0.38, 0.446),
            (0.384, 0.491),
            (0.357, 0.531),
            (0.31, 0.551),
            (0.168, 0.553),
        )
        u = x + side * 0.074
        sections = []
        for offset, scale in ((-0.054, 0.935), (-0.038, 1), (0.038, 1), (0.054, 0.935)):
            sections.append(
                [
                    (u + offset, y - 0.268 + scale * (0.268 - a), z + 0.371 + scale * (b - 0.371))
                    for a, b in reversed(points)
                ]
            )
        p.loft("stone", sections)
    p.face("marble", x, y - 0.14, z + 0.584, 0.375, 0.243, 0.079, 0.012)


def finial(p, x, y, z, h):
    """Turned shoulder and narrow neck of the two pairs above the west door."""
    p.lathe(
        "ochre",
        x,
        y,
        z,
        [
            (a * h, b * h)
            for a, b in (
                (0, 0.164),
                (0.034, 0.168),
                (0.058, 0.155),
                (0.079, 0.109),
                (0.119, 0.099),
                (0.161, 0.114),
                (0.229, 0.174),
                (0.294, 0.204),
                (0.384, 0.216),
                (0.432, 0.202),
                (0.497, 0.164),
                (0.548, 0.115),
                (0.593, 0.095),
                (0.644, 0.108),
                (0.680, 0.101),
                (0.755, 0.067),
                (0.807, 0.063),
                (0.845, 0.088),
                (0.873, 0.089),
                (0.902, 0.070),
                (0.965, 0.047),
                (1, 0.018),
            )
        ],
        18,
    )
    p.lathe(
        "trim",
        x,
        y,
        z,
        [
            (a * h, b * h)
            for a, b in (
                (0.41, 0.197),
                (0.435, 0.217),
                (0.465, 0.215),
                (0.492, 0.167),
            )
        ],
        18,
    )
    p.lathe(
        "trim",
        x,
        y,
        z,
        [
            (a * h, b * h)
            for a, b in (
                (0.618, 0.102),
                (0.643, 0.134),
                (0.665, 0.132),
                (0.679, 0.098),
            )
        ],
        14,
    )


def brow(p, x, y, z):
    """Round the tips of the central pair of fans to fit the rising hood."""
    for i in range(-3, 4):
        t = i / 3
        blade = []
        for a, w, d in (
            (0, 0.012, 0.027),
            (0.29, 0.037, 0.044),
            (0.57, 0.051, 0.059),
            (0.79, 0.064, 0.066),
            (0.931, 0.051, 0.043),
            (1, 0.018, 0.028),
        ):
            u = x + (0.041 + 0.296 * a - 0.041 * sin(a * pi)) * t
            v = z - 0.081 + a * (0.555 - 0.184 * t * t)
            blade.append(((u, y - 0.167, v), w, d))
        carving(p, "ochre", blade, profile=ROLL)
    for s in SIDES:
        p.scroll(x, y - 0.239, z - 0.058, s * 0.217, 0.159, "marble", 0.026, 5)
    p.rod(
        "trim",
        [(x, y - d, z + 0.041) for d in (0.147, 0.226, 0.275)],
        [0.071, 0.055, 0.023],
        10,
        (1, 0, 0),
    )
