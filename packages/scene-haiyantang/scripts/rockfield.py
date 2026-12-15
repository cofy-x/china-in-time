"""Shared topology check and a separate interpretation of the stones seen in 2021."""

from math import cos, exp, sin
from random import Random

import numpy as np
from mathutils import noise


def saddle_cells(field):
    """Resolve ambiguous alternating corners before forming the surface net."""
    for _ in range(48):
        count = 0
        for axis in range(3):
            a = np.moveaxis(field, axis, 0)
            corners = (a[:, :-1, :-1], a[:, 1:, :-1], a[:, 1:, 1:], a[:, :-1, 1:])
            x, y, z, t = (v > 0 for v in corners)
            hits = np.nonzero((x == z) & (y == t) & (x != y))
            count += hits[0].size
            if not hits[0].size:
                continue
            # Erode only the thinner solid corner. Alternating erosion and
            # filling at a saddle can oscillate for adjacent cells.
            values = np.array([v[hits] for v in corners])
            nearest = np.argmin(np.where(values > 0, values, np.inf), axis=0)
            for i, v in enumerate(corners):
                where = tuple(k[nearest == i] for k in hits)
                v[where] = -0.6 * abs(v[where])
        if not count:
            return
    raise ValueError("Unresolved alternating signs in the stone field")


def exposed_stones():
    # The two 2021 photographs indicate twin high shoulders under the pier,
    # an open notch on axis, and a much lower spread towards the bare basin.
    # They do not identify every block. Work on the visible envelope.
    rng = Random(184712)
    shape = (151, 130, 49)
    offsets = np.array((-3.32, -5.55, -0.61))
    scales = np.array((6.64, 5.7, 2.11)) / (np.array(shape) - 1)
    x, y, z = (np.indices(shape).T * scales + offsets).T
    d = -y
    field = np.full(shape, -0.7)
    second = field.copy()
    shoulders = [
        (-1.26, 1.49, 0.53, 0.42, 0.55, 0.59),
        (-0.86, 1.70, 0.55, 0.27, 0.38, 0.61),
        (-1.69, 1.32, 0.55, 0.32, 0.52, 0.43),
        (0.72, 1.76, 0.58, 0.35, 0.40, 0.56),
        (1.21, 1.44, 0.55, 0.44, 0.47, 0.61),
        (1.58, 1.74, 0.52, 0.29, 0.40, 0.36),
    ]
    groups = list(shoulders)
    for row, (out, width, crown) in enumerate(
        [
            (1.68, 2.22, 0.62),
            (2.24, 2.47, 0.59),
            (2.89, 2.57, 0.45),
            (3.56, 2.73, 0.34),
            (4.12, 2.92, 0.093),
            (4.77, 2.76, -0.178),
        ]
    ):
        u = -width
        while u < width - 0.06:
            rx, ry, rz = (rng.uniform(0.218, 0.65) for _ in range(3))
            a = u + rx * 0.78
            b = out + rng.uniform(-0.21, 0.175) - 0.052 * a * a
            height = crown - 0.033 * a * a + rng.uniform(-0.09, 0.09)
            if abs(a) < 0.44 and row == 0:
                height -= 0.23
            groups.append((a, b, height - rz, rx, ry, rz))
            u += rx * 1.44
    for a, b, h, rx, ry, rz in groups:
        index = np.nonzero((abs(x - a) < 1.84 * rx) & (abs(d - b) < 1.83 * ry))
        p, q, r = (x[index] - a) / rx, (d[index] - b) / ry, (z[index] - h) / rz
        # Dressed blocks are deliberately excluded. Tilt each ledge and
        # flatten its underside towards the common bed, preserving seams.
        p += 0.18 * sin(b * 3) * r
        q += 0.14 * cos(a * 11) * r
        r += 0.09 * cos(a * 19) * p
        r = np.maximum(r, np.minimum(0.0, (z[index] + 0.18) / 0.5))
        power = rng.uniform(2.74, 5.16)
        cell = abs(p) ** power + abs(q) ** power + abs(r) ** power
        solid = (1 - cell ** (1 / power)) * min(rx, ry, rz)
        second[index] = np.maximum(second[index], np.minimum(field[index], solid))
        field[index] = np.maximum(field[index], solid)

    # Anisotropic small furrows and pockets in the positive relief.
    idx = np.nonzero((field > -0.23) & (z > -0.40))
    u, v, w = x[idx], d[idx], z[idx]
    points = zip((u + 0.071 * w) * 9.8, v * 9.3, w * 6.3)
    riffle = np.fromiter((noise.fractal(p, 0.75, 2.17, 3) for p in points), float)
    points = zip((u - 0.41 * w) * 4.1, v * 4.3, w * 3.25)
    ridges = np.fromiter((noise.noise(p) for p in points), float)
    # The seam between two individually rounded stones deepens slightly
    # before eroded vertical striations interrupt the ridge.
    seam = np.exp(-185 * (field[idx] - second[idx]) ** 2)
    field[idx] += (
        0.087 * riffle + 0.045 * ridges - 0.086 * np.exp(-56 * (ridges - 0.10) ** 2) - 0.097 * seam
    )
    # Close all sides within the sampling box. Carry the underside below
    # the bare-earth plane so each shoulder can be connected from below.
    foot = np.minimum(2.73 - abs(x), np.minimum(d - 1.35, 4.93 - d - 0.05 * x * x))
    field = np.maximum(field, np.minimum(foot, -0.351 - z))
    field = np.minimum(field, np.minimum(z + 0.52, 5.438 - d))
    field = np.minimum(field, np.minimum(3.202 - abs(x), d - 0.07))
    field = np.minimum(field, 1.36 - z)
    saddle_cells(field)
    return field, scales, offsets


