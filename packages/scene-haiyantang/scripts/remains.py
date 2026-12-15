"""The visible groups of the modern court. See docs/blender/remains.md.

All measurements are modelling choices. S027 and S014 constrain silhouette
and spacing from two directions, never the placement of individual stones.
"""

import itertools
from math import cos, pi, sin, sqrt, tau
from random import Random

from masonry import Course
from mathutils import Vector


def chip(c, rng, x, y, z, r, material, n=5, rise=0.40):
    """An angular, embedded chip. Smaller fragments taper to one high point."""
    a = rng.random() * tau
    stretch = rng.uniform(0.48, 0.96)
    base, edge = [], []
    turn = a * 0.618 if n >= 7 else 0
    for i in range(n):
        t = a + tau * (i + rng.uniform(-0.14, 0.14)) / n
        v = rng.uniform(0.76, 1.16) * r
        dx, dy = v * cos(t), stretch * v * sin(t)
        dx, dy = dx * cos(turn) - dy * sin(turn), dx * sin(turn) + dy * cos(turn)
        base.append((x + dx, y + dy, z - 0.17 * r))
        edge.append((x + 0.85 * dx, y + 0.85 * dy, z + r * rng.uniform(0.1, 0.55) * rise))
    if n > 5:
        crown = [
            (x + (a - x) * 0.67, y + (b - y) * 0.67, z + rise * r * rng.uniform(0.64, 1.18))
            for a, b, _ in edge
        ]
        rings = [base, edge]
        if r > 0.33 and n == 8:
            # A wider shoulder breaks the planar scar on larger pieces.
            shoulder = []
            for j, (p, q) in enumerate(zip(edge, crown)):
                t = 0.49 + 0.22 * sin(0.3 * j + 7 * a)
                f = 0.916 + 0.076 * cos(a - 2.71 * j)
                shoulder.append((x + (p[0] - x) * f, y + (p[1] - y) * f, p[2] + t * (q[2] - p[2])))
            rings.append(shoulder)
        c.stack(rings + [crown], material)
    else:
        tip = (x + 0.24 * r * cos(a), y + 0.12 * r * sin(a), z + rise * r)
        c.add(
            base + [tip],
            [tuple(reversed(range(n)))] + [(i, (i + 1) % n, n) for i in range(n)],
            material,
        )


def gravel(c, old_rng, half_width, disk_y):
    """Expose a shallow, worn bed. Leave the central disk and the walk clear."""
    rng = Random(170221)

    # Single closed body in place of the site's old flat bottom.
    # Use the same triangle diagonal to place minute chips without gaps.
    points, faces = [], []
    # Quarter-metre cells inside the bowl. The outermost cells extend
    # the single buried backing to X=±12, Y=6.5.
    nx, ny = 83, 76
    for j in range(ny):
        for i in range(nx):
            x = -12 if not i else 12 if i == nx - 1 else -10.25 + i * 0.25
            y = 6.5 if j == ny - 1 else -18.5 + j * 0.25
            disk = (x * x + (y - disk_y) ** 2 - 0.95) * 1.4
            edge = 2 * (half_width(y) - abs(x))
            weight = max(0, min(1, edge, disk))
            silt = 0.024 + 0.009 * sin(x * 2.3 - y) + 0.007 * sin(y * 3.2 + x * 1.3)
            points.append((x, y, -0.35 + weight * (silt + rng.uniform(-0.008, 0.007))))
            if i and j:
                k = len(points) - 1
                faces.append((k - nx - 1, k - nx, k))
                faces.append((k - nx - 1, k, k - 1))
    loop = [
        *range(nx - 1),
        *range(nx - 1, nx * ny - 1, nx),
        *range(nx * ny - 1, nx * (ny - 1), -1),
        *range(nx * (ny - 1), 0, -nx),
    ]
    first = len(points)
    points.extend((points[i][0], points[i][1], -0.69) for i in loop)
    center = len(points)
    points.append((0, -6, -0.69))
    for i, top in enumerate(loop):
        prev = (i - 1) % len(loop)
        faces.append((top, loop[prev], first + prev, first + i))
        faces.append((first + i, first + prev, center))
    c.add(points, faces, "earth", smooth=True)

    def field(x, y):
        i, j = (x + 10.25) * 4, (y + 18.5) * 4
        n = int(i) + nx * int(j)
        u, v = i % 1, j % 1
        lower, upper = min(u, v), max(u, v)
        k = 1 if u > v else nx
        return (
            (1 - upper) * points[n][2]
            + (upper - lower) * points[n + k][2]
            + lower * points[n + nx + 1][2]
        )

    # Preserve the 1847 stream feeding the coping's joints. Each point
    # in the exposed bed now seeds a small patch of sediment.
    for _ in range(2100):
        x = old_rng.uniform(-16.7, 16.7)
        y = old_rng.uniform(-18.38, -1.15)
        inside = abs(x) < half_width(y)
        if not inside and abs(x) < 12 and y < -13.6:
            continue
        r = old_rng.uniform(0.012, 0.092 if inside else 0.16)
        material = old_rng.choice(("worn", "ashlar", "brick", "rock"))
        if inside:
            if (x * x + (y - disk_y) ** 2) < 1.41:
                continue
            distance = half_width(y) - abs(x)
            centre = distance > 1.75 and y < -4.5
            if centre and rng.random() < 0.58:
                continue
            for _ in range(rng.randint(1, 5 if centre else 9)):
                u = x + rng.uniform(-0.26, 0.26)
                v = y + rng.uniform(-0.18, 0.18)
                rock = rng.choice(("earth", "brick", "worn", "brick", "rock"))
                size = 0.016 + r * rng.random() ** 2 * (0.44 if centre else 0.82)
                chip(c, rng, u, v, field(u, v) - 0.002, size, rock)
        else:
            chip(c, rng, x, y, -0.052, 0.46 * r, material)
    # Clusters follow the broken side of the bowl. Keep the modern path even.
    for _ in range(160):
        y = rng.uniform(-15.4, -8.8)
        x = rng.choice((-1, 1)) * (half_width(y) - rng.uniform(0.08, 0.59))
        for _ in range(4):
            u, v = x + rng.uniform(-0.25, 0.25), y + rng.uniform(-0.23, 0.23)
            chip(
                c,
                rng,
                u,
                v,
                field(u, v) - 0.006,
                rng.uniform(0.04, 0.14),
                rng.choice(("rock", "brick", "worn")),
                6,
            )


