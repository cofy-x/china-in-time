"""Editable, parametric forecourt carvings. See docs/blender/sculpture.md."""

from math import cos, exp, pi, sin, tau
from random import Random

import bpy
from mathutils import Vector, noise
from workshop import mat, seat


def spline(points, samples):
    """Interpolate control rings with a uniform Catmull–Rom spline."""
    if samples == 1:
        return points
    result = []
    controls = [points[0], *points, points[-1]]
    for a, b, c, d in zip(controls, controls[1:], controls[2:], controls[3:]):
        for i in range(samples):
            t = i / samples
            result.append(
                tuple(
                    y
                    + 0.5
                    * t
                    * ((z - x) + t * ((2 * x - 5 * y + 4 * z - w) + t * (w - x + 3 * (y - z))))
                    for x, y, z, w in zip(a, b, c, d)
                )
            )
    return [*result, points[-1]]


def circle(n):
    return [tau * j / n for j in range(n)]


class Carving:
    """One local mesh, with each relief or solid drawn as a sequence of sections."""

    def __init__(self, material):
        self.material = material
        self.verts, self.faces, self.surfaces = [], [], []

    def strip(self, rings, surface=None, *, cap=True, closed=True, smooth=True):
        start = len(self.verts)
        n = len(rings[0])
        for row in rings:
            self.verts.extend(row)
        end = len(self.verts) - n
        for i in range(start, end, n):
            for j in range(n if closed else n - 1):
                k, corner = i + j, i + (j + 1) % n
                self.faces.append((k, corner, corner + n, k + n))
        self.surfaces.extend(
            [(surface or self.material, smooth)] * (len(self.faces) - len(self.surfaces))
        )
        if cap:
            self.faces += [
                tuple(reversed(range(start, start + n))),
                tuple(range(end, end + n)),
            ]
            self.surfaces.extend([(surface or self.material, False)] * 2)

    def oval(self, center, radii, surface=None, *, n=10, steps=6, lobes=0):
        x, y, z = center
        rx, ry, rz = radii
        rings = []
        for j in range(steps):
            v = pi * ((j + 0.25) / (steps - 0.5) - 0.5)
            ring = []
            for a in circle(n):
                k = 1 + lobes * cos(a * 3)
                ring.append(
                    (
                        x + rx * k * cos(v) * sin(a),
                        y - ry * k * cos(v) * cos(a),
                        z + rz * sin(v),
                    )
                )
            rings.append(ring)
        self.strip(rings, surface)

    def sweep(self, controls, surface=None, *, n=8, samples=2, axis=(1, 0, 0), flutes=0):
        """Tube or draped sleeve. Each section carries a centre and one or two radii."""
        data = spline(controls, samples)
        path = [Vector(q[:3]) for q in data]
        u = Vector(axis)
        rings = []
        for i, point in enumerate(path):
            tangent = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
            if abs(tangent.dot(u)) > 0.995:
                u = tangent.orthogonal()
            v = tangent.cross(u).normalized()
            u = v.cross(tangent)
            width, height = max(0.0004, data[i][3]), max(0.0004, data[i][-1])
            rings.append(
                [
                    point
                    + (u * (width * cos(a)) + v * (height * sin(a)))
                    * (1 + flutes * cos(5 * a + 0.2 * i))
                    for a in circle(n)
                ]
            )
        self.strip(rings, surface)

    def block(self, y, profiles, surface=None):
        """Chamfered stonework. Profiles are height and two half-dimensions."""
        rings = []
        for z, w, d in profiles:
            c = min(0.018, 0.1 * d)
            rings.append(
                [
                    (-w + c, y - d, z),
                    (w - c, y - d, z),
                    (w, y - d + c, z),
                    (w, y + d - c, z),
                    (w - c, y + d, z),
                    (-w + c, y + d, z),
                    (-w, y + d - c, z),
                    (-w, y - d + c, z),
                ]
            )
        self.strip(rings, surface, smooth=False)

    def joint(self, x, width, material):
        """Insert a continuous narrow joint along a plane in a fluted surface."""
        faces, surfaces, vertices = self.faces, self.surfaces, self.verts
        self.faces, self.surfaces = [], []
        cuts = {}

        def split(poly, threshold):
            low, high = [], []
            for p, q in zip(poly, [*poly[1:], poly[0]]):
                a, b = vertices[p], vertices[q]
                (low if a[0] < threshold else high).append(p)
                if (a[0] < threshold) != (b[0] < threshold):
                    edge = min(p, q), max(p, q), threshold
                    if edge not in cuts:
                        t = (threshold - a[0]) / (b[0] - a[0])
                        cuts[edge] = len(vertices)
                        vertices.append(tuple(v + t * (w - v) for v, w in zip(a, b)))
                    low.append(cuts[edge])
                    high.append(cuts[edge])
            return low, high

        for poly, surface in zip(faces, surfaces):
            if (
                min(vertices[i][0] for i in poly) > x + width / 2
                or max(vertices[i][0] for i in poly) < x - width / 2
            ):
                self.faces.append(poly)
                self.surfaces.append(surface)
                continue
            left, rest = split(poly, x - width / 2)
            middle, right = split(rest, x + width / 2)
            for segment in (left, middle, right):
                if segment:
                    self.faces.append(segment)
                    self.surfaces.append((material, surface[1]) if segment is middle else surface)

    def finish(self, name, subject, center=(0, 0, 0), angle=0):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts, [], self.faces)
        slots = {}
        for face, (surface, smooth) in zip(mesh.polygons, self.surfaces):
            if surface not in slots:
                slots[surface] = len(slots)
                mesh.materials.append(mat(surface))
            face.material_index = slots[surface]
            face.use_smooth = smooth
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        obj.location = center
        obj.rotation_euler.z = angle
        obj["subject"] = subject
        bpy.context.collection.objects.link(obj)
        return obj