def shoulders(field, x, d, z, turbulence):
    """C139–141. Interpret the stepped rock profiles on either side of the plume."""
    # Seek the crevice between two swelling volumes. Retain the area
    # beneath the two lower lips so their first contacts remain testable.
    weight = np.clip(
        np.maximum((abs(abs(x) - 0.675) - 0.324) / 0.255, (abs(d - 2.36) - 0.188) / 0.27),
        0.0,
        1.0,
    )
    weight = weight * weight * (3.0 - 2.0 * weight)
    weight *= np.clip((z + 0.49) / 0.25, 0.0, 1.0) * np.clip((d - 0.28) / 0.37, 0.0, 1.0)

    # Tiered shoulders around the carved pier. Keep two landing shelves.
    crests = Random(1785)
    crown = np.full_like(field, -0.52)
    lower = crown.copy()
    for x0, x1, y0, h0, count in [
        (-2.51, 2.51, 1.643, 1.382, 12),
        (-2.47, 2.47, 1.99, 1.12, 11),
        (-2.24, 2.20, 2.36, 0.80, 12),
        (-1.82, 1.93, 2.72, 0.52, 11),
        (-1.24, 1.32, 2.963, 0.236, 7),
    ]:
        for i in range(count):
            a = x0 + i * (x1 - x0) / (count - 1) + crests.uniform(-0.074, 0.066)
            b = y0 + crests.uniform(-0.102, 0.093) - 0.062 * a * a
            g = min(1.0, max(0.0, 0.924 - 0.118 * a * a + 0.097 * abs(a)))
            h = h0 * g + crests.uniform(-0.162, 0.108) - 0.084 * exp(-a * a * 3.0)
            w = crests.uniform(0.263, 0.433)
            r = crests.uniform(0.274, 0.398)
            keep = (abs(x - a) < w * 1.86) & (abs(d - b) < r * 1.86) & (z < h + 0.27)
            t = np.clip(z[keep] / max(0.19, h), 0.0, 1.16)
            taper = 1.0 - 0.214 * t
            drift = crests.uniform(-0.476, 0.46)
            rx = (x[keep] - a + drift * w * t + 0.034 * np.sin(5.2 * z[keep] + 13.0 * a)) / (
                w * taper
            )
            ry = (d[keep] - b + (0.223 * t - 0.211 * rx) * r) / (r * taper)
            rz = np.maximum(0.0, 1.0 - (h - z[keep]) / (0.44 + max(0.0, h) * 0.16))
            radius = (abs(rx) ** 2.34 + abs(ry) ** 2.34 + abs(rz) ** 2.34) ** (1.0 / 2.34)
            rock = (1.0 - radius) * min(w, r)
            lower[keep] = np.maximum(lower[keep], np.minimum(crown[keep], rock))
            crown[keep] = np.maximum(crown[keep], rock)
    backing = np.clip((d - 0.71) / 0.72, 0.0, 1.0) * np.clip((3.57 - d) / 0.28, 0.0, 1.0)
    seam = np.exp(-144 * (crown - lower) ** 2)
    waves = np.sin(14.3 * x + 2.1 * z + 1.43 * np.sin(7.4 * d + 3.42 * z))
    crown -= 0.097 * seam - 0.039 * waves
    crown -= 0.029 * np.sin(13.4 * d - 1.67 * z + 1.19 * np.sin(7.74 * x - 4.37 * z))
    crown = np.maximum(crown, 0.552 - 0.102 * x * x - 0.085 * d * d - z)
    # Buttress the whole cluster down to the submerged ledge.
    bank = 1.0 - ((x / 2.69) ** 2 + (d / 3.14) ** 2) ** 0.5
    crown = np.maximum(crown, np.minimum(-0.024 - z + 0.125 * bank, bank))
    shelf = np.maximum.accumulate(crown[:, :, ::-1], axis=2)[:, :, ::-1]
    crown = np.maximum(crown, shelf - 0.082 * np.clip((z + 0.133) / 0.43, 0.0, 1.0))

    field = np.clip(field, -0.246, 0.4)
    field = field * (1.0 - weight * backing) + crown * weight * backing
    field += (0.11 - 0.024 * weight) * turbulence
    return field, weight


def weather_crest(field, weight, x, d, z):
    local = np.clip((d - 0.53) / 0.73, 0.0, 1.0) * weight * np.clip((z + 0.42) / 0.28, 0.0, 1.0)
    soften = np.clip(field, -0.14, 0.14)
    mean = sum(np.roll(soften, offset, axis) for axis in range(3) for offset in (-1, 1)) / 6
    field += (mean - soften) * 0.68 * local
    curv = np.clip(field, -0.12, 0.12)
    smoothed = sum(np.roll(curv, i, ax) for ax in range(3) for i in (-1, 1)) / 6
    field += (smoothed - curv) * local * 0.344
    field = np.maximum(
        field,
        np.minimum(-(z + 0.304), np.minimum(2.71 - abs(x), np.minimum(3.157 - d, d - 0.021))),
    )
    return field
