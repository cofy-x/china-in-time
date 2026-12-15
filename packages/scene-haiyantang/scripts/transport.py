"""Auxiliary diffuse irradiance, baked only in a disposable Qing export scene."""

import bpy
import numpy as np
from mathutils import Vector


def illuminate(objects, passes):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.bake(type="DIFFUSE", pass_filter=passes, target="VERTEX_COLORS", use_clear=True)
    result = {}
    for obj in objects:
        attr = obj.data.color_attributes.active_color
        rgba = np.empty((len(attr.data), 4), dtype=np.float32)
        attr.data.foreach_get("color", rgba.ravel())
        # Retain long-wave energy in one channel. The display colours it at
        # runtime. A square root preserves precision at low luminous levels.
        power = rgba[:, 0].copy()
        assert np.isfinite(power).all()
        result[obj.name] = np.sqrt(np.clip(power, 0, 1))
    return result


def radiance(joined):
    scene = bpy.context.scene
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 0
    world = scene.world
    scene.world = bpy.data.worlds.new("Dark surround")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0
    for obj in scene.objects:
        if obj.type == "LIGHT":
            obj.hide_render = True

    # One unit emitted per pane. Rays encounter the actual mullions. Only
    # bake meshes near the building, including its approach and balustrade.
    shader = bpy.data.materials["glass"].node_tree.nodes["Principled BSDF"]
    colour = shader.inputs["Emission Color"]
    strength = shader.inputs["Emission Strength"]
    previous = tuple(colour.default_value), strength.default_value
    colour.default_value, strength.default_value = (1, 1, 1, 1), 1
    near = [
        o for o in joined if o.name in ("facade", "facade.door", "facade.roof", "stairs", "ground")
    ]
    windows = illuminate(near, {"DIRECT", "INDIRECT"}) if near else {}
    colour.default_value, strength.default_value = previous

    # Match the oblique after-rain sun in sky.ts, using Blender Z up and the
    # emitted ray direction. Direct sunlight is entirely the viewer's job.
    data = bpy.data.lights.new("Reflected light", type="SUN")
    data.energy = 3.4
    sun = bpy.data.objects.new("Reflected light", data)
    scene.collection.objects.link(sun)
    sun.rotation_euler = Vector((27, 42, -24)).to_track_quat("-Z", "Y").to_euler()
    bounce = illuminate(joined, {"INDIRECT"})
    bpy.data.objects.remove(sun, do_unlink=True)
    scene.world = world
    if near:
        assert np.mean(windows["facade.door"]) > 0.01
        assert np.mean(bounce["shell"]) > 0.01
    else:
        assert all(np.mean(energy) > 0.01 for energy in bounce.values())
    return windows, bounce
