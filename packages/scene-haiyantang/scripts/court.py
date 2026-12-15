"""West court, terrestrial sections, pool furniture and the surviving fragments."""

import itertools
from math import atan2, cos, pi, sin, tau
from random import Random

import broken_flight
import channels
import finial
import frontispiece
import lions
import old_south
import west_garden
from lip import carve
from masonry import Course, offset, rounded, xyz
from mathutils import Matrix, Vector
from tablet import relief
from urn import fountain
from workshop import PLAN

HALF = [Vector(p) for p in PLAN["basin"]]
STAIRS = [Vector(p) for p in PLAN["stair"]]
SEATS = [Vector(p) for p in PLAN["seats"]]
TOP = PLAN["deck"]


def sidepath(points, side):
    return [Vector((side * p[0], p[1])) for p in points]


def longpath(points):
    return sidepath(points[1:][::-1], -1) + points


def block_line(c, a, b, z, w, h, material, bevel=0, gap=0.005):
    mid = (a + b) / 2
    c.box(
        *mid,
        z,
        (a - b).length - gap,
        w,
        h,
        material,
        bevel,
        atan2(b.y - a.y, b.x - a.x),
    )


def band(c, path, d1, d2, base, top, color, bevel=0, joint=0.004):
    inner, outer = offset(path, d1), offset(path, d2)
    for a, b, u, v in zip(inner, inner[1:], outer, outer[1:]):
        # Near a tight return the mitred ends on one edge pass each
        # other. Keep both edges in place and connect the nearer ends.
        if (b - a).dot(v - u) < 0:
            a, b = b, a
        c.slab(
            [a.lerp(b, joint), b.lerp(a, joint), v.lerp(u, joint), u.lerp(v, joint)],
            base,
            top,
            color,
            bevel,
        )


def half_width(y):
    """Horizontal sections for the paving, including the overhang under the coping."""
    hits = [0]
    for a, b in itertools.pairwise(HALF):
        if a.y < y <= b.y:
            hits.append(a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y))
    return max(hits)


def diagonal_flags(side, color):
    """Cut the oblique courses at the edges of the axial pavement (plate X).

    Only the approach west of the curved lip is regular enough for this
    interpretation. Each side is a separate editable mesh. No image texture.
    """

    def clip(points, axis, bound, sign):
        out = []
        for i, q in enumerate(points):
            p = points[i - 1]
            a, b = sign * (p[axis] - bound), sign * (q[axis] - bound)
            if (a > 0) != (b > 0):
                out.append(p.lerp(q, a / (a - b)))
            if b > 0:
                out.append(q)
        return out

    c = Course("ground", "Diagonal flags • " + str(side))
    # Local random sequence keeps other materials stable across edits.
    rng = Random(1784 + side)
    angle = -0.62
    u, v = Vector((cos(angle), sin(angle))), Vector((-sin(angle), cos(angle)))
    width, depth = 1.42, 0.76
    dx, dy = u * (width / 2 - 0.005), v * (depth / 2 - 0.005)
    for row in range(-19, 20):
        for col in range(-10, 11):
            m = Vector((9.55, -27.5)) + v * row * depth + u * ((col + (row % 2) * 0.5) * width)
            poly = [m - dx - dy, m + dx - dy, m + dx + dy, m - dx + dy]
            for axis, bound, sign in [
                (0, 1.13, 1),
                (0, 18.02, -1),
                (1, -36.9, 1),
                (1, -18.204, -1),
            ]:
                poly = clip(poly, axis, bound, sign)
            poly = [v for i, v in enumerate(poly) if (poly[i - 1] - v).length > 0.028]
            if len(poly) < 3:
                continue
            variation = rng.random()
            slab = color if variation < 0.83 else "limestone" if variation < 0.94 else "ashlar"
            c.slab(
                [(side * x, y) for x, y in poly],
                -0.08,
                rng.uniform(-0.003, 0.002),
                slab,
                0.012,
            )
    c.object()


