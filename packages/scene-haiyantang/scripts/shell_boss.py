"""C056. The west engraving, read from the outlet down to the shell.

S001 and S066 show the same design. Treat the folds, scattered dots and
curled drops as shallow relief for this study. Profiles, depths, pattern
counts and water behaviour are conjectural. X points south, -Y west.
"""

from itertools import pairwise
from math import atan2, cos, floor, pi, sin, tau

from masonry import Course
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

# Keep the outlet at the local height used by fountains.ts.
_MOUTH = 4.39888
_ROUND = _MOUTH - 0.026


def finish(c, stone, smooth=True):
    """Reuse existing stone finishes along grooves in a continuous surface."""
    if stone not in c.slots:
        c.slots.append(stone)
    return c.slots.index(stone), smooth


def hoop(c, center, section, n, stone):
    """Turn a closed moulding in the plane of the façade."""
    p = Vector(center)
    m = len(section)
    verts = [
        p + Vector((r * cos(a), y, r * sin(a)))
        for i in range(n)
        for a in (tau * i / n,)
        for r, y in section
    ]
    c.add(
        verts,
        [
            (
                m * i + j,
                m * i + (j + 1) % m,
                m * ((i + 1) % n) + (j + 1) % m,
                m * ((i + 1) % n) + j,
            )
            for i in range(n)
            for j in range(m)
        ],
        stone,
        True,
    )


def roundel(c):
    # Shadowed well behind the folded leaf. The outer member has a shallow
    # rebate on its inside edge; the inner one splits and turns at the top.
    def ring(r, y):
        return [(r * cos(a), y, _ROUND + r * sin(a)) for i in range(32) for a in (i * tau / 32,)]

    c.stack(
        [
            ring(r, y)
            for r, y in [
                (0.541, -0.138),
                (0.568, -0.26),
                (0.46, -0.367),
                (0.342, -0.395),
                (0.152, -0.408),
            ]
        ],
        "limestone",
        True,
    )
    hoop(
        c,
        (0, 0, _ROUND),
        [
            (0.541, -0.213),
            (0.594, -0.238),
            (0.620, -0.316),
            (0.618, -0.382),
            (0.605, -0.404),
            (0.594, -0.433),
            (0.574, -0.444),
            (0.542, -0.445),
            (0.533, -0.432),
            (0.529, -0.373),
            (0.492, -0.362),
            (0.509, -0.257),
        ],
        56,
        "marble",
    )

    # One continuous profile. Return each end as a tightening spiral
    # tangent to the main arc, rolling out to meet the cleft in the leaf.
    cx, cz = 0.14, 0.303
    angle = atan2(cz, cx)
    start = 0.468 - (cx * cx + cz * cz) ** 0.5
    half = [
        (r * cos(a), -0.402, r * sin(a), 0.516 - r)
        for i in range(28)
        for a in (-pi / 2 + (angle + pi / 2) * i / 27,)
        for r in (0.468 + 0.009 * max(0, -sin(a)) ** 2,)
    ]
    for j in range(1, 25):
        t = j / 24
        a = angle + (tau + 0.218 - angle) * t
        r = start - (start - 0.026) * (0.5 - 0.5 * cos(pi * t))
        y = -0.402 - 0.05 * sin(t * pi / 2)
        half.append(
            (
                cx + r * cos(a),
                y,
                cz + r * sin(a),
                0.048 - 0.032 * t**0.83 - (0.006 if j == 24 else 0),
            )
        )
    path = [(-x, y, z, r) for x, y, z, r in reversed(half[1:])] + half
    profile = [
        (-1, 0.25),
        (-0.98, -0.51),
        (-0.66, -0.91),
        (0.07, -1),
        (0.77, -0.94),
        (1, -0.68),
        (0.97, 0.85),
        (-0.76, 0.86),
    ]
    rings = []
    for i, (x, y, z, r) in enumerate(path):
        a, b = path[max(0, i - 1)], path[min(len(path) - 1, i + 1)]
        u = Vector((a[2] - b[2], 0, b[0] - a[0])).normalized()
        rings.append([Vector((x, y + 1.23 * r * v, z + _ROUND)) + u * r * w for w, v in profile])
    first = len(c.f)
    c.stack(rings, "trim", True)
    for j in range(first, len(c.f) - 2, len(profile)):
        c.polygon_data[j + 5] = finish(c, "marble")