# C004, C018, C024, C033. Use the recess and the incised joints in the
# frontal and oblique photographs to interpret the engraved silhouette.
def shell(phase):
    present = phase == "site"
    old = phase != "qing"
    stone = "ruinLight" if old else "marble"
    accent = "ruinLight" if old else "trim"
    bowl = Carving(stone)

    # Traverse the lower edge, outer wall, scalloped lip and inner cup.
    # Each ring defines radius, height and amplitude of its radial ribs.
    sections = [
        (0.66, 0.001, 0.05),
        (0.73, 0.004, 0.18),
        (0.785, 0.03, 0.38),
        (0.84, 0.088, 0.58),
        (0.89, 0.17, 0.78),
        (0.93, 0.285, 0.88),
        (0.963, 0.45, 0.96),
        (0.988, 0.665, 1.0),
        (0.996, 0.88, 1.0),
        (0.997, 0.97, 1.0),
        (0.992, 0.995, 1.0),
        (0.98, 1.0, 1.0),
        (0.946, 1.0, 1.0),
        (0.936, 0.987, 1.0),
        (0.932, 0.965, 1.0),
        (0.919, 0.88, 1.0),
        (0.878, 0.77, 0.96),
        (0.815, 0.64, 0.86),
        (0.73, 0.534, 0.74),
        (0.64, 0.453, 0.63),
        (0.535, 0.397, 0.47),
        (0.41, 0.364, 0.32),
        (0.28, 0.344, 0.17),
        (0.14, 0.337, 0.04),
    ]

    def surface(a, k):
        r, h, strength = sections[k]
        rear = (1 - cos(a)) / 2
        ztop = 0.611 + 1.13 * rear**1.75
        # Broad curved hollows and narrow arrises on the inner face.
        theta = a - (0.57 if k < 12 else 0.47) * sin(a) * (1 - h) ** 1.3
        ridge = (0.5 - ((1 - cos(40 * a)) / 2) ** 1.9) * strength
        r += (0.048 if k < 10 else 0.052) * ridge
        x, y = 1.71 * r * sin(theta), -0.907 - 0.86 * r * cos(theta)
        z = 1.60 + h * ztop + (ridge * 0.038 if k > 2 else 0)
        if k > 12:
            # Inside the lip the ribs turn into grooves and converge at the foot.
            z += (2.01 - (1.60 + 0.337 * ztop)) * (1 - h) / 0.663
            interior = (1 - h) / 0.663
            weight = min(1, interior / 0.27)
            turn = weight * weight * (3 - 2 * weight)
            y += (0.063 * ridge - 0.17) * (1 - h) * turn
            z -= 0.11 * ridge * interior**0.65 * turn
        if present:
            # Shape the broken rim in world space. Displacing individual
            # sections can fold the inside and outside through one another.
            chip = sum(
                weight * exp(-(((x - 1.70 * sin(pos)) / (2.72 * cos(pos) * radius)) ** 2))
                for pos, radius, weight in [
                    (-0.476, 0.07, 0.109),
                    (0.51, 0.05, 0.045),
                    (1.04, 0.06, 0.073),
                    (-1.24, 0.038, 0.076),
                ]
            )
            face = min(1, max(0, (-y - 0.91) / 0.28))
            lift = min(1, max(0, (z - 1.87) / 0.36))
            loss = chip * face * lift * lift * (3 - 2 * lift)
            z -= loss * (0.65 + 0.019 * cos(75 * x + 4 * y))
        return x, y, z

    angles = [a - pi for a in circle(40 * 8)]
    rings = [[surface(a, k) for a in angles] for k in range(len(sections))]
    bowl.strip(rings)

    for side in (-1, 1):
        bowl.joint(side * 0.626, 0.015 if old else 0.007, "shadow" if old else "limestone")
    bowl.finish(f"{phase}.shell.bowl", "shell")

    carving = Carving(accent)
    # Seven strings of carved ornaments on the back of the recess.
    for i in range(-3, 4):
        a = pi + i * 0.103
        for gap in (-0.041, 0.041):
            path = [
                (*surface(a + gap, k), r)
                for k, r in zip(
                    range(12, 22),
                    [
                        0.012,
                        0.018,
                        0.02,
                        0.019,
                        0.018,
                        0.017,
                        0.014,
                        0.011,
                        0.009,
                        0.005,
                    ],
                )
            ]
            carving.sweep(path, n=6, samples=1)
        points = [surface(a, k) for k in (13, 14, 15, 16, 17, 18)]
        # Short pendants have a fuller crown and a narrow, petalled drop.
        # The image suggests an uneven carved edge; the reverse is unseen.
        for j, (x, y, z) in enumerate(spline(points, 2)[2:]):
            r = 0.039 - 0.00135 * j
            carving.oval(
                (x, y - 0.019, z + 0.003),
                (r, r * 1.21, r * 1.42),
                n=7,
                steps=4,
                lobes=0.17,
            )
    # The central folded apron consists of overlapping fan-shaped blades.
    carving.oval((0, -1.587, 2.27), (0.532, 0.196, 0.296), stone, n=26, steps=10)
    for tier, (width, height, lobes, relief) in enumerate(
        [
            (0.622, 0.845, 9, 0.037),
            (0.456, 0.581, 9, 0.018),
            (0.353, 0.322, 29, 0.008),
            (0.254, 0.156, 27, 0.007),
        ]
    ):

        def fan(angle, t, width=width, height=height, lobes=lobes, relief=relief, tier=tier):
            a = angle * 1.236
            crest = (1 + cos(angle * pi * lobes)) * 0.5
            x = width * t * sin(a)
            # Lower a groove alongside each beaded petal. At the scallop
            # the outer lip returns sharply, casting a thin shadow below.
            groove = 0.81 * (1 - crest) ** 3 - 0.52 * sin(angle * pi * lobes) ** 2
            y = (
                -1.765
                - (0, 0.057, 0.106, 0.151)[tier]
                + 0.31 * x * x
                - 0.041 * t * t
                + t * relief * groove
            )
            y += max(0, 0.124 - 1.2 * t)
            z = 2.565 - t * (height + relief * crest) * cos(a)
            return x, y, z

        rings = []
        count = 81 if tier <= 1 else 116
        for i in range(count + 1):
            row = []
            for t, inset in [
                (0.013, 0.012),
                (0.065, -0.005),
                (0.35, -0.020),
                (0.57, -0.028),
                (0.79, -0.034),
                (0.975, -0.032),
                (1, -0.022),
                (0.996, 0.002),
                (0.955, 0.112),
                (0.014, 0.16),
            ]:
                x, y, z = fan(2 * i / count - 1, t)
                row.append((x, y + inset, z))
            rings.append(row)
        carving.strip(rings, stone if tier == 0 else accent)
        if tier <= 1:
            for j in range(-4, 5):
                for i in range(2 if tier == 0 else 4):
                    x, y, z = fan(
                        j * 2 / 9,
                        (0.728 + 0.128 * i) if tier == 0 else (0.591 + 0.076 * i),
                    )
                    r = (0.036 if tier == 0 else 0.024) - 0.0035 * i
                    if not (present and tier == 0 and (j, i) in [(-1, 1), (1, 0), (-4, 0)]):
                        carving.oval((x, y - 0.045, z), (r, r * 1.14, r), n=8, steps=5)
    carving.finish(f"{phase}.shell.apron", "shell")

    # Low three-course support, intentionally plain below the obscuring rock.
    foot = Carving("ruin" if old else "stone")
    foot.block(-0.728, [(-0.63, 1.41, 0.72), (0.27, 1.41, 0.72), (0.295, 1.37, 0.69)])
    foot.block(-0.728, [(0.29, 1.35, 0.68), (1.11, 1.35, 0.68), (1.14, 1.329, 0.668)])
    foot.strip(
        [
            [(w * sin(a), -0.768 - d * cos(a), z) for a in circle(52)]
            for z, w, d in [
                (1.134, 1.35, 0.696),
                (1.153, 1.38, 0.738),
                (1.579, 1.38, 0.738),
                (1.602, 1.348, 0.728),
            ]
        ],
        stone,
    )
    foot.block(-0.227, [(1.144, 1.28, 0.212), (1.602, 1.28, 0.212)], stone)
    foot.block(-0.057, [(1.59, 1.732, 0.052), (3.265, 1.732, 0.052), (3.291, 1.716, 0.036)])
    if present:
        for u in (-0.69, 0.68):
            foot.joint(u, 0.012, "worn")
    foot.finish(f"{phase}.shell.pier", "shell")


