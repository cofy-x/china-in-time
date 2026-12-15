"""Run inside Blender. The saved scene remains divided into editable collections."""

import sys
from math import radians
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
import close_stone
import court
import facade
import sculpture
from workshop import PLAN


def build(output):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 32
    scene.render.resolution_percentage = 100
    scene.render.resolution_x = 1440
    scene.render.resolution_y = 900
    scene.world = bpy.data.worlds.new("Forecourt • clear sky")
    sky = scene.world.node_tree.nodes.get("Background")
    sky.inputs["Color"].default_value = (0.62, 0.76, 1, 1)
    sky.inputs["Strength"].default_value = 0.62
    scene["axis"] = "X south, Y east, Z up. Origin at ground below the shell back."
    scene["reference"] = "001 • docs/research.md and records.json. Display dimensions only."
    for phase in ("qing", "photo", "site"):
        group = bpy.data.collections.new(phase)
        scene.collection.children.link(group)
        for label, builder in [("Court", court), ("West", facade), ("Carving", sculpture)]:
            if label == "West" and phase == "site":
                continue
            section = bpy.data.collections.new(phase + " • " + label)
            group.children.link(section)
            layer = bpy.context.view_layer.layer_collection.children[phase]
            bpy.context.view_layer.active_layer_collection = layer.children[section.name]
            values = builder.build(phase)
            if label == "Carving" and phase == "qing":
                outlets = {animal: list(v) for animal, v in values}
                assert len(outlets) == 12
                for animal, coords in outlets.items():
                    tap = bpy.data.objects.new("Jet • " + animal, None)
                    section.objects.link(tap)
                    tap.location = coords
                    tap.empty_display_type = "PLAIN_AXES"
                    tap.empty_display_size = 0.055
                    tap["outlet"] = animal
            for o in section.objects:
                if o.type in ("MESH", "CURVE"):
                    assert o.get("subject"), o.name
        group.hide_render = group.hide_viewport = phase != "qing"
        print(phase, len(group.all_objects), "objects")
    close_stone.build()
    # A disputed object has no place in any of the three period collections.
    # Keep its separate study at the same collar and azimuth for comparison.
    import dragon_alt

    trial = bpy.data.collections.new("Study • S053")
    scene.collection.children.link(trial)
    bpy.context.view_layer.active_layer_collection = (
        bpy.context.view_layer.layer_collection.children[trial.name]
    )
    ref = scene.objects["qing.zodiac.dragon.head"]
    tip = dragon_alt.head(
        tuple(ref.location), ref.rotation_euler.z, 0, name="study.dragon.photo.head"
    )
    candidate = trial.objects["study.dragon.photo.head"]
    candidate["study"] = "C083 • C082 attribution disputed • not in court"
    assert all(abs(a - b) < 1e-5 for a, b in zip(tip, scene.objects["Jet • dragon"].location))
    trial.hide_render = trial.hide_viewport = True
    bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection
    bpy.ops.object.light_add(type="SUN", location=(-24, -42, 35))
    sun = bpy.context.object
    sun.name = "Afternoon • working light"
    sun.data.energy = 2.75
    sun.data.color = (1, 0.858, 0.70)
    sun.data.angle = 0.033
    sun.rotation_euler = (-sun.location).to_track_quat("-Z", "Y").to_euler()
    for view in PLAN["views"]:
        bpy.ops.object.camera_add(location=(view["x"], view["y"], view["z"]))
        camera = bpy.context.object
        camera.name = view["name"]
        camera.data.sensor_fit = "VERTICAL"
        camera.data.angle_y = radians(view["fov"])
        camera.data.clip_start = 0.055
        camera.data.clip_end = 200
        camera.rotation_euler = (radians(90 + view["pitch"]), 0, -radians(view["yaw"]))
    scene.camera = next(o for o in scene.objects if o.type == "CAMERA" and o.name == "West")
    bpy.ops.object.select_all(action="DESELECT")
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                view = area.spaces.active
                view.region_3d.view_perspective = "CAMERA"
                view.overlay.show_overlays = False
                view.shading.color_type = "MATERIAL"
                view.shading.show_cavity = True
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(output), compress=True, relative_remap=True)


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1 :]
    build(Path(args[0]).resolve())