def dressed(c, rng, x, y, b, w, d, h, material, yaw=0, wear=1, tilt=0, lean=0):
    """A weathered unit with interrupted arrises and a few local losses.

    Use the same perimeter at each level. Cuts are proportional to the
    shorter side so individual chips cannot fold through the opposite wall.
    """
    scale = min(w, d)
    shortest = min(h, scale)
    bevel = min(0.13 * shortest, 0.033 * wear)
    radius = min(0.133, scale * 0.165) * wear
    corners = []
    for a, t in ((1, 1), (-1, 1), (-1, -1), (1, -1)):
        for k in range(2):
            gap = rng.uniform(0.22, 1.25) * radius
            du, dv = (0, gap) if (a * t > 0) == (k == 0) else (gap, 0)
            corners.append((a * (w * 0.5 - du), t * (d * 0.5 - dv)))
    profile = []
    for i, (u, v) in enumerate(corners):
        profile.append(
            (
                u,
                v,
                min(0.22 * h, 0.34 * radius) * rng.random(),
                min(0.32 * h, 0.5 * radius) * rng.random(),
            )
        )
        # Place sharp-sided chips on top and bottom of the longer edges.
        if i % 2 and wear > 0.65 and (i == 5 or rng.random() < 0.35):
            a, t = corners[(i + 1) % 8]
            loc = rng.uniform(0.25, 0.75)
            half = rng.uniform(0.07, 0.16)
            high = rng.random() > 0.28
            for step in (-1, 0, 1):
                s = loc + step * half
                gap = min(0.32 * shortest, 0.9 * radius) if not step else 0.0
                profile.append(
                    (u + (a - u) * s, v + (t - v) * s, 0 if high else gap, gap if high else 0)
                )
    rings = [[], [], [], []]
    side, front = (cos(yaw), sin(yaw)), (-sin(yaw), cos(yaw))
    rough = min(0.014 * wear, 0.08 * shortest)
    for u, v, lower, upper in profile:
        # Cut perpendicular to the edge. A small lean changes the horizon
        # of the slab, leaving a seat along its lowest line.
        shift = min(bevel, 0.12 * scale)
        slope = 0.43 * rough * sin(x * 17 + y)
        for ring, inset, z in [
            (0, shift + lower, 0),
            (1, lower * 0.19, bevel + lower * 0.61),
            (2, upper * 0.12, h - bevel - upper * 0.8),
            (3, shift + upper, h),
        ]:
            f = 1 - inset / sqrt(u * u + v * v)
            xx = u * f
            yy = v * f
            z += slope * yy + tilt * xx
            xx += lean * z
            if ring in (1, 2):
                z += rng.uniform(-rough, rough)
            rings[ring].append(
                (x + side[0] * xx + front[0] * yy, y + side[1] * xx + front[1] * yy, b + z)
            )
    c.stack(rings, material)


def flakes(c, rng, x, y, z, yaw, w, h, count, tilt=0):
    """Exposed aggregate on the rough undercuts. Sink each root in its bed."""
    axis = Vector((cos(yaw), sin(yaw), 0))
    up = Vector((0, 0, 1))
    front = axis.cross(up)
    for _ in range(count):
        u, v = rng.uniform(-0.5, 0.5) * w, rng.uniform(-0.5, 0.5) * h
        a = rng.uniform(0.063, 0.183)
        b = rng.uniform(0.24, 0.63) * a
        slope = rng.uniform(-0.33, 0.27)
        center = Vector((x, y, z)) + axis * u + up * (v + tilt * u)
        rim = []
        for j in range(6):
            t = tau * (j + rng.uniform(-0.22, 0.22)) / 6
            step = a * cos(t) * rng.uniform(0.7, 1.15)
            rim.append(axis * step + up * (b * sin(t) + slope * step))
        base = [center + edge - front * 0.072 for edge in rim]
        lip = [center + edge * 0.87 + front * rng.uniform(-0.026, 0.01) for edge in rim]
        face = [center + edge * 0.55 + front * rng.uniform(0.012, 0.042) for edge in rim]
        c.stack([base, lip, face], rng.choice(("worn", "worn", "worn", "brick")))


