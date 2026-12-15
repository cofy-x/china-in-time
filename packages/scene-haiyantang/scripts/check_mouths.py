"""Check the animated jet wall, including its changing width, in metres.

The Three.js actor supplies actual vertex normals, grouping and joint positions
through mouths.mjs. The axes here are Blender (x,-z,y).
"""

from math import cos, sin

from mathutils import Vector
from mathutils.bvhtree import BVHTree


def displace(p, seconds):
    u, lane = p["u"], p["lane"]
    noise = p["turbulence"]
    travel = u - seconds * p["frequency"]
    sway = sin(lane * 16 + travel * 34) + 0.43 * sin(lane * 11 + travel * 49)
    width = sin(lane * 9 + travel * 56) + 0.74 * cos(lane * 13 + travel * 82)
    shift = Vector((sway, -cos(lane * 15 - travel * 29), 0)) * (0.002 + 0.009 * noise)
    spread = Vector(p["n"]) * width * (0.0013 + 0.0041 * noise)
    return Vector(p["p"]) + (shift + spread) * (4 * u * (1 - u))


def measure(name, trees, sections):
    collisions = 0
    count = 0
    for key, modes in sections.items():
        if key not in trees:
            continue
        face = trees[key][0]
        for quality, jet in modes.items():
            points = jet["samples"]
            triangles = jet["triangles"]
            hits = 0
            # One mesh prior to shader displacement plus 127 samples over
            # 2.1 seconds, without assuming a common repeating period.
            for index in range(-1, 127):
                vertices = [
                    Vector(p["p"]) if index < 0 else displace(p, index / 60) for p in points
                ]
                wall = BVHTree.FromPolygons(vertices, triangles, all_triangles=True)
                hits += bool(face.overlap(wall))
                count += 1
            if hits:
                print(f"  {key} {quality}: jet wall touches metal in {hits}/128 samples")
                collisions += hits
    print(f"{name} | jet wall at the mouth | {count} samples | {collisions} intersections")
    return count, collisions