def fit_to_lip(c, side, x, edge, y, top, color):
    """Trim the three western courses to the actual changes of direction.

    Over the west arc the shoreline is single-valued in X, even on the
    straight section with two points at Y=-16.08. The trimmed end of a
    flag lies under the coping. Do not interpolate across a whole row.
    """
    lo, hi = y + 0.004, y + 0.846
    x0, x1 = max(half_width(lo), x + 0.004), edge - 0.004
    if x1 - x0 < 0.03:
        return

    def upper(u):
        for p, q in itertools.pairwise(HALF):
            if p.x <= u <= q.x:
                return min(hi, p.y + (q.y - p.y) * (u - p.x) / (q.x - p.x))
        return hi

    turns = [v.x for v in HALF if lo < v.y < hi] + [half_width(hi)]
    vertices = [(x0, lo), (x1, lo)]
    for u in [x1, *sorted((u for u in turns if x0 < u < x1), reverse=True), x0]:
        v = upper(u)
        if v - lo > 0.012 and (u == x0 or u == x1 or x0 + 0.02 < u < x1 - 0.02):
            vertices.append((u, v))
    if len(vertices) >= 3:
        c.slab([(side * u, v) for u, v in vertices], -0.08, top, color, 0.011)


def paving(phase, rng):
    site = phase == "site"
    stone = "paving" if phase == "qing" else "ashlar"
    c = Course("ground", "Earth and hardstanding")
    c.box(0, 0, -1.1, 116, 125, 0.47, "earth")
    for side in [-1, 1]:
        c.box(side * 38, 0, -0.72, 40, 110, 0.65, "grass")
    c.box(0, -49, -0.72, 36, 25, 0.65, "grass")
    c.box(0, 31, -0.72, 36, 62, 0.65, "grass")
    if not site:
        c.box(0, -6, -0.69, 24, 25, 0.075, "limestone" if phase == "qing" else "earth")
    # Avoid ground under the water. Course joints terminate below the shaped coping.
    # mathutils stores float32. Avoid a wafer between the Python literal
    # -17.85 and its float32 transcription at the very front of the rim.
    cuts = sorted({-37, -30, -20, -18, 0, 1.4, *[round(a.y, 4) for a in HALF]})
    for lo, hi in itertools.pairwise(cuts):
        u = half_width(lo + 0.0001)
        v = half_width(hi - 0.0001)
        for s in [-1, 1]:
            c.slab(
                [(s * u, lo), (s * v, hi), (s * 18.1, hi), (s * 18.1, lo)],
                -0.73,
                -0.05,
                "grass" if site else "ashlar",
            )
    c.object()
    if site:
        c = Course("ground", "Cleared ground")
        for s in [-1, 1]:
            c.box(s * 10, 3, -0.45, 19.98, 8, 0.425, "grass")
        # An interpretive viewing path, separate from the rail.
        # End the viewing walk with a weathered dressing outside the fence.
        c.box(0, -28, -0.112, 35.1, 18.8, 0.11, "ashlar")
        for side in (-1, 1):
            for i in range(20):
                c.box(
                    side * (i + 0.5) * 0.88,
                    -18.67,
                    -0.087,
                    0.873,
                    0.31,
                    0.09,
                    "worn",
                    0.021,
                )
        from remains import gravel

        gravel(c, rng, half_width, PLAN["fountain"][1])
        c.object()
        return
    for s in [-1, 1]:
        diagonal_flags(s, stone)
        c = Course("ground", ("North" if s < 0 else "South") + " flagstones")
        for j in range(46):
            y = -36.9 + j * 0.85
            if y > 1:
                break
            # The edge at the next row may bend outwards. Cut the last flag at the lip.
            v0, v1 = half_width(y), half_width(y + 0.85)
            x = 1.13
            for k in range(15):
                w = min(18.02 - x, 1.19 if k else [0.60, 1.19][j % 2])
                if w < 0.06:
                    break
                edge = x + w
                # Keep the material sequence unchanged for the stairs,
                # fragments and all existing flags beyond this local repair.
                whole = edge > max(v0, v1) + 0.06
                color, top = stone, 0
                if whole:
                    variation = rng.random()
                    top = rng.uniform(-0.003, 0.002)
                    color = (
                        stone if variation < 0.83 else "limestone" if variation < 0.94 else "ashlar"
                    )
                if 22 <= j <= 24 and x < v1:
                    fit_to_lip(c, s, x, edge, y, top, color)
                elif j >= 22 and whole:
                    left, right = max(x, v0), max(x, v1)
                    c.slab(
                        [
                            (s * (left + 0.004), y + 0.004),
                            (s * (edge - 0.004), y + 0.004),
                            (s * (edge - 0.004), y + 0.846),
                            (s * (right + 0.004), y + 0.846),
                        ],
                        -0.08,
                        top,
                        color,
                        0.013,
                    )
                x = edge
        c.object()
    c = Course("ground", "Axial paving")
    c.box(0, -18.035, -0.08, 2.252, 0.322, 0.08, stone, 0.012)
    for i in range(22):
        y = -36.9 + i * 0.85
        c.box(0, y + 0.425, -0.08, 1.98, 0.843, 0.081, stone, 0.015)
        for s in [-1, 1]:
            c.box(s * 1.06, y + 0.425, -0.08, 0.128, 0.843, 0.081, "granite", 0.007)
            c.box(s * 0.934, y + 0.425, -0.004, 0.012, 0.839, 0.008, "limestone")
    c.object()