def loose_seat(c, side, index, width):
    """Only bays without a reference tablet. Leave the long bed exposed."""
    rng = Random(204 + index + 16 * side)
    if side < 0:
        # At the northern break the light reaches through to the backing.
        # Fill only the very rear corner and keep the moulding below clear.
        dressed(c, rng, 0.12, 0.62, 0.03, width * 0.66, 0.43, 0.2, "worn", 0.058)
    elif index == 0:
        dressed(c, rng, 0.05, 0.09, 0.024, width - 0.08, 1.33, 0.51, "ruin", -0.06)
        dressed(c, rng, 0.03, 0.53, 0.51, width - 0.24, 0.78, 0.37, "worn", -0.08)
        dressed(c, rng, 0.08, 0.13, 0.811, width - 0.11, 1.27, 0.152, "ruin", -0.09, tilt=-0.052)
        dressed(c, rng, 0.08, 0.13, 0.938, width + 0.05, 1.48, 0.144, "worn", -0.09, tilt=-0.051)
    elif index == 5:
        dressed(c, rng, -0.42, -0.42, 0.03, 0.46, 0.47, 0.18, "ruin", -0.09, 1.42)
        dressed(c, rng, -0.48, -0.36, 0.19, 0.39, 0.41, 0.12, "worn", -0.14)
        dressed(c, rng, 0.44, 0.31, 0.02, 0.32, 0.91, 0.67, "ruinLight", -0.25, 1.18, 0.13)


def coping(c, rng, x, y, b, w, d, h, yaw, lean, material):
    """Two broken projections of the stone edging."""
    dressed(c, rng, x, y, b, w - 0.04, d - 0.072, h * 0.64, material, yaw, 0.92, lean)
    dressed(c, rng, x, y, b + h * 0.60, w, d, h * 0.40, "ruinLight", yaw, 0.67, lean)


def scroll_end(c, rng, side):
    """One interrupted, upturned moulding on each side of the shell.

    Both silhouettes are seen obliquely. Their cross sections, bed joints
    and hidden ends are interpretations, not copied from the Qing model.
    """
    north = side < 0
    center = Vector((-4.28, -2.97, 1.23) if north else (3.86, -3.21, 1.10))
    right = Vector((-side * 0.86, 0.51, 0))
    across = Vector((-side * right.y, side * right.x, 0))
    start, end = (-0.84, 1.07) if north else (-0.73, 0.99)
    for inset, height, base, material in [
        (0.45, 0.15, 0, "worn"),
        (0.52, 0.091, 0.142, "ruinLight"),
        (0.47, 0.13, 0.23, "ruin"),
    ]:
        rings = []
        for i in range(18):
            t = i / 17
            u = start + (end - start) * t
            if i in (0, 17):
                u += (1 if not i else -1) * rng.uniform(0, 0.09)
            rise = max(0, (t - 0.46) / 0.54)
            z = (0.417 if north else 0.36) * rise**2.8 + t * (0.024 if north else -0.046)
            position = center + right * u + Vector((0, 0, z + base))
            rings.append(
                [
                    position
                    + across * (v + rng.uniform(-0.006, 0.006))
                    + Vector((0, 0, h + rng.uniform(-0.005, 0.005)))
                    for v, h in [
                        (-inset, 0.02),
                        (-inset + 0.019, 0),
                        (inset - 0.011, 0),
                        (inset, 0.012),
                        (inset, height - 0.017),
                        (inset - 0.021, height),
                        (-inset + 0.018, height),
                        (-inset, height - 0.016),
                    ]
                ]
            )
        c.stack(rings, material)


def broken_slope(c):
    """Dark receding face between the southern toe and the high slabs."""
    rng = Random(270214)
    origin = Vector((5.34, -5.14, 0))
    axis = Vector((0.943, -0.332, 0))
    back = Vector((-axis.y, axis.x, 0))
    up = Vector((0, 0, 1))
    sections = []
    for i in range(49):
        t = i / 48
        p = origin + axis * (t * 4.09)
        # Leave a reveal along the toe, let the western edge recede in
        # two irregular steps, and bury the return in the existing mass.
        foot = -0.56 + 0.126 * cos(t * 11) - 0.11 * sin(t * 9.2)
        cap = 0.96 - 0.065 * t + 0.063 * sin(8.23 * t)
        ring = [p + back * 1.36, p + back * foot]
        for j in range(1, 16):
            a = j / 15
            v = foot + (0.28 - foot) * a + 0.045 * sin(18 * a + 3.2 * t)
            v += rng.uniform(-0.059, 0.066)
            z = cap * a + rng.uniform(-0.015, 0.015)
            ring.append(p + back * v + up * z)
        ring.append(p + back * 1.36 + up * cap)
        sections.append(ring)
    c.stack(sections, "brick")
    # Irregular short lengths embedded in, and partly obscured by, the face.
    for _ in range(45):
        i = rng.randrange(2, 47)
        j = rng.randrange(3, 16)
        p = sections[i][j] + back * 0.053
        r = rng.uniform(0.09, 0.24)
        chip(c, rng, *p, r, rng.choice(("brick", "worn", "rock")), 7, rng.uniform(0.32, 0.68))


