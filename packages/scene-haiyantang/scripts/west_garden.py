"""Study limit on the west. Image details S001 and an open axis after S024/S050.

Only the near rim and the placement of a few rock shapes are directly visible.
Do not extend the walk into the sketch of the garden beyond this court.
"""

from math import cos, sin, tau
from random import Random

from masonry import Course


def avenue(phase):
    # Beyond the walk. Do not infer a cross wall (or model the next court).
    if phase == "site":
        return
    old = phase == "photo"
    c = Course("garden", "West axis • distant ground")
    rng = Random(1985)
    for i in range(15 if old else 18):
        length = 1.10
        y = -36.9 - length * (i + 0.5)
        width = 2.03 + 0.038 * max(0, i - 13) ** 2
        retreat = 0.0028 * i if old else 0.0011 * i
        c.box(0, y, -0.25, width, length - 0.004, 0.237 - retreat, "earth" if old else "ashlar")
        if old and (i > 5 or i == 3):
            continue
        for sign in (-1, 1):
            c.box(
                sign * (width * 0.5 + 0.082),
                y,
                -0.19,
                0.18,
                length - 0.009,
                0.185 - retreat + rng.uniform(-0.004, 0.003),
                "granite",
            )
    c.object()


def outcrop(c, rng, center, size, layers=4, n=7):
    """Tilted shoulders and bedding planes. Vary position along a fixed radial fan."""
    x, y = center
    w, d, h = size
    lean = rng.uniform(-0.57, 0.57)
    tilt = rng.uniform(-0.23, 0.23)
    offset = rng.uniform(0, tau)
    rays = [offset + tau * (i + rng.uniform(-0.18, 0.18)) / n for i in range(n)]
    sizes = [rng.uniform(0.69, 1.24) for _ in rays]
    rings = []
    for j in range(layers):
        k = j / (layers - 1)
        r = (0.70 + 0.41 * sin(4.77 * k)) * rng.uniform(0.81, 1.12)
        ring = []
        for a, radius in zip(rays, sizes):
            u = radius * r * (cos(a) + 0.083 * sin(3 * a + 8 * k))
            v = radius * r * sin(a)
            height = 1 - (1 - k) ** 1.26 + tilt * k * u + k * rng.uniform(-0.061, 0.052)
            ring.append((x + w * (u + lean * (k - 0.5)), y + d * v, -0.09 + height * (h + 0.09)))
        rings.append(ring)
    c.stack(rings, "rock", True)


def rock_border():
    for sign in (-1, 1):
        c = Course("pool", "Stone bank by tall ornament • " + str(sign))
        rng = Random(1786 + sign)
        # The scalloped line is seen disappearing round the outside of
        # each ornament. Its length, return and profile are conjectural.
        steps = 14
        for j in range(steps):
            a = -1.59 + j * 1.96 / steps
            b = a + 1.96 / steps - 0.0009

            def edge(t, delta, z):
                return (
                    sign * (13.65 + (4.09 + delta) * cos(t)),
                    -10.73 + (5.62 + delta) * sin(t),
                    z,
                )

            c.stack(
                [
                    [edge(t, u, z) for t, u in ((a, -r), (a, r), (b, r), (b, -r))]
                    for z, r in [(-0.14, 0.163), (0.16, 0.138), (0.195, 0.205), (0.25, 0.193)]
                ],
                "limestone",
            )
        # Lower stones skirt the plinth. The front must stay behind the
        # diagonal path. Further east the shapes rise in small clusters.
        groups = [
            (12.43, -15.76, 0.29, 0.37, 0.38),
            (12.66, -16.27, 0.36, 0.25, 0.19),
            (12.98, -16.45, 0.31, 0.203, 0.15),
            (14.54, -16.48, 0.46, 0.214, 0.26),
            (14.94, -16.49, 0.31, 0.22, 0.35),
            (15.26, -16.1, 0.57, 0.42, 0.49),
            (15.81, -15.75, 0.75, 0.52, 0.28),
            (16.38, -15.19, 0.55, 0.48, 0.32),
            (15.39, -14.79, 0.66, 0.81, 0.76),
            (14.75, -13.91, 0.72, 0.91, 0.84),
            (13.51, -14.02, 0.47, 0.42, 0.32),
            (14.27, -13.09, 0.81, 0.57, 0.63),
            (15.65, -13.32, 1.21, 1.14, 1.34),
            (16.53, -13.71, 0.71, 0.82, 0.67),
            (16.69, -12.87, 0.66, 0.74, 0.51),
            (16.19, -11.96, 1.09, 1.14, 0.93),
            (15.18, -12.14, 0.92, 0.80, 1.04),
            (15.88, -11.38, 0.54, 0.61, 1.92),
            (16.95, -11.01, 0.55, 1.12, 0.48),
            (16.38, -10.6, 0.73, 0.88, 0.53),
            (16.96, -9.88, 0.66, 0.69, 0.34),
        ]
        for i, (x, y, w, d, h) in enumerate(groups):
            detail = 8 <= i <= 19
            outcrop(
                c,
                rng,
                (sign * x, y),
                (w, d, h * rng.uniform(0.82, 1.11)),
                6 if detail else 4,
                9 if detail else 6,
            )
        c.object()