def pearl(c, center, r):
    """A convex bead set into the stone. Return its edge into the support."""
    x, y, z = center
    c.stack(
        [
            [
                (x + r * width * cos(a), y + r * depth, z + r * width * sin(a))
                for i in range(10)
                for a in (tau * i / 10,)
            ]
            for depth, width in [
                (1.14, 0.84),
                (-0.16, 1),
                (-0.54, 0.763),
                (-0.69, 0.32),
            ]
        ],
        "trim",
        True,
    )


def folded_leaf(c):
    # Three fans on either side of the central lobe. Vary the reach and
    # rise at each sinus; a complete turn has seven deep channels.
    outline = [
        (0, 0.132),
        (0.068, 0.19),
        (0.128, 0.215),
        (0.192, 0.217),
        (0.247, 0.194),
        (0.289, 0.158),
        (0.32, 0.108),
        (0.334, 0.056),
        (0.325, 0.018),
        (0.332, -0.015),
        (0.335, -0.045),
        (0.331, -0.081),
        (0.32, -0.113),
        (0.301, -0.146),
        (0.278, -0.173),
        (0.264, -0.183),
        (0.253, -0.187),
        (0.246, -0.214),
        (0.233, -0.239),
        (0.21, -0.267),
        (0.18, -0.291),
        (0.155, -0.304),
        (0.125, -0.312),
        (0.108, -0.313),
        (0.096, -0.312),
        (0.071, -0.341),
        (0.044, -0.359),
        (0.026, -0.365),
        (0, -0.368),
    ]
    outline = outline + [(-x, z) for x, z in reversed(outline[1:-1])]

    def petal(i, t, depth=0):
        j = floor(i)
        x, z = outline[j]
        if i != j:
            u, v = outline[(j + 1) % len(outline)]
            f = i - j
            x, z = x + (u - x) * f, z + (v - z) * f
        x *= 1.008
        if z > 0:
            z *= 1.018
        radius = (x * x + z * z) ** 0.5
        u = 0.045 / radius * (1 - t) + t
        roll = abs(sin(i * pi / 8)) ** 0.51
        swell = (0.067 * roll - 0.008) * (sin(t * pi) ** 0.9)
        # Let a vein turn outward from the central fold, arch and meet the edge.
        turn = 0.332 * x / radius * (sin(t * pi) ** 0.94)
        x, z = x * cos(turn) - z * sin(turn), x * sin(turn) + z * cos(turn)
        y = -0.517 + 0.078 * t * t - swell + depth
        return (u * x, y, _MOUTH + u * z)

    # Three samples instead of one at each groove leave a narrow arris.
    ribs = [
        i + d for i in range(len(outline)) for d in ([-0.147, 0.0, 0.147] if i % 8 == 0 else [0])
    ]
    n = len(ribs)
    rows = [
        (0, 0),
        (0.13, 0),
        (0.28, 0),
        (0.453, 0),
        (0.59, 0),
        (0.706, 0),
        (0.804, 0),
        (0.903, 0),
        (0.975, 0.001),
        (1, 0.012),
        (0.968, 0.088),
        (0.07, 0.192),
    ]
    m = len(rows)

    def edge(j, i):
        return (j % m) * n + i % n

    faces = [
        (edge(j, i), edge(j, i + 1), edge(j + 1, i + 1), edge(j + 1, i))
        for j in range(m)
        for i in range(n)
    ]
    first = len(c.f)
    c.add([petal(i, t, d) for t, d in rows for i in ribs], faces, "marble", True)
    for i in range(n):
        c.polygon_data[first + (m - 2) * n + i] = finish(c, "stone")
    for j in range(m - 3):
        for i in range(n):
            if i % 10 in (0, 1):
                c.polygon_data[first + j * n + i] = finish(c, "stone")
    # Three arcing rows follow the dots to the edge of each half. Treat
    # only the low central mark as a bead on the fold of the impression.
    for side in (-1, 1):
        for row in ((4.0, 5.06, 5.61), (10.92, 11.37, 12.34), (18.72, 19.52, 19.76)):
            for i, t, r in zip(row, [0.235, 0.503, 0.768], [0.016, 0.021, 0.023]):
                pearl(c, petal(i if side > 0 else len(outline) - i, t), r)
    pearl(c, petal(28, 0.79), 0.022)

    outlet(c)


