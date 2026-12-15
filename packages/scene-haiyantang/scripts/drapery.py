"""Stone robes for the twelve figures. All folds and fingers are C037 estimates.

Local X runs across the seated figure, -Y points towards the viewer, Z is up.
The head, base and outlet registration stay in sculpture.py.
"""

from math import cos, exp, pi, sin, tan, tau

from mathutils import Vector
from mathutils.bvhtree import BVHTree

UP = Vector((0, 0, 1))


def circle(n):
    return [tau * i / n for i in range(n)]


def pleat(a):
    """Pinch the shadow side more sharply than the raised fold."""
    return cos(a) - 0.32 * cos(2 * a)


# S066, west plate. A separate sweep for the weight of each seated figure.
# Angle of the prominent fold, knee level, angle towards the foot, opposing
# peak, compression along the low shin, slack in the hem and lean at the hip.
# All dimensions, the hidden sides and the exact folds are C037 conjectures.
LAP = {
    "ox": (0.13, 0.449, 0.14, 0.301, 1.02, 0.023, -0.032),
    "rabbit": (0.68, 0.490, 0.13, 0.316, 1.05, 0.029, 0.033),
    "snake": (0.74, 0.461, -0.15, 0.446, 0.53, 0.035, 0.011),
    "goat": (0.59, 0.586, 0.13, 0.356, 0.67, 0.019, 0.025),
    "rooster": (0.89, 0.428, 0.12, 0.317, 0.83, 0.021, -0.021),
    "pig": (0.96, 0.455, -0.09, 0.345, 0.51, 0.037, 0.020),
    "rat": (0.72, 0.578, -0.03, 0.348, 0.92, 0.029, 0.022),
    "tiger": (0.64, 0.579, -0.25, 0.318, 1.13, 0.022, -0.033),
    "dragon": (0.69, 0.529, 0.14, 0.286, 0.98, 0.032, -0.036),
    "horse": (0.58, 0.570, 0.22, 0.381, 0.83, 0.030, -0.013),
    "monkey": (0.78, 0.552, 0.17, 0.347, 1.34, 0.021, 0.024),
    "dog": (0.90, 0.495, -0.10, 0.317, 1.15, 0.033, 0.009),
}


# Heights and radii at the high shin, progress and radius over the tucked
# thigh, and radius behind the hips. The reference knee at 0.580 m scales
# to the height of each pose. Above the knee the thigh rejoins the waist.
LAP_SECTIONS = (
    (0.114, 0.334, 0.000, 0.218, 0.182),
    (0.118, 0.388, 0.016, 0.281, 0.219),
    (0.121, 0.417, 0.033, 0.324, 0.248),
    (0.130, 0.437, 0.055, 0.337, 0.265),
    (0.141, 0.438, 0.081, 0.348, 0.267),
    (0.155, 0.424, 0.114, 0.354, 0.260),
    (0.172, 0.401, 0.143, 0.344, 0.248),
    (0.196, 0.379, 0.182, 0.362, 0.259),
    (0.222, 0.366, 0.226, 0.374, 0.265),
    (0.236, 0.363, 0.267, 0.385, 0.267),
    (0.255, 0.358, 0.324, 0.393, 0.270),
    (0.288, 0.351, 0.391, 0.401, 0.273),
    (0.327, 0.352, 0.453, 0.405, 0.275),
    (0.351, 0.355, 0.507, 0.401, 0.272),
    (0.375, 0.361, 0.556, 0.405, 0.273),
    (0.402, 0.369, 0.633, 0.398, 0.271),
    (0.439, 0.376, 0.701, 0.388, 0.268),
    (0.460, 0.382, 0.769, 0.376, 0.261),
    (0.482, 0.381, 0.807, 0.369, 0.260),
    (0.502, 0.377, 0.856, 0.361, 0.258),
    (0.528, 0.368, 0.912, 0.348, 0.252),
    (0.553, 0.349, 0.952, 0.329, 0.243),
    (0.573, 0.315, 0.988, 0.300, 0.232),
    (0.580, 0.279, 1.000, 0.271, 0.222),
    (0.572, 0.246, None, 0.236, 0.211),
    (0.544, 0.207, None, 0.202, 0.197),
    (0.500, 0.182, None, 0.177, 0.185),
    (0.443, 0.158, None, 0.158, 0.168),
    (0.453, 0.144, None, 0.144, 0.144),
)


def gather(a, k):
    """Periodic guide for a local crest, with no seam behind the figure."""
    return exp(-k * (1 - cos(a)))