def bed(c, rng, side):
    """Broken courses climb away from the exposed bed to a raised rim."""
    north = side < 0
    # Leading edge of the broken course, sloping gently away from the shell.
    # Stagger thin infill between the seat wall and the deeper foundation.
    yaw = -side * 0.48
    axis, back = Vector((side * cos(yaw), side * sin(yaw))), Vector((-sin(yaw), cos(yaw)))
    origin = Vector((side * 2.63, -2.68))
    for layer in range(7):
        start = 0.15
        while start < 7.95:
            length = min(rng.uniform(0.55, 1.15), 8.15 - start)
            t = start + length / 2
            width = 1.6 if layer < 5 else 1.41
            inset = 0.04 * (t - 3.24) ** 2
            pos = origin + axis * t + back * (width * 0.5 + inset + rng.uniform(-0.07, 0.065))
            # Keep an open trough above the exposed southern toe course.
            if not north and layer > 4 and t > 5.5:
                start += length
                continue
            material = rng.choice(["brick", "brick", "worn", "ruin", "rock"])
            dressed(
                c,
                rng,
                *pos,
                -0.343 + 0.203 * layer,
                length + 0.007,
                width,
                0.212,
                material,
                yaw + rng.uniform(-0.032, 0.032),
                1.22,
            )
            start += length
    # A lower broken shelf behind the recovered joint line.
    for k in range(7):
        t = 0.61 + k * 1.186
        h = rng.uniform(0.88, 1.17)
        pos = origin + axis * t + back * 2.12
        dressed(c, rng, *pos, -0.29, 1.25, 1.41, h + 0.29, "worn", yaw)
        if k not in (1, 4):
            dressed(c, rng, *pos, h - 0.019, 1.22, 1.56, 0.19, "ruin", yaw + 0.08, 1.27)
    # Dressed stones fill parts of the breach. Leave the seat joints legible.
    for x, y, h, w, d in [
        (2.69, -2.13, 1.32, 1.16, 1.22),
        (3.49, -2.95, 1.14, 1.42, 1.40),
        (4.60, -3.46, 1.27, 1.55, 1.10),
        (5.61, -4.47, 1.13, 1.60, 1.17),
        (6.93, -4.96, 1.05, 1.43, 1.31),
        (8.18, -5.25, 0.98, 1.53, 1.32),
        (9.49, -5.77, 0.79, 1.73, 1.49),
    ]:
        h += 0.13 if north else -0.01
        base = 0.88 if north and x < 9 else 0.65 if x < 9 else -0.2
        dressed(c, rng, side * x, y, base, w, d, h - base, "worn", yaw, 1.36, side * 0.038)
    # The return is seen from underneath at station 3. Continue the
    # support down behind the rockery while retaining the exposed reveal.
    support = Random(312 + side)
    dressed(c, support, side * 2.61, -2.07, -0.368, 1.14, 1.16, 0.86, "rock", yaw, 1.29)
    dressed(
        c,
        support,
        side * 2.65,
        -2.14,
        0.466,
        1.18,
        1.21,
        0.449 if north else 0.205,
        "worn",
        yaw,
        1.47,
    )
    dressed(
        c,
        support,
        side * 2.68,
        -2.14,
        0.829 if north else 0.613,
        1.22,
        1.29,
        0.12,
        "ruin",
        yaw,
        1.18,
    )
    if north:
        # The raised slabs end at different heights and face different ways.
        # Neither the 2019 view nor the two 2021 views show an intact cap.
        coping(c, rng, -4.10, -4.44, 1.014, 1.42, 1.53, 0.115, 0.79, -0.018, "ruin")
        coping(c, rng, -6.16, -6.48, 1.014, 1.94, 1.62, 0.20, 0.33, -0.031, "worn")
        coping(c, rng, -8.97, -7.53, 1.015, 0.97, 1.54, 0.115, -0.10, 0.027, "ruin")
        # Keep a dark undercut above the exposed bed. Uneven courses
        # recede behind the faces of the tablets on either side.
        dressed(c, rng, -7.52, -6.43, 0.028, 1.52, 0.52, 0.30, "rock", 0.31, 1.5)
        dressed(c, rng, -7.58, -6.98, 0.232, 1.55, 1.03, 0.312, "worn", 0.25, 1.38, 0.021)
        dressed(c, rng, -7.61, -6.88, 0.514, 1.55, 1.05, 0.26, "worn", 0.25, 1.17)
        dressed(c, rng, -7.67, -6.91, 0.76, 0.96, 0.91, 0.307, "brick", 0.27, 1.33)
        dressed(c, rng, -7.69, -7.32, 0.54, 0.92, 0.61, 0.26, "brick", 0.29, 1.38)
        dressed(c, rng, -7.01, -6.958, 0.022, 0.46, 0.79, 0.335, "worn", 0.31, 1.54, 0.16, -0.144)
        flakes(c, rng, -7.4, -7.442, 0.383, 0.25, 1.31, 0.21, 42)
        flakes(c, rng, -7.11, -7.292, 0.594, 0.25, 0.55, 0.18, 18)
        flakes(c, rng, -7.56, -7.316, 0.896, 0.27, 0.64, 0.14, 15)
        flakes(c, Random(726), -7.039, -7.312, 0.163, 0.32, 0.29, 0.188, 10)
        dressed(c, rng, -8.64, -7.45, 1.085, 0.74, 0.94, 0.23, "worn", 0.012, 1.33, 0.025)
        dressed(c, rng, -7.72, -6.95, 1.05, 1.12, 0.88, 0.30, "worn", 0.24)
        coping(c, rng, -8.36, -7.44, 1.30, 1.58, 1.23, 0.28, 0.19, 0.036, "ruinLight")
        coping(c, rng, -7.31, -7.29, 1.31, 0.54, 1.14, 0.31, 0.12, -0.022, "ruin")
        dressed(c, rng, -7.32, -5.44, 0.88, 1.19, 1.05, 0.66, "worn", 0.56)
        dressed(c, rng, -6.86, -5.42, 1.48, 1.81, 1.12, 0.31, "ruin", 0.31, 1.31, 0.055)
        dressed(c, rng, -5.58, -4.68, 1.13, 1.28, 1.31, 0.32, "ruin", 0.58, 1.17)
        coping(c, rng, -5.63, -4.83, 1.42, 1.88, 1.18, 0.28, 0.41, -0.023, "ashlar")
        coping(c, rng, -7.46, -4.11, 1.12, 1.87, 1.36, 0.47, 0.18, 0.052, "ruinLight")
        dressed(c, rng, -6.94, -4.15, 1.55, 1.5, 0.99, 0.28, "worn", 0.20, 1.12, -0.08)
        dressed(c, rng, -6.16, -2.89, 0.95, 0.64, 0.61, 1.34, "ruin", 0.54, 1.42, 0.19)
        dressed(c, rng, -7.56, -5.21, 1.44, 1.31, 1.28, 0.37, "ruin", 0.12, 1.49, -0.078)
        dressed(c, rng, -7.12, -5.28, 1.77, 1.18, 0.94, 0.29, "worn", 0.26, 1.32, 0.087)
        dressed(c, rng, -5.24, -4.84, 1.06, 0.91, 0.84, 0.38, "worn", 0.42, 1.38)
        dressed(c, rng, -5.01, -4.54, 1.61, 1.34, 1.07, 0.18, "ruin", 0.63, 1.44, 0.087)
        dressed(c, rng, -6.07, -5.47, 1.06, 0.72, 0.63, 0.34, "rock", 0.51, 1.51)
        dressed(c, rng, -7.72, -2.83, -0.18, 0.51, 0.74, 2.50, "worn", 0.45, 1.46, -0.074, 0.30)
        dressed(c, rng, -6.46, -2.23, -0.22, 0.66, 0.81, 2.38, "ruinLight", 0.32, 1.41, -0.2, 0.09)
        dressed(c, rng, -7.147, -7.86, 1.456, 0.38, 0.16, 0.092, "ruinLight", 0.12, 1.04, -0.022)
        dressed(c, rng, -8.167, -8.013, 1.39, 1.38, 0.14, 0.089, "ruin", 0.19, 0.92, 0.036)
        dressed(c, rng, -5.93, -7.21, 1.057, 1.59, 0.17, 0.082, "ruin", 0.33, 0.73, -0.031)
    else:
        # Long broken run behind the one clear southern relief.
        coping(c, rng, 3.86, -4.42, 1.01, 1.58, 1.58, 0.13, -0.65, -0.024, "ruin")
        for i in range(5):
            x = 4.42 + 1.12 * i
            y = -3.27 - 0.56 * i
            base = 1.04 - 0.032 * i
            dressed(c, rng, x, y, base - 0.32, 1.30, 0.91, 0.62, "worn", yaw + 0.03)
            coping(c, rng, x, y, base + 0.26, 1.23, 1.04, 0.18, yaw, -0.025, "ruin")
        for i in range(5):
            dressed(c, rng, 5.01, -5.22, 0.037 + i * 0.127, 0.56, 0.61, 0.14, "brick", -0.64)
        dressed(c, rng, 5.03, -5.21, 0.648, 0.69, 0.71, 0.18, "worn", -0.61)
        dressed(c, rng, 6.19, -5.12, 0.032, 1.22, 1.01, 0.24, "brick", -0.29, 1.21)
        dressed(c, rng, 7.16, -5.45, 0.01, 1.64, 1.39, 0.46, "rock", -0.24, 1.36)
        dressed(c, rng, 7.11, -5.46, 0.41, 1.56, 1.11, 0.27, "brick", -0.28, 1.55)
        dressed(c, rng, 8.52, -5.92, 0.027, 1.42, 0.94, 0.58, "worn", -0.36, 1.51)
        dressed(c, rng, 6.12, -5.48, 0.041, 0.83, 0.76, 0.29, "rock", -0.45, 1.63, -0.13)
        dressed(c, rng, 7.06, -5.96, 0.043, 1.62, 0.62, 0.27, "brick", -0.36, 1.46, -0.104)
        dressed(c, rng, 8.03, -6.24, 0.048, 1.24, 0.57, 0.196, "worn", -0.15, 1.64, 0.028)
        flakes(c, rng, 7.02, -6.18, 0.259, -0.31, 1.27, 0.177, 36)
        flakes(c, rng, 6.02, -5.81, 0.17, -0.45, 0.56, 0.114, 19)
        flakes(c, rng, 7.36, -5.905, 0.498, -0.25, 1.36, 0.184, 31)
        broken_slope(c)
        # Thin broken layers behind the long southern edge.
        for x, y, b, width, yaw, tilt in [
            (5.74, -5.05, 0.42, 1.02, -0.29, -0.11),
            (6.37, -5.31, 0.53, 1.37, -0.37, 0.08),
            (7.23, -5.56, 0.62, 1.34, -0.29, -0.051),
            (8.19, -5.79, 0.52, 1.63, -0.21, -0.14),
        ]:
            dressed(c, rng, x, y, b, width, 0.88, 0.26, "brick", yaw, 1.38, tilt)
            flakes(
                c,
                rng,
                x + sin(yaw) * 0.411,
                y - cos(yaw) * 0.411,
                b + 0.127,
                yaw,
                width * 0.82,
                0.143,
                23,
                tilt,
            )
    scroll_end(c, rng, side)


