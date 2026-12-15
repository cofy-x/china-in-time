"""Recheck the forecourt proportions from S027, S014 and S028. See docs/survey.md.

No images or third-party modules required. Camera coordinates are right, down,
forward. The baseline is one unit. --registration adds a trial alignment to
the Blender frame using an assumed shell width W and vertical drop to D.
"""

from argparse import ArgumentParser
from itertools import product
from math import atan2, cos, degrees, dist, hypot, sin, sqrt
from random import Random

# Pixel coordinates (u, v) on each 4000 × 3000 original, S027 first.
PICKS = {
    "L": (2106, 1545, 1794, 1530),
    "R": (2649, 1556, 2255, 1554),
    "D": (1957.5, 2557.5, 2960, 2465),
    "E": (657.5, 2575, 2805, 2590),
}
ZOOM = (1.78, 1.52)
# Focal length before digital zoom at 1024px width, rotation vector (rad)
# and translation direction from S027 to S014. Each pose was fitted separately.
POSES = (
    (739.6, (0.01696632, -0.50994810, 0.02942047), (1.0, 0.04900178, 0.16695320)),
    (705.0, (0.01629831, -0.48823446, 0.02963454), (1.0, 0.04930820, 0.15256268)),
    (770.0, (0.01755780, -0.52898652, 0.02924265), (1.0, 0.04879317, 0.17966727)),
)


def add(a, b):
    return tuple(x + y for x, y in zip(a, b))


def scale(a, k):
    return tuple(x * k for x in a)


def dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def unit(a):
    return scale(a, 1 / hypot(*a))


def cross(a, b):
    x, y, z = a
    i, j, k = b
    return (y * k - z * j, z * i - x * k, x * j - y * i)


def rotate(v, a):
    # Rodrigues' formula
    axis, t = unit(v), hypot(*v)
    p = add(scale(a, cos(t)), scale(cross(axis, a), sin(t)))
    return add(p, scale(axis, dot(axis, a) * (1 - cos(t))))


def locate(pick, pose):
    """Midpoint of closest approach of the two viewing rays, in camera A."""
    f, rotation, direction = pose
    t = unit(direction)
    focal_a, focal_b = (f * 4000 / 1024 * z for z in ZOOM)
    u, v, s, h = pick
    a = unit((u - 2000, v - 1500, focal_a))
    b = unit((s - 2000, h - 1500, focal_b))
    m = rotate(rotation, a)
    c = dot(m, b)
    depth_a = (c * dot(t, b) - dot(t, m)) / (1 - c * c)
    depth_b = dot(t, b) + c * depth_a
    if min(depth_a, depth_b) <= 0:
        raise ValueError("Triangulation behind a camera")
    back = rotate(scale(rotation, -1), add(scale(b, depth_b), scale(t, -1)))
    return scale(add(scale(a, depth_a), back), 0.5)


def reproject(p, pose):
    f, rotation, direction = pose
    other = add(rotate(rotation, p), unit(direction))
    for (x, y, z), zoom in zip((p, other), ZOOM):
        k = f * 4000 / 1024 * zoom / z
        yield (2000 + x * k, 1500 + y * k)


def ratios(left, right, p):
    width = dist(left, right)
    midpoint = scale(add(left, right), 0.5)
    delta = scale(add(p, scale(midpoint, -1)), 1 / width)
    across = unit(add(right, scale(left, -1)))
    return hypot(*delta), hypot(*cross(across, delta))


def sensitivity(code):
    # Corner cases of a +/-8 pixel pick perturbation, not a probability bound.
    scores = []
    for pose in POSES:
        variants = [
            [locate(add(PICKS[k], d), pose) for d in product((-8, 8), repeat=4)]
            for k in ("L", "R", code)
        ]
        scores.extend(ratios(*args)[0] for args in product(*variants))
    return min(scores), max(scores)