def wall_flower(wall, x, y, z, size):
    """Five folded petals on the distant pilasters, each with a raised midrib."""
    root = Vector((x, y, z))
    for k in range(5):
        orientation = Matrix.Rotation(k * tau / 5, 3, "Y")
        # A petal is a closed octahedron. The back enters the pier and the
        # front fold projects into the light. These sit outside the walk.
        points = [
            (0, 0, 0),
            (-0.32, 0, 0.61),
            (0, -0.29, 0.61),
            (0.32, 0, 0.61),
            (0, 0.067, 0.61),
            (0, -0.066, 1),
        ]
        wall.add(
            [root + orientation @ (Vector(p) * size) for p in points],
            [(end, i + 1, (i + 1) % 4 + 1) for i in range(4) for end in (0, 5)],
            "limestone",
        )
    wall.ball(
        (x, y - size * 0.16, z),
        (size * 0.32, size * 0.26, size * 0.32),
        "trim",
        n=5,
        rings=2,
    )


def boundary(phase):
    """The engraving shows pilastered edges. End the study at the edge of the garden."""
    if phase == "site":
        return
    for s in (-1, 1):
        # The decorated face is local -Y. Orient it towards the stairs on
        # both sides and carry both walls to the same line behind the trees.
        wall = Course("garden", "Garden boundary " + str(s), (s * 27, -10.95, 0), -s * pi * 0.5)
        for i in range(-11, 12):
            x = i * 3.4
            wall.box(x, 0, -0.32, 3.395, 0.55, 3.64, "gardenPlaster")
            wall.box(x, -0.03, 0.01, 3.40, 0.74, 0.42, "limestone", 0.04)
            wall.box(x, -0.025, 2.94, 3.40, 0.83, 0.19, "stone", 0.04)
            wall.box(x, -0.02, 3.14, 3.4, 1.04, 0.16, "granite", 0.05)
            wall.box(x, 0, 3.30, 3.4, 0.72, 0.12, "jadeDark")
            wall.box(x - 1.7, -0.32, 0.37, 0.40, 0.28, 2.61, "stone", 0.02)
            wall.box(x - 1.7, -0.36, 2.72, 0.58, 0.39, 0.20, "trim", 0.026)
            if abs(i) < 10:
                wall_flower(wall, x - 1.7, -0.454, 2.52, 0.185)
        wall.object()
    west_garden.avenue(phase)


