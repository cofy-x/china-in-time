"""Small, closed cuts shared by the independent urn and the west pendant."""

from math import cos, pi, sin, sqrt

from masonry import Course
from mathutils import Vector
from sculpture import circle, spline


class Detail(Course):
    def __init__(self, name, subject, fine, origin=(0, 0, 0)):
        super().__init__(subject, name, origin)
        self.fine = fine

    def stack(self, rings, material, smooth=False, closed=True, *, petal=False):
        # Export the broad, planar lathe caps as triangle fans. Long slivers
        # at the edge of a cap can fold back on quantization.
        size = len(rings[0])
        if not closed or (size < 16 and not petal):
            super().stack(rings, material, smooth, closed)
            return
        offset = len(self.v)
        super().stack(rings, material, smooth, False)
        for j in (0, len(rings) - 1):
            if petal:
                # The first and penultimate points are the two margins.
                center = (Vector(rings[j][0]) + Vector(rings[j][-2])) * 0.5
            else:
                center = sum((Vector(p) for p in rings[j]), Vector()) / size
            core = len(self.v)
            self.v.append(center)
            first = offset + j * size
            for i in range(size):
                a, b = first + i, first + (i + 1) % size
                self.f.append((a, b, core) if j else (b, a, core))
                self.polygon_data.append((self.slots.index(material), False))

    def relief(self, rings, material, *, petal=False):
        """Shade the long surface continuously and keep the two ends flat."""
        self.stack(rings, material, True, petal=petal)
        for i in (-1, -2):
            self.polygon_data[i] = (self.polygon_data[i][0], False)

    def pearl(self, center, radius, material="trim", *, major=False):
        """Point caps avoid coincident poles, including on the tiny studs."""
        if isinstance(radius, tuple):
            rx, ry, rz = radius
        else:
            rx = ry = rz = radius
        if self.fine:
            n, rows = (12, 7) if major else (8, 3)
        else:
            n, rows = (8, 3) if major else (5, 1)
        x, y, z = center
        verts = [(x, y, z - rz)]
        for j in range(rows):
            h = pi * ((j + 1) / (rows + 1) - 0.5)
            verts.extend(
                (x + rx * cos(a) * cos(h), y + ry * sin(a) * cos(h), z + rz * sin(h))
                for a in circle(n)
            )
        end = len(verts)
        verts.append((x, y, z + rz))
        faces = []
        for j in range(n):
            a, b = j + 1, (j + 1) % n + 1
            faces.append((b, a, 0))
            for _ in range(rows - 1):
                faces.append((a, b, b + n, a + n))
                a += n
                b += n
            faces.append((a, b, end))
        self.add(verts, faces, material, True)
        if not self.fine and not major:
            # A tiny bipyramid can collapse onto two coincident facets.
            # Put its shaded and polished facets on opposite sides of the
            # equator. With -slb both poles and every rim edge survive.
            if "marble" not in self.slots:
                self.slots.append("marble")
            shadow = self.slots.index("marble")
            for i in range(n):
                face = -2 * n + 2 * i + (i in (2, 3))
                self.polygon_data[face] = (shadow, True)

    def blade(self, base, tip, width, normal, arch, material="marble"):
        """Fold a tapered blade about a raised midrib."""
        p = Vector(base)
        length = Vector(tip) - p
        across = Vector(normal).cross(length).normalized()
        out = length.cross(across).normalized()
        if self.fine:
            widths = (0.41, 0.80, 1, 0.81, 0.43, 0.135)
            section = [
                (-1, 0),
                (-0.78, 0.19),
                (-0.24, 0.11),
                (0, 0.52),
                (0.24, 0.11),
                (0.78, 0.19),
                (1, 0),
                (0, -0.45),
            ]
        else:
            widths = (0.44, 1, 0.276)
            section = [(-1, 0), (0, 0.51), (1, 0), (0, -0.45)]
        rings = []
        for i, w in enumerate(widths):
            t = i / (len(widths) - 1)
            c = p + length * t + out * (4 * arch * t * (1 - t))
            rings.append([c + width * w * (across * a + out * b) for a, b in section])
        self.relief(rings, material)

    def volute(self, guide, section_depth=1, stone="trim", thin=False):
        """Roll an S about its face. Guides are X, Z, Y, half width.
        Limit tight inside curves to their local bisectors, as on the lip."""
        steps, sides = (2, 7) if thin else (3, 10)
        if self.subject == "pool.pendant":
            steps += 2
            if not thin:
                sides = 12
        pts = spline(guide, steps if self.fine else 1)
        rings = []
        for i, (x, z, y, w) in enumerate(pts):
            if self.fine and self.subject == "pool.pendant" and thin:
                # Fade the short folds into the carved backing.
                margin = min(i, len(pts) - i - 1)
                if margin < 2:
                    y += w * (0.55 if margin == 0 else 0.22)
                    w *= 0.39 if margin == 0 else 0.84
            before = pts[max(i - 1, 0)]
            after = pts[min(i + 1, len(pts) - 1)]
            dx, dz = after[0] - before[0], after[1] - before[1]
            size = sqrt(dx * dx + dz * dz)
            dx, dz = dx / size, dz / size
            widths = [max(0.002, w)] * 2
            for a, b, *_ in pts:
                side = (b - z) * dx - (a - x) * dz
                if abs(side) > 1e-7:
                    k = side > 0
                    widths[k] = min(widths[k], 0.418 * ((a - x) ** 2 + (b - z) ** 2) / abs(side))
            row = []
            for angle in circle(sides if self.fine else 5):
                lateral = cos(angle) * widths[cos(angle) > 0]
                carved = 1 + 0.07 * cos(4 * angle) if self.fine else 1
                row.append(
                    (
                        x - dz * lateral,
                        y + section_depth * w * sin(angle) * carved,
                        z + dx * lateral,
                    )
                )
            rings.append(row)
        self.relief(rings, stone)