# Additional picks on the two 4000 × 3000 originals. P spans the whole
# standing screen, including the shell. G marks the rear bank's upper edge.
TIE_POINTS = {
    **PICKS,
    "PN": (1847, 1537, 1607, 1535),
    "PS": (2869, 1562, 2469, 1562),
    "GN": (2378, 1324, 802, 1273),
    "GS": (3291, 1340, 1600, 1315),
}
# Frozen model assumptions for reproducing this trial after a geometry change.
MODEL_ORIGIN = (0, -0.10, 3.29)  # O at the upper edge of the backing
MODEL_DISK = (0, -13.15, -0.26)  # approximate centre of the top surface
MODEL_WIDTH = 3.50
DROP = 1.02  # in units of W, from O down to D


def subtract(a, b):
    return add(a, scale(b, -1))


def basis(points, drop):
    """Resolve tilt around LR by fixing a vertical drop. D can be off-axis."""
    left, right, disk = (points[k] for k in ("L", "R", "D"))
    origin = scale(add(left, right), 0.5)
    south = unit(subtract(right, left))
    d = subtract(disk, origin)
    west_down = unit(subtract(d, scale(south, dot(d, south))))
    normal = cross(south, west_down)
    sine = drop / ratios(left, right, disk)[1]
    up = add(scale(normal, -sqrt(1 - sine**2)), scale(west_down, -sine))
    east = cross(up, south)
    return origin, MODEL_WIDTH / dist(left, right), (south, east, up)


def components(vector, axes):
    return tuple(dot(vector, a) for a in axes)


def world(point, frame):
    origin, factor, axes = frame
    return add(MODEL_ORIGIN, scale(components(subtract(point, origin), axes), factor))


def register(pose, picks=TIE_POINTS, drop=DROP):
    points = {k: locate(pick, pose) for k, pick in picks.items()}
    frame = basis(points, drop)
    return frame, {k: world(p, frame) for k, p in points.items()}


def dimensions(points):
    north, south = points["GN"], points["GS"]
    _, y, z = scale(add(north, south), 0.5)
    return points["PS"][0] - points["PN"][0], south[0] - north[0], y, z


def cameras(pose, frame):
    """World position, forward vector, image up vector and pixel focal length."""
    f, rotation, translation = pose
    inverse = scale(rotation, -1)
    for i, zoom in enumerate(ZOOM):
        center = rotate(inverse, scale(unit(translation), -1)) if i else (0, 0, 0)
        forward, up = (0, 0, 1), (0, -1, 0)
        if i:
            forward, up = rotate(inverse, forward), rotate(inverse, up)
        yield (
            world(center, frame),
            components(forward, frame[2]),
            components(up, frame[2]),
            f * 4000 / 1024 * zoom,
        )


def camera_report(pose, frame, points):
    # Match viewer.ts pose() and route.ts verticalField() at 4:3. The viewer
    # cannot roll the camera, so report the resulting pixel errors separately.
    for i, (eye, front, image_up, focal) in enumerate(cameras(pose, frame)):
        yaw = atan2(front[0], front[1])
        pitch = atan2(front[2], hypot(front[0], front[1]))
        right = (cos(yaw), -sin(yaw), 0)
        up = cross(right, front)
        roll = atan2(-dot(image_up, right), dot(image_up, up))
        vertical = 2 * degrees(atan2(1500, focal))
        field = vertical / (1.6 / (4 / 3)) ** 0.43
        view = (*eye, degrees(yaw), degrees(pitch), field)
        name = ("S027", "S014")[i]
        print(f"{name}  x y z yaw pitch fov  " + " ".join(f"{v:.3f}" for v in view))
        print(f"  vertical {vertical:.3f}°  roll omitted {degrees(roll):.3f}°")

        def pixel(p):
            ray = subtract(p, eye)
            factor = focal / dot(ray, front)
            return 2000 + factor * dot(ray, right), 1500 - factor * dot(ray, up)

        def error(k, p):
            return dist(pixel(p), TIE_POINTS[k][2 * i : 2 * i + 2])

        errors = {k: error(k, point) for k, point in points.items()}
        rms = sqrt(sum(v * v for v in errors.values()) / len(errors))
        print(f"  no-roll RMS {rms:.1f} px  " + " ".join(f"{k} {e:.1f}" for k, e in errors.items()))
        # This separate comparison uses the model disk, not triangulated D.
        print(f"  model disk {MODEL_DISK}  {error('D', MODEL_DISK):.1f} px")