def coping(phase, rng):
    path = rounded(longpath(HALF[:17]), 2)
    c = Course("pool", "Scalloped rim")
    if phase == "site":
        # Both 2021 views show long dressed runs near the central bend, with
        # the upper surface almost flush with the modern ground. C048, C059.
        for i, (a, b) in enumerate(itertools.pairwise(path)):
            mid = (a + b) * 0.5
            if abs(mid.x) < 3.65 or (i % 13 not in (1, 5, 6) and abs(mid.x) < 7.92):
                height = rng.uniform(0.42, 0.485)
                block_line(c, a, b, -0.48, 0.415, height, "ruin", 0.013, 0.015)
                block_line(c, a, b, -0.494, 0.52, height - 0.02, "worn", 0.021, 0.012)
        for s in (-1, 1):
            # Loose fragments interrupt the exposed rim. Their quantity and
            # orientation are illustrative, not an archaeological inventory.
            for i in range(5):
                x = s * (3.60 + 0.801 * i)
                y = -16.39 + 0.23 * i + rng.uniform(-0.10, 0.16)
                fragment(
                    c,
                    rng,
                    x,
                    y,
                    -0.43,
                    0.74,
                    0.63,
                    rng.uniform(0.41, 0.56),
                    "ruinLight",
                    rng.uniform(-0.31, 0.40),
                )
        c.turned(
            (0, PLAN["fountain"][1], -0.38),
            [
                (0, 0.92),
                (0.09, 0.92),
                (0.122, 0.85),
                (0.122, 0.27),
                (0.103, 0.245),
                (0.103, 0.036),
            ],
            "worn",
            40,
            False,
        )
        c.turned((0, PLAN["fountain"][1], -0.30), [(0, 0.041), (0.086, 0.041)], "brick", 12)
        c.object()
        return
    band(c, path, -0.13, 0.44, -0.66, 0.035, "ashlar")
    band(c, path, -0.18, 0.48, 0.034, 0.145, "marble", 0.024)
    band(c, path, -0.09, 0.41, 0.144, 0.206, "stone", 0.018)
    p = offset(path, -0.025)
    c.pipe([xyz(v, 0.202) for v in p], 0.041, "trim", 8)
    c.object()
    if phase == "qing":
        c = Course("pool", "Scrolls on the west lip")
        # Project every appliqué back onto the carved backing. In plan the
        # frontal cusp turns too sharply for a circular or parabolic fit.
        face = offset([v for v in path if abs(v.x) < 7.56], -0.168)

        def lip(x):
            return next(
                a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x)
                for a, b in itertools.pairwise(face)
                if a.x <= x <= b.x
            )

        band(c, face, -0.006, 0.266, 0.158, 0.326, "stone", 0.012, 0.0007)
        c.pipe([xyz(v, 0.294) for v in face], 0.054, "marble", 8)
        c.object()
        carve(lip)


def seats(phase, rng):
    # Arcuate footing, separate projecting plinth and recessed relief on every bay.
    path = (
        [SEATS[0] - (SEATS[1] - SEATS[0]) * 0.5]
        + SEATS
        + [SEATS[-1] + (SEATS[-1] - SEATS[-2]) * 0.50]
    )
    corners = [path[0]] + [a.lerp(b, 0.5) for a, b in itertools.pairwise(SEATS)] + [path[-1]]
    site = phase == "site"
    old = phase != "qing"
    for s in [-1, 1]:
        c = Course("plinth", "Seat beds " + str(s))
        curve = sidepath(corners, s)
        for d1, d2, b, h, col in [
            (-0.92, 0.87, -0.63, -0.21, "ashlar"),
            (-1, 0.93, -0.21, -0.12, "trim"),
            (-0.9, 0.83, -0.12, 0.05, "marble"),
        ]:
            band(c, curve, s * d1, s * d2, b, h, "worn" if site else col, 0.015)
        if not site:
            band(c, curve, s * -0.63, s * 1.67, -0.5, 1.09, "stone", 0.012)
            band(c, curve, s * -0.15, s * 1.79, 1.09, 1.175, "marble", 0.014)
            c.slab(
                [
                    (s * 2.3, -3.2),
                    (s * 3.6, 0),
                    (s * 8, -3.7),
                    (s * 10.3, -4.77),
                    (s * 8.65, -7.1),
                ],
                -0.21,
                1.083,
                "limestone",
                0.025,
            )
        c.object()
        for i, (a, b) in enumerate(itertools.pairwise(curve)):
            mid = (a + b) * 0.5
            along = (b - a) * s
            w = along.length
            # S014, S027. The northern faces occur as a group of four, a
            # break and an isolated, turned panel. One is clear to the south.
            isolated = site and s == -1 and i == 5
            if isolated:
                w *= 0.80
                mid += Vector((0.025, 0.10))
            section = Course(
                "plinth",
                f"Tablet {s} • {i + 1}",
                (*mid, 0),
                atan2(along.y, along.x) - (0.43 if isolated else 0),
            )
            broken = site and ((s == 1 and i != 1) or (s == -1 and i == 4))
            height = 1.02 if site else 1.30
            base = "ruin" if old else "stone"
            face = "ruinLight" if old else "marble"
            if broken:
                # S014 and S027. The broken beds expose long moulded runs
                # across the south row. Keep large gaps away from the shell.
                from remains import loose_seat

                loose_seat(section, s, i, w)
            else:
                # Use radial joints at both ends rather than overlapping boxes
                # across every change of direction of the seat row.
                stones = Course("plinth", f"Plinth cap {s} • {i + 1}")
                for d, bottom, h, material, bev in [
                    (0.726, 0.026, height - 0.218, base, 0.012),
                    (0.786, height - 0.219, height - 0.149, face, 0.012),
                    (0.748, height - 0.151, height - 0.115, base, 0.008),
                    (0.835, height - 0.116, height, face, 0.017),
                ]:
                    if isolated:
                        section.box(
                            0,
                            0,
                            bottom,
                            w + 0.13 * (d - 0.71),
                            d * 2,
                            h - bottom,
                            material,
                            bev,
                        )
                        continue
                    left = offset(curve, -s * d)
                    right = offset(curve, s * d)
                    p, q, u, v = left[i], left[i + 1], right[i], right[i + 1]
                    stones.slab(
                        [
                            p.lerp(q, 0.0015),
                            q.lerp(p, 0.0015),
                            v.lerp(u, 0.0015),
                            u.lerp(v, 0.0015),
                        ],
                        bottom,
                        h,
                        material,
                        bev,
                    )
                stones.object()
                section.box(
                    0,
                    -0.739,
                    0.055,
                    w - 0.15,
                    0.055,
                    height - 0.32,
                    "worn" if old else "limestone",
                    0.018,
                )
                relief(section, w, height, phase, s, i)
                for sign in [-1, 1]:
                    section.box(
                        sign * (w * 0.5 - 0.045),
                        -0.765,
                        0.04,
                        0.074,
                        0.102,
                        height - 0.255,
                        face,
                        0.012,
                    )
            section.object()
        if not site:
            c = Course("plinth", "Bench returns " + str(s))
            c.slab(
                [
                    (s * 2.01, 0.02),
                    (s * 4.3, 0.02),
                    (s * 5.24, -3.70),
                    (s * 2.34, -4.13),
                ],
                -0.63,
                1.25,
                "stone",
                0.027,
            )
            c.slab(
                [
                    (s * 1.98, 0.02),
                    (s * 4.3, 0.02),
                    (s * 5.23, -3.8),
                    (s * 2.30, -4.18),
                ],
                1.23,
                1.296,
                "marble",
                0.017,
            )
            c.object()