def screen():
    """Limit the backing to the span estimated in C061. Keep stepped joints."""
    c = Course("site.fragments", "Remains • low wall below shell")
    rng = Random(1514)
    dressed(c, rng, 0, 0.43, -0.39, 7.94, 0.55, 1.94, "worn", wear=0.48)
    for row in range(4):
        for index in range(5):
            dressed(
                c,
                rng,
                (index - 2) * 1.432,
                0.04,
                -0.385 + row * 0.484,
                1.444,
                0.72,
                0.497,
                "worn" if row < 2 else "ruinLight",
                rng.uniform(-0.017, 0.017),
            )
    c.box(0, 0.36, 1.55, 3.61, 0.77, 1.74, "ruin", 0.024)
    for s in (-1, 1):
        for x, y, w, d, h in [
            (2.06, -0.09, 0.54, 1.10, 1.76),
            (2.53, -0.26, 0.45, 0.76, 1.71),
            (2.97, -0.11, 0.46, 0.88, 1.62),
        ]:
            dressed(
                c,
                rng,
                s * x,
                y,
                1.533,
                w,
                d,
                h + rng.uniform(-0.055, 0.025),
                "ruin",
                -s * 0.11,
                tilt=-s * 0.06,
                lean=s * 0.019,
            )
        dressed(c, rng, s * 2.51, -0.29, 1.13, 1.58, 0.96, 0.41, "ruinLight", -s * 0.022)
        dressed(c, rng, s * 3.60, 0.10, 1.47, 0.86, 1.02, 0.28, "worn", s * 0.24)
        for i in range(4):
            x = s * (3.48 + i * 0.487)
            dressed(
                c, rng, x, 0.78, 1.34, 0.61, 1.4, rng.uniform(0.32, 0.58), "ruinLight", s * 0.17
            )
        dressed(c, rng, s * 4.43, 0.26, 1.12, 1.81, 0.81, 0.44, "worn")
        dressed(c, rng, s * 4.92, 0.74, -0.36, 2.54, 1.26, 1.5, "worn")
    c.object()
    for side in [-1, 1]:
        c = Course("site.fragments", "Remains • broken bed " + str(side))
        bed(c, rng, side)
        c.object()


