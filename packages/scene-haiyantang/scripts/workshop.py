"""Shared metre-space conventions for this forecourt only. X south, Y east, Z up."""

import json
import math
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[1]
PLAN = json.loads((ROOT / "src/layout.json").read_text())
# sRGB swatches, linear roughness and metallic factors. No external bitmaps.
PALETTE = {
    "stone": ("d3c9b7", 0.78, 0),
    "marble": ("e9e2d2", 0.53, 0),
    "limestone": ("b9ad99", 0.82, 0),
    "trim": ("f0e9d9", 0.49, 0),
    "ashlar": ("a89e8e", 0.81, 0),
    "granite": ("908b81", 0.84, 0),
    "gardenPlaster": ("e4d8ba", 0.86, 0),
    "plaster": ("ddb1a4", 0.86, 0),
    "shadow": ("62584c", 0.85, 0),
    "jade": ("187770", 0.26, 0.06),
    "jadeLight": ("42a498", 0.32, 0.05),
    "jadeDark": ("104849", 0.33, 0.04),
    "blue": ("245574", 0.26, 0.05),
    "ochre": ("c98a29", 0.30, 0.08),
    "gold": ("dfac50", 0.34, 0.62),
    "wood": ("823e2a", 0.5, 0),
    "lacquer": ("993e26", 0.32, 0.04),
    "timber": ("482d24", 0.59, 0),
    "glass": ("25404a", 0.19, 0.35),
    "dark": ("221f1d", 0.92, 0),
    "iron": ("464741", 0.54, 0.62),
    "bronze": ("8e5235", 0.43, 0.72),
    "bronzeDark": ("4d3428", 0.51, 0.73),
    "bronzeLight": ("b37248", 0.39, 0.78),
    "patina": ("446459", 0.68, 0.25),
    "ruin": ("afa897", 0.90, 0),
    "worn": ("958a74", 0.91, 0),
    "ruinLight": ("cbc3af", 0.84, 0),
    "rock": ("847860", 0.95, 0),
    "brick": ("756b5c", 0.86, 0),
    "earth": ("695940", 0.97, 0),
    "paving": ("b4aa94", 0.82, 0),
    "grass": ("757446", 0.99, 0),
}


def mat(name):
    existing = bpy.data.materials.get(name)
    if existing:
        return existing
    code, roughness, metallic = PALETTE[name]

    def linear(value):
        v = value / 255
        return v / 12.92 if v < 0.04045 else ((v + 0.055) / 1.055) ** 2.4

    color = tuple(linear(v) for v in bytes.fromhex(code)) + (1.0,)
    m = bpy.data.materials.new(name)
    m.diffuse_color, m.roughness, m.metallic = color, roughness, metallic
    m.use_nodes = True
    surface = m.node_tree.nodes.get("Principled BSDF")
    surface.inputs["Base Color"].default_value = color
    surface.inputs["Roughness"].default_value = roughness
    surface.inputs["Metallic"].default_value = metallic
    return m


def seat(side, i):
    x, y = PLAN["seats"][i]
    # Figures face diagonally in towards the pool, leaving both profiles visible.
    return side * x, y, PLAN["plinth"], -side * math.radians(52 + 4.6 * i)