def stair_flights(phase, rng):
    """Radial risers and continuous moulded edges between the three landings."""
    center = [Vector(p[:2]) for p in STAIRS]
    rise = [p.z for p in STAIRS]
    hw = PLAN["stairWidth"] * 0.5
    stone = "marble" if phase == "qing" else "ruin"
    for s in [-1, 1]:
        poly = sidepath(center, s)
        li, ro = [offset(poly, s * k) for k in (hw, -hw)]
        apron = offset(poly, s * (hw + 0.104))
        inner = Course("stairs", "Inner string course")
        for i, (p, q, a, b) in enumerate(zip(li, li[1:], apron, apron[1:])):
            z1, z2 = rise[i], rise[i + 1]
            # Hide the radial ends of the individual steps beneath a continuous
            # stone band just outside the walking line.
            inner.stack(
                [
                    [xyz(v, -0.18) for v in (p, q, b, a)],
                    [xyz(v, z + 0.066) for v, z in ((p, z1), (q, z2), (b, z2), (a, z1))],
                ],
                "stone",
            )
            for z, radius, col in [(0.070, 0.082, stone), (-0.108, 0.054, "limestone")]:
                inner.pipe([xyz(a, z1 + z), xyz(b, z2 + z)], radius, col, 8)
        inner.object()
        for index, (p, q, r, t) in enumerate(zip(li, li[1:], ro, ro[1:])):
            base = rise[index]
            diff = rise[index + 1] - base
            count = 3 if diff > 0 else 2
            flight = Course("stairs", f"Flight {s} • {index + 1:02}")
            for j in range(count):
                z = base + diff * (j + 1) / count
                a, b = p.lerp(q, j / count), p.lerp(q, (j + 1) / count)
                c, d = r.lerp(t, j / count), r.lerp(t, (j + 1) / count)
                flight.slab(
                    [a, b, d, c],
                    -0.22,
                    z - 0.082,
                    "stone" if phase == "qing" else "worn",
                )
                flight.slab(
                    [
                        a.lerp(b, -0.043),
                        b.lerp(a, 0.003),
                        d.lerp(c, 0.003),
                        c.lerp(d, -0.043),
                    ],
                    z - 0.09,
                    z,
                    stone,
                    0.012,
                )
                block_line(flight, a, c, z - 0.056, 0.088, 0.038, stone, 0.009)
            flight.object()
        for side in [-1, 1]:
            line = offset(poly, s * side * (hw - (0.045 if phase == "qing" else 0.09)))
            if phase == "qing":
                channels.flight(line, rise, s, side)
                continue
            # The photograph only constrains parts of these broken parapets.
            # Retain the scattered supports. No jets in this period.
            base = Course("stairs", "Parapet footing")
            trim = Course("gutter", "Scalloped parapet")
            for i, (a, b) in enumerate(itertools.pairwise(line)):
                # H and the Child detail show displaced stones along the
                # inner return. Keep the two lower courses in shadow.
                loose = broken_flight.missing(s, side, i)
                span = (b - a).length
                A, B = Vector(xyz(a, rise[i])), Vector(xyz(b, rise[i + 1]))
                for d, w, col in [
                    (0.15, 0.156, "stone"),
                    (0.31, 0.095, stone),
                    (0.83, 0.11, stone),
                    (0.93, 0.081, "trim"),
                ]:
                    if d > 0.5 and loose:
                        continue
                    if d > 0.5 and i < 12 and ((i + side + s) % 4 in [0, 1] or (i + side) % 3 != 1):
                        continue
                    base.pipe(
                        [A + Vector((0, 0, d)), B + Vector((0, 0, d))],
                        w,
                        col,
                        8 if d > 0.45 else 6,
                    )
                if rng.random() < 0.42 or loose:
                    continue
                # A breathing space between each pair of shouldered balusters.
                for t in [0.29, 0.71]:
                    mid = A.lerp(B, t)
                    scale = min(1.0, span / 1.55)
                    trim.turned(
                        mid,
                        [
                            (0.30, 0.17 * scale),
                            (0.39, 0.177 * scale),
                            (0.46, 0.11 * scale),
                            (0.52, 0.135 * scale),
                            (0.65, 0.077 * scale),
                            (0.72, 0.094 * scale),
                            (0.82, 0.16 * scale),
                        ],
                        stone,
                        8,
                    )
            for i, p in enumerate(line):
                if broken_flight.missing(s, side, i) or (i < 12 and (i + side) % 3 == 0):
                    continue
                z = rise[i]
                base.box(*p, z - 0.015, 0.44, 0.44, 0.23, "limestone", 0.025)
                base.box(*p, z + 0.195, 0.33, 0.33, 0.70, stone, 0.015)
                base.box(*p, z + 0.884, 0.435, 0.435, 0.105, stone, 0.018)
                base.box(*p, z + 0.987, 0.38, 0.38, 0.08, "stone", 0.018)
            base.object()
            trim.object()
        # Interior wall from the bench back to the flight, including the diagonal
        # returning string-course. The footprints avoid a slope through the pool.
        cascade = PLAN["cascade"]
        if phase == "photo" and s > 0:
            cascade = old_south.section(cascade)
            old_south.build()
        path = sidepath([Vector(p[:2]) for p in cascade], s)
        # The outer end meets the inner curb. Stop the backing masonry
        # short of the steps to leave their inner string clear.
        edge = offset(path, s * 1.18)
        edge[-1] = path[-1] + Vector((0.306 * s, 1.118))
        for j, (a, b) in enumerate(itertools.pairwise(path)):
            a1, b1 = edge[j], edge[j + 1]
            wall = Course("gutter", f"Cascade {s} • {j}")
            z1, z2 = cascade[j][2], cascade[j + 1][2]
            wall.stack(
                [
                    [xyz(v, -0.07) for v in [a, b, b1, a1]],
                    [xyz(a, z1), xyz(b, z2), xyz(b1, z2), xyz(a1, z1)],
                ],
                "stone",
            )
            for k, radius in [(-0.17, 0.076), (0.015, 0.103), (0.16, 0.059)]:
                wall.pipe([xyz(a, z1 + k), xyz(b, z2 + k)], radius, stone, 8)
            if not PLAN["cupsPerBay"][j]:
                channels.landing(a, b, z1, s, phase)
            elif phase == "qing":
                channels.zodiac(a, b, z1, z2, s, j)
            wall.object()