def field_stones(rail):
    """Disconnected silhouettes rooted on the two slopes, outside the walk."""

    def free(x, y, radius):
        # Keep the artistic scatter clear of the later viewing rail.
        center = Vector((x, y))
        for a, b in itertools.pairwise(rail):
            edge = b - a
            t = (center - a).dot(edge) / edge.length_squared
            if (a + edge * max(0, min(t, 1)) - center).length < radius + 0.11:
                return False
        return True

    rng = Random(20190714)
    for s in (-1, 1):
        c = Course("site.fragments", "Remains • loose stones " + str(s))
        for _ in range(76):
            x = s * rng.uniform(11.9, 20.4)
            y = rng.uniform(-13.4, 5.1)
            r = rng.uniform(0.22, 0.81)
            if abs(x) < 13.4:
                r *= 0.62
            if not free(x, y, r * 1.18):
                continue
            chip(
                c,
                rng,
                x,
                y,
                -0.073,
                r,
                rng.choice(("worn", "rock", "ruin", "ashlar")),
                8,
                rng.uniform(0.31, 1.08),
            )
            for _ in range(4):
                a = rng.random() * tau
                d = r * rng.uniform(0.62, 1.83)
                u, v = x + d * cos(a), y + d * sin(a)
                if not free(u, v, r * 0.8):
                    continue
                chip(
                    c,
                    rng,
                    u,
                    v,
                    -0.073,
                    r * rng.uniform(0.18, 0.67),
                    rng.choice(("worn", "rock", "brick")),
                    7,
                    0.84,
                )
        for i in range(16):
            # Short fallen lengths interrupt the chips and low broken walls.
            x, y = s * rng.uniform(11.9, 17.42), rng.uniform(-12.9, 3.84)
            width = rng.uniform(0.62, 1.73)
            if not free(x, y, width * 0.7):
                continue
            dressed(
                c,
                rng,
                x,
                y,
                -0.14,
                width,
                rng.uniform(0.32, 0.62),
                rng.uniform(0.19, 0.51),
                "worn" if i % 2 else "ruin",
                rng.uniform(-1.52, 1.75),
                1.1,
                rng.uniform(-0.27, 0.24),
            )
        # A broken approach just behind the seat ends. Use a lower return
        # on the south side, which is visibly interrupted in both photos.
        for i in range(6):
            x, y = 10.00 + i * 0.65, -7.13 + i * 0.58
            if not i:
                # Leave the outside edge of the turned tablet free.
                x += 0.16
            if not free(s * x, y, 0.82):
                continue
            top = (1.14 if s < 0 else 0.58) - i * 0.091
            dressed(c, rng, s * x, y, -0.29, 1.01, 1.12, top + 0.29, "worn", s * 0.68, 1.36)
            if i in (0, 1, 3):
                dressed(
                    c,
                    rng,
                    s * x,
                    y,
                    top - 0.018,
                    1.13,
                    1.22,
                    0.22,
                    "ruinLight",
                    s * 0.56,
                    1.28,
                    s * 0.064,
                )
        for _ in range(76):
            t = rng.random()
            x = s * (8.11 + t * 1.79)
            y = -13.21 + t * 4.31 + rng.uniform(-0.57, 0.67)
            if not free(x, y, 0.51):
                continue
            chip(
                c,
                rng,
                x,
                y,
                -0.074,
                rng.uniform(0.11, 0.45),
                rng.choice(("ruin", "rock", "worn")),
                7,
                0.76,
            )
        for _ in range(88):
            x = s * rng.uniform(3.92, 15.14)
            y = rng.uniform(-3.86, 4.58)
            if not free(x, y, 0.89):
                continue
            chip(
                c,
                rng,
                x,
                y,
                -0.074,
                rng.uniform(0.24, 0.78),
                rng.choice(("worn", "rock", "worn", "ashlar")),
                7,
                rng.uniform(0.52, 1.18),
            )
        c.object()