def stone_surface(field, scales, offsets):
    """Place one vertex per cell at the mean of its zero crossings."""
    import numpy as np

    size = tuple(n - 1 for n in field.shape)
    counts = np.zeros(size)
    positions = np.zeros((*size, 3))

    # The three offset indices follow the right-hand rule for each axis.
    def origin(point):
        return tuple(slice(i, i + n) for i, n in zip(point, size))

    faces = []
    axes = np.eye(3, dtype=int)
    for k in range(3):
        axis = axes[k]
        around = (axes[k - 2], axes[k - 2] + axes[k - 1], axes[k - 1], axis * 0)
        for v in around:
            a, b = field[origin(v)], field[origin(v + axis)]
            hit = (a > 0) != (b > 0)
            counts[hit] += 1
            fraction = np.clip(a[hit] / (a[hit] - b[hit]), 0.002, 0.998)
            positions[hit] += v + fraction[:, None] * axis
        # Four cells flank each sign-changing grid edge away from boundaries.
        ijk = np.argwhere(hit & (np.indices(size).min(axis=0) > 0))
        quads = np.stack([ijk - step for step in around], axis=1)
        reverse = a[tuple(ijk.T)] <= 0
        quads[reverse] = quads[reverse, ::-1]
        faces.append(quads)
    cells = np.nonzero(counts)
    xyz = np.stack(cells, axis=1) + positions[cells] / counts[cells][:, None]
    index = np.full(size, -1)
    index[cells] = np.arange(len(xyz))
    vertices = xyz * scales + offsets
    return vertices.tolist(), index[tuple(np.concatenate(faces).transpose(2, 0, 1))].tolist()