def skirt(body, animal, side, bias):
    """One sweep from seat to waist, over both legs including the high knee.

    The same section changes from a taut rounded ridge along the tibia into
    a deep fold at the hip. The arc of the valley joins the two shins.
    """
    angle, height, slew, low, weight, slack, lean = LAP[animal]
    columns = []
    n = 64
    meridians = [u - 0.352 * sin(u - side * angle * 0.61) for u in circle(n)]
    axis = min(range(n), key=lambda j: 1 - cos(meridians[j] - side * angle))
    for index, polar in enumerate(meridians):
        # Reallocate samples from the back to the carving at the shins.
        longitude = (side * (index - axis) + n // 2) % n - n // 2
        a = polar * side
        other = a + (0.69 if animal == "snake" else 1.02 - lean)
        # Ease the broad crown into a steep fall at either side, then
        # flatten the fabric towards the hollow between the knees.
        rise = gather(a - angle, 11 if height < 0.5 else 15)
        crown = (1 - 0.39 * rise) * rise / 0.61
        ridge = gather(other, 11 if animal == "snake" else 3.5)
        rear = gather(a - tau / 2, 1.6)
        front = gather(a + 0.11, 1.9)
        hollow = gather(a + 0.15, 7.4)
        lifted = 0.302 + 0.043 * rear + 0.007 * sin(3 * a + 8 * bias)
        peak = lifted + (height - lifted) * crown + (low - lifted) * ridge
        # The lowest fold pools on the plinth. A ripple at its edge rises
        # towards each knee and diminishes where the weight presses down.
        skirt = (
            0.304
            + 0.047 * ridge
            + 0.033 * front
            + 0.070 * rise
            + 0.046 * sin(a) ** 2
            - 0.069 * rear
            + 0.008 * sin(3 * a + bias)
        )
        edge = (
            0.020
            + 0.028 * gather(a - angle + 0.39, 15)
            + 0.012 * sin(5 * a + bias * 7)
            + 0.008 * cos(8 * a - 0.3)
        )
        # Three staggered folds run from the folded lower leg up towards
        # the knee. Each sinks into the next over a different distance.
        slackness = (0.09 + 0.91 * (1 - rise)) * (1 - 0.4 * rear)
        # Leave the round underside of the low knee almost smooth.
        loose = 0.84 * hollow + 0.23 * rear
        w1 = weight * (0.11 + loose + 0.27 * cos(3 * a + 0.61)) * slackness
        w2 = weight * (0.03 + 0.75 * loose - 0.26 * sin(4 * a + bias * 9)) * slackness
        w3 = weight * (0.05 + 0.66 * hollow + 0.29 * sin(2 * a - 0.77)) * slackness
        start = 0.153 + edge * 0.75
        span = peak - start
        u = start + span * (0.193 + 0.123 * sin(3 * a + bias * 9))
        v = start + span * (0.482 + 0.159 * sin(2 * a + 0.8 + bias * 9))
        h = start + span * (0.751 + 0.105 * sin(3 * a + bias * 7))
        if animal == "monkey":
            # A long series of falling curves beyond the near knee.
            pull = cos(2.06 * sin(a + 0.14)) * (1 - rear)
            u, v, h = [
                start + span * (t - bend * pull)
                for t, bend in [(0.241, 0.145), (0.531, 0.164), (0.776, 0.086)]
            ]
            w1 *= 0.56
            w2 += 0.53 * ridge
            w3 += 0.40 * ridge
        elif animal == "dog":
            # Draw the folds up towards the high knee.
            pull = sin(a + 0.48) * (1 - rear)
            u, v, h = [
                start + span * (t + bend * pull)
                for t, bend in [(0.24, 0.145), (0.51, 0.166), (0.732, 0.087)]
            ]
            w2 += 0.42 * ridge
        v = max(v, u + 0.112 * span)
        h = max(h, v + 0.115 * span)
        # Include the shin and the folded heel in the same envelope.
        shin = 0.016 * rise + (0.015 if animal == "snake" else 0.0) * ridge
        turn = 0.077 - 0.012 * rise + 0.027 * ridge
        waist = 0.168 + 0.016 * rear
        profile = [
            # z, radius, slack, progression round the knee
            (0.114, skirt - 0.069, 0.24, 0),
            (0.118, skirt - 0.028, 0.47, 0.01),
            (0.120 + 0.14 * edge, skirt + 0.001, 0.77, 0.02),
            (0.127 + 0.39 * edge, skirt + 0.013, 0.92, 0.04),
            (0.135 + 0.60 * edge, skirt + 0.011, 1.0, 0.06),
            (0.141 + 0.68 * edge, skirt + 0.003, 1.0, 0.08),
            (start, skirt - 0.009 - 0.26 * shin, 0.98, 0.115),
            (0.33 * start + 0.67 * u, skirt + 0.008 * w1 - 0.59 * shin, 0.91, 0.17),
            (u, skirt - 0.026 * w1 - 0.67 * shin, 0.86, 0.22),
            (0.88 * u + 0.12 * v, skirt - 0.008 * w1 - 0.68 * shin, 0.88, 0.235),
            (0.68 * u + 0.32 * v, skirt + 0.012 * w1 - 0.76 * shin, 0.9, 0.26),
            (0.40 * u + 0.60 * v, skirt + 0.016 * w2 - 0.84 * shin, 0.91, 0.31),
            (0.16 * u + 0.84 * v, skirt + 0.009 * w2 - 0.91 * shin, 0.84, 0.36),
            (v, skirt - 0.029 * w2 - 0.92 * shin, 0.82, 0.4),
            (0.86 * v + 0.14 * h, skirt - 0.004 * w2 - 0.90 * shin, 0.81, 0.42),
            (0.60 * v + 0.40 * h, skirt + 0.011 * w2 - 0.84 * shin, 0.78, 0.46),
            (0.24 * v + 0.76 * h, skirt + 0.009 * w3 - 0.75 * shin, 0.74, 0.51),
            (h, skirt - 0.016 - 0.018 * w3 - 0.52 * shin, 0.68, 0.55),
            (0.87 * h + 0.13 * peak, skirt - 0.013 - 0.55 * shin, 0.67, 0.59),
            (0.75 * h + 0.25 * peak, skirt - 0.019 - 0.50 * shin, 0.62, 0.63),
            (0.54 * h + 0.46 * peak, skirt - 0.034 - 0.46 * shin, 0.57, 0.68),
            (0.31 * h + 0.69 * peak, skirt - 0.054 - 0.41 * shin, 0.48, 0.73),
            (0.11 * h + 0.89 * peak, skirt - 0.077 - 0.37 * shin, 0.4, 0.78),
            (peak, skirt - turn - 0.020, 0.3, 0.82),
            (0.88 * peak + 0.12 * 0.431, skirt - turn - 0.054, 0.26, 0.87),
            (0.58 * peak + 0.42 * 0.431, (skirt - turn - 0.054 + waist) * 0.5, 0.21, 0.91),
            (0.32 * peak + 0.68 * 0.431, waist + 0.017, 0.14, 0.95),
            (0.443, 0.158, 0.07, 1.0),
            (0.453, 0.144, 0.02, 1.0),
        ]
        # The rounded patella turns under the palm. The sole pulls at
        # the hem in a different direction from the kneecap.
        column = []
        for j, (z, r, amp, t) in enumerate(profile):
            shin_z, tibia, thigh_t, thigh, seat_back = LAP_SECTIONS[j]
            theta = a + slew * (1 - t) * gather(a - angle, 3.2)
            skew = theta - angle - 0.25 * sin(t * 5 + bias) + 0.059 * sin(3 * a + 1.49)
            fold = (
                0.28 * pleat(10 * skew + bias * 11)
                + 0.58 * pleat(5 * skew)
                + 0.19 * pleat(13 * skew + 1.37)
            )
            # Tuck the cloth in on either side of the supporting knee.
            # A narrow valley then broadens as it turns towards the seat.
            edge_in = gather(a - angle + 0.51 - 0.105 * t, 26)
            edge_out = gather(a - angle - 0.53 + 0.081 * t, 39)
            tuck = (0.111 * edge_in + 0.069 * edge_out) * (1 - t**4)
            shin_cut = 0.042 * gather(a - angle - 0.42 + 0.44 * t, 102) + 0.038 * gather(
                a - angle + 0.29 + 0.34 * t, 110
            )
            fluting = 1.0 - 0.84 * rise * t
            radius = r + 1.29 * amp * slack * fold * fluting - tuck - shin_cut * (1 - t)
            # Scoop under the low thigh. Let the shin sweep forward to
            # rest on the seat, pulling the bottom of the robe with it.
            low_leg = (0.85 * ridge + 0.16 * rear) * (
                0.024 * sin(3.84 * t) - 0.048 * exp(-22 * t * t)
            )
            radius += low_leg
            if animal != "snake":
                # Ease the folded thigh into the draped centre. The
                # grooves should disappear at the round, weight-bearing
                # side of the knee instead of circling the figure.
                blend = 0.88 * gather(a + 1.224, 1.73)
                pull = sin(a * 2 + 0.81 + 5.3 * bias)
                form = thigh + 0.009 * pull * amp
                if thigh_t is not None:
                    q = thigh_t
                    level = q + (0.16 * pull - 0.031) * sin(pi * q)
                    z += blend * (0.114 + (peak - 0.114) * level - z)
                if j == 13:
                    form -= 0.032 * weight * (0.44 + 0.55 * cos(3 * a - 7 * bias))
                if j == 17 and animal in ("dog", "monkey"):
                    form -= 0.064 * gather(a + 1.16, 2.9)
                if j == 20 and animal in ("horse", "rabbit", "pig"):
                    form -= 0.037 * gather(a + 1.56, 3.2)
                radius += blend * (form - radius)
            if animal == "dragon":
                # Leave space for the lowered arm to reach the base.
                radius -= 0.104 * gather(a + 1.23, 4.4) * (1 - t**3)
            # Blend the drawn-out foot and rounded knee back into the
            # cloth at their flanks. Creases meet the edge at an angle.
            near = gather(a - angle, 8.7)
            if animal == "snake":
                near = max(near, 0.81 * gather(other, 10))
            radius += near * (tibia - radius)
            if j < 23:
                level = 0.114 + (peak - 0.114) * (shin_z - 0.114) / 0.466
                z += near * (level - z)
            elif 23 < j < 27:
                level = 0.441 + (peak - 0.441) * (shin_z - 0.441) / 0.139
                z += near * (level - z)
            # Pull two actual columns of vertices into the folds. Their
            # hollows stay continuous as they sweep round the ankle.
            curve = sin(5.6 * t + 4.3 * bias + 9 * lean)
            theta += 0.239 * curve * near * (1 - t)
            if longitude in (-3, 2):
                deep = 0.047 if animal in ("goat", "tiger", "horse", "dog") else 0.034
                cut = deep if longitude < 0 else deep * 0.56
                tight = 0.51 + 0.48 * cos(5.1 * t + (1.53 if longitude > 0 else -1.37))
                radius -= cut * amp * (0.64 + 0.63 * tight) * (1 - t * 0.51)
            elif longitude in (-4, -2, 1, 3):
                radius += 0.004 * amp * (1 - t)
            if animal == "dog":
                # The projecting end is read as a continuation of the hem.
                tail = gather(a - 1.97 + 0.26 * t, 32)
                radius += 0.141 * (1 - t) * tail
                radius -= 0.041 * amp * gather(a - 1.82 + 0.29 * t, 86)
            # Gravity draws the upper fold down across the tucked leg.
            # At this level the section has already turned inward, so
            # its short return should be cut in height rather than depth.
            if 18 <= j <= 26 and animal != "snake":
                pull = gather(a + 0.835, 2.64)
                sag = sin((j - 17) * pi / 10)
                radius += 0.041 * pull * sag * sin(2.28 * a + 4.7 * bias)
                z += 0.012 * pull * sag * sin(3 * a - 7 * lean)
                if j == 22:
                    z -= 0.042 * weight * pull
                elif j == 21:
                    z += 0.010 * weight * pull
                elif j == 25 and animal in ("monkey", "dog", "ox"):
                    z -= 0.028 * pull
            # Nothing in the print fixes the back. Return the slack
            # through the seated hip under the gathered upper garment.
            back = min(1, 1.8 * rear) * max(0, -cos(a)) ** 0.7
            hip = seat_back + 0.024 * fold * amp + 0.041 * sin(a) ** 2 * amp
            if j == 13:
                hip -= 0.023 * gather(a - 2.91, 4)
            height_back = 0.114 + 0.337 * t + 0.021 * sin(2 * a + 0.51) * sin(pi * t)
            if j == 27:
                height_back = 0.443
            radius += back * (hip - radius)
            z += back * (height_back - z)
            x = side * radius * sin(theta) + lean * t
            y = -radius * cos(theta) - 0.022 + 0.044 * t**3
            column.append((x, y, z))
        columns.append(column)
    first = len(body.faces)
    body.strip(list(zip(*columns)))
    # A little tonal separation at the turned-under border only.
    body.surfaces[first + n : first + 2 * n] = [("limestone", True)] * n
    body.surfaces[first + 2 * n : first + 4 * n] = [("marble", True)] * (2 * n)


def chest(body, animal, side):
    """Soft compression at the waist. Ease the lean out by the collar."""
    lean = LAP[animal][-1]
    rings = []
    for z, w, d, drift, amp in [
        (0.349, 0.163, 0.156, 0.01, 0.004),
        (0.375, 0.185, 0.172, 0.04, 0.010),
        (0.398, 0.205, 0.187, 0.05, 0.015),
        (0.427, 0.208, 0.192, 0.10, 0.019),
        (0.445, 0.202, 0.185, 0.12, 0.014),
        (0.456, 0.194, 0.175, 0.15, 0.013),
        (0.464, 0.195, 0.176, 0.17, 0.017),
        (0.479, 0.198, 0.182, 0.21, 0.025),
        (0.497, 0.198, 0.181, 0.22, 0.029),
        (0.516, 0.198, 0.176, 0.23, 0.035),
        (0.531, 0.194, 0.169, 0.25, 0.014),
        (0.538, 0.195, 0.172, 0.26, 0.017),
        (0.552, 0.198, 0.182, 0.28, 0.025),
        (0.604, 0.201, 0.181, 0.37, 0.033),
        (0.659, 0.208, 0.173, 0.51, 0.029),
        (0.704, 0.201, 0.152, 0.60, 0.022),
        (0.748, 0.177, 0.132, 0.70, 0.007),
        (0.781, 0.146, 0.113, 0.73, 0.002),
        (0.793, 0.103, 0.086, 0.74, 0.0),
    ]:
        row = []
        for a, fold in grooves(6, side * drift + 4 * lean - 0.068, amp):
            front = max(0, cos(a))
            ease = 1 - front**2 * (0.83 if animal in ("dog", "horse") else 0.53)
            ease *= 1 - 0.49 * min(1, abs(sin(a)) * 1.4)
            t = min(1, (0.799 - z) / 0.37)
            cut = exp(-(((z - 0.49) / 0.096) ** 2))
            dz = cut * (0.021 * side * sin(a + 0.37) + 0.019 * sin(3 * a - 0.87))
            dz += 0.023 * cut * sin(a + lean * 23 + 13 * (z - 0.45))
            row.append(
                (
                    lean * t + (w + fold * ease) * sin(a),
                    0.055 - 0.041 * t - (d + fold * ease) * cos(a),
                    z + dz,
                )
            )
        rings.append(row)
    body.strip(rings)


def ribbon(body, surface, guide, material, relief):
    """Fit a broad hem to the solid beneath it, following its curved front."""
    rings = []
    # The outer corners roll under the front instead of forming a cord.
    profile = [
        (-1, 0),
        (-0.87, -0.78),
        (0.87, -0.78),
        (1, 0),
        (0.94, 0.75),
        (0.79, 0.99),
        (0.62, 0.64),
        (0.39, 0.688),
        (-0.18, 0.85),
        (-0.63, 0.53),
        (-0.79, 0.91),
        (-0.94, 0.76),
    ]
    for z, x, width, height, bow in guide:
        row = []

        def sample(u, x=x, width=width, z=z):
            a = x + width * u
            hit = surface.ray_cast((a, -1, z), (0, 1, 0))[0]
            return hit.y if hit else 0.0

        middle = sample(0)
        gradient = max(-0.029, min(0.029, (sample(0.8) - sample(-0.8)) * 0.625))
        for u, h in profile:
            # Keep a taut span over small recesses in the model.
            y = middle + u * gradient
            # Keep the back embedded along the breast, even where one
            # lapel crosses the other. Roll the exposed edges down.
            if h < 0:
                offset = -0.47 * relief + min(0, height)
            elif h == 0:
                offset = 0.19 * relief + min(0, height)
            else:
                offset = relief * (0.84 * h + 0.80 * bow) + height
            row.append((x + u * width, y - offset, z))
        rings.append(row)
    body.strip(rings, material)


def lapels(body, first, animal):
    surface = BVHTree.FromPolygons(body.verts, body.faces[first:])
    for side in (-1, 1):
        path = []
        for z, x, width, h in [
            (0.757, 0.082, 0.018, -0.019),
            (0.749, 0.102, 0.024, -0.009),
            (0.735, 0.109, 0.027, -0.003),
            (0.719, 0.111, 0.029, 0.001),
            (0.699, 0.10, 0.03, 0.003),
            (0.67, 0.082, 0.031, 0.002),
            (0.641, 0.057, 0.033, 0.004),
            (0.614, 0.028, 0.033, 0.005),
            (0.586, -0.004, 0.036, 0.005),
            (0.56, -0.041, 0.039, 0.004),
            (0.535, -0.081, 0.038, 0.003),
            (0.513, -0.116, 0.031, -0.002),
            (0.494, -0.137, 0.024, -0.008),
            (0.478, -0.125, 0.013, -0.013),
        ]:
            if animal == "goat":
                path.append(
                    (
                        z,
                        side * (0.115 - 0.058 * ((0.75 - z) / 0.28) ** 2),
                        0.024,
                        0.002 if 0.49 < z < 0.737 else -0.015,
                        0.47,
                    )
                )
                continue
            # The overlying lapel crosses the first at the breast.
            if side == -1 and z < 0.58:
                break
            path.append(
                (
                    z,
                    side * x,
                    width,
                    h,
                    0.46 if side == -1 else 0.54 + 0.82 * exp(-(((z - 0.59) / 0.055) ** 2)),
                )
            )
        ribbon(body, surface, path, "marble", 0.014)


def grooves(count, drift, depth):
    """Narrow cuts with uneven rises and broad softer backs."""
    for k in range(count):
        a = k + 0.079 * sin(1.23 * k)
        b = k + 1 + 0.079 * sin(1.23 * ((k + 1) % count))
        scale = depth * (0.83 + 0.21 * cos(2.61 * k))
        for t, elevation in [
            (0, -0.94),
            (0.08, -0.28),
            (0.20, 0.29),
            (0.47, 0.5),
            (0.71, 0.32),
            (0.925, 0.04),
        ]:
            yield (a + (b - a) * t) * tau / count + drift, scale * elevation


def bent_sleeve(body, animal, side, elbow, cuff, fullness):
    """Run the folds unbroken from shoulder to wrist.

    The elbow follows a circular arc tangent to both arm segments. On its
    inner side the cloth must gather to less than the bend radius. Outside
    it hangs past the elbow and deepens near the lower edge of the cuff.
    """
    shoulder = Vector((side * 0.151, 0.057, 0.705))
    upper, lower = elbow - shoulder, cuff - elbow
    start, end = upper.normalized(), lower.normalized()
    turn = upper.angle(lower)
    hinge = start.cross(end).normalized()
    inner = hinge.cross(start)
    slope = tan(turn / 2)
    radius = min(0.127, 0.638 * upper.length / slope, 0.61 * lower.length / slope)
    reach = radius * slope
    lead, trail = elbow - start * reach, elbow + end * reach
    pivot = lead + radius * inner
    outer = hinge.cross(end)
    across = UP.cross(end).normalized()
    vertical = end.cross(across)
    n = 28
    rows = []

    def ripple(x, depth):
        # Longer, broad-backed folds above, converging at the inner elbow.
        fold = (
            0.13 * cos(4 * x + 0.27)
            - 0.72 * gather(x - 0.673, 79)
            - 0.78 * gather(x + 0.673, 75)
            - 0.79 * gather(x + 2.244, 62)
            - 0.83 * gather(x - 2.469, 59)
        )
        return depth * fold

    def gather_elbow(angle, w, h, g, distance):
        # Leave the inside of each bend open. The cloth returns to its
        # full width on the far side and as the forearm straightens.
        c = cos(angle)
        width, depth = w + g, h + g
        if c > 0:
            limit = 0.78 * radius + 0.55 * distance
            width -= max(width - limit, 0) * min(1, 1.16 * c)
        return c * width, sin(angle) * depth

    for q, w, h, phase, amp in [
        (-0.078, 0.035, 0.032, 0.24, 0.002),
        (-0.064, 0.071, 0.061, 0.25, 0.004),
        (-0.038, 0.093, 0.077, 0.26, 0.010),
        (0, 0.107, 0.089, 0.21, 0.015),
        (0.23, 0.119, 0.102, 0.11, 0.025),
        (0.46, 0.122, 0.107, -0.04, 0.033),
        (0.69, 0.123, 0.111, -0.16, 0.035),
        (0.86, 0.118, 0.109, -0.23, 0.032),
        (1, 0.116, 0.106, -0.29, 0.029),
    ]:
        pos = shoulder.lerp(lead, q) if q > 0 else shoulder + q * start
        section = []
        for a in circle(n):
            g = ripple(a, amp)
            a += side * phase
            u, v = gather_elbow(a, w * 0.951, h * 0.958, g, (lead - pos).length)
            section.append(pos + u * inner + v * hinge)
        rows.append(section)
    for i in range(1, 8):
        q = i / 7
        normal = inner * cos(q * turn) - start * sin(q * turn)
        pos = pivot - normal * radius
        section = []
        for a in circle(n):
            roll = sin(q * pi)
            g = ripple(a, 0.030)
            a += side * (-0.29 + 0.61 * q)
            g += 0.008 * roll * sin(3 * a + q * 2)
            w = 0.111 + 0.011 * roll + 0.009 * q
            h = 0.101 + 0.005 * roll - 0.004 * q
            u, v = gather_elbow(a, w, h, g, 0)
            section.append(pos + u * normal + v * hinge)
        rows.append(section)
    upper_end = len(rows)
    # Turn the last courses back inside to leave the cuff hollow.
    for t, w, h, fall, amp in [
        (0.184, 0.099, 0.125, 0.018, 0.033),
        (0.371, 0.097, 0.119, 0.035, 0.036),
        (0.507, 0.089, 0.113, 0.040, 0.029),
        (0.573, 0.083, 0.105, 0.041, 0.019),
        (0.635, 0.094, 0.118, 0.039, 0.013),
        (0.731, 0.096, 0.120, 0.038, 0.010),
        (0.889, 0.096, 0.121, 0.037, 0.009),
        (0.988, 0.092, 0.118, 0.036, 0.007),
        (1, 0.082, 0.106, 0.034, 0.006),
        (0.911, 0.073, 0.094, 0.031, 0.004),
        (0.783, 0.061, 0.081, 0.028, 0.003),
        (0.631, 0.042, 0.053, 0.019, 0.001),
    ]:
        section = []
        for a in circle(n):
            phase = 0.32 + 0.44 * t + 0.25 * sin(t * 3.3)
            g = ripple(a, amp)
            a += side * phase
            direction = outer * cos(a) + hinge * sin(a)
            x, y = direction.dot(across), direction.dot(vertical)
            shear = 0.098 * y + 0.049 * side * x
            pos = trail.lerp(cuff, t * (1 + shear))
            breadth = 1 + min(1, 1.4 * t) * (fullness - 1)
            bend = max(0, 1 - 2.31 * t)
            u, v = gather_elbow(a, 0.126, 0.101, g, (pos - trail).length)
            start_offset = u * outer + v * hinge
            hang = (h + g) * y - fall - 0.013 * max(0, -y) ** 2
            offset = breadth * (across * ((w + g) * x) + vertical * hang)
            section.append(pos + offset.lerp(start_offset, bend))
        rows.append(section)
    first = len(body.faces)
    body.strip(rows)
    for j in range(first + (upper_end + 3) * n, len(body.faces) - 2):
        band = (j - first) // n - upper_end
        pale = band < 8 and (band != 5 or animal not in ("rabbit", "pig", "goat"))
        body.surfaces[j] = ("marble" if pale else "limestone", True)
    return body.faces[first : first + upper_end * n]


# Elbow (unsigned X, Y, Z), uncovered wrist and sleeve fullness. Where the
# plate shows an arm emerging below the elbow, roll up that one cuff.
ELBOWS = {
    "ox": ((0.242, -0.040, 0.440, 0.043, 1.06), (0.256, -0.011, 0.445, 0.068, 0.76)),
    "rabbit": ((0.246, -0.057, 0.431, 0.047, 1.15), (0.244, -0.026, 0.430, 0.061, 0.91)),
    "snake": ((0.237, -0.055, 0.471, 0, 1.0), (0.237, -0.046, 0.481, 0, 1.0)),
    "goat": ((0.251, -0.045, 0.478, 0.065, 0.95), (0.26, -0.028, 0.491, 0.062, 0.91)),
    "rooster": ((0.258, -0.066, 0.421, 0.043, 1.12), (0.273, -0.035, 0.496, 0.113, 0.76)),
    "pig": ((0.246, -0.063, 0.462, 0.048, 1.01), (0.26, -0.068, 0.471, 0.045, 0.94)),
    "rat": ((0.235, -0.035, 0.475, 0.074, 0.79), (0.255, -0.047, 0.448, 0.057, 1.07)),
    "tiger": ((0.268, -0.037, 0.498, 0.121, 0.73), (0.257, -0.023, 0.472, 0.045, 1.12)),
    "dragon": ((0.236, -0.022, 0.476, 0.054, 0.93), (0.292, 0.009, 0.451, 0.147, 0.73)),
    "horse": ((0.237, -0.021, 0.479, 0.062, 0.85), (0.258, -0.026, 0.487, 0.107, 0.8)),
    "monkey": ((0.226, -0.022, 0.453, 0.059, 0.88), (0.239, -0.038, 0.443, 0.045, 1.01)),
    "dog": ((0.251, 0.005, 0.436, 0.069, 0.85), (0.251, -0.034, 0.482, 0.041, 1.09)),
}


def snake_shoulder(body, side, elbow):
    """Round the shoulder. Pull the long folds round to the inner elbow."""
    rings = []
    for t, w, d, drift, amp in [
        (-0.379, 0.037, 0.044, 0.02, 0.005),
        (-0.342, 0.058, 0.063, 0.05, 0.010),
        (-0.276, 0.081, 0.085, 0.07, 0.011),
        (-0.180, 0.093, 0.103, 0.11, 0.013),
        (-0.098, 0.096, 0.111, 0.13, 0.018),
        (0.0, 0.104, 0.118, 0.18, 0.023),
        (0.085, 0.099, 0.119, 0.25, 0.026),
        (0.157, 0.094, 0.111, 0.36, 0.026),
        (0.203, 0.098, 0.126, 0.42, 0.023),
        (0.307, 0.101, 0.129, 0.45, 0.025),
        (0.469, 0.095, 0.136, 0.42, 0.026),
        (0.652, 0.089, 0.127, 0.33, 0.021),
        (0.815, 0.078, 0.110, 0.18, 0.015),
        (0.918, 0.07, 0.093, 0.08, 0.010),
        (0.991, 0.046, 0.059, 0.02, 0.005),
    ]:
        row = []
        u = max(t, 0)
        x = abs(elbow.x) + (0.124 - abs(elbow.x)) * u**1.72
        y = elbow.y + (0.069 - elbow.y) * u
        z = elbow.z + (0.778 - elbow.z) * t
        for a, g in grooves(4, drift * side - 0.118 * side, amp * 1.18):
            pinch = max(0, 1 - abs(0.22 - t) * 2.2)
            g += 0.012 * pinch * cos(3 * a + 4.7 * t)
            g -= 0.022 * exp(-196 * (t - 0.153) ** 2) * gather(a - 0.77 * side, 1.09)
            row.append(
                (
                    side * x + (w + g) * sin(a),
                    y - (d + g) * cos(a),
                    z + 0.036 * pinch * cos(a + 0.8 * side),
                )
            )
        rings.append(row)
    body.strip(rings)


def folded_sleeve(body, side):
    """The Snake's hands disappear into two deep cuffs across its breast."""
    rings = []
    for x, y, z, width, height, depth, drift in [
        (0.341, -0.070, 0.482, 0.039, 0.048, 0.005, 0.39),
        (0.328, -0.078, 0.464, 0.082, 0.079, 0.010, 0.45),
        (0.311, -0.101, 0.454, 0.116, 0.099, 0.017, 0.48),
        (0.281, -0.121, 0.446, 0.152, 0.123, 0.026, 0.51),
        (0.245, -0.148, 0.443, 0.166, 0.125, 0.033, 0.47),
        (0.207, -0.177, 0.463, 0.158, 0.142, 0.036, 0.35),
        (0.163, -0.205, 0.486, 0.139, 0.149, 0.030, 0.16),
        (0.136, -0.226, 0.511, 0.126, 0.151, 0.022, 0.01),
        (0.099, -0.234, 0.531, 0.119, 0.153, 0.018, -0.11),
        (0.072, -0.243, 0.546, 0.117, 0.151, 0.014, -0.14),
        (0.055, -0.247, 0.552, 0.109, 0.143, 0.009, -0.16),
        (0.051, -0.247, 0.555, 0.124, 0.156, 0.009, -0.17),
        (0.041, -0.248, 0.559, 0.128, 0.157, 0.008, -0.17),
        (0.006, -0.249, 0.562, 0.126, 0.159, 0.009, -0.16),
        (0.001, -0.249, 0.562, 0.123, 0.155, 0.009, -0.16),
        (-0.004, -0.249, 0.562, 0.114, 0.142, 0.008, -0.16),
        (-0.007, -0.249, 0.562, 0.092, 0.121, 0.006, -0.16),
    ]:
        rows = []
        for a, g in grooves(5, drift, depth):
            slope = max(0, 1 - x * 3.2) ** 2
            rows.append(
                (
                    x * side + slope * (0.032 + 0.025 * sin(a)),
                    y - (width + g) * cos(a),
                    z + (height + g) * sin(a),
                )
            )
        rings.append(rows[::side])
    first = len(body.faces)
    body.strip(rings)
    n = len(rings[0])
    body.surfaces[first + 10 * n : first + 11 * n] = [("limestone", True)] * n
    body.surfaces[first + 11 * n : first + 14 * n] = [("marble", True)] * (3 * n)


# Palm offsets from the existing hand markers. The contact points in
# sculpture.py, measured before the final turn and scale, stay fixed.
CONTACT = {
    ("rabbit", -1): (0, -0.019, 0.021),
    ("pig", -1): (-0.014, -0.019, 0.011),
    ("goat", -1): (-0.014, -0.019, -0.011),
    ("rat", 1): (0.014, -0.019, 0.011),
    ("monkey", 1): (0.014, -0.019, -0.011),
}


def sleeves(body, animal, left, right):
    arms = []
    for i, (side, point) in enumerate([(-1, left), (1, right)]):
        x, y, z, bare, fullness = ELBOWS[animal][i]
        elbow = Vector((side * x, y, z))
        if animal == "snake":
            snake_shoulder(body, side, elbow)
            folded_sleeve(body, side)
            continue
        p = Vector(point) + Vector(CONTACT.get((animal, side), (0, 0, 0)))
        axis = (p - elbow).normalized()
        cuff = p - axis * bare
        arms.extend(bent_sleeve(body, animal, side, elbow, cuff, fullness))
        hand(body, animal, side, p, elbow, cuff, axis)
    return arms


# Tangent along the fingers and the outward normal at a resting palm.
REST = {
    ("ox", 1): ((-0.49, -0.871, -0.032), (0.071, -0.077, 0.995)),
    ("rabbit", 1): ((-0.137, -0.971, -0.197), (-0.302, -0.149, 0.942)),
    ("goat", 1): ((-0.178, -0.958, -0.227), (0.01, -0.233, 0.973)),
    ("rooster", 1): ((-0.416, -0.637, -0.649), (-0.304, -0.575, 0.76)),
    ("tiger", -1): ((0.62, -0.759, -0.198), (0.023, -0.235, 0.972)),
    ("tiger", 1): ((-0.152, -0.979, -0.138), (0.108, -0.155, 0.982)),
    ("dragon", 1): ((-0.601, -0.799, -0.02), (-0.154, 0.091, 0.984)),
    ("horse", 1): ((-0.518, -0.79, -0.328), (-0.075, -0.34, 0.937)),
    ("dog", -1): ((0.797, -0.575, -0.186), (-0.031, -0.346, 0.938)),
}


def hand(body, animal, side, p, elbow, cuff, axis):
    """Overlap the wrist, palm, fingers and thumb with the inner sleeve."""

    # On a rolled sleeve the uncovered forearm tapers to the wrist.
    bare = (p - cuff).length
    if bare > 0.084:
        body.sweep(
            [
                (*elbow.lerp(cuff, 0.42), 0.047),
                (*cuff - axis * 0.022, 0.046),
                (*cuff + axis * 0.009, 0.044),
                (*cuff.lerp(p, 0.48), 0.035),
                (*p - axis * 0.039, 0.025),
                (*p - axis * 0.016, 0.026),
                (*p, 0.021),
            ],
            n=12,
            samples=1,
        )
    else:
        body.sweep(
            [
                (*elbow.lerp(cuff, 0.56), 0.045),
                (*cuff - axis * 0.016, 0.043),
                (*cuff, 0.041),
                (*cuff + axis * 0.009, 0.046),
                (*cuff + axis * 0.014, 0.043),
                (*cuff + axis * 0.018, 0.029),
            ],
            "marble",
            n=12,
            samples=1,
        )
        body.sweep(
            [
                (*p - axis * 0.066, 0.033),
                (*p - axis * 0.040, 0.029),
                (*p - axis * 0.017, 0.028),
                (*p, 0.021),
            ],
            n=10,
            samples=1,
        )
    grip = (animal, side) in CONTACT
    support = REST.get((animal, side))
    resting = bool(support)

    # Follow the curvature of the supporting knee or the top of the stand.
    if resting:
        u = Vector(support[0]).normalized()
        v = Vector(support[1])
    elif grip:
        slope = 0 if animal == "rabbit" else 0.64 if animal in ("pig", "monkey") else -0.64
        u = Vector((-side, -0.14, side * slope)).normalized()
        v = Vector((0, -1, 0.1))
    else:
        u = Vector((-side, -0.39, 0.09)).normalized()
        v = Vector((0, -1, 0.61))
    w = u.cross(v).normalized() * side
    v = w.cross(u) * side

    def palm(x, y, z):
        return p + (u * x + v * y + w * z) * (1.12 if grip else 1.21)

    rings = []
    for x, d, b, h in [
        (-0.044, 0.008, 0.015, 0.002),
        (-0.027, 0.018, 0.026, -0.001),
        (-0.01, 0.019, 0.033, 0),
        (0.009, 0.018, 0.034, -0.002),
        (0.023, 0.013, 0.029, -0.003),
        (0.032, 0.006, 0.015, -0.003),
    ]:
        rings.append([palm(x, d * cos(a), h + side * b * sin(a)) for a in circle(10)])
    body.strip(rings)
    # Palm to knuckle to tip. The little finger curls back, the first two
    # extend further over the weight beneath the hand.
    for i, r in enumerate((0.0083, 0.009, 0.008, 0.0073)):
        h = 0.02 - 0.0154 * i
        reach = (0.0, 0.007, -0.0004, -0.011)[i]
        lift = (0.003, 0.002, -0.001, -0.006)[i]
        if resting:
            path = [
                (-0.008, 0.005, 0.0, 0.9),
                (0.012, 0.011, 0.0, 1.03),
                (0.025, 0.01, 0.0, 0.95),
                (0.044, 0.004, 0.001, 0.827),
                (0.056, -0.006, 0.002, 0.91),
                (0.062, -0.016, 0.003, 0.7),
                (0.061, -0.024, 0.004, 0.41),
            ]
        else:
            path = [
                (-0.016, 0.008, 0, 0.77),
                (0.003, 0.017, 0, 1.0),
                (0.018, 0.021, -0.002, 0.924),
                (0.032, 0.016, -0.005, 1.01),
                (0.037, 0.002, -0.008, 0.91),
                (0.033, -0.012, -0.011, 0.81),
                (0.022, -0.019, -0.011, 0.45),
            ]
        body.sweep(
            [
                (
                    *palm(x + (reach if x > 0.015 else reach * 0.44), y + lift, h + dz),
                    r * size * (1.22 if grip else 1.40),
                )
                for x, y, dz, size in path
            ],
            n=7,
            samples=1,
            axis=w,
        )
    if resting:
        thumb = [
            (-0.032, -0.003, 0.012, 0.012),
            (-0.021, 0.002, 0.024, 0.015),
            (-0.007, 0.005, 0.032, 0.013),
            (0.003, 0.008, 0.039, 0.011),
            (0.019, 0.006, 0.041, 0.01),
            (0.028, 0.001, 0.037, 0.006),
        ]
    else:
        thumb = [
            (-0.032, -0.003, 0.012, 0.012),
            (-0.021, 0.004, 0.024, 0.015),
            (-0.007, 0.009, 0.032, 0.013),
            (0.004, 0.014, 0.037, 0.011),
            (0.017, 0.014, 0.034, 0.009),
            (0.022, 0.01, 0.03, 0.006),
        ]
    body.sweep([(*palm(x, y, z), r * 1.22) for x, y, z, r in thumb], n=8, samples=1, axis=v)


def fastenings(body, animal, first):
    """The two small round marks at the Horse's throat, the Dog's placket."""
    front = BVHTree.FromPolygons(body.verts, body.faces[first:])
    dog = animal == "dog"

    def offset(z):
        return -0.012 + 0.031 * (0.719 - z) + 0.004 * sin(z * 18) if dog else -0.014

    stop = 17 if dog else 6
    guide = []
    for i in range(stop):
        z = 0.751 - 0.018 * i
        guide.append((z, offset(z), 0.009, 0.003 if i < stop - 1 else -0.006, 0.55))
    ribbon(body, front, guide, "marble", 0.006)
    marks = (0.692, 0.645, 0.598, 0.546, 0.493) if dog else (0.735, 0.691)
    for i, z in enumerate(marks):
        x = offset(z)
        hit = front.ray_cast((x, -1, z), (0, 1, 0))[0]
        radius = 0.012 if dog else (0.022 if i == 0 else 0.016)
        body.oval((x, hit.y - 0.009, z), (radius, radius * 0.88, radius), "trim", n=10, steps=5)


def garment(body, animal, knee, bias):
    skirt(body, animal, knee, bias)
    first = len(body.faces)
    chest(body, animal, knee)
    if animal in ("rabbit", "goat", "pig", "monkey"):
        lapels(body, first, animal)
    elif animal in ("horse", "dog"):
        fastenings(body, animal, first)


def neckline(body, animal):
    """The narrow neck band broadens into a scrolled collar on four figures."""
    scrolls = animal in ("ox", "rooster", "snake", "tiger")
    tilt = 0.091 if animal in ("ox", "pig", "dragon", "monkey") else -0.117

    def collar(a, u, relief):
        f = cos(a + tilt)
        radius = 0.138 + (0.052 + 0.012 * max(f, 0)) * u + 0.008 * sin(3.1 * u) + relief
        width = radius - 0.018 * u * (1 - f)
        z = 0.793 - 0.043 * f - (0.07 + 0.022 * f) * u - 0.017 * max(0, -f)
        return (radius * sin(a), 0.05 - width * cos(a), z + 0.005 * sin(2 * a + 0.36))

    rows = []
    if not scrolls:
        # Roll the lower edge into the shoulders. A second course is
        # visible at the open neck of the Goat and the Rabbit.
        for r, z, fall in [
            (0.103, 0.789, 0.031),
            (0.122, 0.804, 0.036),
            (0.137, 0.807, 0.04),
            (0.143, 0.804, 0.044),
            (0.145, 0.796, 0.045),
            (0.141, 0.787, 0.049),
            (0.151, 0.783, 0.052),
            (0.162, 0.777, 0.058),
            (0.170, 0.769, 0.061),
            (0.168, 0.761, 0.062),
            (0.145, 0.749, 0.063),
            (0.116, 0.742, 0.057),
        ]:
            wide = animal in ("rabbit", "goat")
            row = []
            for a in circle(30):
                u = 0.006 * sin(a * 2 - tilt)
                x = cos(a + tilt)
                draw = (0.018 if wide else 0) * max(0, (0.79 - z) / 0.035)
                radius = r + u + draw * max(0, x)
                row.append(
                    (
                        -radius * sin(a),
                        0.046 - radius * cos(a),
                        z - fall * x - draw * 1.65 * max(0, x) + 0.63 * u - 0.023 * max(0, -x),
                    )
                )
            rows.append(row)
        first = len(body.faces)
        body.strip(rows, "marble")
        body.surfaces[first + 4 * 30 : first + 5 * 30] = [("limestone", True)] * 30
        body.surfaces[first + 7 * 30 : first + 8 * 30] = [("trim", True)] * 30
        return
    n = 36
    for t, relief in [
        (0.06, -0.029),
        (-0.14, -0.014),
        (-0.16, 0.002),
        (-0.081, 0.009),
        (0.049, 0.010),
        (0.143, 0.001),
        (0.341, 0.0015),
        (0.785, 0),
        (0.865, 0.007),
        (0.962, 0.0096),
        (1.044, 0.003),
        (1.117, -0.016),
        (1.074, -0.037),
    ]:
        rows.append([collar(-a, t, relief) for a in circle(n)])
    first = len(body.faces)
    body.strip(rows, "marble")
    body.surfaces[first + 4 * n : first + 5 * n] = [("limestone", True)] * n
    body.surfaces[first + 8 * n : first + 10 * n] = [("trim", True)] * (2 * n)
    # The copperplate resolves open hooks only at the front. Follow the
    # curved collar and sink each tail into it. Their count is conjectural.
    for i in range(-2, 3):
        path = []
        for da, t, h, radius in [
            (-0.18, 0.64, -0.001, 0.002),
            (-0.135, 0.626, 0.001, 0.0047),
            (-0.092, 0.501, 0.002, 0.0062),
            (-0.079, 0.390, 0.003, 0.0067),
            (-0.027, 0.317, 0.003, 0.0070),
            (0.047, 0.326, 0.003, 0.0066),
            (0.097, 0.419, 0.003, 0.0062),
            (0.088, 0.53, 0.002, 0.0055),
            (0.046, 0.57, 0.002, 0.0047),
            (0.019, 0.536, 0, 0.003),
        ]:
            path.append((*collar(0.369 * i + da, t, h), radius))
        body.sweep(path, "trim", n=6, samples=1, axis=(0, -1, 0))


def fit_shoulders(body, arms, rows):
    """Ease the outer layers of the mantle over the two upper sleeves."""
    surface = BVHTree.FromPolygons(body.verts, arms)
    margin = [
        0,
        0,
        0.004,
        0.008,
        0.009,
        0.013,
        0.012,
        0.014,
        0.011,
        0.01,
        0.008,
        0.013,
        0.012,
        0.008,
    ]
    ease = []
    for row, pad in zip(rows, margin):
        offsets = []
        for x, y, z in row:
            r = Vector((x, y - 0.041, 0))
            ray = r.normalized()
            point = Vector((x, y, z))
            hit = surface.ray_cast(point + 0.28 * ray, -ray, 0.45)[0]
            offsets.append(max(0, (hit - point).dot(ray) + pad) if hit is not None else 0.0)
        ease.append(offsets)
    # Spread the allowance over the neighbouring rings. The turned edge
    # is kept close to the cloth, then folded back through the shoulder.
    n = len(ease[0])
    for j in range(n):
        for i in range(1, len(ease)):
            ease[i][j] = max(ease[i][j], ease[i - 1][j] - 0.007)
        for i in reversed(range(len(ease) - 1)):
            ease[i][j] = max(ease[i][j], ease[i + 1][j] - 0.012)
    for i, row in enumerate(rows[:-1]):
        offsets = ease[min(i, len(ease) - 1)]
        for j, (x, y, z) in enumerate(row):
            spread = max(offsets[(j + k) % n] - 0.011 * abs(k) for k in range(-3, 4))
            ray = Vector((x, y - 0.041, 0)).normalized()
            row[j] = (x + ray.x * spread, y + ray.y * spread, z)


def mantle(body, animal, arms):
    neckline(body, animal)
    if animal != "dragon":
        return
    rows = []
    # Flow down from the shoulder through the chest in two soft rolls, with
    # an undercut and then a raised band on the outer edge.
    for t, w, d, z, fold in [
        (0.0, 0.104, 0.098, 0.769, 0.0),
        (0.04, 0.135, 0.124, 0.78, 0.15),
        (0.13, 0.175, 0.155, 0.763, 0.48),
        (0.23, 0.214, 0.179, 0.75, 0.53),
        (0.39, 0.235, 0.194, 0.725, 0.7),
        (0.5, 0.249, 0.207, 0.697, 0.76),
        (0.56, 0.245, 0.19, 0.68, 0.81),
        (0.63, 0.269, 0.211, 0.684, 0.86),
        (0.77, 0.29, 0.222, 0.662, 0.92),
        (0.82, 0.297, 0.228, 0.658, 0.92),
        (0.87, 0.299, 0.231, 0.652, 0.95),
        (0.92, 0.311, 0.241, 0.644, 0.97),
        (1.0, 0.316, 0.243, 0.63, 1.0),
        (1.02, 0.308, 0.237, 0.624, 1.0),
        (1.0, 0.285, 0.208, 0.619, 0.83),
        (0.94, 0.191, 0.114, 0.642, 0.18),
    ]:
        row = []
        for a in circle(44):
            drop = (
                -0.021
                - 0.129 * sin(a - 0.141)
                - 0.031 * sin(2 * a - 0.109)
                - 0.029 * cos(a - 0.21) ** 2
            )
            drop += 0.008 * sin(2 * a + 1.22 * t) - 0.006 * cos(5 * a - 0.18)
            drape = fold * (0.012 * pleat(6 * a + 1.52 * t) + 0.007 * sin(9 * a + t))
            wave = fold * 0.008 * cos(7 * a + 0.5 * t)
            back = max(0, -cos(a))
            row.append(
                (
                    (w + drape) * sin(a) * (0.88 + 0.12 * sin(a)),
                    0.041 - (d + drape - 0.042 * back**3 * t) * cos(a),
                    z + t * min(0.018, drop) + wave,
                )
            )
        rows.append(row[::-1])
    fit_shoulders(body, arms, rows)
    first = len(body.faces)
    body.strip(rows)
    for i in range(first, len(body.faces) - 2):
        r = (i - first) // len(rows[0])
        if r in (5, 9, 13):
            body.surfaces[i] = ("limestone", True)
        if 10 <= r < 13:
            body.surfaces[i] = ("marble", True)


def prepare_robe(obj):
    """Decimate the court copy before baking. Keep the editable master intact."""
    mod = obj.modifiers.new("Stone folds", "DECIMATE")
    subject = obj["subject"]
    # Give the Rabbit extra samples at the small folds and hand.
    mod.ratio = 0.66 if subject == "zodiac.rabbit" else 0.60