def pilaster(c, x, y, b, top):
    """Recessed stem, broken terminal and indistinct relief on the flanks."""
    h = top - b
    c.box(x, y, b - 0.032, 1.61, 1.21, 0.17, "ruin", 0.021)
    c.box(x, y - 0.055, b + 0.107, 1.32, 1.13, 0.23, "ruinLight", 0.027)
    c.box(x, y - 0.052, b + 0.315, 1.21, 1.07, 0.087, "ruin", 0.011)
    c.box(x, y + 0.031, b + 0.38, 0.87, 0.92, h - 1.15, "ruin", 0.025)
    c.box(x, y - 0.416, b + 0.40, 0.59, 0.11, h - 1.19, "ruinLight", 0.018)
    c.box(x, y, top - 0.84, 0.932, 0.97, 0.14, "worn", 0.014)
    c.box(x, y - 0.031, top - 0.73, 0.97, 1.032, 0.69, "ruinLight", 0.024)
    c.box(x, y - 0.032, top - 0.071, 1.061, 1.06, 0.072, "ruin", 0.014)
    # Upper roundel, projecting loops and a worn taper below the band.
    for sign in (-1, 1):
        c.box(x + sign * 0.342, y - 0.448, b + 0.38, 0.074, 0.092, h - 1.16, "ruin", 0.011)
        pts = [
            (x + sign * dx, y - 0.559, top - dz)
            for dx, dz in [
                (0.00, 0.16),
                (0.16, 0.102),
                (0.25, 0.139),
                (0.298, 0.24),
                (0.343, 0.34),
                (0.402, 0.41),
                (0.257, 0.454),
                (0.19, 0.584),
                (0.00, 0.628),
            ]
        ]
        c.pipe(pts, 0.042, "ruin", 6)
        c.leaf(x + sign * 0.286, y - 0.541, top - 0.17, 0.14, 0.32, "ruin", pi - sign * 0.63)
        c.leaf(x + sign * 0.024, y - 0.475, top - 1.14, 0.118, 0.262, "ruin", pi - sign * 0.68)
        c.leaf(x + sign * 0.021, y - 0.482, top - 1.27, 0.131, 0.218, "ruin", pi - sign * 0.53)
    c.ball((x, y - 0.56, top - 0.334), (0.233, 0.103, 0.21), "ruinLight", 9, 5)
    c.leaf(x, y - 0.473, top - 1.09, 0.186, 0.71, "ruinLight", pi)
    c.ball((x, y - 0.495, top - 1.055), (0.143, 0.066, 0.119), "ruin", 7, 4)


def masses(c, rng, x, y, b, left, right, heights):
    """Run broken bonds along the receding groups behind the piers."""
    n = max(1, round((right - left) / 1.23))
    if len(heights) > 2:
        # Let deep joints fall into a darker core, keeping genuine
        # interruptions between the groups open to the sky.
        width = (right - left) * min(heights[:-1]) / n - 0.17
        c.box(
            x + left + 0.09 + width * 0.5,
            y + 0.47,
            b - 0.023,
            width,
            0.49,
            0.456 * (len(heights) - 1) - 0.058,
            "rock",
            0.033,
        )
    for i, count in enumerate(heights):
        length = (right - left) * min(1, count / n)
        start = x + left + rng.uniform(-0.118, 0.15)
        nblocks = max(1, round(length / 1.33) + i % 2)
        joints = [start]
        for k in range(1, nblocks):
            joints.append(start + length * k / nblocks + rng.uniform(-0.14, 0.14))
        joints.append(start + length + rng.uniform(-0.18, 0.14))
        for k, (p, q) in enumerate(itertools.pairwise(joints)):
            u, w = (p + q) * 0.5, q - p - 0.014
            crest = i + 1 == len(heights) or (k + 1 == nblocks and heights[i + 1] < count)
            d = rng.uniform(1.02, 1.34)
            h = rng.uniform(0.28, 0.58) if crest else 0.471
            z = b + 0.456 * i - 0.021
            pos = y + rng.uniform(-0.096, 0.109)
            yaw = rng.uniform(-0.085, 0.09)
            tilt = rng.uniform(-0.104, 0.103) if crest else rng.uniform(-0.022, 0.019)
            color = rng.choice(("ruin", "ruin", "ruinLight", "worn", "ashlar"))
            dressed(c, rng, u, pos, z, w, d, h, color, yaw, 1.49 if crest else 1.03, tilt)
            # Interrupted narrow projecting edges on the outer groups only.
            if abs(x) >= 12.8 and not crest and rng.random() > 0.19:
                v = d * 0.5 - 0.012
                dressed(
                    c,
                    rng,
                    u + sin(yaw) * v,
                    pos - cos(yaw) * v,
                    z + 0.053,
                    w * 0.98,
                    0.135,
                    0.071,
                    color,
                    yaw,
                    0.48,
                    tilt,
                )