def outlet(c):
    """The blind recess is a continuity check at the existing jet datum."""
    n = 24
    rings = [
        (0.083, -0.436),
        (0.084, -0.514),
        (0.076, -0.561),
        (0.072, -0.584),
        (0.07, -0.6),
        (0.064, -0.613),
        (0.055, -0.611),
        (0.052, -0.604),
        (0.047, -0.581),
    ]
    c.stack(
        [
            [(r * cos(i * tau / n), y, _MOUTH + r * sin(i * tau / n)) for i in range(n)]
            for r, y in rings
        ],
        "marble",
        True,
    )
    # The lip, bevel and back of the well share edges. A separate small
    # insert can disappear when the travel mesh is reduced.
    j = len(c.polygon_data) - 2
    c.polygon_data[j - 5 * n : j - n] = [finish(c, "trim")] * (4 * n)
    c.polygon_data[j - n : j] = [finish(c, "shadow")] * n
    c.polygon_data[j + 1] = finish(c, "shadow", False)


def boss():
    c = Course("shell.screen", "Roundel • folded leaf")
    roundel(c)
    folded_leaf(c)
    c.object()


def pedestal(u, t, relief=0):
    """Fluted neck. Seven panels open into the lower face of the tray."""
    a = 0.388 * u + 0.116 * sin(u * 0.888)
    w = 0.313 + 0.166 * (1 - t) ** 2.87
    v = 0.486 - 0.318 * t - 0.074 * t * t
    d = relief - min(1, t * 6.2) * (0.018 * abs(sin(pi * u)) ** 22 + 0.011 * abs(sin(pi * u)) ** 3)
    # Keep the drop faces clear of the existing strings until the joint.
    y = -0.52 + 0.432 * t - 0.046 * sin(pi * max(0, t - 0.614) / 0.386) ** 2
    return ((w + d) * sin(a), y - (v + d) * cos(a), 3.448 - 1.071 * t)