def registration():
    print(f"Trial alignment only. Results assume W={MODEL_WIDTH:.2f} m and drop={DROP:.2f} W.")
    pose = POSES[0]
    frame, points = register(pose)
    print("Point     x y z (m)   two-ray residuals S027 / S014 (px)")
    for k, pick in TIE_POINTS.items():
        residuals = [
            dist(q, uv) for q, uv in zip(reproject(locate(pick, pose), pose), (pick[:2], pick[2:]))
        ]
        print(
            f"{k:>2}  "
            + " ".join(f"{c:7.2f}" for c in points[k])
            + f"   {residuals[0]:.1f} / {residuals[1]:.1f}"
        )
    camera_report(pose, frame, points)
    print("Focal  screen width X, rear width X, rear midpoint Y and Z (m)")
    for candidate in POSES:
        sizes = dimensions(register(candidate)[1])
        print(f"{candidate[0]:5.1f}  " + " ".join(f"{v:6.2f}" for v in sizes))

    # A reproducible sensitivity exercise, not a statistical error model.
    rng = Random(20210217)
    for radius in (8, 16):
        samples = []
        for candidate in POSES:
            for _ in range(1000):
                variant = {
                    k: tuple(v + rng.uniform(-radius, radius) for v in pick)
                    for k, pick in TIE_POINTS.items()
                    if k != "E"
                }
                controls = register(candidate, variant)[1]
                samples.append((*dimensions(controls), *controls["D"][:2]))
        print(
            f"±{radius} px  observed extrema (screen X, rear X/Y/Z, disk X/Y)  "
            + " ".join(f"{min(col):.2f}–{max(col):.2f}" for col in zip(*samples))
        )
    for drop in (DROP, 1.14, 1.32):
        frame, _ = register(pose, drop=drop)
        heights = [cam[0][2] for cam in cameras(pose, frame)]
        print(f"Drop {drop:.2f} W  eye Z S027 / S014  {heights[0]:.2f} / {heights[1]:.2f} m")


def main():
    pose = POSES[0]
    points = {k: locate(p, pose) for k, p in PICKS.items()}
    left, right = points["L"], points["R"]
    for k, p in points.items():
        xyz = ", ".join(f"{x:.4f}" for x in p)
        obs = PICKS[k]
        residuals = [dist(a, b) for a, b in zip(reproject(p, pose), (obs[:2], obs[2:]))]
        print(f"{k}  ({xyz})  reprojection px  {residuals[0]:.2f} / {residuals[1]:.2f}")
    for k in ("D", "E"):
        slant, normal = ratios(left, right, points[k])
        low, high = sensitivity(k)
        print(
            f"{k}  slant {slant:.2f} W  transverse removed {normal:.2f} W"
            f"  slant sensitivity {low:.2f}–{high:.2f} W"
        )
        for drop in (0, 1, 1.5):
            along = sqrt(normal**2 - drop**2)
            print(f"   assumed drop {drop:.1f} W  -> axial {along:.2f} W")

    # Hold-out view S028. Use the apparent horizontal diameter in S027 and
    # the projected shell width in S028. Snow and rails obscure the far edge.
    diameter = 428 * points["D"][2] / (pose[0] * 4000 / 1024 * ZOOM[0] * dist(left, right))
    f13 = hypot(4928, 3264) * 36 / hypot(36, 24)
    print(f"Disk diameter estimate {diameter:.2f} W")
    for depth in (3.8, 3.0):
        projected = f13 * diameter / (f13 / 495 - depth)
        print(f"S028  axial {depth:.1f} W  -> disk {projected:.0f} px")


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument(
        "--registration",
        action="store_true",
        help="show fitted viewpoints and sensitivity instead of basin ratios",
    )
    if parser.parse_args().registration:
        registration()
    else:
        main()
