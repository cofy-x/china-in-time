"""Export the twelve detailed heads in three groups plus a separate Dragon study.

Invoke on a clean copy of the editable source. AO includes the corresponding
garments but the studio adds its own highlights and no court illumination.
"""

import sys
from pathlib import Path

import bpy
import numpy as np

# Order around the animal selector, never used to infer the original seating.
SETS = [
    ("rat", "ox", "tiger", "rabbit"),
    ("dragon", "snake", "horse", "goat"),
    ("monkey", "rooster", "dog", "pig"),
]


def prepare(samples):
    scene = bpy.context.scene
    for group in scene.collection.children:
        group.hide_viewport = group.hide_render = group.name != "qing"
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action="DESELECT")
    heads = {}
    # hide_render updates the dependency graph and invalidates the iterator.
    for obj in list(bpy.data.collections["qing"].all_objects):
        subject = obj.get("subject", "")
        if not subject.startswith("zodiac."):
            obj.hide_render = True
        elif obj.name.endswith(".head"):
            obj.select_set(True)
            heads[subject[7:]] = obj
    assert sorted(heads) == sorted(animal for group in SETS for animal in group)
    return bake(heads, samples)


def bake(heads, samples):
    scene = bpy.context.scene
    bpy.context.view_layer.objects.active = next(iter(heads.values()))
    bpy.ops.object.convert(target="MESH")
    # Keep the local origin at the collar. Quantise over the casting, not
    # over the full distance between the north and south sides of the pool.
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    for animal, obj in heads.items():
        obj.name = "study." + animal
        obj["phase"] = "qing"
        mesh = obj.data
        attr = mesh.color_attributes.new(name="Visibility", type="FLOAT_COLOR", domain="CORNER")
        mesh.color_attributes.active_color = attr
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.seed = 1724
    scene.world.light_settings.distance = 0.245
    bpy.ops.object.bake(type="AO", target="VERTEX_COLORS", use_clear=True)
    for obj in heads.values():
        attr = obj.data.color_attributes.active_color
        rgba = np.empty((len(attr.data), 4), dtype=np.float32)
        attr.data.foreach_get("color", rgba.ravel())
        rgba[:, 0] = np.round(np.clip(rgba[:, 0], 0.06, 1) * 127) / 127
        rgba[:, 1:3] = 0
        rgba[:, 3] = 1
        attr.data.foreach_set("color", rgba.ravel())
    return heads


def export(destination, samples):
    heads = prepare(samples)
    files = [(f"heads-{i}.glb", group) for i, group in enumerate(SETS, 1)]
    files.append(("dragon-study.glb", ("dragon",)))
    for name, group in files:
        if name == "dragon-study.glb":
            # Occlusion sees the same collar. Never let the two versions cast
            # into one another. Only change the temporary export session.
            trial = bpy.data.collections["Study • S053"]
            trial.hide_viewport = trial.hide_render = False
            heads["dragon"].hide_render = heads["dragon"].hide_viewport = True
            bpy.context.view_layer.update()
            bpy.ops.object.select_all(action="DESELECT")
            candidate = trial.objects["study.dragon.photo.head"]
            candidate.select_set(True)
            heads = bake({"dragon": candidate}, samples)
        bpy.ops.object.select_all(action="DESELECT")
        for animal in group:
            heads[animal].select_set(True)
        bpy.context.view_layer.objects.active = heads[group[0]]
        bpy.ops.export_scene.gltf(
            filepath=str(destination / name),
            export_format="GLB",
            use_selection=True,
            export_apply=True,
            export_texcoords=False,
            export_normals=True,
            export_yup=True,
            export_extras=True,
            export_animations=False,
            export_materials="EXPORT",
            export_vertex_color="ACTIVE",
            export_copyright="China in Time contributors • MIT",
        )


if __name__ == "__main__":
    folder, sample_count = sys.argv[sys.argv.index("--") + 1 :]
    export(Path(folder), int(sample_count))