def standing():
    """Staggered remnants behind the shell, constrained only in groups."""
    rng = Random(140227)
    c = Course("site.fragments", "Remains • raised earth")
    # Keep earth behind the low wall. A series of broken benches steps up
    # to the line of surviving pilasters. A hedge or tree is not assumed.
    c.box(0, 15.8, -0.15, 45.2, 13.92, 1.68, "earth")
    for i in range(28):
        x = -21.6 + 1.6 * i
        y = rng.uniform(4.01, 5.21)
        h = rng.uniform(0.72, 1.32)
        dressed(c, rng, x, y, -0.22, 1.68, 4.62, h + 0.22, "earth", 0, 1.38)
        dressed(c, rng, x, 7.11, -0.17, 1.73, 4.18, 1.64, "brick", 0.079 * sin(x), 1.25)
        if abs(x) > 11 or i % 3 != 2:
            dressed(c, rng, x, 8.02, 1.407, 1.56, 1.88, 0.21, "worn", rng.uniform(-0.11, 0.11))
        # Expose irregular edges between the broad courses.
        if i % 2 == 0:
            for _ in range(5):
                chip(
                    c,
                    rng,
                    x + rng.uniform(-0.61, 0.61),
                    y + rng.uniform(-1.41, 0.53),
                    h - 0.06,
                    rng.uniform(0.29, 0.59),
                    rng.choice(("worn", "ruin", "brick")),
                    8,
                    rng.uniform(0.49, 1.28),
                )
        if i % 2:
            dressed(
                c,
                rng,
                x,
                y - 0.51,
                h - 0.12,
                1.14,
                1.21,
                rng.uniform(0.25, 0.53),
                "ruin",
                rng.uniform(-0.42, 0.42),
                1.34,
            )
    c.object()
    c = Course("site.fragments", "Remains • northern group")
    for x, y, top in [(-21.18, 11.3, 4.98), (-14.04, 11.4, 5.06)]:
        pilaster(c, x, y, 1.52, top)
    masses(c, rng, -21.18, 12.2, 1.52, -1.1, 2.8, [3, 3, 3, 3, 3, 3, 2])
    masses(c, rng, -16.76, 12.2, 1.52, -0.8, 1.7, [2, 2, 2, 2, 2, 2, 1])
    masses(c, rng, -14.04, 12.2, 1.52, -1.1, 2.8, [3, 3, 3, 3, 2, 1])
    masses(c, rng, -10.62, 14.1, 1.52, -1.24, 2.47, [3, 3, 2, 2, 2])
    masses(c, rng, -7.8, 14.3, 1.52, 0.1, 2.1, [2, 2, 2, 2, 1, 1])
    masses(c, rng, -4.28, 14.1, 1.52, -1.3, 0.61, [2, 2, 2, 1])
    dressed(c, rng, -6.71, 4.41, 0.68, 0.58, 0.92, 3.12, "ruin", -0.19, 1.56, 0.21, 0.078)
    dressed(c, rng, -7.07, 4.67, 0.69, 0.37, 0.68, 2.57, "worn", 0.26, 1.62, 0.32, 0.081)
    dressed(c, rng, -6.91, 4.26, 0.69, 0.48, 0.81, 1.82, "worn", -0.35, 1.29, -0.18, -0.15)
    dressed(c, rng, -5.92, 4.71, 0.68, 0.73, 0.86, 1.43, "ruinLight", 0.28, 1.36, -0.21)
    dressed(c, rng, -6.28, 3.94, 0.58, 0.68, 0.61, 1.23, "ruin", 0.25, 1.49, -0.01)
    dressed(c, rng, -6.31, 4.61, 1.74, 1.57, 0.88, 0.26, "ruinLight", -0.213, 1.31, -0.217)
    c.object()
    c = Course("site.fragments", "Remains • middle group")
    masses(c, rng, -2.64, 14.32, 1.52, -0.04, 1.24, [1, 1, 1, 1, 1])
    masses(c, rng, 1.84, 14.81, 1.52, -0.7, 2.71, [3, 3, 2, 2, 2, 1])
    masses(c, rng, 5.59, 13.7, 1.52, -1.21, 0.77, [2, 2, 2, 2, 2, 2])
    masses(c, rng, 9.82, 14.39, 1.52, -1.83, 1.37, [3, 3])
    masses(c, rng, 12.71, 22.7, 1.52, -1.0, 0.28, [1, 1, 1, 1, 1, 1])
    for x, y, h in [
        (-2.39, 10.1, 4.07),
        (-1.64, 10.54, 3.68),
        (2.2, 10.28, 3.93),
        (4.85, 10.6, 3.31),
        (5.33, 10.25, 4.58),
        (10.4, 11.5, 2.53),
    ]:
        dressed(
            c,
            rng,
            x,
            y,
            1.46,
            0.5,
            0.84,
            h - 1.46,
            "ruin",
            rng.uniform(-0.25, 0.25),
            1.16,
            tilt=0.084 * cos(x * 7.1),
            lean=0.052 * sin(x * 2.7),
        )
    c.object()
    c = Course("site.fragments", "Remains • southern group")
    for x, y, top in [(12.92, 11.42, 5.02), (16.97, 11.68, 4.94), (21.06, 11.42, 4.85)]:
        pilaster(c, x, y, 1.52, top)
    masses(c, rng, 12.92, 12.32, 1.52, -2.65, 1.04, [3, 3, 3, 3, 3, 2, 1])
    masses(c, rng, 17.2, 12.42, 1.52, -2.33, 0.31, [2, 2, 1, 1])
    masses(c, rng, 21.06, 12.42, 1.52, -2.5, 0.58, [3, 3, 3, 3, 3, 3, 2])
    for x, y, h in [(14.59, 11.31, 3.69), (15.39, 11.47, 4.02), (19.64, 11.35, 4.16)]:
        dressed(
            c,
            rng,
            x,
            y,
            1.46,
            0.61,
            0.88,
            h - 1.46,
            "ruin",
            rng.uniform(-0.25, 0.25),
            1.61,
            tilt=0.15 * sin(x),
            lean=0.078 * cos(x),
        )
    c.object()


def build(rail):
    screen()
    field_stones(rail)
    standing()