def upper_walk(phase):
    stone = "marble" if phase == "qing" else "ruinLight"
    # Outer corners meet the stairs at x = ±4.3, y = 6.48. No floating steps.
    c = Course("stairs", "Upper terrace")
    c.box(0, 7.57, -0.32, 8.56, 14.84, 5.39, "stone")
    c.box(0, 7.56, 4.72, 8.78, 14.86, 0.15, "limestone", 0.02)
    c.box(0, 7.53, 4.87, 8.9, 14.92, 0.15, stone, 0.02)
    c.box(0, 7.5, 5.02, 8.62, 15, 0.164, "stone")
    for i in range(18):
        for j in range(7):
            c.box(
                (j - 3) * 8.6 / 7,
                (i + 0.5) * 15 / 18,
                5.098,
                8.6 / 7 - 0.006,
                15 / 18 - 0.006,
                0.102,
                "paving" if j in (0, 6) else "stone",
                0.011,
            )
    c.object()
    c = channels.Rail("Parapet to the door")
    for s in [-1, 1]:
        for start, stop in [(0.04, 4.56), (8.37, 15.0)]:
            if phase == "photo" and s > 0 and stop == 4.56:
                # The south side of the terrace reads as a low, ragged
                # edge in H. Keep only the footing on this short return.
                c.box(
                    4.15,
                    (start + stop) / 2,
                    5.2,
                    0.38,
                    stop - start,
                    0.175,
                    stone,
                    0.014,
                )
                continue
            n = round((stop - start) * 1.14)
            for j in range(n + 1):
                y = start + (stop - start) * j / n
                if phase == "photo" and j % 4 == 1:
                    continue
                if j % 3 == 0 or j == n:
                    if phase == "qing":
                        # Close the screen on its old centreline. The two
                        # posts at the stair opening receive a return each.
                        joint = 0
                        if j == 0 and start == 0.04:
                            y, joint = 0.11, s
                        elif j == 0 or (j == n and stop == 4.56):
                            joint = -s
                        channels.newel(c, (4.15 * s, y, 5.2), pi / 2, deck=True, joint=joint)
                    else:
                        c.box(4.15 * s, y, 5.2, 0.30, 0.30, 0.92, stone, 0.02)
                        c.box(4.15 * s, y, 6.105, 0.41, 0.41, 0.105, "trim", 0.015)
                elif phase == "qing":
                    channels.baluster(c, (4.15 * s, y, 5.2), deck=True)
                else:
                    c.turned(
                        (4.15 * s, y, 5.2),
                        [
                            (0.06, 0.17),
                            (0.22, 0.19),
                            (0.35, 0.09),
                            (0.53, 0.14),
                            (0.7, 0.065),
                            (0.85, 0.18),
                        ],
                        stone,
                        10,
                    )
            for base, h, w in [
                (5.2, 0.175, 0.38),
                (6.01, 0.10, 0.31),
                (6.104, 0.065, 0.39),
            ]:
                c.box(4.15 * s, (start + stop) / 2, base, w, stop - start, h, stone, 0.014)
    if phase == "qing":
        # The raised crest belongs to the screen. Turn both square ends
        # into the open side rails, leaving the centre to the fish.
        c.box(0, 0.105, 5.175, 8.55, 0.326, 0.264, "stone", 0.017)
        for s in (-1, 1):
            c.box(3.07 * s, 0.105, 5.36, 2.52, 0.31, 0.153, stone, 0.017)
            c.box(3.07 * s, 0.105, 5.484, 2.57, 0.384, 0.065, "trim", 0.009)
    c.object()