def rockery(phase):
    if phase == "site":
        from rockfield import exposed_stones

        field, scales, offsets = exposed_stones()
    else:
        field, scales, offsets = cascade_field(phase)
    return carved_stones(phase, field, scales, offsets)


def cascade_field(phase):
    # Large asymmetric limestone ledges around a low central run. Blender
    # bundles NumPy. The density field keeps undercuts but avoids buried faces.
    import numpy as np

    rng = Random(1746)
    shape = (75, 45, 29)
    scales = np.array((6.1, 3.60, 2.28)) / (np.array(shape) - 1)
    offsets = np.array((-3.05, -3.60, -0.66))
    x, y, z = (np.indices(shape).T * scales + offsets).T
    d = -y
    field = 0.95 - 0.202 * x * x - 0.139 * d * d - 0.55 * np.exp(-6 * x * x) - z
    spurs = [
        (-1.22, 1.55, 0.61, 0.42, 0.588),
        (0.829, 1.58, 0.395, 0.59, 0.531),
        (1.59, 1.48, 0.428, 0.39, 0.649),
        (-0.525, 2.512, 0.726, 0.348, 0.52),
        (2.12, 1.29, 0.62, 0.911, 0.56),
        (-1.96, 1.83, 0.68, 0.569, 0.588),
    ]
    for i in range(65):
        w = rng.uniform(0.13, 0.46)
        spurs.append(
            (
                rng.uniform(-2.8, 2.8),
                rng.uniform(0.15, 3.51),
                w,
                w * rng.uniform(0.5, 1.6),
                rng.uniform(0.15, 0.46),
            )
        )
    for a, b, w, h, r in spurs:
        top = 1.05 - 0.179 * a * a - 0.134 * b * b - 0.57 * exp(-4 * a * a)
        region = (abs(x - a) < 1.3 * w) & (abs(d - b) < 1.3 * h)
        # Tilt the ledges independently and abrade their edges. Keep the
        # weathered stone on both sides higher than the middle channel.
        rx = (x[region] - a) / w
        ry = (d[region] - b) / h
        rz = (z[region] - top) / r
        rx += 0.2 * sin(7 * b) * rz
        ry += 0.214 * cos(5 * a) * rz
        rz += 0.149 * sin(11 * a) * rx
        curvature = 2.75 + 1.43 * abs(cos(3 * a + 4 * b))
        shape_dist = abs(rx) ** curvature + abs(ry) ** curvature + abs(rz) ** curvature
        stone = (1 - shape_dist ** (1 / curvature)) * 0.89 * r
        field[region] = np.maximum(field[region], stone)
    rng_noise = ((a * 7, b * 7, c * 7) for a, b, c in zip(x.flat, y.flat, z.flat))
    turbulence = np.fromiter((noise.fractal(p, 0.8, 2.1, 3) for p in rng_noise), float)
    if phase == "qing":
        from rockfield import shoulders, weather_crest

        field, weight = shoulders(field, x, d, z, turbulence.reshape(shape))
    else:
        field += 0.11 * turbulence.reshape(shape)
    for a, b, h, w, r in [
        (-1.37, 1.98, 0.72, 0.173, 0.181),
        (-0.958, 1.92, 0.913, 0.145, 0.107),
        (-2.142, 2.133, 0.217, 0.234, 0.189),
        (0.68, 2.117, 0.79, 0.158, 0.236),
        (1.68, 1.861, 0.92, 0.204, 0.21),
        (2.22, 2.176, 0.158, 0.215, 0.171),
    ]:
        pocket = ((x - a) / w) ** 2 + ((d - b) / (0.95 * w)) ** 2 + ((z - h) / r) ** 2
        field = np.minimum(field, (pocket - 1) * 0.45 * r)
    field = np.minimum(field, np.minimum(3.043 - abs(x), 3.595 - d))
    if phase == "qing":
        field = weather_crest(field, weight, x, d, z)
    from rockfield import saddle_cells

    field = np.pad(field, 2, constant_values=-0.17)
    offsets -= 2 * scales
    saddle_cells(field)
    return field, scales, offsets