def neck(c):
    """Seven fluted panels carrying shallow leaves, a turned heart and drops."""
    # Draw the recesses and crests in the plane of one panel, then turn
    # this continuous carved skin into the breast of the shell.

    pts, edges = [], []
    scale = 0.174

    def point(u, t, d=0):
        pts.append((u, t, d))
        return len(pts) - 1

    def stroke(row):
        edges.extend(pairwise(row))
        return row

    def ridge(k, data):
        """Each row carries position on the panel, descent, half width and rise."""
        path = [Vector((u * scale, t)) for u, t, w, d in data]
        rows = []
        for i, (u, t, w, d) in enumerate(data):
            dx, dy = (path[min(len(path) - 1, i + 1)] - path[max(i - 1, 0)]).normalized()
            rows.append(
                stroke(
                    [
                        point(k + u + f * w * dy / scale, t - f * w * dx, h * 0.805)
                        for f, h in [(-1, -0.005), (-0.53, d), (0.53, d), (1, -0.005)]
                    ]
                )
            )
        for row in zip(*rows):
            stroke(row)

    # Vertical flutes. Each edge and centreline continues below the relief.
    levels = [0, 0.065, 0.157, 0.22, 0.286, 0.363, 0.432, 0.536, 0.63, 0.796, 0.877, 1]
    left, right = [], []
    upper, lower = [], []
    for i in range(29):
        u = -3.5 + (i // 4) + (0, 0.073, 0.5, 0.927)[i % 4]
        ts = [0, 0.036, 0.64, 0.796, 0.877, 1] if i % 4 == 2 else levels
        row = [point(u, t) for t in ts]
        if i % 4 != 2:
            stroke(row)
        if i == 0:
            left = row
        if i == 28:
            right = row
        upper.append(row[0])
        lower.append(row[-1])
    for k in range(-3, 4):
        for s in (-1, 1):
            for t, h in [(0.083, 0.045), (0.136, 0.085), (0.434, 0.1)]:
                ridge(
                    k,
                    [
                        (s * u, t + h * f, w, d)
                        for u, f, w, d in [
                            (0.058, 0.027, 0.006, 0.009),
                            (0.136, 0.24, 0.013, 0.022),
                            (0.231, 0.5, 0.018, 0.024),
                            (0.29, 0.77, 0.013, 0.017),
                            (0.356, 1, 0.004, 0.004),
                        ]
                    ],
                )
        hook = [
            (0, 0.329, 0.008, 0.014),
            (0.097, 0.319, 0.009, 0.016),
            (0.205, 0.303, 0.009, 0.017),
            (0.287, 0.291, 0.009, 0.016),
            (0.327, 0.273, 0.009, 0.015),
            (0.323, 0.256, 0.009, 0.016),
            (0.285, 0.244, 0.008, 0.017),
            (0.204, 0.237, 0.008, 0.015),
            (0.127, 0.24, 0.008, 0.014),
            (0.081, 0.25, 0.007, 0.012),
            (0.096, 0.261, 0.007, 0.014),
            (0.157, 0.266, 0.006, 0.012),
            (0.195, 0.263, 0.003, 0.006),
        ]
        ridge(k, [(-u, t, w, d) for u, t, w, d in reversed(hook[1:])] + hook)

        for t, h, w in [
            (0.366, 0.026, 0.028),
            (0.412, 0.013, 0.015),
            (0.505, 0.06, 0.012),
            (0.596, 0.017, 0.015),
        ]:
            point(k, t, 0.019)
            for r, d in ((1, -0.003), (0.715, 0.014)):
                oval = [
                    point(
                        k + r * w * (1 - 0.2 * sin(a)) * cos(a) / scale,
                        t + r * h * sin(a),
                        d,
                    )
                    for i in range(7)
                    for a in (tau * i / 7,)
                ]
                stroke(oval + [oval[0]])
    _, _, triangles, source, _, _ = delaunay_2d_cdt(
        [Vector((u * scale, t)) for u, t, d in pts], edges, [], 0, 1e-6, True
    )
    if len(source) != len(pts) or any(len(p) != 1 for p in source):
        raise ValueError("The neck relief has crossing edges or merged vertices")
    faces = [tuple(source[i][0] for i in tri) for tri in triangles]
    verts = [pedestal(u, t, d) for u, t, d in pts]

    # A solid return reaches the supporting stone at the back.
    for indices in zip(left, right):
        for i in indices:
            x, _, z = verts[i]
            verts.append((x, -0.042, z))
    j = len(pts)
    for i, (a, b) in enumerate(zip(left, right)):
        if i:
            faces.extend(
                [
                    (a, left[i - 1], j - 2, j),
                    (b, right[i - 1], j - 1, j + 1),
                    (j, j + 1, j - 1, j - 2),
                ]
            )
        j += 2
    faces.extend([upper + [len(pts) + 1, len(pts)], lower + [j - 1, j - 2]])
    first = len(c.f)
    c.add(verts, faces, "marble", True)
    for j, p in enumerate(faces[: len(triangles)]):
        cut = any(pts[i][-1] > 0 for i in p)
        if cut:
            c.polygon_data[first + j] = finish(c, "trim")
        elif all(abs(sin(pts[i][0] * pi)) > 0.936 for i in p):
            c.polygon_data[first + j] = finish(c, "stone")


def carved_tray():
    # Match both the upper impact and the eleven launches of the waterfall.
    # The crest remains a single turned lip. The vertical threads in the
    # print are left to the water model.
    c = Course("shell.screen", "Tray • shell")
    segments = 44
    c.turned(
        (0, -0.52, 0),
        [
            (3.37, 0.428),
            (3.379, 0.466),
            (3.394, 0.485),
            (3.412, 0.49),
            (3.429, 0.523),
            (3.476, 0.598),
            (3.51, 0.643),
            (3.562, 0.69),
            (3.569, 0.746),
            (3.581, 0.772),
            (3.595, 0.778),
            (3.649, 0.778),
            (3.669, 0.767),
            (3.673, 0.709),
            (3.608, 0.451),
            (3.591, 0.375),
            (3.59, 0.263),
        ],
        "marble",
        segments,
    )
    # Keep the shallow undercut of the lip as a clean exit, even when
    # the geometry of the cup is simplified for movement.
    c.polygon_data[7 * segments : 8 * segments] = [finish(c, "stone")] * segments
    neck(c)
    c.object()