def fragment(c, rng, x, y, b, w, d, h, material, yaw=0):
    """Fractured dressed masonry. Keep a recognisable course with worn arrises."""
    u = Vector((cos(yaw), sin(yaw)))
    v = Vector((-sin(yaw), cos(yaw)))
    cuts = []
    for a, t in [(1, 1), (-1, 1), (-1, -1), (1, -1)]:
        for k in [0, 1]:
            loss = rng.uniform(0.042, 0.245) * min(w, d)
            du, dv = (0, loss) if (a * t > 0) == (k == 0) else (loss, 0)
            cuts.append((a * (w * 0.5 - du), t * (d * 0.5 - dv)))
    rings = []
    for level, shrink in [(0, 0.91), (0.1, 1), (0.85, 1), (1, 0.89)]:
        ring = []
        for a, q in cuts:
            pos = (
                Vector((x, y))
                + u * (a * shrink + rng.uniform(-0.012, 0.012))
                + v * (q * shrink + rng.uniform(-0.012, 0.012))
            )
            ring.append((*pos, b + level * h + h * rng.uniform(-0.044, 0.015)))
        rings.append(ring)
    c.stack(rings, material)


def surviving_elements(rng):
    from remains import build

    path = longpath(
        [
            Vector(p)
            for p in [
                (0, -18.22),
                (2, -18.16),
                (4.25, -17.3),
                (6.6, -16.75),
                (8.01, -15.86),
                (8.81, -14.73),
                (9.26, -12.57),
                (10.9, -9.22),
                (11.5, -6.06),
                (11.38, -4),
                (10.2, -2.4),
                (7.8, -0.86),
                (5.84, -0.2),
                (3.68, -0.05),
            ]
        ]
    )
    build(path)
    c = Course("site.fragments", "Distant rammed earth")
    # S014 and S027 constrain an outline far behind the shell. Two
    # stretches of staggered grey units flank the exposed horizontal layers.
    # Front Y≈50, width≈14.6, crest Z≈5.8 are working estimates only.
    c.box(0, 55.8, -0.19, 14.12, 10.34, 5.91, "brick")
    for j in range(17):
        half = 3.97 - 0.039 * j + rng.uniform(-0.144, 0.21)
        x = rng.uniform(-0.177, 0.164)
        y = 50.02 + rng.uniform(-0.12, 0.15)
        row = []
        for i in range(24):
            px = x - half + 2 * half * i / 23
            row.append((px, y + rng.uniform(-0.17, 0.09)))
        row.extend([(x + half, 51.05), (x - half, 51.05)])
        c.slab(
            row,
            j * 0.348 - 0.15,
            j * 0.348 + 0.214,
            ("worn", "ashlar", "rock", "worn", "limestone", "worn")[j % 6],
            0.016,
        )
    for s in (-1, 1):
        for row in range(36):
            limit = 3.76 - 0.039 * (row * 0.46) + rng.uniform(-0.11, 0.24)
            edge = 7.15 + rng.uniform(-0.06, 0.14)
            z = row * 0.165 - 0.15
            c.box(s * (edge + limit) * 0.5, 50.47, z, edge - limit, 0.90, 0.169, "brick")
            start = limit
            while start < edge - 0.016:
                length = min(edge - start, 0.506 if row % 2 or start > limit else 0.245)
                c.box(
                    s * (start + length * 0.5),
                    50.035 + rng.uniform(-0.092, 0.059),
                    z,
                    max(0.009, length - 0.019),
                    0.60,
                    0.147,
                    rng.choice(("brick", "granite", "granite", "ashlar")),
                )
                start += length
    c.object()
    c = Course("site.fence", "Modern enclosure")
    for a, b in itertools.pairwise(path):
        block_line(c, a, b, 0.81, 0.052, 0.051, "iron")
        block_line(c, a, b, 0.12, 0.042, 0.042, "iron")
        n = round((b - a).length / 0.139)
        for i in range(n):
            x, y = a.lerp(b, i / n)
            if not i:
                c.box(x, y, -0.13, 0.066, 0.066, 1.08, "iron")
                c.turned(
                    (x, y, 0.91),
                    [(0, 0.046), (0.05, 0.062), (0.09, 0.011)],
                    "bronzeDark",
                    6,
                )
            else:
                c.box(x, y, 0.14, 0.019, 0.019, 0.68, "iron")
    c.object()


def build(phase):
    rng = Random(1847)
    paving(phase, rng)
    boundary(phase)
    coping(phase, rng)
    seats(phase, rng)
    if phase == "site":
        surviving_elements(rng)
        return
    stair_flights(phase, rng)
    upper_walk(phase)
    frontispiece.build(phase)
    if phase == "photo":
        broken_flight.build()
    if phase == "qing":
        lions.build()
        import lotus_bank

        lotus_bank.build()
        fountain()
        finial.build()
        west_garden.rock_border()