def carved_stones(phase, field, scales, offsets):
    rock = Carving("rock")
    rock.verts, rock.faces = stone_surface(field, scales, offsets)
    # Discard tiny disconnected pockets before export.
    neighbours = [set() for _ in rock.verts]
    for face in rock.faces:
        for a, b in zip(face, face[1:] + face[:1]):
            neighbours[a].add(b)
            neighbours[b].add(a)
    if phase == "qing":
        for strength in (0.48, 0.21):
            positions = [Vector(v) for v in rock.verts]
            for k, point in enumerate(positions):
                # Exclude the two impact zones from this smoothing pass.
                x, depth, z = abs(point.x), -point.y, point.z
                flat = max(
                    0,
                    (abs(x - 0.675) - 0.286) / 0.18,
                    (abs(depth - 2.36) - 0.176) / 0.18,
                )
                limit = min(1.0, (z + 0.22) / 0.16, (depth - 0.25) / 0.27, flat)
                if limit <= 0 or not neighbours[k]:
                    continue
                mean = sum((positions[m] for m in sorted(neighbours[k])), Vector()) / len(
                    neighbours[k]
                )
                delta = mean - point
                cut = min(strength, 0.016 / max(0.0001, delta.length))
                rock.verts[k] = point + delta * (cut * limit)
    remaining = set(range(len(rock.verts)))
    largest = []
    while remaining:
        component = [remaining.pop()]
        for index in component:
            for adjacent in neighbours[index]:
                if adjacent in remaining:
                    remaining.remove(adjacent)
                    component.append(adjacent)
        if len(component) > len(largest):
            largest = component
    remap = {v: i for i, v in enumerate(sorted(largest))}
    rock.verts = [rock.verts[i] for i in remap]
    rock.faces = [[remap[v] for v in f] for f in rock.faces if f[0] in remap]
    rock.surfaces = [("rock", True)] * len(rock.faces)
    ob = rock.finish(f"{phase}.rockery", "rockery")
    ob.data.set_sharp_from_angle(angle=1.64 if phase == "qing" else 0.83)
    if phase != "site":
        # Close the mesh first, then economise only on the buried foot and
        # rear. Every vertex in the cascade and around the lip is excluded.
        hidden = ob.vertex_groups.new(name="Embedded surfaces")
        # Two thin saddles on the back and underside can each collapse
        # into a pair of coincident triangles with opposite winding.
        saddles = (Vector((-1.63, -0.013, 1.034)), Vector((1.59, -2.67, -0.53)))
        keep = [
            v.index
            for v in ob.data.vertices
            if (v.co.z < -0.26 or v.co.y > -0.16)
            and all((v.co - p).length > 0.142 for p in saddles)
        ]
        hidden.add(keep, 1.0, "REPLACE")
        budget = ob.modifiers.new("Buried stone", "DECIMATE")
        budget.ratio = 0.71
        budget.vertex_group = hidden.name


# C005–C007 and C034–C037. Changing one pose leaves both the seat registration
# and the alignment of the associated outlet independent of its neighbours.
NORTH = ("ox", "rabbit", "snake", "goat", "rooster", "pig")
SOUTH = ("rat", "tiger", "dragon", "horse", "monkey", "dog")

# Raised knee (-1 left on the page, +1 right), left and right hand positions,
# stature, shoulder rotation in radians. All poses are visual interpretations.
POSES = {
    "ox": (-1, (0.019, -0.254, 0.575), (0.2264, -0.1823, 0.3153), 1.020, -0.21),
    "rabbit": (1, (-0.07, -0.254, 0.39), (0.2027, -0.2121, 0.5145), 0.971, -0.08),
    "snake": (-1, (-0.11, -0.217, 0.62), (-0.014, -0.224, 0.587), 0.957, 0.17),
    "goat": (1, (0.00, -0.276, 0.423), (0.2172, -0.2438, 0.5992), 0.984, -0.13),
    "rooster": (1, (0.002, -0.251, 0.481), (0.0858, -0.2518, 0.3749), 0.967, -0.17),
    "pig": (-1, (-0.06, -0.247, 0.517), (0.062, -0.232, 0.478), 1.062, 0.19),
    "rat": (-1, (-0.197, -0.2188, 0.6294), (0.056, -0.231, 0.536), 1.071, 0.24),
    "tiger": (1, (-0.1844, -0.2022, 0.3475), (0.1677, -0.2433, 0.5879), 1.042, 0.08),
    "dragon": (-1, (-0.1897, -0.2179, 0.5711), (0.401, -0.159, 0.1484), 1.012, 0.23),
    "horse": (-1, (-0.1771, -0.2415, 0.6244), (0.2035, -0.2303, 0.3801), 1.010, 0.15),
    "monkey": (-1, (-0.1926, -0.2208, 0.5979), (0.056, -0.174, 0.563), 0.932, -0.19),
    "dog": (1, (-0.1522, -0.1596, 0.3548), (0.111, -0.233, 0.592), 1.023, -0.29),
}


def implements(body, animal, left, right):
    if animal == "rabbit":
        x, y, z = left
        z += 0.026
        # Pleated fan opened across the lap, as suggested by the engraving.
        rings = []
        for i in range(25):
            a = -0.64 + 1.48 * i / 24
            f = 0.01 * (i % 2)
            rings.append(
                [
                    (x + sin(a) * r, y + h - r * 0.24 + f, z + cos(a) * r)
                    for r, h in [
                        (0.015, -0.015),
                        (0.264, -0.016),
                        (0.269, 0.003),
                        (0.022, 0.012),
                    ]
                ]
            )
        body.strip(rings[::-1], "stone", smooth=False)
    elif animal in ("rat", "pig", "goat", "monkey"):
        # A simple held stem. Its exact identity is unknown.
        x, y, z = right if animal in ("rat", "monkey") else left
        direction = 1 if animal in ("pig", "monkey") else -1
        body.sweep(
            [
                (x - 0.059 * direction, y + 0.015, z - 0.107, 0.014),
                (x, y - 0.015, z, 0.015),
                (x + 0.186 * direction, y - 0.051, z + 0.284, 0.012),
                (x + 0.215 * direction, y - 0.043, z + 0.316, 0.019),
            ],
            "stone",
            n=8,
            samples=1,
        )


def figure(animal, center, angle):
    from drapery import garment, mantle, sleeves

    knee, left, right, stature, turn = POSES[animal]
    subject = "zodiac." + animal
    stand = Carving("stone")
    stand.block(
        0,
        [
            (-0.002, 0.494, 0.446),
            (0.016, 0.508, 0.458),
            (0.037, 0.508, 0.458),
            (0.052, 0.483, 0.435),
            (0.063, 0.483, 0.435),
            (0.079, 0.499, 0.45),
            (0.092, 0.526, 0.469),
            (0.112, 0.526, 0.469),
            (0.118, 0.52, 0.463),
        ],
    )
    stand.finish("qing." + subject + ".base", subject, center, angle)
    body = Carving("stone")
    garment(body, animal, knee, turn)
    arms = sleeves(body, animal, left, right)
    mantle(body, animal, arms)
    implements(body, animal, left, right)
    body.verts = [
        (
            x,
            y,
            max(
                0.113,
                0.116 + (z - 0.116) * stature + turn * x * 0.52 * exp(-46 * (z - 0.54) ** 2),
            ),
        )
        for x, y, z in body.verts
    ]
    body.finish("qing." + subject + ".robe", subject, center, angle + turn)
    return 0.116 + (0.76 - 0.116) * stature


# From the collar axis, in metres. The equine jaw in horse.py uses its own
# 268 × 113 mm register. Treat the outlet as a model constraint, not a survey.
OUTLETS = {
    "ox": (0.211, 0.1),
    "rabbit": (0.188, 0.123),
    "snake": (0.226, 0.237),
    "goat": (0.211, 0.107),
    "rooster": (0.195, 0.201),
    "pig": (0.23, 0.11),
    "rat": (0.223, 0.098),
    "tiger": (0.187, 0.11),
    "dragon": (0.227, 0.132),
    "monkey": (0.152, 0.108),
    "dog": (0.219, 0.099),
}


def head(animal, center, angle, collar_z):
    if animal == "horse":
        from horse import horse

        return horse(center, angle, collar_z)
    if animal in {"rat", "ox", "tiger", "rabbit", "monkey", "pig"}:
        from survivors import head as shape
    else:
        from imagined import head as shape

    return shape(animal, center, angle, collar_z)


def build(phase):
    shell(phase)
    rockery(phase)
    outlets = []
    if phase == "qing":
        for side, names in [(-1, NORTH), (1, SOUTH)]:
            for j, animal in enumerate(names):
                x, y, z, angle = seat(side, j)
                collar = figure(animal, (x, y, z), angle)
                outlets.append((animal, head(animal, (x, y, z), angle, collar)))
    return outlets
